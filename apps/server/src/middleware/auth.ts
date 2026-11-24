import crypto from 'node:crypto';
import type { Context, Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { config } from '../config.js';

export const ADMIN_COOKIE_NAME = 'viikly_admin_session';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

interface RateLimitEntry {
  failures: number;
  resetAt: number;
}

const loginFailures = new Map<string, RateLimitEntry>();

function getClientIp(c: Context): string {
  const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = c.req.header('x-real-ip')?.trim();
  return forwarded || realIp || 'local';
}

export function isRateLimited(c: Context): { limited: boolean; retryAfterSec: number } {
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

export function recordLoginFailure(c: Context): void {
  const ip = getClientIp(c);
  const now = Date.now();
  const existing = loginFailures.get(ip);
  if (!existing || now > existing.resetAt) {
    loginFailures.set(ip, { failures: 1, resetAt: now + WINDOW_MS });
    return;
  }
  existing.failures += 1;
}

export function clearLoginFailures(c: Context): void {
  loginFailures.delete(getClientIp(c));
}

export function verifySecret(candidate: string): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(config.adminSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', config.adminSecret)
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(): string {
  const payload = {
    sub: 'viikly-admin',
    exp: Date.now() + TOKEN_TTL_MS,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  if (!payloadB64 || !sig) return false;

  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    return parsed.sub === 'viikly-admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function isAuthenticated(c: Context): boolean {
  const cookieToken = getCookie(c, ADMIN_COOKIE_NAME);
  if (verifySessionToken(cookieToken)) return true;
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    return verifySessionToken(authHeader.slice(7).trim());
  }
  return false;
}

export function setAdminSessionCookie(c: Context, token: string): void {
  const isHttps = c.req.header('x-forwarded-proto') === 'https' || config.isProd;
  setCookie(c, ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Strict',
    secure: isHttps,
    path: '/',
    maxAge: Math.floor(TOKEN_TTL_MS / 1000),
  });
}

export function clearAdminSessionCookie(c: Context): void {
  deleteCookie(c, ADMIN_COOKIE_NAME, { path: '/' });
}

export async function requireAdmin(c: Context, next: Next): Promise<Response | void> {
  if (!isAuthenticated(c)) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  await next();
}
