import type {
  NoteBacklinksPayload,
  NoteGrowthStage,
  NoteNetworkPayload,
} from '@viikly/shared';
import { NOTE_GROWTH_STAGES } from '@viikly/shared';

// Self-contained on purpose: database.ts imports this module.
export function isNoteNetworkSchemaMissing(err: unknown): boolean {
  return err instanceof Error && /no such (table|column)/i.test(err.message);
}

export const MAX_LINKS_PER_NOTE = 50;
const WIKI_LINK_RE = /\[\[([a-z0-9-]{1,80})(?:\|[^\]\n]{0,120})?\]\]/g;

/** `[[slug]]` or `[[slug|label]]`; fenced and inline code are ignored. */
export function extractWikiLinks(contentMd: string, selfSlug = ''): string[] {
  const text = contentMd.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const out = new Set<string>();
  for (const m of text.matchAll(WIKI_LINK_RE)) {
    if (m[1] !== selfSlug) out.add(m[1]);
    if (out.size >= MAX_LINKS_PER_NOTE) break;
  }
  return [...out];
}

export function toGrowthStage(raw: unknown): NoteGrowthStage {
  return (NOTE_GROWTH_STAGES as readonly unknown[]).includes(raw) ? (raw as NoteGrowthStage) : 'evergreen';
}

/**
 * Persist the note-network side of a save. Runs as its own step so core note CRUD keeps
 * working before migration 0005 is applied; returns false when the schema is missing.
 */
export async function syncNoteGraph(
  db: D1Database,
  note: { slug: string; contentMd: string; growthStage?: NoteGrowthStage },
  previousSlug?: string
): Promise<boolean> {
  const statements: D1PreparedStatement[] = [];
  if (note.growthStage) {
    statements.push(db.prepare('UPDATE notes SET growth_stage = ? WHERE slug = ?').bind(note.growthStage, note.slug));
  }
  statements.push(db.prepare('DELETE FROM note_links WHERE from_slug = ?').bind(note.slug));
  if (previousSlug && previousSlug !== note.slug) {
    statements.push(db.prepare('DELETE FROM note_links WHERE from_slug = ?').bind(previousSlug));
  }
  for (const to of extractWikiLinks(note.contentMd, note.slug)) {
    statements.push(db.prepare('INSERT OR IGNORE INTO note_links (from_slug, to_slug) VALUES (?, ?)').bind(note.slug, to));
  }
  try {
    await db.batch(statements);
    return true;
  } catch (err) {
    if (isNoteNetworkSchemaMissing(err)) return false;
    throw err;
  }
}

export async function removeNoteLinks(db: D1Database, slug: string): Promise<void> {
  try {
    await db.prepare('DELETE FROM note_links WHERE from_slug = ?').bind(slug).run();
  } catch (err) {
    if (!isNoteNetworkSchemaMissing(err)) throw err;
  }
}

/** Re-index every note (after migrating, or after a backup restore). */
export async function rebuildNoteLinks(db: D1Database): Promise<{ notes: number; links: number } | null> {
  const rows = await db.prepare('SELECT slug, content_md FROM notes').all<{ slug: string; content_md: string }>();
  const statements: D1PreparedStatement[] = [db.prepare('DELETE FROM note_links')];
  let links = 0;
  for (const r of rows.results ?? []) {
    for (const to of extractWikiLinks(r.content_md, r.slug)) {
      statements.push(db.prepare('INSERT OR IGNORE INTO note_links (from_slug, to_slug) VALUES (?, ?)').bind(r.slug, to));
      links++;
    }
  }
  try {
    await db.batch(statements);
  } catch (err) {
    if (isNoteNetworkSchemaMissing(err)) return null;
    throw err;
  }
  return { notes: rows.results?.length ?? 0, links };
}

/** Published notes that link to `slug` (drafts never leak through backlinks). */
export async function getNoteBacklinks(db: D1Database, slug: string): Promise<NoteBacklinksPayload> {
  try {
    const rows = await db
      .prepare(
        `SELECT n.slug, n.title, n.summary, n.growth_stage FROM note_links l
         JOIN notes n ON n.slug = l.from_slug
         WHERE l.to_slug = ? AND n.published = 1
         ORDER BY n.sort_order ASC, n.id DESC LIMIT 50`
      )
      .bind(slug)
      .all<{ slug: string; title: string; summary: string; growth_stage: string }>();
    return {
      enabled: true,
      items: (rows.results ?? []).map((r) => ({
        slug: r.slug,
        title: r.title,
        summary: r.summary,
        growthStage: toGrowthStage(r.growth_stage),
      })),
    };
  } catch (err) {
    if (isNoteNetworkSchemaMissing(err)) return { enabled: false, items: [] };
    throw err;
  }
}

export async function getNoteNetwork(db: D1Database): Promise<NoteNetworkPayload> {
  try {
    const [notes, links] = await Promise.all([
      db
        .prepare(
          'SELECT slug, title, summary, tags, growth_stage, created_at, updated_at FROM notes WHERE published = 1 ORDER BY created_at ASC, id ASC'
        )
        .all<{ slug: string; title: string; summary: string; tags: string; growth_stage: string; created_at: string; updated_at: string }>(),
      db
        .prepare(
          `SELECT l.from_slug, l.to_slug FROM note_links l
           JOIN notes a ON a.slug = l.from_slug AND a.published = 1
           JOIN notes b ON b.slug = l.to_slug AND b.published = 1
           ORDER BY l.from_slug, l.to_slug`
        )
        .all<{ from_slug: string; to_slug: string }>(),
    ]);
    const lines = new Map<string, string[]>();
    const stations = (notes.results ?? []).map((n) => {
      let tags: string[] = [];
      try {
        const parsed = JSON.parse(n.tags);
        if (Array.isArray(parsed)) tags = parsed.map(String);
      } catch {
        tags = [];
      }
      for (const tag of tags) lines.set(tag, [...(lines.get(tag) ?? []), n.slug]);
      return {
        slug: n.slug,
        title: n.title,
        summary: n.summary,
        tags,
        growthStage: toGrowthStage(n.growth_stage),
        updatedAt: n.updated_at,
      };
    });
    return {
      enabled: true,
      stations,
      lines: [...lines].map(([tag, slugs]) => ({ tag, stations: slugs })).sort((a, b) => b.stations.length - a.stations.length || a.tag.localeCompare(b.tag)),
      links: (links.results ?? []).map((l) => ({ from: l.from_slug, to: l.to_slug })),
    };
  } catch (err) {
    if (isNoteNetworkSchemaMissing(err)) return { enabled: false, stations: [], lines: [], links: [] };
    throw err;
  }
}
