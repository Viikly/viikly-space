import { type TurnstileErrorCode, TurnstileTokenSchema } from '@viikly/shared';

export const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const DEFAULT_TIMEOUT_MS = 5_000;

export interface TurnstileVerifyOptions {
  secret: string | null;
  token: string | null | undefined;
  remoteIp?: string | null;
  /** Hostnames the widget may have been solved on; empty list skips the check. */
  allowedHostnames: string[];
  /** When set, the widget's `action` must match exactly. */
  expectedAction?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export type TurnstileVerifyResult =
  | { ok: true; hostname: string; action?: string }
  | { ok: false; code: TurnstileErrorCode; status: 400 | 403 | 503; detail?: string[] };

interface SiteverifyResponse {
  success?: unknown;
  hostname?: unknown;
  action?: unknown;
  'error-codes'?: unknown;
}

// Errors on our side (bad secret, Cloudflare hiccup) must not be blamed on the visitor.
const SERVER_SIDE_ERRORS = new Set(['missing-input-secret', 'invalid-input-secret', 'internal-error']);

/**
 * Server-side Turnstile siteverify. Fails closed: a missing secret, network error,
 * timeout or malformed response never counts as a pass.
 */
export async function verifyTurnstileToken(opts: TurnstileVerifyOptions): Promise<TurnstileVerifyResult> {
  if (!opts.secret) {
    return { ok: false, code: 'TURNSTILE_UNAVAILABLE', status: 503, detail: ['secret-not-configured'] };
  }
  const parsedToken = TurnstileTokenSchema.safeParse(opts.token ?? '');
  if (!parsedToken.success) {
    const missing = !opts.token || !String(opts.token).trim();
    return missing
      ? { ok: false, code: 'TURNSTILE_MISSING_TOKEN', status: 400 }
      : { ok: false, code: 'TURNSTILE_INVALID_TOKEN', status: 403, detail: ['token-too-long'] };
  }

  const body = new FormData();
  body.append('secret', opts.secret);
  body.append('response', parsedToken.data);
  if (opts.remoteIp) body.append('remoteip', opts.remoteIp);

  let data: SiteverifyResponse;
  try {
    const res = await (opts.fetchImpl ?? fetch)(TURNSTILE_SITEVERIFY_URL, {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { ok: false, code: 'TURNSTILE_UNAVAILABLE', status: 503, detail: [`siteverify-http-${res.status}`] };
    }
    data = (await res.json()) as SiteverifyResponse;
  } catch (err) {
    const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { ok: false, code: 'TURNSTILE_UNAVAILABLE', status: 503, detail: [timedOut ? 'timeout' : 'network-error'] };
  }

  const errorCodes = Array.isArray(data['error-codes']) ? data['error-codes'].map(String) : [];
  if (data.success !== true) {
    if (errorCodes.some((e) => SERVER_SIDE_ERRORS.has(e))) {
      return { ok: false, code: 'TURNSTILE_UNAVAILABLE', status: 503, detail: errorCodes };
    }
    return { ok: false, code: 'TURNSTILE_INVALID_TOKEN', status: 403, detail: errorCodes };
  }

  const hostname = typeof data.hostname === 'string' ? data.hostname.toLowerCase() : '';
  if (opts.allowedHostnames.length > 0 && !opts.allowedHostnames.includes(hostname)) {
    return { ok: false, code: 'TURNSTILE_HOSTNAME_MISMATCH', status: 403, detail: [hostname || 'empty'] };
  }

  const action = typeof data.action === 'string' ? data.action : undefined;
  if (opts.expectedAction !== undefined && action !== opts.expectedAction) {
    return { ok: false, code: 'TURNSTILE_ACTION_MISMATCH', status: 403 };
  }

  return { ok: true, hostname, action };
}
