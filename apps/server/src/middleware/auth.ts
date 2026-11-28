import { timingSafeEqual } from 'node:crypto';
import type { Context, Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import {
  type AppEnv,
  getAdminSecret,
  getCorsOrigins,
  getRequestHostname,
  isAdminHostAllowed,
  isLocalRequestHost,
} from '../env.js';

export const ADMIN_COOKIE_NAME = 'viikly_admin_session';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

interface RateLimitEntry {
  failures: number;
  resetAt: number;
}

// Per-isolate first barrier; pair with Cloudflare WAF Rate Limiting rule at edge for global IP throttling.
const loginFailures = new Map<string, RateLimitEntry>();
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): Uint8Array<ArrayBuffer> {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getClientIp(c: Context<AppEnv>): string {
  const cfIp = c.req.header('cf-connecting-ip')?.trim();
  const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = c.req.header('x-real-ip')?.trim();
  return cfIp || forwarded || realIp || 'local';
}

export function isRateLimited(c: Context<AppEnv>): { limited: boolean; retryAfterSec: number } {
  const ip = getClientIp(c);
  const now = Date.now();
  const entry = loginFailures.get(ip);
  if (!entry) return { limited: false, retryAfterSec: 0 };
  if (now > entry.resetAt) {
    loginFailures.delete(ip);
    return { limited: false, retryAfterSec: 0 };
  }
  if (entry.failures >= MAX_FAILURES) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { limited: false, retryAfterSec: 0 };
}

export function recordLoginFailure(c: Context<AppEnv>): void {
  const ip = getClientIp(c);
  const now = Date.now();
  const existing = loginFailures.get(ip);
  if (!existing || now > existing.resetAt) {
    loginFailures.set(ip, { failures: 1, resetAt: now + WINDOW_MS });
    return;
  }
  existing.failures += 1;
}

export function clearLoginFailures(c: Context<AppEnv>): void {
  loginFailures.delete(getClientIp(c));
}

export async function verifySecret(candidate: string, expectedSecret: string): Promise<boolean> {
  const [candidateHash, expectedHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(candidate)),
    crypto.subtle.digest('SHA-256', textEncoder.encode(expectedSecret)),
  ]);
  return timingSafeEqual(new Uint8Array(candidateHash), new Uint8Array(expectedHash));
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export async function createSessionToken(secret: string, ttlMs = TOKEN_TTL_MS): Promise<string> {
  const nonceBytes = new Uint8Array(12);
  crypto.getRandomValues(nonceBytes);
  const payload = {
    sub: 'viikly-admin',
    exp: Date.now() + ttlMs,
    nonce: toBase64Url(nonceBytes),
  };
  const payloadB64 = toBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | undefined,
  secret: string | null
): Promise<boolean> {
  if (!token || !secret) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  try {
    const key = await importHmacKey(secret);
    const sigBytes = fromBase64Url(sigB64);
    const validSig = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      textEncoder.encode(payloadB64)
    );
    if (!validSig) return false;

    const parsed = JSON.parse(textDecoder.decode(fromBase64Url(payloadB64))) as {
      sub?: string;
      exp?: number;
    };
    return (
      parsed.sub === 'viikly-admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function isAuthenticated(c: Context<AppEnv>): Promise<boolean> {
  const secret = getAdminSecret(c.env);
  if (!secret) return false;
  const cookieToken = getCookie(c, ADMIN_COOKIE_NAME);
  if (await verifySessionToken(cookieToken, secret)) return true;
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return verifySessionToken(authHeader.slice(7).trim(), secret);
  }
  return false;
}

export function isRequestHttps(c: Context<AppEnv>): boolean {
  const forwardedProto = c.req.header('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto) return forwardedProto === 'https';
  return c.req.url.startsWith('https://');
}

/**
 * Sets a strictly Host-only session cookie (omits Domain attribute so sibling subdomains
 * like viikly.com or aster.viikly.com never receive the admin session cookie).
 */
export function setAdminSessionCookie(c: Context<AppEnv>, token: string): void {
  setCookie(c, ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Strict',
    secure: isRequestHttps(c),
    path: '/',
    maxAge: Math.floor(TOKEN_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(c: Context<AppEnv>): void {
  deleteCookie(c, ADMIN_COOKIE_NAME, {
    path: '/',
    secure: isRequestHttps(c),
    httpOnly: true,
    sameSite: 'Strict',
  });
}

export async function enforceAdminHostPolicy(c: Context<AppEnv>, next: Next): Promise<Response | void> {
  if (!isAdminHostAllowed(c)) {
    return c.json({ error: 'Not Found' }, 404);
  }
  await next();
}

export async function requireAdmin(c: Context<AppEnv>, next: Next): Promise<Response | void> {
  if (!getAdminSecret(c.env)) {
    return c.json({ error: 'Server configuration error: ADMIN_SECRET not set' }, 503);
  }
  if (!(await isAuthenticated(c))) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'DELETE', 'PATCH']);

function parseValidOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const origin = new URL(raw).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

/**
 * Enforces strict same-origin / trusted Origin verification on admin mutating routes so
 * sibling subdomains (e.g. aster.viikly.com or viikly.com) cannot forge CSRF requests.
 */
export async function requireTrustedAdminOrigin(
  c: Context<AppEnv>,
  next: Next
): Promise<Response | void> {
  if (!MUTATING_METHODS.has(c.req.method.toUpperCase())) {
    await next();
    return;
  }

  const proto = isRequestHttps(c) ? 'https' : 'http';
  const host = c.req.header('host')?.trim() || new URL(c.req.url).host;
  const hostname = getRequestHostname(c);
  const expectedOrigin = host ? parseValidOrigin(`${proto}://${host}`) : null;

  const allowedOrigins = new Set<string>();
  if (expectedOrigin) allowedOrigins.add(expectedOrigin);

  if (isLocalRequestHost(hostname)) {
    allowedOrigins.add('http://localhost:5174');
    allowedOrigins.add('http://127.0.0.1:5174');
    allowedOrigins.add('http://localhost:8787');
    allowedOrigins.add('http://127.0.0.1:8787');
  } else {
    for (const configuredOrigin of getCorsOrigins(c.env)) {
      const parsed = parseValidOrigin(configuredOrigin);
      if (parsed && expectedOrigin && parsed === expectedOrigin) {
        allowedOrigins.add(parsed);
      }
    }
  }

  const originHeader = c.req.header('origin');
  if (originHeader !== undefined) {
    const parsedOrigin = parseValidOrigin(originHeader);
    if (!parsedOrigin || !allowedOrigins.has(parsedOrigin)) {
      return c.json({ error: 'Forbidden: untrusted origin' }, 403);
    }
    await next();
    return;
  }

  const refererHeader = c.req.header('referer');
  if (refererHeader !== undefined) {
    const parsedReferer = parseValidOrigin(refererHeader);
    if (!parsedReferer || !allowedOrigins.has(parsedReferer)) {
      return c.json({ error: 'Forbidden: untrusted referer' }, 403);
    }
    await next();
    return;
  }

  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    await next();
    return;
  }

  return c.json({ error: 'Forbidden: missing origin' }, 403);
}
