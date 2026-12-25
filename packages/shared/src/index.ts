import { z } from 'zod';

const isHttpOrHttpsUrl = (raw: string): boolean => {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const httpUrlSchema = z
  .string()
  .trim()
  .url()
  .refine(isHttpOrHttpsUrl, 'URL must use http:// or https:// protocol');

export const optionalImageUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine((val) => {
    if (!val) return true;
    if (val.startsWith('/uploads/') || val.startsWith('/images/')) return !val.includes('..');
    return isHttpOrHttpsUrl(val);
  }, 'Image URL must be empty, /uploads/..., /images/..., or an http(s):// URL')
  .default('');

// ==========================================
// 1. Site Compliance & Portal & Profile
// ==========================================

export const SiteComplianceConfigSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  icpNumber: z.string().trim().max(60).default(''),
  icpUrl: z
    .string()
    .trim()
    .max(240)
    .refine((val) => !val || isHttpOrHttpsUrl(val), 'URL must use http:// or https:// protocol')
    .default(''),
  psbNumber: z.string().trim().max(80).default(''),
  psbCode: z.string().trim().max(40).default(''),
  showPsb: z.boolean().default(false),
  copyrightOwner: z.string().trim().min(1).max(60),
  siteLaunchDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format must be YYYY-MM-DD'),
  openSourceUrl: z
    .string()
    .trim()
    .max(240)
    .refine((val) => !val || isHttpOrHttpsUrl(val), 'URL must use http:// or https:// protocol')
    .default('https://github.com/Viikly/viikly-space'),
  showOpenSourceLinks: z.boolean().default(false),
});
export type SiteComplianceConfig = z.infer<typeof SiteComplianceConfigSchema>;

export const PortalConfigSchema = z.object({
  eyebrow: z.string().trim().min(1).max(80),
  headline: z.string().trim().min(1).max(80),
  subheadline: z.string().trim().min(1).max(200),
  ambientNote: z.string().trim().max(240).default(''),
  coordLabel: z.string().trim().max(80).default(''),
});
export type PortalConfig = z.infer<typeof PortalConfigSchema>;

export const ProfileStatusStateSchema = z.enum(['ONLINE', 'BUILDING', 'AWAY']);
export type ProfileStatusState = z.infer<typeof ProfileStatusStateSchema>;

export const DEFAULT_MASCOT_DIALOGUES: string[] = [
  '晴空与风速正常，今天也适合安静写点有趣的代码 ✦',
  '欢迎来到这座白昼数字观测站！试试按 Ctrl+K 检索全站内容吧。',
  '在管理后台可以随时上传自定义立绘、修改名称与互动台词哦～',
  '每一枚子域名，都是正在运转的小型数字实验。',
  '偶尔也要抬头看看窗外的云，休息片刻再继续前行 ✦',
];

/** @deprecated Kept as an alias for backwards compatibility; prefer DEFAULT_MASCOT_DIALOGUES. */
export const DEFAULT_YUI_DIALOGUES: string[] = DEFAULT_MASCOT_DIALOGUES;

export const ProfileConfigSchema = z.object({
  name: z.string().trim().min(1).max(60),
  handle: z.string().trim().min(1).max(40),
  codeId: z.string().trim().min(1).max(40),
  roles: z.array(z.string().trim().min(1).max(40)).max(8),
  bio: z.string().trim().min(1).max(600),
  avatarUrl: optionalImageUrlSchema,
  mascotEnabled: z.boolean().default(true),
  mascotName: z.string().trim().max(40).default('Observatory Guide'),
  mascotImageUrl: optionalImageUrlSchema,
  statusText: z.string().trim().max(140).default(''),
  statusState: ProfileStatusStateSchema.default('ONLINE'),
  location: z.string().trim().max(80).default(''),
  motto: z.string().trim().max(160).default(''),
  dialogues: z
    .array(z.string().trim().min(1).max(120))
    .max(20)
    .default(DEFAULT_MASCOT_DIALOGUES),
});
export type ProfileConfig = z.infer<typeof ProfileConfigSchema>;

// ==========================================
// 2. Projects
// ==========================================

export const ProjectStatusSchema = z.enum(['LIVE', 'DEV', 'ARCHIVED']);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const ProjectInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  title: z.string().trim().min(1).max(80),
  subdomainUrl: httpUrlSchema,
  subdomainLabel: z.string().trim().min(1).max(80),
  summary: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).default(''),
  coverUrl: optionalImageUrlSchema,
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Accent color must be a 6-digit hex color')
    .default('#0EA5E9'),
  category: z.string().trim().min(1).max(40),
  techTags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  status: ProjectStatusSchema.default('LIVE'),
  showOnPortal: z.boolean().default(false),
  showOnMe: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(100),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;

export interface ProjectItem extends ProjectInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}

// ==========================================
// 3. Skills
// ==========================================

export const SkillInputSchema = z.object({
  category: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(50),
  level: z.number().int().min(1).max(5),
  badgeText: z.string().trim().max(30).default(''),
  sortOrder: z.number().int().min(0).max(9999).default(100),
});
export type SkillInput = z.infer<typeof SkillInputSchema>;

export interface SkillItem extends SkillInput {
  id: number;
}

// ==========================================
// 4. Timeline
// ==========================================

export const TimelineTagSchema = z.enum(['EDU', 'WORK', 'MILESTONE']);
export type TimelineTag = z.infer<typeof TimelineTagSchema>;

export const TimelineInputSchema = z.object({
  period: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(100).default(''),
  content: z.string().trim().max(500).default(''),
  tag: TimelineTagSchema.default('MILESTONE'),
  sortOrder: z.number().int().min(0).max(9999).default(100),
});
export type TimelineInput = z.infer<typeof TimelineInputSchema>;

export interface TimelineItem extends TimelineInput {
  id: number;
}

// ==========================================
// 5. Social Links
// ==========================================

export const SocialActionTypeSchema = z.enum(['LINK', 'COPY']);
export type SocialActionType = z.infer<typeof SocialActionTypeSchema>;

export const SocialLinkInputSchema = z
  .object({
    platform: z.string().trim().min(1).max(40),
    handle: z.string().trim().min(1).max(80),
    urlOrValue: z.string().trim().min(1).max(240),
    actionType: SocialActionTypeSchema.default('LINK'),
    iconKey: z.string().trim().min(1).max(30).default('globe'),
    sortOrder: z.number().int().min(0).max(9999).default(100),
  })
  .superRefine((data, ctx) => {
    if (data.actionType === 'LINK' && !isHttpOrHttpsUrl(data.urlOrValue)) {
      ctx.addIssue({
        code: 'custom',
        path: ['urlOrValue'],
        message: 'LINK urlOrValue must use http:// or https:// protocol',
      });
    }
  });
export type SocialLinkInput = z.infer<typeof SocialLinkInputSchema>;

export interface SocialLinkItem extends SocialLinkInput {
  id: number;
}

// ==========================================
// 6. Live Subdomain Probe & Study Notes Summary
// ==========================================

export const ProbeStateSchema = z.enum(['ONLINE', 'DEGRADED', 'DEV', 'OFFLINE']);
export type ProbeState = z.infer<typeof ProbeStateSchema>;

export interface SubdomainProbeItem {
  projectId: number;
  slug: string;
  subdomainLabel: string;
  url: string;
  state: ProbeState;
  statusCode: number | null;
  latencyMs: number | null;
  checkedAt: string;
}

export interface ProbeResponsePayload {
  items: SubdomainProbeItem[];
  cached: boolean;
  ttlSeconds: number;
}

export interface NoteSummaryItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  tags: string[];
  excerpt: string;
  readingMinutes: number;
  publishedAt: string;
}

/** Paths under /notes/ that are pages, not notes. */
export const RESERVED_NOTE_SLUGS: readonly string[] = ['map'];

export const NoteInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens')
    // `/notes/map` is the note network page (#40)
    .refine((slug) => !RESERVED_NOTE_SLUGS.includes(slug), 'This slug is reserved'),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(300),
  contentMd: z.string().trim().min(1).max(50000),
  category: z.string().trim().min(1).max(40).default('Engineering'),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  published: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(100),
  /**
   * #40 digital-garden maturity. Optional so older editors and backups that omit it keep the
   * stored value on update (new notes default to `evergreen`). The server always returns it.
   */
  growthStage: z.enum(['seedling', 'budding', 'evergreen']).optional(),
});
export type NoteInput = z.infer<typeof NoteInputSchema>;
export const NOTE_GROWTH_STAGES = ['seedling', 'budding', 'evergreen'] as const;
export type NoteGrowthStage = (typeof NOTE_GROWTH_STAGES)[number];

export interface NoteItem extends NoteInput {
  id: number;
  readingMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface SpotlightPublicPayload {
  projects: ProjectItem[];
  notes: NoteSummaryItem[];
  socials: SocialLinkItem[];
}

// ==========================================
// 7. Media Assets & Composite Payloads
// ==========================================

export interface MediaAssetItem {
  id: number;
  filename: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface MediaReconcilePayload {
  totalInDb: number;
  totalInR2: number;
  orphanedInR2: string[];
  missingInR2: string[];
}

export const BackupMediaEntrySchema = z.object({
  filename: z.string().trim().min(1).max(240),
  url: optionalImageUrlSchema.refine((val) => val.length > 0, 'Media URL must not be empty'),
  mimeType: z.string().trim().min(1).max(80),
  // 20 MB: audio uploads (#91) go up to 15 MB
  sizeBytes: z.number().int().min(1).max(20 * 1024 * 1024),
  createdAt: z.string().trim().max(64).default(''),
});

export const BackupPayloadSchema = z.object({
  version: z.number().int().min(1).default(1),
  exportedAt: z.string().trim().max(64).optional(),
  compliance: SiteComplianceConfigSchema,
  portal: PortalConfigSchema,
  profile: ProfileConfigSchema,
  projects: z.array(ProjectInputSchema).max(200),
  notes: z.array(NoteInputSchema).max(500),
  skills: z.array(SkillInputSchema).max(200),
  timeline: z.array(TimelineInputSchema).max(200),
  socials: z.array(SocialLinkInputSchema).max(100),
  media: z.array(BackupMediaEntrySchema).max(2000).default([]),
});
export type BackupPayload = z.infer<typeof BackupPayloadSchema>;

export interface PortalPublicPayload {
  compliance: SiteComplianceConfig;
  portal: PortalConfig;
  projects: ProjectItem[];
}

export interface MePublicPayload {
  compliance: SiteComplianceConfig;
  profile: ProfileConfig;
  projects: ProjectItem[];
  notes: NoteItem[];
  skills: SkillItem[];
  timeline: TimelineItem[];
  socials: SocialLinkItem[];
}

export interface AdminSnapshotPayload {
  compliance: SiteComplianceConfig;
  portal: PortalConfig;
  profile: ProfileConfig;
  projects: ProjectItem[];
  notes: NoteItem[];
  skills: SkillItem[];
  timeline: TimelineItem[];
  socials: SocialLinkItem[];
  media: MediaAssetItem[];
}

// ==========================================
// Turnstile human verification (Phase 2 shared contract)
// ==========================================

/** Request header carrying the Turnstile widget token to protected endpoints. */
export const TURNSTILE_TOKEN_HEADER = 'CF-Turnstile-Response';

/** Turnstile tokens are at most 2048 characters (Cloudflare siteverify docs). */
export const TurnstileTokenSchema = z.string().trim().min(1).max(2048);

export const TurnstilePublicConfigSchema = z.object({
  enabled: z.boolean(),
  siteKey: z.string(),
});
export type TurnstilePublicConfig = z.infer<typeof TurnstilePublicConfigSchema>;

export const TURNSTILE_ERROR_CODES = [
  'TURNSTILE_MISSING_TOKEN',
  'TURNSTILE_INVALID_TOKEN',
  'TURNSTILE_HOSTNAME_MISMATCH',
  'TURNSTILE_ACTION_MISMATCH',
  'TURNSTILE_UNAVAILABLE',
] as const;
export type TurnstileErrorCode = (typeof TURNSTILE_ERROR_CODES)[number];

export interface TurnstileErrorPayload {
  error: string;
  code: TurnstileErrorCode;
}

// ==========================================
// Field Notes engagement (Phase 1, #3)
// ==========================================

export const NOTE_ENGAGEMENT_ACTIONS = ['view', 'like'] as const;
export type NoteEngagementAction = (typeof NOTE_ENGAGEMENT_ACTIONS)[number];

export interface NoteEngagementPayload {
  slug: string;
  /** false when the feature is switched off or not configured; counts are then 0. */
  enabled: boolean;
  views: number;
  likes: number;
  /** true when this request incremented a counter (false when deduplicated). */
  counted?: boolean;
}

// ==========================================
// NOW status & GitHub activity snapshot (Phase 1, #4)
// ==========================================

export const NowStatusItemSchema = z.object({
  label: z.string().trim().min(1).max(24),
  value: z.string().trim().min(1).max(80),
  url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => !v || isHttpOrHttpsUrl(v), 'URL must use http:// or https:// protocol')
    .default(''),
});
export type NowStatusItem = z.infer<typeof NowStatusItemSchema>;

export const NowStatusSchema = z.object({
  enabled: z.boolean().default(false),
  headline: z.string().trim().max(80).default(''),
  body: z.string().trim().max(600).default(''),
  /** e.g. Reading / Listening / Building / Watching */
  items: z.array(NowStatusItemSchema).max(8).default([]),
  /** ISO date the owner last touched the status; set by the server. */
  updatedAt: z.string().default(''),
});
export type NowStatus = z.infer<typeof NowStatusSchema>;
export const NowStatusInputSchema = NowStatusSchema.omit({ updatedAt: true });
export type NowStatusInput = z.infer<typeof NowStatusInputSchema>;

export const GitHubContributionDaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  count: z.number().int().min(0),
  /** 0 (none) – 4 (highest quartile), mapped from GitHub's contributionLevel. */
  level: z.number().int().min(0).max(4),
});
export type GitHubContributionDay = z.infer<typeof GitHubContributionDaySchema>;

export const GitHubRepoSummarySchema = z.object({
  name: z.string(),
  url: httpUrlSchema,
  description: z.string().default(''),
  language: z.string().default(''),
  languageColor: z.string().default(''),
  stars: z.number().int().min(0).default(0),
  pushedAt: z.string(),
});
export type GitHubRepoSummary = z.infer<typeof GitHubRepoSummarySchema>;

export const GitHubActivitySnapshotSchema = z.object({
  login: z.string(),
  fetchedAt: z.string(),
  totalContributions: z.number().int().min(0),
  /** Calendar weeks, oldest first; each week holds up to 7 days starting Sunday. */
  weeks: z.array(z.array(GitHubContributionDaySchema)),
  recentRepos: z.array(GitHubRepoSummarySchema).max(10),
});
export type GitHubActivitySnapshot = z.infer<typeof GitHubActivitySnapshotSchema>;

export interface GitHubSyncStatus {
  /** Whether GITHUB_TOKEN and GITHUB_LOGIN are configured on the Worker. */
  configured: boolean;
  lastAttemptAt: string;
  lastSuccessAt: string;
  /** Sanitized error message of the latest failed attempt, '' after a success. */
  lastError: string;
  trigger: 'cron' | 'manual' | '';
}

export interface NowPublicPayload {
  now: NowStatus;
  github: GitHubActivitySnapshot | null;
}

// ==========================================
// Guestbook (Phase 3, #31) & Orbital Links / Insights (#32)
// ==========================================

export const GUESTBOOK_STATUSES = ['PENDING', 'APPROVED', 'HIDDEN'] as const;
export type GuestbookStatus = (typeof GUESTBOOK_STATUSES)[number];

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;
const LINK_LIKE = /(https?:|ftp:|mailto:|javascript:|data:|www\.|\b[a-z0-9-]+\.(?:com|cn|net|org|io|xyz|top|site|club|vip|me|cc|tk|ru|link|app|dev)\b)/i;

/** Plain text only: strips invisible/control characters, rejects markup and anything link-like. */
const guestbookText = (min: number, max: number) =>
  z
    .string()
    .transform((v) => v.replace(CONTROL_CHARS, '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim())
    .pipe(
      z
        .string()
        .min(min)
        .max(max)
        .refine((v) => !/[<>]/.test(v), 'HTML is not allowed')
        .refine((v) => !LINK_LIKE.test(v), 'Links are not allowed')
    );

export const GuestbookSubmitSchema = z.object({
  nickname: guestbookText(1, 24)
    .refine((v) => !v.includes('\n'), 'Nickname must be a single line')
    // Owner replies are signed "Viikly"; visitors must not be able to post under that name
    .refine((v) => v.normalize('NFKC').replace(/\s+/g, '').toLowerCase() !== 'viikly', 'Nickname is reserved'),
  content: guestbookText(2, 500),
  /** Top-level message being replied to; omitted for a new message. */
  parentId: z.number().int().positive().optional(),
});
export type GuestbookSubmitInput = z.infer<typeof GuestbookSubmitSchema>;

/** One visitor entry. `reply` is the owner's reply to this very entry ('' when none). */
export interface GuestbookEntry {
  id: number;
  nickname: string;
  content: string;
  reply: string;
  repliedAt: string;
  createdAt: string;
}

export interface GuestbookPublicItem extends GuestbookEntry {
  /** Approved visitor replies, oldest first. */
  replies: GuestbookEntry[];
}

export interface GuestbookPublicPayload {
  enabled: boolean;
  /** False until migration 0006 is applied; the reply entry point stays hidden. */
  repliesEnabled: boolean;
  items: GuestbookPublicItem[];
  page: number;
  pageSize: number;
  /** Top-level messages only. */
  total: number;
}

export interface GuestbookAdminItem extends GuestbookEntry {
  status: GuestbookStatus;
  /** The message this one replies to; null for a top-level message. */
  parent: { id: number; nickname: string; content: string; status: GuestbookStatus } | null;
  updatedAt: string;
}

export const GuestbookModerateSchema = z
  .object({
    status: z.enum(GUESTBOOK_STATUSES).optional(),
    /** Owner reply; '' removes it. Rendered as plain text like visitor content. */
    reply: z
      .string()
      .transform((v) => v.replace(CONTROL_CHARS, '').trim())
      .pipe(z.string().max(500))
      .optional(),
  })
  .refine((v) => v.status !== undefined || v.reply !== undefined, 'Nothing to update');
export type GuestbookModerateInput = z.infer<typeof GuestbookModerateSchema>;

export const FriendLinkInputSchema = z.object({
  name: z.string().trim().min(1).max(40),
  url: z
    .string()
    .trim()
    .max(300)
    .url()
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === 'https:' && !u.username && !u.password;
      } catch {
        return false;
      }
    }, 'Friend links must use https:// without credentials'),
  description: z.string().trim().max(120).default(''),
  avatarUrl: optionalImageUrlSchema,
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(100),
  /** #46: member of the 晴空環状線 webring (owner-curated, never self-service). */
  inRing: z.boolean().default(false),
  ringOrder: z.number().int().min(0).max(9999).default(100),
});
export type FriendLinkInput = z.infer<typeof FriendLinkInputSchema>;

export const RING_STATUSES = ['unknown', 'up', 'down'] as const;
export type RingStatus = (typeof RING_STATUSES)[number];

export interface FriendLinkItem extends FriendLinkInput {
  id: number;
  /** Cron probe result; a member is skipped by the ring only once it is `down`. */
  ringStatus: RingStatus;
  ringFailCount: number;
  ringCheckedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface RingMember {
  name: string;
  url: string;
  description: string;
  avatarUrl: string;
  online: boolean;
}

export interface RingPublicPayload {
  enabled: boolean;
  name: string;
  members: RingMember[];
}

export interface NoteEngagementRankItem {
  slug: string;
  title: string;
  views: number;
  likes: number;
}

export interface AdminInsightsPayload {
  notes: {
    available: boolean;
    totalViews: number;
    totalLikes: number;
    topByViews: NoteEngagementRankItem[];
    topByLikes: NoteEngagementRankItem[];
  };
  guestbook: { available: boolean; pending: number; approved: number; hidden: number };
  friends: { available: boolean; total: number; enabled: number };
  github: GitHubSyncStatus;
  /** Yui Guide daily quota (#48); null before migration 0003 is applied. */
  ai: AiUsageInsights | null;
}

// ==========================================
// Yui Guide (Phase 2, #48)
// ==========================================

export const GuideQuestionSchema = z.object({
  question: z
    .string()
    .transform((v) => v.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(2).max(200).refine((v) => !/[<>]/.test(v), 'HTML is not allowed')),
});
export type GuideQuestionInput = z.infer<typeof GuideQuestionSchema>;

export interface GuideRecommendation {
  type: 'note' | 'project';
  slug: string;
  title: string;
  summary: string;
  /** Site-relative `/notes/:slug` or the project's public https URL from D1. */
  href: string;
}

export interface GuideAnswerPayload {
  /** Plain text; render as text, never as HTML. */
  answer: string;
  recommendations: GuideRecommendation[];
  quota: { remaining: number; limit: number };
}

export interface GuidePublicConfig {
  enabled: boolean;
  remaining: number;
  limit: number;
}

export interface AiUsageInsights {
  today: number;
  limit: number;
  last7Days: Array<{ day: string; count: number }>;
}

// ==========================================
// Live weather (#36 backend)
// ==========================================

export const WEATHER_CONDITIONS = ['clear', 'cloudy', 'rain', 'heavy-rain', 'snow', 'fog'] as const;
export type WeatherCondition = (typeof WEATHER_CONDITIONS)[number];

/** Coordinates are rounded to 2 decimals (~1 km): city level only, never a home address. */
const coarseCoordinate = (limit: number) =>
  z
    .number()
    .min(-limit)
    .max(limit)
    .transform((v) => Math.round(v * 100) / 100);

export const WeatherConfigSchema = z.object({
  enabled: z.boolean().default(false),
  /** Public label shown next to the weather, e.g. a city or a fictional station name. */
  label: z.string().trim().max(40).default(''),
  latitude: coarseCoordinate(90).default(0),
  longitude: coarseCoordinate(180).default(0),
});
export type WeatherConfig = z.infer<typeof WeatherConfigSchema>;

export interface WeatherNow {
  condition: WeatherCondition;
  /** WMO weather interpretation code from Open-Meteo. */
  weatherCode: number;
  temperatureC: number;
  windSpeedKmh: number;
  isDay: boolean;
  label: string;
  observedAt: string;
  fetchedAt: string;
}

export interface WeatherPublicPayload {
  enabled: boolean;
  /** null when disabled, never fetched or older than the freshness window: render clear sky. */
  weather: WeatherNow | null;
  attribution: string;
}

export interface WeatherSyncStatus {
  lastAttemptAt: string;
  lastSuccessAt: string;
  lastError: string;
}

// ==========================================
// Departures board (#34): one timetable aggregated from notes, GitHub, NOW and projects
// ==========================================

/** Train class on the board: note = rapid, code = local, now = limited express, project = shinkansen. */
export const DEPARTURE_KINDS = ['note', 'code', 'now', 'project'] as const;
export type DepartureKind = (typeof DEPARTURE_KINDS)[number];

export interface DepartureItem {
  /** Stable key, e.g. `note:my-slug`. */
  id: string;
  kind: DepartureKind;
  /** ISO timestamp the board sorts by (newest first). */
  at: string;
  /** 行先: note title, repo name, NOW headline or project title. */
  title: string;
  /** Secondary line: category, language, NOW body excerpt, subdomain label. */
  detail: string;
  /** Where a click goes: site-relative for notes / NOW, absolute https for repos / projects, '' for none. */
  href: string;
  /** 番線: fixed per kind so the same kind always arrives on the same track. */
  track: number;
  /** 備考 column. */
  remark: string;
}

export interface DeparturesPayload {
  items: DepartureItem[];
  generatedAt: string;
}

// ==========================================
// Note network (#40): [[slug]] backlinks and the tag-line map
// ==========================================

export interface NoteBacklinkItem {
  slug: string;
  title: string;
  summary: string;
  growthStage: NoteGrowthStage;
}

export interface NoteBacklinksPayload {
  enabled: boolean;
  items: NoteBacklinkItem[];
}

export interface NoteNetworkStation {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  growthStage: NoteGrowthStage;
  updatedAt: string;
}

/** One line per tag; stations ordered oldest first so the line reads like a route. */
export interface NoteNetworkLine {
  tag: string;
  stations: string[];
}

export interface NoteNetworkPayload {
  enabled: boolean;
  stations: NoteNetworkStation[];
  lines: NoteNetworkLine[];
  /** Directed [[wiki links]] between published notes only. */
  links: Array<{ from: string; to: string }>;
}

// ==========================================
// Companion script (#45): rule-based, zero-cost situational lines for the mascot
// ==========================================

/**
 * Situations the front-end DialogueDirector can raise. Hooks for features that are not
 * live yet (weather, seasons, stamps) are simply never fired until they are.
 */
export const COMPANION_TRIGGERS = [
  'first-visit',
  'return-visit',
  'long-absence',
  'streak',
  'early-morning',
  'daytime',
  'evening',
  'late-night',
  'friday-evening',
  'weekend',
  'section-dwell',
  'overshoot',
  'idle',
  'tab-return',
  'weather-rain',
  'weather-snow',
  'season-event',
  'stamp-progress',
] as const;
export type CompanionTrigger = (typeof COMPANION_TRIGGERS)[number];

/** Placeholders the front-end substitutes; anything else in braces is shown verbatim. */
export const COMPANION_PLACEHOLDERS = ['{name}', '{visits}', '{days}', '{note}', '{section}', '{stamps}'] as const;

const companionLine = z
  .string()
  .transform((v) => v.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(1)
      .max(120)
      .refine((v) => !/<\s*\/?\s*[a-z!]/i.test(v), 'Plain text only: no HTML tags')
  );

export const CompanionScriptSchema = z.object({
  enabled: z.boolean().default(true),
  /** Global gap between two spoken lines (anti-chatter, ≥ 20 s per #45). */
  cooldownSeconds: z.number().int().min(20).max(600).default(30),
  idleSeconds: z.number().int().min(15).max(600).default(60),
  /** Days away before `long-absence` replaces `return-visit`. */
  absenceDays: z.number().int().min(1).max(365).default(3),
  lines: z
    .object(
      Object.fromEntries(COMPANION_TRIGGERS.map((t) => [t, z.array(companionLine).max(20).default([])])) as Record<
        CompanionTrigger,
        z.ZodDefault<z.ZodArray<typeof companionLine>>
      >
    )
    .strict()
    // prefault: parse `{}` through the object so every trigger gets its empty pool
    .prefault({}),
});
export type CompanionScript = z.infer<typeof CompanionScriptSchema>;

/** Shipped defaults: the owner can rewrite every line in the admin panel. */
export const DEFAULT_COMPANION_LINES: Record<CompanionTrigger, string[]> = {
  'first-visit': ['欢迎乘车～这里是晴空线始发站。', '第一次来吗？请抓好扶手，列车马上出发。'],
  'return-visit': ['欢迎回来，这是你第 {visits} 次乘车啦。', '又见面了！上次你看的是《{note}》吧？'],
  'long-absence': ['好久不见！已经 {days} 天没来了呢。', '列车一直在等你哦，这次想去哪一站？'],
  streak: ['连续 {days} 天乘车，快成常客了！'],
  'early-morning': ['早上好，第一班车刚刚出发。'],
  daytime: ['今天的天空也很晴朗呢。'],
  evening: ['傍晚的光最适合看风景了。'],
  'late-night': ['这么晚还在看呀，记得早点休息。', '末班车时间到了，看完这篇就去睡吧？'],
  'friday-evening': ['周五傍晚！这周辛苦了。'],
  weekend: ['周末快乐，慢慢逛就好。'],
  'section-dwell': ['「{section}」这一站我也很喜欢。'],
  overshoot: ['诶，是不是坐过站了？'],
  idle: ['（打了个小小的哈欠）'],
  'tab-return': ['欢迎回来～'],
  'weather-rain': ['外面在下雨，记得带伞。'],
  'weather-snow': ['下雪了！车窗外一片白。'],
  'season-event': [],
  'stamp-progress': ['还差 {stamps} 个印章就全线制霸啦！'],
};

export function defaultCompanionScript(): CompanionScript {
  return CompanionScriptSchema.parse({ lines: DEFAULT_COMPANION_LINES });
}

// ==========================================
// Soundscape (#91): time-of-day music, weather ambience and train events for the me site.
// Every audio file is uploaded by the owner to R2 at runtime; the open-source repo ships none.
// ==========================================

/** Music follows the four sky plates; ambience follows weather and night; sfx follow the trains. */
export const SOUNDSCAPE_SLOTS = [
  'music-dawn',
  'music-noon',
  'music-dusk',
  'music-night',
  'amb-rain',
  'amb-day',
  'amb-night',
  'sfx-train-pass',
  'sfx-train-arrive',
  // #114: UI cues; without an upload the built-in synth tones play
  'cue-click',
  'cue-depart',
  'cue-arrive',
] as const;
export type SoundscapeSlot = (typeof SOUNDSCAPE_SLOTS)[number];

/** R2 keys of uploaded audio: `uploads/YYYY/MM/<name>.<mp3|ogg|m4a|wav>`. */
export const AUDIO_KEY_RE = /^uploads\/\d{4}\/\d{2}\/[a-zA-Z0-9_-]+\.(mp3|ogg|m4a|wav)$/;

const plainText = (max: number) =>
  z
    .string()
    .transform((v) => v.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim())
    .pipe(
      z
        .string()
        .max(max)
        .refine((v) => !/<\s*\/?\s*[a-z!]/i.test(v), 'Plain text only: no HTML tags')
    );

export const SoundscapeTrackSchema = z.object({
  /** Empty = slot unused (music stays silent, ambience/sfx fall back to the built-in voice). */
  key: z
    .string()
    .trim()
    .refine((v) => v === '' || (AUDIO_KEY_RE.test(v) && !v.includes('..')), 'Invalid audio key')
    .default(''),
  title: plainText(80).default(''),
  /** Author / source line shown to visitors, e.g. "Kevin MacLeod · incompetech". */
  credit: plainText(160).default(''),
  license: plainText(60).default(''),
  sourceUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === '' || isHttpOrHttpsUrl(v), 'Source URL must be http(s)')
    .default(''),
  /** Per-file loudness trim. */
  gain: z.number().min(0).max(2).default(1),
});
export type SoundscapeTrack = z.infer<typeof SoundscapeTrackSchema>;

/** Music periods follow the four sky plates (#95: each one is a small playlist). */
export const SOUNDSCAPE_PERIODS = ['dawn', 'noon', 'dusk', 'night'] as const;
export type SoundscapePeriod = (typeof SOUNDSCAPE_PERIODS)[number];
export const MAX_PLAYLIST_TRACKS = 8;

const playlistSchema = z.array(SoundscapeTrackSchema).max(MAX_PLAYLIST_TRACKS).default([]);

export const SoundscapeConfigSchema = z.object({
  enabled: z.boolean().default(true),
  musicVolume: z.number().min(0).max(1).default(0.55),
  ambienceVolume: z.number().min(0).max(1).default(0.6),
  sfxVolume: z.number().min(0).max(1).default(0.7),
  /** #114: click ripple, departure melody and arrival chime have their own bus. */
  cueVolume: z.number().min(0).max(1).default(0.7),
  cuesEnabled: z.boolean().default(true),
  /** Built-in procedural rain / wind / train voices when a slot has no upload. */
  fallbackVoices: z.boolean().default(true),
  tracks: z
    .object(
      Object.fromEntries(SOUNDSCAPE_SLOTS.map((s) => [s, SoundscapeTrackSchema.prefault({})])) as Record<
        SoundscapeSlot,
        z.ZodPrefault<typeof SoundscapeTrackSchema>
      >
    )
    .strict()
    .prefault({}),
  /** One small line under the visitor sound panel, e.g. "音乐由 Gemini (Lyria) 生成". */
  musicCredit: plainText(120).default(''),
  /** #95: per-period playlists; tracks with an empty key are dropped on save. */
  playlists: z
    .object({
      dawn: playlistSchema,
      noon: playlistSchema,
      dusk: playlistSchema,
      night: playlistSchema,
    })
    .strict()
    .prefault({}),
});
export type SoundscapeConfig = z.infer<typeof SoundscapeConfigSchema>;

/**
 * #95 migration: the single-track `music-*` slots of #91 move into their period's playlist
 * (and are cleared), so old configs keep playing without a manual step.
 */
export function normalizeSoundscapeConfig(config: SoundscapeConfig): SoundscapeConfig {
  const tracks = { ...config.tracks };
  const playlists = { ...config.playlists };
  for (const period of SOUNDSCAPE_PERIODS) {
    const slot = `music-${period}` as const;
    const legacy = tracks[slot];
    let list = playlists[period].filter((t) => t.key);
    if (legacy.key) {
      if (!list.some((t) => t.key === legacy.key)) list = [legacy, ...list];
      tracks[slot] = { ...legacy, key: '' };
    }
    playlists[period] = list.slice(0, MAX_PLAYLIST_TRACKS);
  }
  return { ...config, tracks, playlists };
}

export function defaultSoundscapeConfig(): SoundscapeConfig {
  return SoundscapeConfigSchema.parse({});
}

export interface SoundscapePublicTrack {
  /** Same-origin URL (`/api/public/audio/...`), so Web Audio needs no R2 CORS. */
  src: string;
  title: string;
  credit: string;
  license: string;
  sourceUrl: string;
  gain: number;
}

export interface SoundscapePublicPayload {
  enabled: boolean;
  /** #95: music per sky period, played track by track with crossfades. */
  playlists: Record<SoundscapePeriod, SoundscapePublicTrack[]>;
  musicCredit: string;
  musicVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
  cueVolume: number;
  cuesEnabled: boolean;
  fallbackVoices: boolean;
  tracks: Partial<Record<SoundscapeSlot, SoundscapePublicTrack>>;
}
