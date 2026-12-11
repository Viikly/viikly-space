import {
  DEFAULT_MASCOT_DIALOGUES,
  ProfileConfigSchema,
  SiteComplianceConfigSchema,
  type BackupPayload,
  type MediaAssetItem,
  type NoteInput,
  type NoteItem,
  type PortalConfig,
  type ProfileConfig,
  type ProjectInput,
  type ProjectItem,
  type SiteComplianceConfig,
  type SkillInput,
  type SkillItem,
  type SocialLinkInput,
  type SocialLinkItem,
  type TimelineInput,
  type TimelineItem,
} from '@viikly/shared';
import { rebuildNoteLinks, removeNoteLinks, syncNoteGraph, toGrowthStage } from './notenet.js';

export type ConfigKey = 'compliance' | 'portal' | 'profile' | 'now' | 'github_activity' | 'github_sync' | 'weather_config' | 'weather_now' | 'weather_sync' | 'companion_script' | 'soundscape';

const FALLBACK_COMPLIANCE: SiteComplianceConfig = {
  siteName: 'Viikly Space',
  icpNumber: '',
  icpUrl: '',
  psbNumber: '',
  psbCode: '',
  showPsb: false,
  copyrightOwner: 'Viikly',
  siteLaunchDate: '2026-11-26',
  openSourceUrl: 'https://github.com/Viikly/viikly-space',
  showOpenSourceLinks: false,
};

const FALLBACK_PORTAL: PortalConfig = {
  eyebrow: 'VIIKLY // CLEAR SKY GATEWAY',
  headline: 'Viikly Space',
  subheadline: '晴空与水波之下，收容关于设计、全栈工程与独立实验的子域名航线。',
  ambientNote: '每一枚子域名，都是一座在白昼光影里独立运转的小型观测站。',
  coordLabel: 'DOMAIN INDEX · VIIKLY.COM',
};

const FALLBACK_PROFILE: ProfileConfig = {
  name: 'Viikly',
  handle: '@viikly',
  codeId: 'OP-VIIKLY // 01',
  roles: ['SE Student', 'Web & AI Tinkerer', 'Anime Lover'],
  bio: '软件工程在读，喜欢写代码、看番，也爱折腾各种奇怪又好玩的小项目。平时在 Web 全栈、AI 应用和环境排坑之间反复横跳，偶尔把灵光一现的想法做成能直接点开的独立站点。',
  avatarUrl: '',
  mascotEnabled: true,
  mascotName: 'Observatory Guide',
  mascotImageUrl: '',
  statusText: '刚刚迁移至 Cloudflare 边缘架构，继续折腾有趣的小项目',
  statusState: 'ONLINE',
  location: 'Solar System · UTC+1 / UTC+8',
  motto: 'Coding, anime, and building random little things.',
  dialogues: DEFAULT_MASCOT_DIALOGUES,
};

export async function getConfigValue<T>(db: D1Database, key: ConfigKey): Promise<T | null> {
  const row = await db
    .prepare('SELECT value FROM site_config WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  if (!row) return null;
  return JSON.parse(row.value) as T;
}

export async function setConfigValue<T>(db: D1Database, key: ConfigKey, value: T): Promise<T> {
  const serialized = JSON.stringify(value);
  await db
    .prepare(
      `INSERT INTO site_config (key, value, updated_at)
       VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    )
    .bind(key, serialized)
    .run();
  return value;
}

export async function getComplianceConfig(db: D1Database): Promise<SiteComplianceConfig> {
  const raw = await getConfigValue<Partial<SiteComplianceConfig>>(db, 'compliance');
  if (!raw) return FALLBACK_COMPLIANCE;
  const merged = { ...FALLBACK_COMPLIANCE, ...raw };
  const parsed = SiteComplianceConfigSchema.safeParse(merged);
  return parsed.success ? parsed.data : merged;
}

export async function getPortalConfig(db: D1Database): Promise<PortalConfig> {
  return (await getConfigValue<PortalConfig>(db, 'portal')) ?? FALLBACK_PORTAL;
}

export async function getProfileConfig(db: D1Database): Promise<ProfileConfig> {
  const raw = await getConfigValue<Partial<ProfileConfig>>(db, 'profile');
  if (!raw) return FALLBACK_PROFILE;
  const merged = {
    ...FALLBACK_PROFILE,
    ...raw,
  };
  const parsed = ProfileConfigSchema.safeParse(merged);
  return parsed.success ? parsed.data : merged;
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

export async function listProjects(
  db: D1Database,
  filter?: { portalOnly?: boolean; meOnly?: boolean }
): Promise<ProjectItem[]> {
  const conditions: string[] = [];
  if (filter?.portalOnly) conditions.push('show_on_portal = 1');
  if (filter?.meOnly) conditions.push('show_on_me = 1');
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await db
    .prepare(`SELECT * FROM projects ${where} ORDER BY sort_order ASC, id ASC`)
    .all<RawProjectRow>();
  return (result.results ?? []).map(mapProjectRow);
}

export async function getProjectById(db: D1Database, id: number): Promise<ProjectItem | null> {
  const row = await db.prepare('SELECT * FROM projects WHERE id = ?').bind(id).first<RawProjectRow>();
  return row ? mapProjectRow(row) : null;
}

export async function createProject(db: D1Database, input: ProjectInput): Promise<ProjectItem> {
  const result = await db
    .prepare(
      `INSERT INTO projects (
        slug, title, subdomain_url, subdomain_label, summary, description,
        cover_url, accent_color, category, tech_tags, status,
        show_on_portal, show_on_me, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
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
    )
    .run();
  const created = await getProjectById(db, Number(result.meta.last_row_id));
  if (!created) throw new Error('Failed to load newly created project');
  return created;
}

export async function updateProject(
  db: D1Database,
  id: number,
  input: ProjectInput
): Promise<ProjectItem | null> {
  const result = await db
    .prepare(
      `UPDATE projects SET
        slug = ?, title = ?, subdomain_url = ?, subdomain_label = ?,
        summary = ?, description = ?, cover_url = ?, accent_color = ?,
        category = ?, tech_tags = ?, status = ?, show_on_portal = ?,
        show_on_me = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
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
    )
    .run();
  if ((result.meta.changes ?? 0) === 0) return null;
  return getProjectById(db, id);
}

export async function deleteProject(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM projects WHERE id = ?').bind(id).run();
  return (result.meta.changes ?? 0) > 0;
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

export async function listSkills(db: D1Database): Promise<SkillItem[]> {
  const result = await db
    .prepare('SELECT * FROM skills ORDER BY sort_order ASC, id ASC')
    .all<RawSkillRow>();
  return (result.results ?? []).map(mapSkillRow);
}

export async function createSkill(db: D1Database, input: SkillInput): Promise<SkillItem> {
  const result = await db
    .prepare('INSERT INTO skills (category, name, level, badge_text, sort_order) VALUES (?, ?, ?, ?, ?)')
    .bind(input.category, input.name, input.level, input.badgeText, input.sortOrder)
    .run();
  const row = await db
    .prepare('SELECT * FROM skills WHERE id = ?')
    .bind(Number(result.meta.last_row_id))
    .first<RawSkillRow>();
  if (!row) throw new Error('Failed to load newly created skill');
  return mapSkillRow(row);
}

export async function updateSkill(
  db: D1Database,
  id: number,
  input: SkillInput
): Promise<SkillItem | null> {
  const result = await db
    .prepare('UPDATE skills SET category = ?, name = ?, level = ?, badge_text = ?, sort_order = ? WHERE id = ?')
    .bind(input.category, input.name, input.level, input.badgeText, input.sortOrder, id)
    .run();
  if ((result.meta.changes ?? 0) === 0) return null;
  const row = await db.prepare('SELECT * FROM skills WHERE id = ?').bind(id).first<RawSkillRow>();
  return row ? mapSkillRow(row) : null;
}

export async function deleteSkill(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM skills WHERE id = ?').bind(id).run();
  return (result.meta.changes ?? 0) > 0;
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

export async function listTimeline(db: D1Database): Promise<TimelineItem[]> {
  const result = await db
    .prepare('SELECT * FROM timeline ORDER BY sort_order ASC, id ASC')
    .all<RawTimelineRow>();
  return (result.results ?? []).map(mapTimelineRow);
}

export async function createTimeline(db: D1Database, input: TimelineInput): Promise<TimelineItem> {
  const result = await db
    .prepare('INSERT INTO timeline (period, title, subtitle, content, tag, sort_order) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(input.period, input.title, input.subtitle, input.content, input.tag, input.sortOrder)
    .run();
  const row = await db
    .prepare('SELECT * FROM timeline WHERE id = ?')
    .bind(Number(result.meta.last_row_id))
    .first<RawTimelineRow>();
  if (!row) throw new Error('Failed to load newly created timeline item');
  return mapTimelineRow(row);
}

export async function updateTimeline(
  db: D1Database,
  id: number,
  input: TimelineInput
): Promise<TimelineItem | null> {
  const result = await db
    .prepare(
      'UPDATE timeline SET period = ?, title = ?, subtitle = ?, content = ?, tag = ?, sort_order = ? WHERE id = ?'
    )
    .bind(input.period, input.title, input.subtitle, input.content, input.tag, input.sortOrder, id)
    .run();
  if ((result.meta.changes ?? 0) === 0) return null;
  const row = await db.prepare('SELECT * FROM timeline WHERE id = ?').bind(id).first<RawTimelineRow>();
  return row ? mapTimelineRow(row) : null;
}

export async function deleteTimeline(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM timeline WHERE id = ?').bind(id).run();
  return (result.meta.changes ?? 0) > 0;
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

export async function listSocials(db: D1Database): Promise<SocialLinkItem[]> {
  const result = await db
    .prepare('SELECT * FROM social_links ORDER BY sort_order ASC, id ASC')
    .all<RawSocialRow>();
  return (result.results ?? []).map(mapSocialRow);
}

export async function createSocial(db: D1Database, input: SocialLinkInput): Promise<SocialLinkItem> {
  const result = await db
    .prepare(
      'INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .bind(input.platform, input.handle, input.urlOrValue, input.actionType, input.iconKey, input.sortOrder)
    .run();
  const row = await db
    .prepare('SELECT * FROM social_links WHERE id = ?')
    .bind(Number(result.meta.last_row_id))
    .first<RawSocialRow>();
  if (!row) throw new Error('Failed to load newly created social link');
  return mapSocialRow(row);
}

export async function updateSocial(
  db: D1Database,
  id: number,
  input: SocialLinkInput
): Promise<SocialLinkItem | null> {
  const result = await db
    .prepare(
      'UPDATE social_links SET platform = ?, handle = ?, url_or_value = ?, action_type = ?, icon_key = ?, sort_order = ? WHERE id = ?'
    )
    .bind(input.platform, input.handle, input.urlOrValue, input.actionType, input.iconKey, input.sortOrder, id)
    .run();
  if ((result.meta.changes ?? 0) === 0) return null;
  const row = await db.prepare('SELECT * FROM social_links WHERE id = ?').bind(id).first<RawSocialRow>();
  return row ? mapSocialRow(row) : null;
}

export async function deleteSocial(db: D1Database, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM social_links WHERE id = ?').bind(id).run();
  return (result.meta.changes ?? 0) > 0;
}

interface RawMediaRow {
  id: number;
  filename: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}

function mapMediaRow(row: RawMediaRow): MediaAssetItem {
  return {
    id: row.id,
    filename: row.filename,
    url: row.url,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    createdAt: row.created_at,
  };
}

export async function listMediaAssets(db: D1Database): Promise<MediaAssetItem[]> {
  const result = await db.prepare('SELECT * FROM media_assets ORDER BY id DESC').all<RawMediaRow>();
  return (result.results ?? []).map(mapMediaRow);
}

export async function recordMediaAsset(
  db: D1Database,
  filename: string,
  url: string,
  mimeType: string,
  sizeBytes: number
): Promise<MediaAssetItem> {
  const result = await db
    .prepare('INSERT INTO media_assets (filename, url, mime_type, size_bytes) VALUES (?, ?, ?, ?)')
    .bind(filename, url, mimeType, sizeBytes)
    .run();
  const row = await db
    .prepare('SELECT * FROM media_assets WHERE id = ?')
    .bind(Number(result.meta.last_row_id))
    .first<RawMediaRow>();
  if (!row) throw new Error('Failed to load recorded media asset');
  return mapMediaRow(row);
}

export async function deleteMediaAssetByFilename(db: D1Database, filename: string): Promise<boolean> {
  const result = await db
    .prepare('DELETE FROM media_assets WHERE filename = ?')
    .bind(filename)
    .run();
  return (result.meta.changes ?? 0) > 0;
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
  /** Absent until migration 0005 */
  growth_stage?: string;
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
    growthStage: toGrowthStage(row.growth_stage),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listNotes(
  db: D1Database,
  filter?: { publishedOnly?: boolean }
): Promise<NoteItem[]> {
  const where = filter?.publishedOnly ? 'WHERE published = 1' : '';
  const result = await db
    .prepare(`SELECT * FROM notes ${where} ORDER BY sort_order ASC, id DESC`)
    .all<RawNoteRow>();
  return (result.results ?? []).map(mapNoteRow);
}

export async function getNoteById(db: D1Database, id: number): Promise<NoteItem | null> {
  const row = await db.prepare('SELECT * FROM notes WHERE id = ?').bind(id).first<RawNoteRow>();
  return row ? mapNoteRow(row) : null;
}

export async function getNoteBySlug(
  db: D1Database,
  slug: string,
  filter?: { publishedOnly?: boolean }
): Promise<NoteItem | null> {
  const query = filter?.publishedOnly
    ? 'SELECT * FROM notes WHERE slug = ? AND published = 1'
    : 'SELECT * FROM notes WHERE slug = ?';
  const row = await db.prepare(query).bind(slug).first<RawNoteRow>();
  return row ? mapNoteRow(row) : null;
}

export async function createNote(db: D1Database, input: NoteInput): Promise<NoteItem> {
  const result = await db
    .prepare(
      `INSERT INTO notes (
        slug, title, summary, content_md, category, tags, published, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      input.slug,
      input.title,
      input.summary,
      input.contentMd,
      input.category,
      JSON.stringify(input.tags),
      input.published ? 1 : 0,
      input.sortOrder
    )
    .run();
  await syncNoteGraph(db, { ...input, growthStage: input.growthStage ?? 'evergreen' });
  const created = await getNoteById(db, Number(result.meta.last_row_id));
  if (!created) throw new Error('Failed to load newly created note');
  return created;
}

export async function updateNote(
  db: D1Database,
  id: number,
  input: NoteInput
): Promise<NoteItem | null> {
  const previous = await db.prepare('SELECT slug FROM notes WHERE id = ?').bind(id).first<{ slug: string }>();
  if (!previous) return null;
  const result = await db
    .prepare(
      `UPDATE notes SET
        slug = ?, title = ?, summary = ?, content_md = ?, category = ?,
        tags = ?, published = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`
    )
    .bind(
      input.slug,
      input.title,
      input.summary,
      input.contentMd,
      input.category,
      JSON.stringify(input.tags),
      input.published ? 1 : 0,
      input.sortOrder,
      id
    )
    .run();
  if ((result.meta.changes ?? 0) === 0) return null;
  // growthStage omitted → keep the stored stage
  await syncNoteGraph(db, input, previous.slug);
  return getNoteById(db, id);
}

export async function deleteNote(db: D1Database, id: number): Promise<boolean> {
  const row = await db.prepare('SELECT slug FROM notes WHERE id = ?').bind(id).first<{ slug: string }>();
  const result = await db.prepare('DELETE FROM notes WHERE id = ?').bind(id).run();
  const deleted = (result.meta.changes ?? 0) > 0;
  // Incoming [[links]] stay: they light up again if a note with that slug returns
  if (deleted && row) await removeNoteLinks(db, row.slug);
  return deleted;
}

export async function exportFullBackup(db: D1Database): Promise<BackupPayload> {
  const [compliance, portal, profile, projects, notes, skills, timeline, socials, media] =
    await Promise.all([
      getComplianceConfig(db),
      getPortalConfig(db),
      getProfileConfig(db),
      listProjects(db),
      listNotes(db),
      listSkills(db),
      listTimeline(db),
      listSocials(db),
      listMediaAssets(db),
    ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    compliance,
    portal,
    profile,
    projects: projects.map(({ id: _id, createdAt: _c, updatedAt: _u, ...rest }) => rest),
    notes: notes.map(
      ({ id: _id, readingMinutes: _rm, createdAt: _c, updatedAt: _u, ...rest }) => rest
    ),
    skills: skills.map(({ id: _id, ...rest }) => rest),
    timeline: timeline.map(({ id: _id, ...rest }) => rest),
    socials: socials.map(({ id: _id, ...rest }) => rest),
    media: media.map(({ id: _id, ...rest }) => rest),
  };
}

/**
 * Atomically replaces all D1 tables from a validated JSON backup via D1 batch transaction.
 */
export async function restoreFullBackup(db: D1Database, payload: BackupPayload): Promise<void> {
  const statements: D1PreparedStatement[] = [
    db.prepare('DELETE FROM projects'),
    db.prepare('DELETE FROM notes'),
    db.prepare('DELETE FROM skills'),
    db.prepare('DELETE FROM timeline'),
    db.prepare('DELETE FROM social_links'),
    db.prepare('DELETE FROM media_assets'),
    db
      .prepare(
        `INSERT INTO site_config (key, value, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind('compliance', JSON.stringify(payload.compliance)),
    db
      .prepare(
        `INSERT INTO site_config (key, value, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind('portal', JSON.stringify(payload.portal)),
    db
      .prepare(
        `INSERT INTO site_config (key, value, updated_at)
         VALUES (?, ?, datetime('now'))
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
      )
      .bind('profile', JSON.stringify(payload.profile)),
  ];

  for (const p of payload.projects) {
    statements.push(
      db
        .prepare(
          `INSERT INTO projects (
            slug, title, subdomain_url, subdomain_label, summary, description,
            cover_url, accent_color, category, tech_tags, status,
            show_on_portal, show_on_me, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          p.slug,
          p.title,
          p.subdomainUrl,
          p.subdomainLabel,
          p.summary,
          p.description,
          p.coverUrl,
          p.accentColor,
          p.category,
          JSON.stringify(p.techTags),
          p.status,
          p.showOnPortal ? 1 : 0,
          p.showOnMe ? 1 : 0,
          p.sortOrder
        )
    );
  }

  for (const n of payload.notes) {
    statements.push(
      db
        .prepare(
          `INSERT INTO notes (
            slug, title, summary, content_md, category, tags, published, sort_order
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          n.slug,
          n.title,
          n.summary,
          n.contentMd,
          n.category,
          JSON.stringify(n.tags),
          n.published ? 1 : 0,
          n.sortOrder
        )
    );
  }

  for (const s of payload.skills) {
    statements.push(
      db
        .prepare('INSERT INTO skills (category, name, level, badge_text, sort_order) VALUES (?, ?, ?, ?, ?)')
        .bind(s.category, s.name, s.level, s.badgeText, s.sortOrder)
    );
  }

  for (const t of payload.timeline) {
    statements.push(
      db
        .prepare(
          'INSERT INTO timeline (period, title, subtitle, content, tag, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(t.period, t.title, t.subtitle, t.content, t.tag, t.sortOrder)
    );
  }

  for (const link of payload.socials) {
    statements.push(
      db
        .prepare(
          'INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .bind(
          link.platform,
          link.handle,
          link.urlOrValue,
          link.actionType,
          link.iconKey,
          link.sortOrder
        )
    );
  }

  for (const m of payload.media) {
    statements.push(
      db
        .prepare(
          `INSERT INTO media_assets (filename, url, mime_type, size_bytes, created_at)
           VALUES (?, ?, ?, ?, COALESCE(NULLIF(?, ''), datetime('now')))`
        )
        .bind(m.filename, m.url, m.mimeType, m.sizeBytes, m.createdAt)
    );
  }

  await db.batch(statements);

  // #40: growth stages + wiki-link index are restored outside the core batch so a backup
  // still restores before migration 0005 is applied.
  const staged = payload.notes.filter((n) => n.growthStage && n.growthStage !== 'evergreen');
  try {
    if (staged.length) {
      await db.batch(
        staged.map((n) => db.prepare('UPDATE notes SET growth_stage = ? WHERE slug = ?').bind(n.growthStage, n.slug))
      );
    }
    await rebuildNoteLinks(db);
  } catch (err) {
    if (!(err instanceof Error && /no such (table|column)/i.test(err.message))) throw err;
  }
}
