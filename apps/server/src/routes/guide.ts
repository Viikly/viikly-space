import { type GuideAnswerPayload, type GuidePublicConfig, GuideQuestionSchema } from '@viikly/shared';
import { Hono, type MiddlewareHandler } from 'hono';
import { isMissingSchemaError } from '../db/community.js';
import { type AppEnv, getCorsOrigins, getRequestHostname, isLocalRequestHost } from '../env.js';
import { requireTurnstile } from '../middleware/turnstile.js';
import {
  buildGuideContext,
  buildGuideMessages,
  getGuideConfig,
  getGuideUsageToday,
  parseGuideOutput,
  reserveGuideQuota,
  resolveRecommendations,
  runGuideModel,
  sanitizeAnswer,
} from '../services/guide.js';

export const guideRoutes = new Hono<AppEnv>();

const UNAVAILABLE = { error: 'Yui 向导暂时休息中' } as const;

guideRoutes.get('/public/guide', async (c) => {
  const cfg = getGuideConfig(c.env);
  let payload: GuidePublicConfig = { enabled: false, remaining: 0, limit: 0 };
  if (cfg) {
    try {
      const used = await getGuideUsageToday(c.env.DB);
      payload = { enabled: true, remaining: Math.max(0, cfg.dailyLimit - used), limit: cfg.dailyLimit };
    } catch (err) {
      if (!isMissingSchemaError(err)) throw err;
    }
  }
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

/** Cheap checks first so invalid requests never spend a Turnstile token or AI quota. */
const precheck: MiddlewareHandler<AppEnv> = async (c, next) => {
  const hostname = getRequestHostname(c);
  if (hostname === 'viikly.com' || hostname === 'www.viikly.com') return c.json({ error: 'Not Found' }, 404);
  const origin = c.req.header('origin');
  if (origin && !getCorsOrigins(c.env).includes(origin) && !isLocalRequestHost(hostname)) {
    return c.json({ error: 'Forbidden origin' }, 403);
  }
  if (!getGuideConfig(c.env)) return c.json(UNAVAILABLE, 503);
  if (!/^application\/json\b/i.test(c.req.header('content-type') ?? '')) {
    return c.json({ error: 'Content-Type must be application/json' }, 415);
  }
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON request body' }, 400);
  }
  const parsed = GuideQuestionSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: '问题需为 2–200 字的纯文本' }, 400);
  await next();
};

guideRoutes.post('/public/guide', precheck, requireTurnstile({ action: 'yui-guide' }), async (c) => {
  const cfg = getGuideConfig(c.env);
  if (!cfg) return c.json(UNAVAILABLE, 503);
  const { question } = GuideQuestionSchema.parse(await c.req.json());
  c.header('Cache-Control', 'no-store');

  let remaining: number | null;
  try {
    remaining = await reserveGuideQuota(c.env.DB, cfg.dailyLimit);
  } catch (err) {
    if (isMissingSchemaError(err)) return c.json(UNAVAILABLE, 503);
    throw err;
  }
  if (remaining === null) {
    return c.json({ error: '今天的向导额度用完啦，明天再来找 Yui 吧', quota: { remaining: 0, limit: cfg.dailyLimit } }, 429);
  }

  const { context, catalog } = await buildGuideContext(c.env.DB);
  let raw: string;
  try {
    raw = await runGuideModel(cfg, buildGuideMessages(context, question));
  } catch (err) {
    console.warn(JSON.stringify({ message: 'yui guide model failed', error: err instanceof Error ? err.message : 'unknown' }));
    return c.json({ ...UNAVAILABLE, quota: { remaining, limit: cfg.dailyLimit } }, 502);
  }

  const parsed = parseGuideOutput(raw);
  const payload: GuideAnswerPayload = {
    answer: sanitizeAnswer(parsed.answer) || '这个问题 Yui 暂时答不上来，可以换个问法试试～',
    recommendations: resolveRecommendations(parsed.recommend, catalog),
    quota: { remaining, limit: cfg.dailyLimit },
  };
  return c.json(payload);
});
