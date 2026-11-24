import { Hono } from 'hono';
import type { MePublicPayload, PortalPublicPayload, SpotlightPublicPayload } from '@viikly/shared';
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
import { getSubdomainProbes } from '../services/probe.js';

export const publicRoutes = new Hono();

publicRoutes.get('/health', (c) => {
  return c.json({
    ok: true,
    service: 'viikly-api',
    timestamp: new Date().toISOString(),
  });
});

publicRoutes.get('/public/portal', (c) => {
  const payload: PortalPublicPayload = {
    compliance: getComplianceConfig(),
    portal: getPortalConfig(),
    projects: listProjects({ portalOnly: true }),
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/me', (c) => {
  const payload: MePublicPayload = {
    compliance: getComplianceConfig(),
    profile: getProfileConfig(),
    projects: listProjects({ meOnly: true }),
    notes: listNotes({ publishedOnly: true }),
    skills: listSkills(),
    timeline: listTimeline(),
    socials: listSocials(),
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/notes', (c) => {
  const notes = listNotes({ publishedOnly: true });
  c.header('Cache-Control', 'no-store');
  return c.json({ items: notes });
});

publicRoutes.get('/public/notes/:slug', (c) => {
  const slug = c.req.param('slug').trim();
  const note = listNotes({ publishedOnly: true }).find((n) => n.slug === slug);
  if (!note) return c.json({ error: 'Note not found' }, 404);
  c.header('Cache-Control', 'no-store');
  return c.json(note);
});

publicRoutes.get('/public/probe', async (c) => {
  const payload = await getSubdomainProbes();
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/spotlight', (c) => {
  const publishedNotes = listNotes({ publishedOnly: true });
  const payload: SpotlightPublicPayload = {
    projects: listProjects(),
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
    socials: listSocials(),
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});
