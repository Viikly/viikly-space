import { Hono } from 'hono';
import type { Context } from 'hono';
import { getComplianceConfig, getNoteBySlug, getProfileConfig } from '../db/database.js';
import { type AppEnv, getR2PublicBaseUrl, getRequestHostname, isLocalRequestHost } from '../env.js';
import { ticketImageUrl } from '../services/noteTicket.js';
import { DEFAULT_ME_SITE_URL } from '../services/feeds.js';
import {
  NOTE_PAGE_SLUG_RE,
  type PageSeo,
  buildHeadTags,
  noteArticleSeo,
  notFoundSeo,
  notesIndexSeo,
  notesMapSeo,
} from '../services/noteSeo.js';

/**
 * Article-level SEO for me.viikly.com/notes and /notes/:slug (#3).
 *
 * Needs the Worker routes `me.viikly.com/notes` and `me.viikly.com/notes/*` (wrangler.jsonc).
 * The SPA shell is fetched from `/` on the same host, which is NOT a Worker route, so the
 * subrequest goes straight to Pages and can never loop back here. `X-Viikly-Shell` marks the
 * subrequest anyway, and a request that already carries it is refused (belt and braces, and
 * the guard that matters in local `wrangler dev`, where every path hits the Worker).
 */
export const notePageRoutes = new Hono<AppEnv>();

export const SHELL_LOOP_HEADER = 'X-Viikly-Shell';

function isPortalHost(hostname: string): boolean {
  return hostname === 'viikly.com' || hostname === 'www.viikly.com';
}

/** Where the SPA index.html lives: optional ME_SHELL_ORIGIN (local tests), else this host. */
function shellUrl(c: Context<AppEnv>): string {
  const configured = String(c.env.ME_SHELL_ORIGIN ?? '').trim().replace(/\/+$/, '');
  const origin = configured || new URL(c.req.url).origin;
  return `${origin}/`;
}

async function siteContext(c: Context<AppEnv>) {
  const hostname = getRequestHostname(c);
  const siteUrl = isLocalRequestHost(hostname) ? new URL(c.req.url).origin : DEFAULT_ME_SITE_URL;
  const [compliance, profile] = await Promise.all([
    getComplianceConfig(c.env.DB),
    getProfileConfig(c.env.DB),
  ]);
  return { siteUrl, siteName: compliance.siteName, author: profile.name };
}

async function renderShell(c: Context<AppEnv>, seo: PageSeo): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await fetch(shellUrl(c), {
      headers: { [SHELL_LOOP_HEADER]: '1', Accept: 'text/html' },
      redirect: 'manual',
    });
  } catch (err) {
    console.warn(JSON.stringify({ message: 'note shell fetch failed', error: String(err) }));
    return c.text('Bad Gateway', 502);
  }
  const type = upstream.headers.get('content-type') || '';
  if (!upstream.ok || !type.includes('text/html')) {
    console.warn(JSON.stringify({ message: 'note shell unusable', status: upstream.status, type }));
    return c.text('Bad Gateway', 502);
  }

  const rewritten = new HTMLRewriter()
    .on('head > title', {
      element(el) {
        el.setInnerContent(seo.title);
      },
    })
    .on('head > meta[name="description"]', {
      element(el) {
        el.setAttribute('content', seo.description);
      },
    })
    .on('head', {
      element(el) {
        el.append(`\n    ${buildHeadTags(seo)}\n  `, { html: true });
      },
    })
    .transform(upstream);

  const headers = new Headers();
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-cache');
  const hsts = upstream.headers.get('strict-transport-security');
  if (hsts) headers.set('Strict-Transport-Security', hsts);
  if (seo.notFound) headers.set('X-Robots-Tag', 'noindex');
  return new Response(rewritten.body, { status: seo.notFound ? 404 : 200, headers });
}

notePageRoutes.use('/notes', guard);
notePageRoutes.use('/notes/*', guard);

async function guard(c: Context<AppEnv>, next: () => Promise<void>) {
  if (c.req.header(SHELL_LOOP_HEADER)) return c.text('Loop Detected', 508);
  if (isPortalHost(getRequestHostname(c))) return c.notFound();
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return c.text('Method Not Allowed', 405);
  await next();
}

notePageRoutes.get('/notes', async (c) => renderShell(c, notesIndexSeo(await siteContext(c))));

notePageRoutes.get('/notes/*', async (c) => {
  const ctx = await siteContext(c);
  const rest = new URL(c.req.url).pathname.slice('/notes/'.length).replace(/\/+$/, '');
  if (!rest) return renderShell(c, notesIndexSeo(ctx));
  if (rest === 'map') return renderShell(c, notesMapSeo(ctx));

  let slug = '';
  try {
    slug = decodeURIComponent(rest);
  } catch {
    slug = '';
  }
  const note = NOTE_PAGE_SLUG_RE.test(slug)
    ? await getNoteBySlug(c.env.DB, slug, { publishedOnly: true })
    : null;
  if (!note) return renderShell(c, notFoundSeo(ctx.siteName));
  // #35: per-note share ticket, once the admin editor has uploaded one
  const image = (await ticketImageUrl(c.env.BUCKET, getR2PublicBaseUrl(c.env), note.slug)) ?? undefined;
  return renderShell(c, noteArticleSeo(note, { ...ctx, image }));
});
