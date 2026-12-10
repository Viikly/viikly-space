import type {
  AdminInsightsPayload,
  FriendLinkInput,
  FriendLinkItem,
  GitHubSyncStatus,
  GuestbookAdminItem,
  GuestbookModerateInput,
  GuestbookPublicItem,
  GuestbookStatus,
  GuestbookSubmitInput,
  NoteEngagementRankItem,
} from '@viikly/shared';

/** Tables from migration 0002 (or columns from 0001) not applied yet. */
export function isMissingSchemaError(err: unknown): boolean {
  return err instanceof Error && /no such (table|column)/i.test(err.message);
}

// ---------- Guestbook ----------

export const GUESTBOOK_LIMITS = {
  perVisitorWindow: 2,
  windowMinutes: 10,
  perVisitorDay: 5,
  maxPendingTotal: 200,
} as const;

interface GuestbookRow {
  id: number;
  nickname: string;
  content: string;
  status: GuestbookStatus;
  reply: string;
  replied_at: string | null;
  created_at: string;
  updated_at: string;
}

function toPublic(row: GuestbookRow): GuestbookPublicItem {
  return {
    id: row.id,
    nickname: row.nickname,
    content: row.content,
    reply: row.reply,
    repliedAt: row.replied_at ?? '',
    createdAt: row.created_at,
  };
}

function toAdmin(row: GuestbookRow): GuestbookAdminItem {
  return { ...toPublic(row), status: row.status, updatedAt: row.updated_at };
}

export type GuestbookLimitResult = { ok: true } | { ok: false; reason: 'visitor' | 'global' };

/** Cross-node rate limiting backed by D1 rows rather than isolate memory. */
export async function checkGuestbookLimits(db: D1Database, visitorHash: string): Promise<GuestbookLimitResult> {
  const row = await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM guestbook_messages WHERE visitor_hash = ?1 AND created_at > datetime('now', ?2)) AS recent,
         (SELECT COUNT(*) FROM guestbook_messages WHERE visitor_hash = ?1 AND created_at > datetime('now', '-1 day')) AS daily,
         (SELECT COUNT(*) FROM guestbook_messages WHERE status = 'PENDING') AS pending`
    )
    .bind(visitorHash, `-${GUESTBOOK_LIMITS.windowMinutes} minutes`)
    .first<{ recent: number; daily: number; pending: number }>();
  if (!row) return { ok: true };
  if (row.pending >= GUESTBOOK_LIMITS.maxPendingTotal) return { ok: false, reason: 'global' };
  if (row.recent >= GUESTBOOK_LIMITS.perVisitorWindow || row.daily >= GUESTBOOK_LIMITS.perVisitorDay) {
    return { ok: false, reason: 'visitor' };
  }
  return { ok: true };
}

export async function insertGuestbookMessage(
  db: D1Database,
  input: GuestbookSubmitInput,
  visitorHash: string
): Promise<number> {
  const row = await db
    .prepare(
      `INSERT INTO guestbook_messages (nickname, content, status, visitor_hash) VALUES (?, ?, 'PENDING', ?) RETURNING id`
    )
    .bind(input.nickname, input.content, visitorHash)
    .first<{ id: number }>();
  return row?.id ?? 0;
}

export async function listApprovedGuestbook(
  db: D1Database,
  page: number,
  pageSize: number
): Promise<{ items: GuestbookPublicItem[]; total: number }> {
  const [list, count] = await db.batch([
    db
      .prepare(
        `SELECT id, nickname, content, status, reply, replied_at, created_at, updated_at
         FROM guestbook_messages WHERE status = 'APPROVED'
         ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`
      )
      .bind(pageSize, (page - 1) * pageSize),
    db.prepare(`SELECT COUNT(*) AS total FROM guestbook_messages WHERE status = 'APPROVED'`),
  ]);
  return {
    items: ((list.results ?? []) as GuestbookRow[]).map(toPublic),
    total: Number((count.results?.[0] as { total?: number } | undefined)?.total ?? 0),
  };
}

export async function listGuestbookForAdmin(db: D1Database, status?: GuestbookStatus): Promise<GuestbookAdminItem[]> {
  const base = `SELECT id, nickname, content, status, reply, replied_at, created_at, updated_at FROM guestbook_messages`;
  const stmt = status
    ? db.prepare(`${base} WHERE status = ? ORDER BY created_at DESC, id DESC LIMIT 500`).bind(status)
    : db.prepare(`${base} ORDER BY created_at DESC, id DESC LIMIT 500`);
  const res = await stmt.all<GuestbookRow>();
  return (res.results ?? []).map(toAdmin);
}

export async function moderateGuestbookMessage(
  db: D1Database,
  id: number,
  input: GuestbookModerateInput
): Promise<GuestbookAdminItem | null> {
  const sets: string[] = [];
  const binds: (string | number)[] = [];
  if (input.status !== undefined) {
    sets.push('status = ?');
    binds.push(input.status);
  }
  if (input.reply !== undefined) {
    sets.push("reply = ?", "replied_at = CASE WHEN ? = '' THEN NULL ELSE datetime('now') END");
    binds.push(input.reply, input.reply);
  }
  sets.push("updated_at = datetime('now')");
  const row = await db
    .prepare(
      `UPDATE guestbook_messages SET ${sets.join(', ')} WHERE id = ?
       RETURNING id, nickname, content, status, reply, replied_at, created_at, updated_at`
    )
    .bind(...binds, id)
    .first<GuestbookRow>();
  return row ? toAdmin(row) : null;
}

export async function deleteGuestbookMessage(db: D1Database, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM guestbook_messages WHERE id = ?').bind(id).run();
  return (res.meta?.changes ?? 0) > 0;
}

// ---------- Friend links ----------

interface FriendRow {
  id: number;
  name: string;
  url: string;
  description: string;
  avatar_url: string;
  enabled: number;
  sort_order: number;
  // Absent until migration 0004 is applied
  in_ring?: number;
  ring_order?: number;
  ring_status?: string;
  ring_fail_count?: number;
  ring_checked_at?: string | null;
  created_at: string;
  updated_at: string;
}

function toFriend(row: FriendRow): FriendLinkItem {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    description: row.description,
    avatarUrl: row.avatar_url,
    enabled: Boolean(row.enabled),
    sortOrder: row.sort_order,
    inRing: Boolean(row.in_ring),
    ringOrder: row.ring_order ?? 100,
    ringStatus: row.ring_status === 'up' || row.ring_status === 'down' ? row.ring_status : 'unknown',
    ringFailCount: row.ring_fail_count ?? 0,
    ringCheckedAt: row.ring_checked_at ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listFriendLinks(db: D1Database, filter?: { enabledOnly?: boolean }): Promise<FriendLinkItem[]> {
  const where = filter?.enabledOnly ? 'WHERE enabled = 1' : '';
  const res = await db.prepare(`SELECT * FROM friend_links ${where} ORDER BY sort_order ASC, id ASC`).all<FriendRow>();
  return (res.results ?? []).map(toFriend);
}

export async function createFriendLink(db: D1Database, input: FriendLinkInput): Promise<FriendLinkItem> {
  const row = await db
    .prepare(
      `INSERT INTO friend_links (name, url, description, avatar_url, enabled, sort_order, in_ring, ring_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    )
    .bind(
      input.name,
      input.url,
      input.description,
      input.avatarUrl,
      input.enabled ? 1 : 0,
      input.sortOrder,
      input.inRing ? 1 : 0,
      input.ringOrder
    )
    .first<FriendRow>();
  if (!row) throw new Error('Failed to create friend link');
  return toFriend(row);
}

export async function updateFriendLink(
  db: D1Database,
  id: number,
  input: FriendLinkInput
): Promise<FriendLinkItem | null> {
  const row = await db
    .prepare(
      `UPDATE friend_links SET name = ?, url = ?, description = ?, avatar_url = ?, enabled = ?, sort_order = ?,
       in_ring = ?, ring_order = ?,
       -- a changed URL must be probed again before it is trusted as up/down
       ring_status = CASE WHEN url = ? THEN ring_status ELSE 'unknown' END,
       ring_fail_count = CASE WHEN url = ? THEN ring_fail_count ELSE 0 END,
       updated_at = datetime('now') WHERE id = ? RETURNING *`
    )
    .bind(
      input.name,
      input.url,
      input.description,
      input.avatarUrl,
      input.enabled ? 1 : 0,
      input.sortOrder,
      input.inRing ? 1 : 0,
      input.ringOrder,
      input.url,
      input.url,
      id
    )
    .first<FriendRow>();
  return row ? toFriend(row) : null;
}

/** Enabled ring members in ring order (the order /ring/next walks). */
export async function listRingMembers(db: D1Database): Promise<FriendLinkItem[]> {
  const res = await db
    .prepare('SELECT * FROM friend_links WHERE enabled = 1 AND in_ring = 1 ORDER BY ring_order ASC, id ASC')
    .all<FriendRow>();
  return (res.results ?? []).map(toFriend);
}

export async function recordRingProbe(db: D1Database, id: number, ok: boolean, at: string): Promise<void> {
  await db
    .prepare(
      `UPDATE friend_links SET
         ring_fail_count = CASE WHEN ? = 1 THEN 0 ELSE ring_fail_count + 1 END,
         ring_status = CASE WHEN ? = 1 THEN 'up' WHEN ring_fail_count + 1 >= ? THEN 'down' ELSE ring_status END,
         ring_checked_at = ?
       WHERE id = ?`
    )
    .bind(ok ? 1 : 0, ok ? 1 : 0, RING_DOWN_AFTER_FAILURES, at, id)
    .run();
}

/** Two consecutive failed probes (12 h on the 6-hourly cron) before a member is skipped. */
export const RING_DOWN_AFTER_FAILURES = 2;

export async function deleteFriendLink(db: D1Database, id: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM friend_links WHERE id = ?').bind(id).run();
  return (res.meta?.changes ?? 0) > 0;
}

// ---------- Insights ----------

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<{ value: T; available: boolean }> {
  try {
    return { value: await fn(), available: true };
  } catch (err) {
    if (isMissingSchemaError(err)) return { value: fallback, available: false };
    throw err;
  }
}

export async function getAdminInsights(db: D1Database, github: GitHubSyncStatus): Promise<AdminInsightsPayload> {
  type Rank = { slug: string; title: string; views_count: number; likes_count: number };
  const rank = (r: Rank): NoteEngagementRankItem => ({
    slug: r.slug,
    title: r.title,
    views: r.views_count,
    likes: r.likes_count,
  });

  const [notes, guestbook, friends] = await Promise.all([
    safe(
      async () => {
        const [totals, byViews, byLikes] = await db.batch([
          db.prepare('SELECT COALESCE(SUM(views_count), 0) AS views, COALESCE(SUM(likes_count), 0) AS likes FROM notes'),
          db.prepare('SELECT slug, title, views_count, likes_count FROM notes ORDER BY views_count DESC, id DESC LIMIT 5'),
          db.prepare('SELECT slug, title, views_count, likes_count FROM notes ORDER BY likes_count DESC, id DESC LIMIT 5'),
        ]);
        const t = (totals.results?.[0] ?? {}) as { views?: number; likes?: number };
        return {
          totalViews: Number(t.views ?? 0),
          totalLikes: Number(t.likes ?? 0),
          topByViews: ((byViews.results ?? []) as Rank[]).map(rank),
          topByLikes: ((byLikes.results ?? []) as Rank[]).map(rank),
        };
      },
      { totalViews: 0, totalLikes: 0, topByViews: [], topByLikes: [] }
    ),
    safe(
      async () => {
        const res = await db
          .prepare('SELECT status, COUNT(*) AS n FROM guestbook_messages GROUP BY status')
          .all<{ status: GuestbookStatus; n: number }>();
        const counts = { pending: 0, approved: 0, hidden: 0 };
        for (const r of res.results ?? []) {
          counts[r.status.toLowerCase() as keyof typeof counts] = Number(r.n);
        }
        return counts;
      },
      { pending: 0, approved: 0, hidden: 0 }
    ),
    safe(
      async () => {
        const r = await db
          .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(enabled), 0) AS enabled FROM friend_links')
          .first<{ total: number; enabled: number }>();
        return { total: Number(r?.total ?? 0), enabled: Number(r?.enabled ?? 0) };
      },
      { total: 0, enabled: 0 }
    ),
  ]);

  return {
    notes: { available: notes.available, ...notes.value },
    guestbook: { available: guestbook.available, ...guestbook.value },
    friends: { available: friends.available, ...friends.value },
    github,
    ai: null,
  };
}
