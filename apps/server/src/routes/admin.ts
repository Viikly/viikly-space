import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Hono } from 'hono';
import { z } from 'zod';
import {
  type AdminSnapshotPayload,
  NoteInputSchema,
  PortalConfigSchema,
  ProfileConfigSchema,
  ProjectInputSchema,
  SiteComplianceConfigSchema,
  SkillInputSchema,
  SocialLinkInputSchema,
  TimelineInputSchema,
} from '@viikly/shared';
import { config } from '../config.js';
import {
  createNote,
  createProject,
  createSkill,
  createSnapshotBuffer,
  createSocial,
  createTimeline,
  deleteMediaAssetByFilename,
  deleteNote,
  deleteProject,
  deleteSkill,
  deleteSocial,
  deleteTimeline,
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
  setConfigValue,
  updateNote,
  updateProject,
  updateSkill,
  updateSocial,
  updateTimeline,
} from '../db/database.js';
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

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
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
  // GIF: GIF87a / GIF89a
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

export const adminRoutes = new Hono();

// Strict CSRF Origin enforcement on all state-changing admin routes (including login/logout)
adminRoutes.use('*', requireTrustedAdminOrigin);

// --- Auth Endpoints ---
adminRoutes.post('/auth/login', async (c) => {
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

  if (!verifySecret(parsed.data.secret)) {
    recordLoginFailure(c);
    return c.json({ error: '访问密钥不正确' }, 401);
  }

  clearLoginFailures(c);
  const token = createSessionToken();
  setAdminSessionCookie(c, token);
  return c.json({ authenticated: true });
});

adminRoutes.post('/auth/logout', (c) => {
  clearAdminSessionCookie(c);
  return c.json({ authenticated: false });
});

adminRoutes.get('/auth/me', (c) => {
  return c.json({ authenticated: isAuthenticated(c) });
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
adminRoutes.get('/snapshot', (c) => {
  const payload: AdminSnapshotPayload = {
    compliance: getComplianceConfig(),
    portal: getPortalConfig(),
    profile: getProfileConfig(),
    projects: listProjects(),
    notes: listNotes(),
    skills: listSkills(),
    timeline: listTimeline(),
    socials: listSocials(),
    media: listMediaAssets(),
  };
  return c.json(payload);
});

// --- Site Configs ---
adminRoutes.put('/config/compliance', async (c) => {
  const parsed = await parseJson(c.req.raw, SiteComplianceConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(setConfigValue('compliance', parsed.data));
});

adminRoutes.put('/config/portal', async (c) => {
  const parsed = await parseJson(c.req.raw, PortalConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(setConfigValue('portal', parsed.data));
});

adminRoutes.put('/config/profile', async (c) => {
  const parsed = await parseJson(c.req.raw, ProfileConfigSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(setConfigValue('profile', parsed.data));
});

// --- Projects CRUD ---
adminRoutes.post('/projects', async (c) => {
  const parsed = await parseJson(c.req.raw, ProjectInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    return c.json(createProject(parsed.data), 201);
  } catch (err) {
    const message = err instanceof Error && err.message.includes('UNIQUE')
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
    const updated = updateProject(id, parsed.data);
    if (!updated) return c.json({ error: 'Project not found' }, 404);
    return c.json(updated);
  } catch (err) {
    const message = err instanceof Error && err.message.includes('UNIQUE')
      ? '项目 Slug 与其他项目冲突'
      : '更新项目失败';
    return c.json({ error: message }, 409);
  }
});

adminRoutes.delete('/projects/:id', (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid project id' }, 400);
  if (!deleteProject(id)) return c.json({ error: 'Project not found' }, 404);
  return c.json({ ok: true });
});

// --- Study Notes CRUD ---
adminRoutes.post('/notes', async (c) => {
  const parsed = await parseJson(c.req.raw, NoteInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  try {
    return c.json(createNote(parsed.data), 201);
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
    const updated = updateNote(id, parsed.data);
    if (!updated) return c.json({ error: 'Note not found' }, 404);
    return c.json(updated);
  } catch (err) {
    const message =
      err instanceof Error && err.message.includes('UNIQUE')
        ? '手记 Slug 与其他手记冲突'
        : '更新手记失败';
    return c.json({ error: message }, 409);
  }
});

adminRoutes.delete('/notes/:id', (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid note id' }, 400);
  if (!deleteNote(id)) return c.json({ error: 'Note not found' }, 404);
  return c.json({ ok: true });
});

// --- Skills CRUD ---
adminRoutes.post('/skills', async (c) => {
  const parsed = await parseJson(c.req.raw, SkillInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(createSkill(parsed.data), 201);
});

adminRoutes.put('/skills/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid skill id' }, 400);
  const parsed = await parseJson(c.req.raw, SkillInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = updateSkill(id, parsed.data);
  if (!updated) return c.json({ error: 'Skill not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/skills/:id', (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid skill id' }, 400);
  if (!deleteSkill(id)) return c.json({ error: 'Skill not found' }, 404);
  return c.json({ ok: true });
});

// --- Timeline CRUD ---
adminRoutes.post('/timeline', async (c) => {
  const parsed = await parseJson(c.req.raw, TimelineInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(createTimeline(parsed.data), 201);
});

adminRoutes.put('/timeline/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid timeline id' }, 400);
  const parsed = await parseJson(c.req.raw, TimelineInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = updateTimeline(id, parsed.data);
  if (!updated) return c.json({ error: 'Timeline item not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/timeline/:id', (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid timeline id' }, 400);
  if (!deleteTimeline(id)) return c.json({ error: 'Timeline item not found' }, 404);
  return c.json({ ok: true });
});

// --- Social Links CRUD ---
adminRoutes.post('/socials', async (c) => {
  const parsed = await parseJson(c.req.raw, SocialLinkInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  return c.json(createSocial(parsed.data), 201);
});

adminRoutes.put('/socials/:id', async (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid social id' }, 400);
  const parsed = await parseJson(c.req.raw, SocialLinkInputSchema);
  if (!parsed.ok) return c.json({ error: parsed.error }, 400);
  const updated = updateSocial(id, parsed.data);
  if (!updated) return c.json({ error: 'Social link not found' }, 404);
  return c.json(updated);
});

adminRoutes.delete('/socials/:id', (c) => {
  const id = parseIdParam(c.req.param('id'));
  if (!id) return c.json({ error: 'Invalid social id' }, 400);
  if (!deleteSocial(id)) return c.json({ error: 'Social link not found' }, 404);
  return c.json({ ok: true });
});

// --- Image Uploads (WebP conversion via sharp with safe fallback) ---
adminRoutes.get('/uploads', (c) => {
  return c.json(listMediaAssets());
});

adminRoutes.post('/uploads', async (c) => {
  const formData = await c.req.formData().catch(() => null);
  if (!formData) return c.json({ error: '无效的表单上传请求' }, 400);

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return c.json({ error: '未检测到上传文件字段 file' }, 400);
  }
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    return c.json({ error: '图片大小需在 1B 至 5MB 之间' }, 400);
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageType(rawBuffer);
  if (!detected) {
    return c.json({ error: '仅支持 PNG、JPEG、WebP 或 GIF 图片格式' }, 400);
  }

  let outputBuffer: Buffer<ArrayBufferLike> = rawBuffer;
  let outputExt = detected.ext;
  let outputMime = detected.mime;

  // Preserve animated GIFs directly, convert static images to compact WebP when sharp is available
  if (detected.ext !== 'gif') {
    try {
      const sharpMod = await import('sharp');
      const sharpFn = sharpMod.default;
      outputBuffer = await sharpFn(rawBuffer, { failOn: 'error' })
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84, effort: 4 })
        .toBuffer();
      outputExt = 'webp';
      outputMime = 'image/webp';
    } catch {
      // Fallback to validated original buffer if sharp binary is unavailable
    }
  }

  const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${outputExt}`;
  const destPath = path.join(config.uploadDir, filename);
  await fs.promises.writeFile(destPath, outputBuffer);

  const asset = recordMediaAsset(filename, `/uploads/${filename}`, outputMime, outputBuffer.length);
  return c.json(asset, 201);
});

adminRoutes.delete('/uploads/:filename', async (c) => {
  const filename = c.req.param('filename');
  if (!/^[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|gif)$/.test(filename)) {
    return c.json({ error: 'Invalid filename' }, 400);
  }

  const resolved = path.resolve(config.uploadDir, filename);
  const rootDir = path.resolve(config.uploadDir);
  if (!resolved.startsWith(rootDir + path.sep)) {
    return c.json({ error: 'Forbidden path' }, 403);
  }

  await fs.promises.unlink(resolved).catch(() => undefined);
  deleteMediaAssetByFilename(filename);
  return c.json({ ok: true });
});

// --- SQLite Single-File Backup Download ---
adminRoutes.get('/backup', async (c) => {
  const buf = await createSnapshotBuffer();
  const stamp = new Date().toISOString().slice(0, 10);
  c.header('Content-Type', 'application/x-sqlite3');
  c.header('Content-Disposition', `attachment; filename="viikly-backup-${stamp}.db"`);
  c.header('Cache-Control', 'no-store');
  return c.body(new Uint8Array(buf));
});
