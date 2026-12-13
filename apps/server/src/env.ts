import type { Context } from 'hono';

export interface AppBindings extends Cloudflare.Env {
  ADMIN_SECRET?: string;
  /** Worker Secret: read-only fine-grained PAT (no repository permissions needed). */
  GITHUB_TOKEN?: string;
  /** Public GitHub login whose contribution calendar is snapshotted. */
  GITHUB_LOGIN?: string;
  /** Worker Secret: `wrangler secret put TURNSTILE_SECRET_KEY` */
  TURNSTILE_SECRET_KEY?: string;
  // TURNSTILE_SITE_KEY: public widget site key, declared in wrangler.jsonc `vars`
  // so its type comes from Cloudflare.Env (redeclaring it here breaks `wrangler types`).
  /** Comma-separated hostnames a solved widget may report. */
  TURNSTILE_ALLOWED_HOSTNAMES?: string;
  /** Worker Secret (>= 16 chars) keying the HMAC visitor fingerprint for note views/likes. */
  NOTES_ENGAGEMENT_SECRET?: string;
  /** Set to "false" to switch note view/like counting off without a deploy of code. */
  NOTES_ENGAGEMENT_ENABLED?: string;
  /** Workers AI binding (add `"ai": { "binding": "AI" }` to wrangler.jsonc to enable Yui Guide). */
  AI?: Ai;
  /** "true" switches Yui Guide on; anything else keeps it off. */
  YUI_GUIDE_ENABLED?: string;
  /** Workers AI model id, e.g. `@cf/qwen/qwen3-30b-a3b-fp8`. */
  YUI_GUIDE_MODEL?: string;
  /** Global calls per UTC day (default 50). */
  YUI_GUIDE_DAILY_LIMIT?: string;
  /**
   * Optional origin serving the me SPA shell for /notes SEO (#3), e.g. a local Vite/Pages dev
   * server in tests. Unset in production: the shell is fetched from `/` on the request host.
   */
  ME_SHELL_ORIGIN?: string;
}

export type AppEnv = {
  Bindings: AppBindings;
};

export function getAdminSecret(env: AppBindings): string | null {
  const secret = env.ADMIN_SECRET?.trim();
  return secret && secret.length > 0 ? secret : null;
}

export function getR2PublicBaseUrl(env: AppBindings): string {
  const raw = String(env.R2_PUBLIC_BASE_URL || 'https://assets.viikly.com').trim();
  return raw.replace(/\/+$/, '');
}

export function getCorsOrigins(env: AppBindings): string[] {
  const raw = String(env.CORS_ORIGINS || 'https://viikly.com,https://me.viikly.com');
  return raw
    .split(',')
    .map((o: string) => o.trim())
    .filter(Boolean);
}

export function getRequestHostname(c: Context<AppEnv>): string {
  const hostHeader = c.req.header('host')?.trim();
  if (hostHeader) {
    try {
      return new URL(`https://${hostHeader}`).hostname.toLowerCase();
    } catch {
      // fall through to request URL
    }
  }
  try {
    return new URL(c.req.url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function isLocalRequestHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

export function isAdminHostAllowed(c: Context<AppEnv>): boolean {
  const hostname = getRequestHostname(c);
  if (!hostname) return false;
  // Main portal domain strictly isolates admin and upload endpoints (404)
  if (hostname === 'viikly.com' || hostname === 'www.viikly.com') {
    return false;
  }

  const allowed = String(envListOrDefault(c.env.ADMIN_ALLOWED_HOSTS))
    .split(',')
    .map((h: string) => h.trim().toLowerCase())
    .filter(Boolean);

  if (allowed.includes('*')) return true;
  return allowed.includes(hostname);
}

function envListOrDefault(raw: string | undefined): string {
  return raw || 'me.viikly.com,localhost,127.0.0.1';
}

export function getTurnstileSecret(env: AppBindings): string | null {
  const secret = env.TURNSTILE_SECRET_KEY?.trim();
  return secret ? secret : null;
}

export function getTurnstileSiteKey(env: AppBindings): string {
  return env.TURNSTILE_SITE_KEY?.trim() || '';
}

export function getTurnstileAllowedHostnames(env: AppBindings, requestHostname: string): string[] {
  const configured = String(env.TURNSTILE_ALLOWED_HOSTNAMES || 'viikly.com,me.viikly.com')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  // Local dev: Cloudflare's dummy test keys report `example.com`.
  if (isLocalRequestHost(requestHostname)) {
    configured.push('localhost', '127.0.0.1', 'example.com');
  }
  return configured;
}
