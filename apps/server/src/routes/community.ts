import {
  type FriendLinkItem,
  FriendLinkInputSchema,
  GUESTBOOK_STATUSES,
  GuestbookModerateSchema,
  type GuestbookPublicPayload,
  type GuestbookStatus,
  GuestbookSubmitSchema,
} from '@viikly/shared';
import { Hono, type MiddlewareHandler } from 'hono';
import {
  GUESTBOOK_LIMITS,
  checkGuestbookLimits,
  createFriendLink,
  deleteFriendLink,
  deleteGuestbookMessage,
  getAdminInsights,
  insertGuestbookMessage,
  insertGuestbookReply,
  isMissingSchemaError,
  listApprovedGuestbook,
  listFriendLinks,
  listGuestbookForAdmin,
  moderateGuestbookMessage,
  updateFriendLink,
} from '../db/community.js';
import { type AppEnv, getCorsOrigins, getRequestHostname, isLocalRequestHost } from '../env.js';
import { requireTurnstile } from '../middleware/turnstile.js';
import { getVisitorHashSecret, hmacHex } from '../services/engagement.js';
import { getGitHubSyncStatus } from '../services/github.js';
import { getAiUsageInsights, getGuideDailyLimit } from '../services/guide.js';
import { type RingDirection, getRingPublic, probeRing, resolveRingRedirect } from '../services/ring.js';

const SCHEMA_PENDING = { error: 'Feature not initialised: run D1 migrations' } as const;

function zodMessage(issues: { path: PropertyKey[]; message: string }[]): string {
  return issues.map((i) => `${i.path.map(String).join('.') || 'root'}: ${i.message}`).join('; ');
}

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// ================= Public =================
export const communityPublicRoutes = new Hono<AppEnv>();

/** Cheap checks first so a bad request never spends a single-use Turnstile token. */
const precheckGuestbook: MiddlewareHandler<AppEnv> = async (c, next) => {
  const hostname = getRequestHostname(c);
  if (hostname === 'viikly.com' || hostname === 'www.viikly.com') return c.json({ error: 'Not Found' }, 404);
  const origin = c.req.header('origin');
  if (origin && !getCorsOrigins(c.env).includes(origin) && !isLocalRequestHost(hostname)) {
    return c.json({ error: 'Forbidden origin' }, 403);
  }
  if (!getVisitorHashSecret(c.env)) {
    return c.json({ error: 'Guestbook is temporarily unavailable' }, 503);
  }
  if (!/^application\/json\b/i.test(c.req.header('content-type') ?? '')) {
    return c.json({ error: 'Content-Type must be application/json' }, 415);
  }
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON request body' }, 400);
  }
  const parsed = GuestbookSubmitSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: zodMessage(parsed.error.issues) }, 400);
  await next();
};

communityPublicRoutes.post(
  '/public/guestbook',
  precheckGuestbook,
  requireTurnstile({ action: 'guestbook' }),
  async (c) => {
    const input = GuestbookSubmitSchema.parse(await c.req.json());
    const secret = getVisitorHashSecret(c.env) as string;
    const ip = c.req.header('cf-connecting-ip')?.trim() || 'local';
    const visitorHash = await hmacHex(secret, `guestbook\n${ip}`);
    try {
      const limit = await checkGuestbookLimits(c.env.DB, visitorHash, input.parentId ? 'reply' : 'message');
      if (!limit.ok) {
        c.header('Retry-After', String(GUESTBOOK_LIMITS.windowMinutes * 60));
        return c.json({ error: limit.reason === 'global' ? '留言审核队列已满，请稍后再来' : input.parentId ? '回复太频繁啦，请稍后再试' : '留言太频繁啦，请稍后再试' }, 429);
      }
      const id = input.parentId
        ? await insertGuestbookReply(c.env.DB, input, input.parentId, visitorHash)
        : await insertGuestbookMessage(c.env.DB, input, visitorHash);
      if (id === null) return c.json({ error: '这条留言已经不在了' }, 404);
      c.header('Cache-Control', 'no-store');
      return c.json({ id, status: 'PENDING' as const }, 201);
    } catch (err) {
      if (isMissingSchemaError(err)) return c.json(SCHEMA_PENDING, 503);
      throw err;
    }
  }
);

communityPublicRoutes.get('/public/guestbook', async (c) => {
  const page = Math.min(Math.max(Number.parseInt(c.req.query('page') ?? '1', 10) || 1, 1), 1000);
  const pageSize = Math.min(Math.max(Number.parseInt(c.req.query('pageSize') ?? '20', 10) || 20, 1), 50);
  let payload: GuestbookPublicPayload;
  try {
    const { items, total, repliesEnabled } = await listApprovedGuestbook(c.env.DB, page, pageSize);
    payload = { enabled: true, repliesEnabled, items, page, pageSize, total };
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
    payload = { enabled: false, repliesEnabled: false, items: [], page, pageSize, total: 0 };
  }
  c.header('Cache-Control', 'public, max-age=60');
  return c.json(payload);
});

communityPublicRoutes.get('/public/friends', async (c) => {
  let items: FriendLinkItem[] = [];
  try {
    items = await listFriendLinks(c.env.DB, { enabledOnly: true });
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
  }
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({ items });
});

// ---------- 晴空環状線 webring (#46) ----------
communityPublicRoutes.get('/public/ring', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(await getRingPublic(c.env.DB));
});

// Member sites link to https://viikly.com/api/ring/next?from=<their host>
for (const direction of ['next', 'prev', 'random'] as const satisfies readonly RingDirection[]) {
  communityPublicRoutes.get(`/ring/${direction}`, async (c) => {
    const from = (c.req.query('from') ?? '').slice(0, 300);
    const target = await resolveRingRedirect(c.env.DB, direction, from);
    c.header('Cache-Control', 'no-store');
    return c.redirect(target, 302);
  });
}

// ================= Admin (mounted inside adminRoutes, after its auth guard) =================
export const communityAdminRoutes = new Hono<AppEnv>();

communityAdminRoutes.onError((err, c) => {
  if (isMissingSchemaError(err)) return c.json(SCHEMA_PENDING, 503);
  console.error(JSON.stringify({ message: 'community admin error', error: err.message, path: c.req.path }));
  return c.json({ error: 'Internal Server Error' }, 500);
});

communityAdminRoutes.get('/guestbook', async (c) => {
  const raw = c.req.query('status')?.toUpperCase();
  if (raw && !(GUESTBOOK_STATUSES as readonly string[]).includes(raw)) {
    return c.json({ error: 'Invalid status filter' }, 400);
  }
  return c.json({ items: await listGuestbookForAdmin(c.env.DB, raw as GuestbookStatus | undefined) });
});

communityAdminRoutes.put('/guestbook/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON request body' }, 400);
  }
  const parsed = GuestbookModerateSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: zodMessage(parsed.error.issues) }, 400);
  const item = await moderateGuestbookMessage(c.env.DB, id, parsed.data);
  return item ? c.json(item) : c.json({ error: 'Message not found' }, 404);
});

communityAdminRoutes.delete('/guestbook/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  return (await deleteGuestbookMessage(c.env.DB, id))
    ? c.json({ deleted: true })
    : c.json({ error: 'Message not found' }, 404);
});

communityAdminRoutes.get('/friends', async (c) => {
  return c.json({ items: await listFriendLinks(c.env.DB) });
});

async function parseFriend(c: { req: { json: () => Promise<unknown> } }) {
  try {
    return FriendLinkInputSchema.safeParse(await c.req.json());
  } catch {
    return null;
  }
}

communityAdminRoutes.post('/friends', async (c) => {
  const parsed = await parseFriend(c);
  if (!parsed) return c.json({ error: 'Invalid JSON request body' }, 400);
  if (!parsed.success) return c.json({ error: zodMessage(parsed.error.issues) }, 400);
  try {
    return c.json(await createFriendLink(c.env.DB, parsed.data), 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return c.json({ error: '该友链 URL 已存在' }, 409);
    throw err;
  }
});

communityAdminRoutes.put('/friends/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  const parsed = await parseFriend(c);
  if (!parsed) return c.json({ error: 'Invalid JSON request body' }, 400);
  if (!parsed.success) return c.json({ error: zodMessage(parsed.error.issues) }, 400);
  try {
    const item = await updateFriendLink(c.env.DB, id, parsed.data);
    return item ? c.json(item) : c.json({ error: 'Friend link not found' }, 404);
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return c.json({ error: '该友链 URL 已存在' }, 409);
    throw err;
  }
});

communityAdminRoutes.delete('/friends/:id', async (c) => {
  const id = parseId(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid id' }, 400);
  return (await deleteFriendLink(c.env.DB, id))
    ? c.json({ deleted: true })
    : c.json({ error: 'Friend link not found' }, 404);
});

communityAdminRoutes.get('/insights', async (c) => {
  const github = await getGitHubSyncStatus(c.env.DB, c.env);
  const insights = await getAdminInsights(c.env.DB, github);
  try {
    insights.ai = await getAiUsageInsights(c.env.DB, getGuideDailyLimit(c.env));
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
  }
  return c.json(insights);
});

communityAdminRoutes.post('/ring/probe', async (c) => {
  return c.json(await probeRing(c.env.DB));
});
