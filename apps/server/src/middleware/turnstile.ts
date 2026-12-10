import { TURNSTILE_TOKEN_HEADER, type TurnstileErrorPayload } from '@viikly/shared';
import type { MiddlewareHandler } from 'hono';
import {
  type AppEnv,
  getRequestHostname,
  getTurnstileAllowedHostnames,
  getTurnstileSecret,
} from '../env.js';
import { verifyTurnstileToken } from '../services/turnstile.js';

const MESSAGES: Record<TurnstileErrorPayload['code'], string> = {
  TURNSTILE_MISSING_TOKEN: 'Human verification is required',
  TURNSTILE_INVALID_TOKEN: 'Human verification failed, please retry',
  TURNSTILE_HOSTNAME_MISMATCH: 'Human verification failed, please retry',
  TURNSTILE_ACTION_MISMATCH: 'Human verification failed, please retry',
  TURNSTILE_UNAVAILABLE: 'Human verification is temporarily unavailable',
};

export interface RequireTurnstileOptions {
  /** Widget `data-action`, e.g. `guestbook` or `yui-guide`. */
  action?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Reusable Turnstile gate for public write endpoints (Yui Guide, Guestbook).
 * The client sends the widget token in the `CF-Turnstile-Response` header.
 * Each token is single-use and verified globally by Cloudflare, so no isolate memory is involved.
 */
export function requireTurnstile(opts: RequireTurnstileOptions = {}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const hostname = getRequestHostname(c);
    const result = await verifyTurnstileToken({
      secret: getTurnstileSecret(c.env),
      token: c.req.header(TURNSTILE_TOKEN_HEADER),
      remoteIp: c.req.header('cf-connecting-ip') ?? null,
      allowedHostnames: getTurnstileAllowedHostnames(c.env, hostname),
      expectedAction: opts.action,
      timeoutMs: opts.timeoutMs,
      fetchImpl: opts.fetchImpl,
    });

    if (!result.ok) {
      console.warn(
        JSON.stringify({ message: 'turnstile rejected', code: result.code, detail: result.detail ?? [], path: c.req.path })
      );
      const payload: TurnstileErrorPayload = { error: MESSAGES[result.code], code: result.code };
      c.header('Cache-Control', 'no-store');
      return c.json(payload, result.status);
    }
    await next();
  };
}
