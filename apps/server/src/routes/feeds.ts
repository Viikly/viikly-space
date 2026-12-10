import { Hono } from 'hono';
import { getComplianceConfig, getProfileConfig, listNotes } from '../db/database.js';
import { type AppEnv, getRequestHostname, isLocalRequestHost } from '../env.js';
import { DEFAULT_ME_SITE_URL, buildNotesRss, buildSitemap } from '../services/feeds.js';

/**
 * Dynamic /rss.xml and /sitemap.xml for me.viikly.com.
 * Only reachable in production once `me.viikly.com/rss.xml` and `me.viikly.com/sitemap.xml`
 * Worker routes are added (planned together with the v3 `/notes/:slug` page, #23).
 */
export const feedRoutes = new Hono<AppEnv>();

const FEED_CACHE = 'public, max-age=600, stale-while-revalidate=3600';

function siteUrlFor(hostname: string): string {
  return isLocalRequestHost(hostname) ? '' : DEFAULT_ME_SITE_URL;
}

feedRoutes.get('/rss.xml', async (c) => {
  const hostname = getRequestHostname(c);
  if (hostname === 'viikly.com' || hostname === 'www.viikly.com') return c.notFound();
  const [compliance, profile, notes] = await Promise.all([
    getComplianceConfig(c.env.DB),
    getProfileConfig(c.env.DB),
    listNotes(c.env.DB, { publishedOnly: true }),
  ]);
  const site = siteUrlFor(hostname) || new URL(c.req.url).origin;
  const xml = buildNotesRss(
    { siteUrl: site, title: `${profile.name} // Field Notes · ${compliance.siteName}`, description: profile.bio },
    notes
  );
  return c.body(xml, 200, { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': FEED_CACHE });
});

feedRoutes.get('/sitemap.xml', async (c) => {
  const hostname = getRequestHostname(c);
  if (hostname === 'viikly.com' || hostname === 'www.viikly.com') return c.notFound();
  const notes = await listNotes(c.env.DB, { publishedOnly: true });
  const site = siteUrlFor(hostname) || new URL(c.req.url).origin;
  return c.body(buildSitemap(site, notes), 200, {
    'Content-Type': 'application/xml; charset=utf-8',
    'Cache-Control': FEED_CACHE,
  });
});
