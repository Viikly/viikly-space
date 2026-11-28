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

export const DEFAULT_YUI_DIALOGUES: string[] = [
  '今天也是适合写代码和弹吉他的一天呢 ♪',
  '欢迎来到 Viikly 的晴空数字空间！要喝杯放学后红茶吗？',
  '按 Ctrl+K 可以立刻检索全站手记与子域名航线哦～',
  '吉太已经调好音了，灵感随时准备起飞！',
  '偶尔也要看看窗外的积雨云，休息一下再继续折腾吧 ✦',
];

export const ProfileConfigSchema = z.object({
  name: z.string().trim().min(1).max(60),
  handle: z.string().trim().min(1).max(40),
  codeId: z.string().trim().min(1).max(40),
  roles: z.array(z.string().trim().min(1).max(40)).max(8),
  bio: z.string().trim().min(1).max(600),
  avatarUrl: optionalImageUrlSchema,
  statusText: z.string().trim().max(140).default(''),
  statusState: ProfileStatusStateSchema.default('ONLINE'),
  location: z.string().trim().max(80).default(''),
  motto: z.string().trim().max(160).default(''),
  dialogues: z.array(z.string().trim().min(1).max(120)).max(20).default(DEFAULT_YUI_DIALOGUES),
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

export const NoteInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(300),
  contentMd: z.string().trim().min(1).max(50000),
  category: z.string().trim().min(1).max(40).default('Engineering'),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  published: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(100),
});
export type NoteInput = z.infer<typeof NoteInputSchema>;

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
  sizeBytes: z.number().int().min(1).max(10 * 1024 * 1024),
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
