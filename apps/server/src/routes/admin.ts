import { type Context, Hono } from 'hono';
import { TICKET_MAX_BYTES, pngSize, ticketKey } from '../services/noteTicket.js';
import { z } from 'zod';
import {
  type AdminSnapshotPayload,
  BackupPayloadSchema,
  type MediaAssetItem,
  type MediaReconcilePayload,
  NoteInputSchema,
  type NowStatus,
  NowStatusInputSchema,
  WeatherConfigSchema,
  CompanionScriptSchema,
  SoundscapeConfigSchema,
  normalizeSoundscapeConfig,
  defaultCompanionScript,
  PortalConfigSchema,
  ProfileConfigSchema,
  ProjectInputSchema,
  SiteComplianceConfigSchema,
  SkillInputSchema,
  SocialLinkInputSchema,
  TimelineInputSchema,
} from '@viikly/shared';
import {
  createNote,
  createProject,
  createSkill,
  createSocial,
  createTimeline,
  deleteMediaAssetByFilename,
  deleteNote,
  getNoteById,
  deleteProject,
  deleteSkill,
  deleteSocial,
  deleteTimeline,
  exportFullBackup,
  getComplianceConfig,
  getPortalConfig,
  getProfileConfig,
  listMediaAssets,
  listNotes,
  listProjects,
  listSkills,
  listSocials,
  listTimeline,
  recordMediaAsset,
  restoreFullBackup,
  setConfigValue,
  updateNote,
  updateProject,
  updateSkill,
  updateSocial,
  updateTimeline,
} from '../db/database.js';
import { type AppEnv, getAdminSecret, getR2PublicBaseUrl } from '../env.js';
import { communityAdminRoutes } from './community.js';
import { rebuildNoteLinks } from '../db/notenet.js';
import { getCompanionScript } from '../services/companion.js';
import {
  MAX_AUDIO_UPLOAD_BYTES,
  detectAudioType,
  getSoundscapeConfig,
} from '../services/soundscape.js';
import {
  WEATHER_REFRESH_COOLDOWN_MS,
  getWeatherConfig,
  getWeatherSyncStatus,
  syncWeather,
} from '../services/weather.js';
import {
  MANUAL_REFRESH_COOLDOWN_MS,
  getGitHubSnapshot,
  getGitHubSyncStatus,
  getNowStatus,
  syncGitHubActivity,
} from '../services/github.js';
import {
  clearAdminSessionCookie,
  clearLoginFailures,
  createSessionToken,
  isAuthenticated,
  isRateLimited,
  recordLoginFailure,
  requireAdmin,
  requireTrustedAdminOrigin,
  setAdminSessionCookie,
  verifySecret,
} from '../middleware/auth.js';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const SAFE_MEDIA_KEY_RE = /^(uploads\/\d{4}\/\d{2}\/)?[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|gif|mp3|ogg|m4a|wav)$/;

export function detectImageType(buf: Uint8Array): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // GIF: GIF8
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { ext: 'gif', mime: 'image/gif' };
  }
  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function generateUploadKey(ext: string): string {
  const now = new Date();
  const year = String(now.getUTCFullYear());
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const randomBytes = new Uint8Array(6);
  crypto.getRandomValues(randomBytes);
  const hex = Array.from(randomBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `uploads/${year}/${month}/${Date.now()}-${hex}.${ext}`;
}

/**
 * Stores validated image bytes in R2, then records metadata in D1.
 * Compensates partial failures by deleting the R2 object if D1 insert fails.
 */
export async function uploadToR2WithRollback(
  bucket: R2Bucket,
  db: D1Database,
  publicBaseUrl: string,
  key: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<MediaAssetItem> {
  await bucket.put(key, bytes, {
    httpMetadata: {
      contentType: mimeType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  try {
    const publicUrl = `${publicBaseUrl.replace(/\/+$/, '')}/${key}`;
    return await recordMediaAsset(db, key, publicUrl, mimeType, bytes.byteLength);
  } catch (err) {
    await bucket.delete(key).catch(() => undefined);
    throw err;
  }
}

export async function handleR2Upload(c: Context<AppEnv>): Promise<Response> {
  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: '无效的表单上传请求' }, 400);

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: '未检测到上传文件字段 file' }, 400);
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return c.json({ error: '图片大小需在 1B 至 5MB 之间' }, 400);
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImageType(rawBytes);
  if (!detected) {
    return c.json({ error: '仅支持 PNG、JPEG、WebP 或 GIF 图片格式' }, 400);
  }

  const key = generateUploadKey(detected.ext);
  const asset = await uploadToR2WithRollback(
    c.env.BUCKET,
    c.env.DB,
    getR2PublicBaseUrl(c.env),
    key,
    rawBytes,
    detected.mime
  );
  return c.json(asset, 201);
}

/** Audio for the soundscape (#91): admin-only, magic-byte checked, same R2 → D1 rollback path. */
export async function handleAudioUpload(c: Context<AppEnv>): Promise<Response> {
  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: '无效的表单上传请求' }, 400);

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: '未检测到上传文件字段 file' }, 400);
  }
  if (file.size === 0 || file.size > MAX_AUDIO_UPLOAD_BYTES) {
    return c.json({ error: '音频大小需在 1B 至 15MB 之间' }, 400);
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectAudioType(rawBytes);
  if (!detected) {
    return c.json({ error: '仅支持 MP3、Ogg、M4A(AAC) 或 WAV 音频' }, 400);
  }

  const key = generateUploadKey(detected.ext);
  const asset = await uploadToR2WithRollback(
    c.env.BUCKET,
    c.env.DB,
    getR2PublicBaseUrl(c.env),
    key,
    rawBytes,
    detected.mime
  );
  return c.json(asset, 201);
}

function parseIdParam(raw: string): number | null {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

async function parseJson<T extends z.ZodType>(
  req: Request,
  schema: T
): Promise<{ ok: true; data: z.infer<T> } | { ok: false; error: string }> {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues.map((i) => `${i.path.join('.') || 'root'}: ${i.message}`).join('; '),
      };
    }
    return { ok: true, data: parsed.data };
  } catch {
    return { ok: false, error: 'Invalid JSON request body' };
  }
}

export const adminRoutes = new Hono<AppEnv>();

// Strict same-origin / trusted Origin CSRF protection on all state-changing admin routes
adminRoutes.use('*', requireTrustedAdminOrigin);

// --- Auth Endpoints ---
adminRoutes.post('/auth/login', async (c) => {
  const secret = getAdminSecret(c.env);
  if (!secret) {
    return c.json({ error: 'Server configuration error: ADMIN_SECRET not set' }, 503);
  }

  const rate = isRateLimited(c);
  if (rate.limited) {
    c.header('Retry-After', String(rate.retryAfterSec));
    return c.json(
      { error: `尝试次数过多，请在 ${Math.ceil(rate.retryAfterSec / 60)} 分钟后重试。` },
      429
    );
  }

  const parsed = await parseJson(c.req.raw, z.object({ secret: z.string().min(1).max(200) }));
  if (!parsed.ok) {
    return c.json({ error: parsed.error }, 400);
  }

  if (!(await verifySecret(parsed.data.secret, secret))) {
    recordLoginFailure(c);
    return c.json({ error: '访问密钥不正确' }, 401);
  }

  clearLoginFailures(c);
  const token = await createSessionToken(secret);
  setAdminSessionCookie(c, token);
  return c.json({ authenticated: true });
});

adminRoutes.post('/auth/logout', (c) => {
  clearAdminSessionCookie(c);
  return c.json({ authenticated: false });
});

adminRoutes.get('/auth/me', async (c) => {
  return c.json({ authenticated: await isAuthenticated(c) });
});

// Protect everything below
adminRoutes.use('*', async (c, next) => {
  if (
    c.req.path.endsWith('/auth/login') ||
    c.req.path.endsWith('/auth/logout') ||
    c.req.path.endsWith('/auth/me')
  ) {
    await next();
    return;
  }
  return requireAdmin(c, next);
});

// --- Snapshot ---
adminRoutes.get('/snapshot', async (c) => {
  const [compliance, portal, profile, projects, notes, skills, timeline, socials, media] =
    await Promise.all([
      getComplianceConfig(c.env.DB),
      getPortalConfig(c.env.DB),
      getProfileConfig(c.env.DB),
      listProjects(c.env.DB),
      listNotes(c.env.DB),
      listSkills(c.env.DB),
      listTimeline(c.env.DB),
      listSocials(c.env.DB),
      listMediaAssets(c.env.DB),
    ]);

  const payload: AdminSnapshotPayload = {
    compliance,
    portal,
    profile,
    projects,
    notes,
    skills,
    timeline,
    socials,
    media,
  };
  return c.json(payload);
});

// --- Site Configs ---
adminRoutes.put('/config/compliance', async (c) => {
  const parsed = await parseJson(c.req.raw, SiteComplianceConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'compliance', parsed.data));
});

adminRoutes.put('/config/portal', async (c) => {
  const parsed = await parseJson(c.req.raw, PortalConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'portal', parsed.data));
});

adminRoutes.put('/config/profile', async (c) => {
  const parsed = await parseJson(c.req.raw, ProfileConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'profile', parsed.data));
});

// --- NOW status & GitHub snapshot (#4) ---
adminRoutes.get('/config/now', async (c) => {
  return c.json(await getNowStatus(c.env.DB));
});

adminRoutes.put('/config/now', async (c) => {
  const parsed = await parseJson(c.req.raw, NowStatusInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const value: NowStatus = { ...parsed.data, updatedAt: new Date().toISOString() };
  return c.json(await setConfigValue(c.env.DB, 'now', value));
});

adminRoutes.get('/github/status', async (c) => {
  const [status, snapshot] = await Promise.all([
    getGitHubSyncStatus(c.env.DB, c.env),
    getGitHubSnapshot(c.env.DB),
  ]);
  return c.json({ status, snapshotFetchedAt: snapshot?.fetchedAt ?? '' });
});

adminRoutes.post('/github/refresh', async (c) => {
  const current = await getGitHubSyncStatus(c.env.DB, c.env);
  if (!current.configured) {
    return c.json({ error: 'GITHUB_TOKEN / GITHUB_LOGIN not configured', status: current }, 503);
  }
  const last = Date.parse(current.lastAttemptAt);
  if (Number.isFinite(last) && Date.now() - last < MANUAL_REFRESH_COOLDOWN_MS) {
    const retryAfter = Math.ceil((MANUAL_REFRESH_COOLDOWN_MS - (Date.now() - last)) / 1000);
    c.header('Retry-After', String(retryAfter));
    return c.json({ error: `请 ${retryAfter} 秒后再刷新`, status: current }, 429);
  }
  const status = await syncGitHubActivity(c.env.DB, c.env, 'manual');
  return c.json({ status }, status.lastError ? 502 : 200);
});

// --- Companion script (#45) ---
adminRoutes.get('/config/companion-script', async (c) => {
  return c.json({ script: await getCompanionScript(c.env.DB), defaults: defaultCompanionScript() });
});

adminRoutes.put('/config/companion-script', async (c) => {
  const parsed = await parseJson(c.req.raw, CompanionScriptSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'companion_script', parsed.data));
});

// --- Soundscape (#91) ---
adminRoutes.get('/config/soundscape', async (c) => {
  return c.json(await getSoundscapeConfig(c.env.DB));
});

adminRoutes.put('/config/soundscape', async (c) => {
  const parsed = await parseJson(c.req.raw, SoundscapeConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'soundscape', normalizeSoundscapeConfig(parsed.data)));
});

// --- Live weather (#36) ---
adminRoutes.get('/config/weather', async (c) => {
  const [config, status] = await Promise.all([getWeatherConfig(c.env.DB), getWeatherSyncStatus(c.env.DB)]);
  return c.json({ config, status });
});

adminRoutes.put('/config/weather', async (c) => {
  const parsed = await parseJson(c.req.raw, WeatherConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await setConfigValue(c.env.DB, 'weather_config', parsed.data));
});

adminRoutes.post('/weather/refresh', async (c) => {
  const current = await getWeatherSyncStatus(c.env.DB);
  const last = Date.parse(current.lastAttemptAt);
  if (Number.isFinite(last) && Date.now() - last < WEATHER_REFRESH_COOLDOWN_MS) {
    const retryAfter = Math.ceil((WEATHER_REFRESH_COOLDOWN_MS - (Date.now() - last)) / 1000);
    c.header('Retry-After', String(retryAfter));
    return c.json({ error: `请 ${retryAfter} 秒后再刷新`, status: current }, 429);
  }
  const status = await syncWeather(c.env.DB);
  if (status.skipped) return c.json({ error: '天气功能未启用', status }, 409);
  return c.json({ status }, status.lastError ? 502 : 200);
});

// --- Projects CRUD ---
adminRoutes.post('/projects', async (c) => {
  const parsed = await parseJson(c.req.raw, ProjectInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    return c.json(await createProject(c.env.DB, parsed.data), 201);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('UNIQUE')
        ? '项目 Slug 已存在，请更换唯一标识'
        : '创建项目失败';
    return c.json({ error: message }, 409);
  }
});

adminRoutes.put('/projects/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid project id' }, 400);
  const parsed = await parseJson(c.req.raw, ProjectInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    const updated = await updateProject(c.env.DB, id, parsed.data);
    if (!updated) return c.json({ error: 'Project not found' }, 404);
    return c.json(updated);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('UNIQUE')
        ? '项目 Slug 与其他项目冲突'
        : '更新项目失败';
    return c.json({ error: message }, 409);
  }
});

adminRoutes.delete('/projects/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid project id' }, 400);
  if (!(await deleteProject(c.env.DB, id))) return c.json({ error: 'Project not found' }, 404);
  return c.json({ ok: true });
});

// --- Study Notes CRUD ---
adminRoutes.post('/notes', async (c) => {
  const parsed = await parseJson(c.req.raw, NoteInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    return c.json(await createNote(c.env.DB, parsed.data), 201);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('UNIQUE')
        ? '手记 Slug 已存在，请更换唯一标识'
        : '创建手记失败';
    return c.json({ error: message }, 409);
  }
});

adminRoutes.put('/notes/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid note id' }, 400);
  const parsed = await parseJson(c.req.raw, NoteInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    const previous = await getNoteById(c.env.DB, id);
    const updated = await updateNote(c.env.DB, id, parsed.data);
    if (!updated) return c.json({ error: 'Note not found' }, 404);
    // #35: a renamed note's old ticket would be orphaned; the editor uploads a fresh one
    if (previous && previous.slug !== updated.slug) {
      await c.env.BUCKET.delete(ticketKey(previous.slug)).catch(() => undefined);
    }
    return c.json(updated);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('UNIQUE')
        ? '手记 Slug 与其他手记冲突'
        : '更新手记失败';
    return c.json({ error: message }, 409);
  }
});

// #40: index [[wiki links]] of every note (run once after migration 0005)
adminRoutes.post('/notes/links/rebuild', async (c) => {
  const result = await rebuildNoteLinks(c.env.DB);
  if (!result) return c.json({ error: 'Feature not initialised: run D1 migrations' }, 503);
  return c.json(result);
});

adminRoutes.delete('/notes/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid note id' }, 400);
  const note = await getNoteById(c.env.DB, id);
  if (!(await deleteNote(c.env.DB, id))) return c.json({ error: 'Note not found' }, 404);
  if (note) await c.env.BUCKET.delete(ticketKey(note.slug)).catch(() => undefined);
  return c.json({ ok: true });
});

// #35: share ticket PNG drawn by the admin browser (lib/noteTicket.ts) → og/notes/<slug>.png
adminRoutes.put('/notes/:id/ticket', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid note id' }, 400);
  const note = await getNoteById(c.env.DB, id);
  if (!note) return c.json({ error: 'Note not found' }, 404);

  const formData = await c.req.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) return c.json({ error: '未检测到上传文件字段 file' }, 400);
  if (file.size === 0 || file.size > TICKET_MAX_BYTES) {
    return c.json({ error: '车票图片大小需在 1B 至 2MB 之间' }, 400);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const size = pngSize(bytes);
  if (!size) return c.json({ error: '车票图片必须是 PNG' }, 400);
  if (size.width !== 1200 || size.height !== 630) {
    return c.json({ error: '车票图片尺寸必须是 1200×630' }, 400);
  }

  const key = ticketKey(note.slug);
  await c.env.BUCKET.put(key, bytes, {
    httpMetadata: { contentType: 'image/png', cacheControl: 'public, max-age=86400' },
  });
  return c.json({ key, url: `${getR2PublicBaseUrl(c.env)}/${key}` });
});

// --- Skills CRUD ---
adminRoutes.post('/skills', async (c) => {
  const parsed = await parseJson(c.req.raw, SkillInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await createSkill(c.env.DB, parsed.data), 201);
});

adminRoutes.put('/skills/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid skill id' }, 400);
  const parsed = await parseJson(c.req.raw, SkillInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = await updateSkill(c.env.DB, id, parsed.data);
  if (!updated) return c.json({ error: 'Skill not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/skills/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid skill id' }, 400);
  if (!(await deleteSkill(c.env.DB, id))) return c.json({ error: 'Skill not found' }, 404);
  return c.json({ ok: true });
});

// --- Timeline CRUD ---
adminRoutes.post('/timeline', async (c) => {
  const parsed = await parseJson(c.req.raw, TimelineInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await createTimeline(c.env.DB, parsed.data), 201);
});

adminRoutes.put('/timeline/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid timeline id' }, 400);
  const parsed = await parseJson(c.req.raw, TimelineInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = await updateTimeline(c.env.DB, id, parsed.data);
  if (!updated) return c.json({ error: 'Timeline item not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/timeline/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid timeline id' }, 400);
  if (!(await deleteTimeline(c.env.DB, id))) return c.json({ error: 'Timeline item not found' }, 404);
  return c.json({ ok: true });
});

// --- Social Links CRUD ---
adminRoutes.post('/socials', async (c) => {
  const parsed = await parseJson(c.req.raw, SocialLinkInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(await createSocial(c.env.DB, parsed.data), 201);
});

adminRoutes.put('/socials/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid social id' }, 400);
  const parsed = await parseJson(c.req.raw, SocialLinkInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = await updateSocial(c.env.DB, id, parsed.data);
  if (!updated) return c.json({ error: 'Social link not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/socials/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid social id' }, 400);
  if (!(await deleteSocial(c.env.DB, id))) return c.json({ error: 'Social link not found' }, 404);
  return c.json({ ok: true });
});

// --- R2 Media Assets ---
adminRoutes.get('/uploads', async (c) => {
  return c.json(await listMediaAssets(c.env.DB));
});

adminRoutes.post('/uploads', handleR2Upload);
adminRoutes.post('/uploads/audio', handleAudioUpload);

adminRoutes.get('/uploads/reconcile', async (c) => {
  const dbMedia = await listMediaAssets(c.env.DB);
  const dbKeys = new Set(dbMedia.map((m) => m.filename));

  const r2Keys = new Set<string>();
  let cursor: string | undefined;
  do {
    const listed = await c.env.BUCKET.list({ prefix: 'uploads/', cursor });
    for (const obj of listed.objects) {
      r2Keys.add(obj.key);
    }
    cursor = listed.truncated ? listed.cursor : undefined;
  } while (cursor);

  const orphanedInR2 = Array.from(r2Keys).filter((k) => !dbKeys.has(k));
  const missingInR2 = Array.from(dbKeys).filter((k) => !r2Keys.has(k));

  const payload: MediaReconcilePayload = {
    totalInDb: dbKeys.size,
    totalInR2: r2Keys.size,
    orphanedInR2,
    missingInR2,
  };
  return c.json(payload);
});

async function deleteMediaByKey(c: Context<AppEnv>, rawKey: string): Promise<Response> {
  const key = decodeURIComponent(rawKey).trim();
  if (!SAFE_MEDIA_KEY_RE.test(key) || key.includes('..')) {
    return c.json({ error: 'Invalid media key' }, 400);
  }

  try {
    await c.env.BUCKET.delete(key);
  } catch (err) {
    console.error(
      JSON.stringify({
        message: 'r2 delete failed',
        key,
        error: err instanceof Error ? err.message : String(err),
      })
    );
    return c.json({ error: '删除 R2 对象失败，已保留数据库记录以便重试' }, 502);
  }

  await deleteMediaAssetByFilename(c.env.DB, key);
  return c.json({ ok: true });
}

adminRoutes.delete('/uploads', (c) => {
  const key = c.req.query('key') || '';
  return deleteMediaByKey(c, key);
});

adminRoutes.delete('/uploads/:filename', (c) => {
  return deleteMediaByKey(c, c.req.param('filename'));
});

// --- JSON Backup & Atomic D1 Batch Restore ---
adminRoutes.get('/backup', async (c) => {
  const payload = await exportFullBackup(c.env.DB);
  const stamp = new Date().toISOString().slice(0, 10);
  c.header('Content-Type', 'application/json; charset=utf-8');
  c.header('Content-Disposition', `attachment; filename="viikly-backup-${stamp}.json"`);
  c.header('Cache-Control', 'no-store');
  return c.body(JSON.stringify(payload, null, 2));
});

adminRoutes.post('/restore', async (c) => {
  const parsed = await parseJson(c.req.raw, BackupPayloadSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);

  await restoreFullBackup(c.env.DB, parsed.data);
  return c.json({
    ok: true,
    restored: {
      projects: parsed.data.projects.length,
      notes: parsed.data.notes.length,
      skills: parsed.data.skills.length,
      timeline: parsed.data.timeline.length,
      socials: parsed.data.socials.length,
      media: parsed.data.media.length,
    },
  });
});

// Guestbook moderation, friend links & insights (#31 / #32); protected by the guard above
adminRoutes.route('/', communityAdminRoutes);
