import { Hono } from 'hono';
import type {
  MePublicPayload,
  NowPublicPayload,
  PortalPublicPayload,
  SpotlightPublicPayload,
} from '@viikly/shared';
import {
  getComplianceConfig,
  getPortalConfig,
  getProfileConfig,
  listNotes,
  listProjects,
  listSkills,
  listSocials,
  listTimeline,
} from '../db/database.js';
import type { AppEnv } from '../env.js';
import { getGitHubSnapshot, getNowStatus } from '../services/github.js';
import { type ProbeExecutionContext, PROBE_HEADER, getSubdomainProbes } from '../services/probe.js';

export const publicRoutes = new Hono<AppEnv>();

publicRoutes.get('/health', (c) => {
  return c.json({
    ok: true,
    service: 'viikly-api',
    runtime: 'cloudflare-workers',
    timestamp: new Date().toISOString(),
  });
});

publicRoutes.get('/public/portal', async (c) => {
  const [compliance, portal, projects] = await Promise.all([
    getComplianceConfig(c.env.DB),
    getPortalConfig(c.env.DB),
    listProjects(c.env.DB, { portalOnly: true }),
  ]);
  const payload: PortalPublicPayload = {
    compliance,
    portal,
    projects,
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/me', async (c) => {
  const [compliance, profile, projects, notes, skills, timeline, socials] = await Promise.all([
    getComplianceConfig(c.env.DB),
    getProfileConfig(c.env.DB),
    listProjects(c.env.DB, { meOnly: true }),
    listNotes(c.env.DB, { publishedOnly: true }),
    listSkills(c.env.DB),
    listTimeline(c.env.DB),
    listSocials(c.env.DB),
  ]);
  const payload: MePublicPayload = {
    compliance,
    profile,
    projects,
    notes,
    skills,
    timeline,
    socials,
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/notes', async (c) => {
  const notes = await listNotes(c.env.DB, { publishedOnly: true });
  c.header('Cache-Control', 'no-store');
  return c.json({ items: notes });
});

publicRoutes.get('/public/notes/:slug', async (c) => {
  const slug = c.req.param('slug').trim();
  const notes = await listNotes(c.env.DB, { publishedOnly: true });
  const note = notes.find((n) => n.slug === slug);
  if (!note) return c.json({ error: 'Note not found' }, 404);
  c.header('Cache-Control', 'no-store');
  return c.json(note);
});

publicRoutes.get('/public/now', async (c) => {
  const [now, github] = await Promise.all([getNowStatus(c.env.DB), getGitHubSnapshot(c.env.DB)]);
  const payload: NowPublicPayload = {
    now: now.enabled ? now : { ...now, headline: '', body: '', items: [] },
    github,
  };
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(payload);
});

publicRoutes.get('/public/probe', async (c) => {
  if (c.req.header(PROBE_HEADER) === '1') {
    return c.json({ error: 'Recursive probe rejected' }, 400);
  }
  let ctx: ProbeExecutionContext | undefined;
  try {
    ctx = c.executionCtx;
  } catch {
    ctx = undefined;
  }
  const payload = await getSubdomainProbes(c.env.DB, c.req.url, ctx);
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/spotlight', async (c) => {
  const [projects, publishedNotes, socials] = await Promise.all([
    listProjects(c.env.DB),
    listNotes(c.env.DB, { publishedOnly: true }),
    listSocials(c.env.DB),
  ]);
  const payload: SpotlightPublicPayload = {
    projects,
    notes: publishedNotes.map((n) => ({
      id: n.id,
      slug: n.slug,
      title: n.title,
      category: n.category,
      tags: n.tags,
      excerpt: n.summary,
      readingMinutes: n.readingMinutes,
      publishedAt: n.updatedAt || n.createdAt,
    })),
    socials,
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});
