import { Hono } from 'hono';
import type { MePublicPayload, PortalPublicPayload, SpotlightPublicPayload } from '@viikly/shared';
import {
  getComplianceConfig,
  getPortalConfig,
  getProfileConfig,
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
    skills: listSkills(),
    timeline: listTimeline(),
    socials: listSocials(),
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/probe', async (c) => {
  const payload = await getSubdomainProbes();
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});

publicRoutes.get('/public/spotlight', (c) => {
  const payload: SpotlightPublicPayload = {
    projects: listProjects(),
    notes: [],
    socials: listSocials(),
  };
  c.header('Cache-Control', 'no-store');
  return c.json(payload);
});
