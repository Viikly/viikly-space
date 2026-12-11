import { Hono } from 'hono';
import type {
  MePublicPayload,
  NowPublicPayload,
  PortalPublicPayload,
  SpotlightPublicPayload,
  TurnstilePublicConfig,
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
import {
  type AppEnv,
  getCorsOrigins,
  getRequestHostname,
  getTurnstileSecret,
  getTurnstileSiteKey,
  isLocalRequestHost,
} from '../env.js';
import {
  createCacheDedupeStore,
  getEngagementSecret,
  readNoteEngagement,
  recordNoteEngagement,
} from '../services/engagement.js';
import { getGitHubSnapshot, getNowStatus } from '../services/github.js';
import { getNoteBacklinks, getNoteNetwork } from '../db/notenet.js';
import { getWeatherPublic } from '../services/weather.js';
import { getCompanionScript, toPublicCompanionScript } from '../services/companion.js';
import { AUDIO_PROXY_PREFIX, getSoundscapeConfig, serveAudioObject, toPublicSoundscape } from '../services/soundscape.js';
import { DEPARTURES_CACHE_SECONDS, getDepartures } from '../services/departures.js';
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

// Site key is public by design; `enabled` is false until both keys are configured.
publicRoutes.get('/public/turnstile', (c) => {
  const siteKey = getTurnstileSiteKey(c.env);
  const payload: TurnstilePublicConfig = {
    enabled: Boolean(siteKey && getTurnstileSecret(c.env)),
    siteKey,
  };
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(payload);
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

const NOTE_SLUG_RE = /^[a-z0-9-]{1,80}$/;

// Note network (#40): who links here, and the whole tag-line map
publicRoutes.get('/public/notes/:slug/backlinks', async (c) => {
  const slug = c.req.param('slug');
  if (!NOTE_SLUG_RE.test(slug)) return c.json({ error: 'Note not found' }, 404);
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(await getNoteBacklinks(c.env.DB, slug));
});

publicRoutes.get('/public/note-network', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(await getNoteNetwork(c.env.DB));
});

publicRoutes.get('/public/notes/:slug/engagement', async (c) => {
  const slug = c.req.param('slug');
  if (!NOTE_SLUG_RE.test(slug)) return c.json({ error: 'Note not found' }, 404);
  const payload = await readNoteEngagement(c.env.DB, slug);
  if (!payload) return c.json({ error: 'Note not found' }, 404);
  c.header('Cache-Control', 'no-store');
  return c.json(getEngagementSecret(c.env) ? payload : { ...payload, enabled: false, views: 0, likes: 0 });
});

for (const action of ['view', 'like'] as const) {
  publicRoutes.post(`/public/notes/:slug/${action}`, async (c) => {
    const slug = c.req.param('slug');
    if (!NOTE_SLUG_RE.test(slug)) return c.json({ error: 'Note not found' }, 404);

    // Browsers always send Origin on POST: only our own sites may count.
    const origin = c.req.header('origin');
    if (origin && !getCorsOrigins(c.env).includes(origin) && !isLocalRequestHost(getRequestHostname(c))) {
      return c.json({ error: 'Forbidden origin' }, 403);
    }

    let cache: Cache | undefined;
    try {
      cache = (globalThis.caches as CacheStorage & { default?: Cache } | undefined)?.default;
    } catch {
      cache = undefined;
    }
    const payload = await recordNoteEngagement({
      db: c.env.DB,
      secret: getEngagementSecret(c.env),
      slug,
      action,
      ip: c.req.header('cf-connecting-ip')?.trim() || 'local',
      dedupe: createCacheDedupeStore(cache),
    });
    if (!payload) return c.json({ error: 'Note not found' }, 404);
    c.header('Cache-Control', 'no-store');
    return c.json(payload);
  });
}

// Departures board (#34): aggregate once per host every 5 minutes at the edge.
publicRoutes.get('/public/departures', async (c) => {
  let cache: Cache | undefined;
  try {
    cache = (globalThis.caches as CacheStorage & { default?: Cache } | undefined)?.default;
  } catch {
    cache = undefined;
  }
  // Query strings never bust the cache
  const cacheKey = new Request(new URL('/api/public/departures', c.req.url).toString());
  const hit = await cache?.match(cacheKey).catch(() => undefined);
  if (hit) return new Response(hit.body, hit);

  const res = new Response(JSON.stringify(await getDepartures(c.env.DB)), {
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'Cache-Control': `public, max-age=${DEPARTURES_CACHE_SECONDS}`,
    },
  });
  if (cache) {
    const put = cache.put(cacheKey, res.clone()).catch(() => undefined);
    try {
      c.executionCtx.waitUntil(put);
    } catch {
      await put; // no ExecutionContext (tests)
    }
  }
  return res;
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

// Companion script (#45): situational mascot lines, rendered as plain text by the front-end
publicRoutes.get('/public/companion-script', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(toPublicCompanionScript(await getCompanionScript(c.env.DB)));
});

// Soundscape (#91): which uploaded audio plays for each sky phase / weather / train event
publicRoutes.get('/public/soundscape', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(toPublicSoundscape(await getSoundscapeConfig(c.env.DB)));
});

// Same-origin stream of uploaded audio, so Web Audio can route it without R2 CORS
publicRoutes.get('/public/audio/*', async (c) => {
  const path = new URL(c.req.url).pathname;
  const key = decodeURIComponent(path.slice(AUDIO_PROXY_PREFIX.length));
  return serveAudioObject(c.env.BUCKET, key, c.req.raw);
});

publicRoutes.get('/public/weather', async (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json(await getWeatherPublic(c.env.DB));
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
