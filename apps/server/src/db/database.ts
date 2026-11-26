import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as NodeSqlite from 'node:sqlite';

const require = createRequire(import.meta.url);
// Use createRequire so tsup/esbuild preserves the mandatory `node:` prefix for `node:sqlite`
const { DatabaseSync, backup } = require('node:sqlite') as typeof NodeSqlite;
import type {
  MediaAssetItem,
  NoteInput,
  NoteItem,
  PortalConfig,
  ProfileConfig,
  ProjectInput,
  ProjectItem,
  SiteComplianceConfig,
  SkillInput,
  SkillItem,
  SocialLinkInput,
  SocialLinkItem,
  TimelineInput,
  TimelineItem,
} from '@viikly/shared';
import { config } from '../config.js';

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadDir, { recursive: true });

export const dbPath = path.join(config.dataDir, 'viikly.db');
export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS site_config (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subdomain_url TEXT NOT NULL,
    subdomain_label TEXT NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cover_url TEXT NOT NULL DEFAULT '',
    accent_color TEXT NOT NULL DEFAULT '#0EA5E9',
    category TEXT NOT NULL,
    tech_tags TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'LIVE',
    show_on_portal INTEGER NOT NULL DEFAULT 0,
    show_on_me INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 100,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS skills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 3,
    badge_text TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 100
  );

  CREATE TABLE IF NOT EXISTS timeline (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    period TEXT NOT NULL,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    tag TEXT NOT NULL DEFAULT 'MILESTONE',
    sort_order INTEGER NOT NULL DEFAULT 100
  );

  CREATE TABLE IF NOT EXISTS social_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,
    handle TEXT NOT NULL,
    url_or_value TEXT NOT NULL,
    action_type TEXT NOT NULL DEFAULT 'LINK',
    icon_key TEXT NOT NULL DEFAULT 'globe',
    sort_order INTEGER NOT NULL DEFAULT 100
  );

  CREATE TABLE IF NOT EXISTS media_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    filename TEXT NOT NULL UNIQUE,
    url TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    content_md TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Engineering',
    tags TEXT NOT NULL DEFAULT '[]',
    published INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 100,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export type ConfigKey = 'compliance' | 'portal' | 'profile';

export function getConfigValue<T>(key: ConfigKey): T | null {
  const row = db.prepare('SELECT value FROM site_config WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return null;
  return JSON.parse(row.value) as T;
}

export function setConfigValue<T>(key: ConfigKey, value: T): T {
  const serialized = JSON.stringify(value);
  db.prepare(
    `INSERT INTO site_config (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(key, serialized);
  return value;
}

export function hasAnyConfig(): boolean {
  const row = db.prepare('SELECT COUNT(*) AS count FROM site_config').get() as { count: number };
  return row.count > 0;
}

export function hasMetaFlag(key: string): boolean {
  const row = db.prepare('SELECT 1 AS found FROM site_config WHERE key = ?').get(key) as
    | { found: number }
    | undefined;
  return Boolean(row?.found);
}

export function setMetaFlag(key: string, value = 'true'): void {
  db.prepare(
    `INSERT INTO site_config (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(key, value);
}

interface RawProjectRow {
  id: number;
  slug: string;
  title: string;
  subdomain_url: string;
  subdomain_label: string;
  summary: string;
  description: string;
  cover_url: string;
  accent_color: string;
  category: string;
  tech_tags: string;
  status: ProjectItem['status'];
  show_on_portal: number;
  show_on_me: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function mapProjectRow(row: RawProjectRow): ProjectItem {
  let techTags: string[] = [];
  try {
    const parsed = JSON.parse(row.tech_tags);
    if (Array.isArray(parsed)) techTags = parsed.map(String);
  } catch {
    techTags = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subdomainUrl: row.subdomain_url,
    subdomainLabel: row.subdomain_label,
    summary: row.summary,
    description: row.description,
    coverUrl: row.cover_url,
    accentColor: row.accent_color,
    category: row.category,
    techTags,
    status: row.status,
    showOnPortal: Boolean(row.show_on_portal),
    showOnMe: Boolean(row.show_on_me),
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function listProjects(filter?: { portalOnly?: boolean; meOnly?: boolean }): ProjectItem[] {
  const conditions: string[] = [];
  if (filter?.portalOnly) conditions.push('show_on_portal = 1');
  if (filter?.meOnly) conditions.push('show_on_me = 1');
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM projects ${where} ORDER BY sort_order ASC, id ASC`)
    .all() as unknown as RawProjectRow[];
  return rows.map(mapProjectRow);
}

export function getProjectById(id: number): ProjectItem | null {
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as
    | RawProjectRow
    | undefined;
  return row ? mapProjectRow(row) : null;
}

export function createProject(input: ProjectInput): ProjectItem {
  const result = db
    .prepare(
      `INSERT INTO projects (
        slug, title, subdomain_url, subdomain_label, summary, description,
        cover_url, accent_color, category, tech_tags, status,
        show_on_portal, show_on_me, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.slug,
      input.title,
      input.subdomainUrl,
      input.subdomainLabel,
      input.summary,
      input.description,
      input.coverUrl,
      input.accentColor,
      input.category,
      JSON.stringify(input.techTags),
      input.status,
      input.showOnPortal ? 1 : 0,
      input.showOnMe ? 1 : 0,
      input.sortOrder
    );
  const created = getProjectById(Number(result.lastInsertRowid));
  if (!created) throw new Error('Failed to load newly created project');
  return created;
}

export function updateProject(id: number, input: ProjectInput): ProjectItem | null {
  const result = db
    .prepare(
      `UPDATE projects SET
        slug = ?, title = ?, subdomain_url = ?, subdomain_label = ?,
        summary = ?, description = ?, cover_url = ?, accent_color = ?,
        category = ?, tech_tags = ?, status = ?, show_on_portal = ?,
        show_on_me = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      input.slug,
      input.title,
      input.subdomainUrl,
      input.subdomainLabel,
      input.summary,
      input.description,
      input.coverUrl,
      input.accentColor,
      input.category,
      JSON.stringify(input.techTags),
      input.status,
      input.showOnPortal ? 1 : 0,
      input.showOnMe ? 1 : 0,
      input.sortOrder,
      id
    );
  if (result.changes === 0) return null;
  return getProjectById(id);
}

export function deleteProject(id: number): boolean {
  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  return Number(result.changes) > 0;
}

interface RawSkillRow {
  id: number;
  category: string;
  name: string;
  level: number;
  badge_text: string;
  sort_order: number;
}

function mapSkillRow(row: RawSkillRow): SkillItem {
  return {
    id: row.id,
    category: row.category,
    name: row.name,
    level: row.level,
    badgeText: row.badge_text,
    sortOrder: row.sort_order,
  };
}

export function listSkills(): SkillItem[] {
  const rows = db
    .prepare('SELECT * FROM skills ORDER BY sort_order ASC, id ASC')
    .all() as unknown as RawSkillRow[];
  return rows.map(mapSkillRow);
}

export function createSkill(input: SkillInput): SkillItem {
  const result = db
    .prepare(
      'INSERT INTO skills (category, name, level, badge_text, sort_order) VALUES (?, ?, ?, ?, ?)'
    )
    .run(input.category, input.name, input.level, input.badgeText, input.sortOrder);
  const row = db
    .prepare('SELECT * FROM skills WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawSkillRow;
  return mapSkillRow(row);
}

export function updateSkill(id: number, input: SkillInput): SkillItem | null {
  const result = db
    .prepare(
      'UPDATE skills SET category = ?, name = ?, level = ?, badge_text = ?, sort_order = ? WHERE id = ?'
    )
    .run(input.category, input.name, input.level, input.badgeText, input.sortOrder, id);
  if (result.changes === 0) return null;
  const row = db.prepare('SELECT * FROM skills WHERE id = ?').get(id) as unknown as RawSkillRow;
  return mapSkillRow(row);
}

export function deleteSkill(id: number): boolean {
  return Number(db.prepare('DELETE FROM skills WHERE id = ?').run(id).changes) > 0;
}

interface RawTimelineRow {
  id: number;
  period: string;
  title: string;
  subtitle: string;
  content: string;
  tag: TimelineItem['tag'];
  sort_order: number;
}

function mapTimelineRow(row: RawTimelineRow): TimelineItem {
  return {
    id: row.id,
    period: row.period,
    title: row.title,
    subtitle: row.subtitle,
    content: row.content,
    tag: row.tag,
    sortOrder: row.sort_order,
  };
}

export function listTimeline(): TimelineItem[] {
  const rows = db
    .prepare('SELECT * FROM timeline ORDER BY sort_order ASC, id ASC')
    .all() as unknown as RawTimelineRow[];
  return rows.map(mapTimelineRow);
}

export function createTimeline(input: TimelineInput): TimelineItem {
  const result = db
    .prepare(
      'INSERT INTO timeline (period, title, subtitle, content, tag, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(input.period, input.title, input.subtitle, input.content, input.tag, input.sortOrder);
  const row = db
    .prepare('SELECT * FROM timeline WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawTimelineRow;
  return mapTimelineRow(row);
}

export function updateTimeline(id: number, input: TimelineInput): TimelineItem | null {
  const result = db
    .prepare(
      'UPDATE timeline SET period = ?, title = ?, subtitle = ?, content = ?, tag = ?, sort_order = ? WHERE id = ?'
    )
    .run(input.period, input.title, input.subtitle, input.content, input.tag, input.sortOrder, id);
  if (result.changes === 0) return null;
  const row = db.prepare('SELECT * FROM timeline WHERE id = ?').get(id) as unknown as RawTimelineRow;
  return mapTimelineRow(row);
}

export function deleteTimeline(id: number): boolean {
  return Number(db.prepare('DELETE FROM timeline WHERE id = ?').run(id).changes) > 0;
}

interface RawSocialRow {
  id: number;
  platform: string;
  handle: string;
  url_or_value: string;
  action_type: SocialLinkItem['actionType'];
  icon_key: string;
  sort_order: number;
}

function mapSocialRow(row: RawSocialRow): SocialLinkItem {
  return {
    id: row.id,
    platform: row.platform,
    handle: row.handle,
    urlOrValue: row.url_or_value,
    actionType: row.action_type,
    iconKey: row.icon_key,
    sortOrder: row.sort_order,
  };
}

export function listSocials(): SocialLinkItem[] {
  const rows = db
    .prepare('SELECT * FROM social_links ORDER BY sort_order ASC, id ASC')
    .all() as unknown as RawSocialRow[];
  return rows.map(mapSocialRow);
}

export function createSocial(input: SocialLinkInput): SocialLinkItem {
  const result = db
    .prepare(
      'INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(
      input.platform,
      input.handle,
      input.urlOrValue,
      input.actionType,
      input.iconKey,
      input.sortOrder
    );
  const row = db
    .prepare('SELECT * FROM social_links WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawSocialRow;
  return mapSocialRow(row);
}

export function updateSocial(id: number, input: SocialLinkInput): SocialLinkItem | null {
  const result = db
    .prepare(
      'UPDATE social_links SET platform = ?, handle = ?, url_or_value = ?, action_type = ?, icon_key = ?, sort_order = ? WHERE id = ?'
    )
    .run(
      input.platform,
      input.handle,
      input.urlOrValue,
      input.actionType,
      input.iconKey,
      input.sortOrder,
      id
    );
  if (result.changes === 0) return null;
  const row = db
    .prepare('SELECT * FROM social_links WHERE id = ?')
    .get(id) as unknown as RawSocialRow;
  return mapSocialRow(row);
}

export function deleteSocial(id: number): boolean {
  return Number(db.prepare('DELETE FROM social_links WHERE id = ?').run(id).changes) > 0;
}

interface RawMediaRow {
  id: number;
  filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

export function listMediaAssets(): MediaAssetItem[] {
  const rows = db
    .prepare('SELECT * FROM media_assets ORDER BY id DESC')
    .all() as unknown as RawMediaRow[];
  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    url: row.url,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  }));
}

export function recordMediaAsset(
  filename: string,
  url: string,
  mimeType: string,
  sizeBytes: number
): MediaAssetItem {
  const result = db
    .prepare(
      'INSERT INTO media_assets (filename, url, mime_type, size_bytes) VALUES (?, ?, ?, ?)'
    )
    .run(filename, url, mimeType, sizeBytes);
  const row = db
    .prepare('SELECT * FROM media_assets WHERE id = ?')
    .get(Number(result.lastInsertRowid)) as unknown as RawMediaRow;
  return {
    id: row.id,
    filename: row.filename,
    url: row.url,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

export function deleteMediaAssetByFilename(filename: string): boolean {
  return Number(db.prepare('DELETE FROM media_assets WHERE filename = ?').run(filename).changes) > 0;
}

interface RawNoteRow {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content_md: string;
  category: string;
  tags: string;
  published: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

function estimateReadingMinutes(contentMd: string): number {
  return Math.max(1, Math.ceil(contentMd.trim().length / 420));
}

function mapNoteRow(row: RawNoteRow): NoteItem {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags);
    if (Array.isArray(parsed)) tags = parsed.map(String);
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    contentMd: row.content_md,
    category: row.category,
    tags,
    published: Boolean(row.published),
    sortOrder: row.sort_order,
    readingMinutes: estimateReadingMinutes(row.content_md),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function hasAnyNotes(): boolean {
  const row = db.prepare('SELECT COUNT(*) AS count FROM notes').get() as { count: number };
  return row.count > 0;
}

export function listNotes(filter?: { publishedOnly?: boolean }): NoteItem[] {
  const where = filter?.publishedOnly ? 'WHERE published = 1' : '';
  const rows = db
    .prepare(`SELECT * FROM notes ${where} ORDER BY sort_order ASC, id DESC`)
    .all() as unknown as RawNoteRow[];
  return rows.map(mapNoteRow);
}

export function getNoteById(id: number): NoteItem | null {
  const row = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as RawNoteRow | undefined;
  return row ? mapNoteRow(row) : null;
}

export function getNoteBySlug(slug: string, filter?: { publishedOnly?: boolean }): NoteItem | null {
  const query = filter?.publishedOnly
    ? 'SELECT * FROM notes WHERE slug = ? AND published = 1'
    : 'SELECT * FROM notes WHERE slug = ?';
  const row = db.prepare(query).get(slug) as RawNoteRow | undefined;
  return row ? mapNoteRow(row) : null;
}

export function createNote(input: NoteInput): NoteItem {
  const result = db
    .prepare(
      `INSERT INTO notes (
        slug, title, summary, content_md, category, tags, published, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.slug,
      input.title,
      input.summary,
      input.contentMd,
      input.category,
      JSON.stringify(input.tags),
      input.published ? 1 : 0,
      input.sortOrder
    );
  const created = getNoteById(Number(result.lastInsertRowid));
  if (!created) throw new Error('Failed to load newly created note');
  return created;
}

export function updateNote(id: number, input: NoteInput): NoteItem | null {
  const result = db
    .prepare(
      `UPDATE notes SET
        slug = ?, title = ?, summary = ?, content_md = ?, category = ?,
        tags = ?, published = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .run(
      input.slug,
      input.title,
      input.summary,
      input.contentMd,
      input.category,
      JSON.stringify(input.tags),
      input.published ? 1 : 0,
      input.sortOrder,
      id
    );
  if (result.changes === 0) return null;
  return getNoteById(id);
}

export function deleteNote(id: number): boolean {
  return Number(db.prepare('DELETE FROM notes WHERE id = ?').run(id).changes) > 0;
}

export function getComplianceConfig(): SiteComplianceConfig {
  const value = getConfigValue<SiteComplianceConfig>('compliance');
  if (!value) throw new Error('Missing compliance configuration');
  return value;
}

export function getPortalConfig(): PortalConfig {
  const value = getConfigValue<PortalConfig>('portal');
  if (!value) throw new Error('Missing portal configuration');
  return value;
}

export function getProfileConfig(): ProfileConfig {
  const value = getConfigValue<ProfileConfig>('profile');
  if (!value) throw new Error('Missing profile configuration');
  return value;
}

export async function createSnapshotBuffer(): Promise<Buffer> {
  const tmpBackupPath = path.join(config.dataDir, `backup-${Date.now()}-${Math.random().toString(36).slice(2)}.db`);
  try {
    await backup(db, tmpBackupPath);
    return await fs.promises.readFile(tmpBackupPath);
  } finally {
    await fs.promises.unlink(tmpBackupPath).catch(() => undefined);
  }
}
