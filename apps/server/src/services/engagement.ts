import type { NoteEngagementAction, NoteEngagementPayload } from '@viikly/shared';
import type { AppBindings } from '../env.js';

/** Dedupe windows per visitor + note (node-level, via caches.default). */
export const ENGAGEMENT_DEDUPE_SECONDS: Record<NoteEngagementAction, number> = {
  view: 30 * 60,
  like: 24 * 60 * 60,
};
const DEDUPE_CACHE_ORIGIN = 'https://engagement-dedupe.viikly.invalid';
const COLUMN: Record<NoteEngagementAction, string> = { view: 'views_count', like: 'likes_count' };
const encoder = new TextEncoder();

export function getEngagementSecret(env: AppBindings): string | null {
  if (String(env.NOTES_ENGAGEMENT_ENABLED ?? '').trim().toLowerCase() === 'false') return null;
  const secret = env.NOTES_ENGAGEMENT_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

/** HMAC-SHA256 visitor fingerprint; the raw IP is never stored or logged. */
export async function hashVisitor(
  secret: string,
  ip: string,
  slug: string,
  action: NoteEngagementAction
): Promise<string> {
  return hmacHex(secret, `${action}\n${slug}\n${ip}`);
}

/** HMAC-SHA256 hex digest; shared by note engagement and guestbook visitor fingerprints. */
export async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Raw visitor-hash secret, independent of the NOTES_ENGAGEMENT_ENABLED switch. */
export function getVisitorHashSecret(env: AppBindings): string | null {
  const secret = env.NOTES_ENGAGEMENT_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

export interface DedupeStore {
  match(key: string): Promise<boolean>;
  put(key: string, ttlSeconds: number): Promise<void>;
}

export function createCacheDedupeStore(cache: Cache | undefined): DedupeStore {
  return {
    async match(key) {
      if (!cache) return false;
      return Boolean(await cache.match(`${DEDUPE_CACHE_ORIGIN}/${key}`));
    },
    async put(key, ttlSeconds) {
      if (!cache) return;
      await cache.put(
        `${DEDUPE_CACHE_ORIGIN}/${key}`,
        new Response('1', { headers: { 'Cache-Control': `public, max-age=${ttlSeconds}` } })
      );
    },
  };
}

function isMissingColumnError(err: unknown): boolean {
  return err instanceof Error && /no such column|no such table/i.test(err.message);
}

function disabled(slug: string): NoteEngagementPayload {
  return { slug, enabled: false, views: 0, likes: 0 };
}

interface CountRow {
  views_count: number;
  likes_count: number;
}

/** Counts for a published note; null when the note does not exist or is a draft. */
export async function readNoteEngagement(db: D1Database, slug: string): Promise<NoteEngagementPayload | null> {
  try {
    const row = await db
      .prepare('SELECT views_count, likes_count FROM notes WHERE slug = ? AND published = 1')
      .bind(slug)
      .first<CountRow>();
    return row ? { slug, enabled: true, views: row.views_count, likes: row.likes_count } : null;
  } catch (err) {
    if (isMissingColumnError(err)) return disabled(slug); // migration 0001 not applied yet
    throw err;
  }
}

export interface RecordEngagementInput {
  db: D1Database;
  secret: string | null;
  slug: string;
  action: NoteEngagementAction;
  ip: string;
  dedupe: DedupeStore;
}

/**
 * Atomic D1 increment guarded by a short per-visitor dedupe window.
 * Degrades to `{ enabled: false }` without breaking note reading.
 * Returns null for unknown or unpublished notes.
 */
export async function recordNoteEngagement(input: RecordEngagementInput): Promise<NoteEngagementPayload | null> {
  const { db, secret, slug, action, ip, dedupe } = input;
  if (!secret) {
    const exists = await db.prepare('SELECT 1 AS ok FROM notes WHERE slug = ? AND published = 1').bind(slug).first();
    return exists ? disabled(slug) : null;
  }

  const visitor = await hashVisitor(secret, ip, slug, action);
  const dedupeKey = `${action}/${slug}/${visitor}`;
  let seen = false;
  try {
    seen = await dedupe.match(dedupeKey);
  } catch {
    seen = false; // cache hiccup: count rather than fail the reader
  }
  if (seen) {
    const current = await readNoteEngagement(db, slug);
    return current && { ...current, counted: false };
  }

  try {
    const row = await db
      .prepare(
        `UPDATE notes SET ${COLUMN[action]} = ${COLUMN[action]} + 1 WHERE slug = ? AND published = 1 RETURNING views_count, likes_count`
      )
      .bind(slug)
      .first<CountRow>();
    if (!row) return null;
    try {
      await dedupe.put(dedupeKey, ENGAGEMENT_DEDUPE_SECONDS[action]);
    } catch {
      // best effort
    }
    return { slug, enabled: true, views: row.views_count, likes: row.likes_count, counted: true };
  } catch (err) {
    if (isMissingColumnError(err)) return disabled(slug);
    throw err;
  }
}
