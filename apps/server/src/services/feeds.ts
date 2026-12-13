import type { NoteItem } from '@viikly/shared';

export const DEFAULT_ME_SITE_URL = 'https://me.viikly.com';
const MAX_FEED_ITEMS = 50;

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    // Strip characters that are illegal in XML 1.0
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '');
}

/** D1 `datetime('now')` values are UTC without a zone marker. */
export function parseD1Date(raw: string): Date {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

export function notePermalink(siteUrl: string, slug: string): string {
  return `${siteUrl.replace(/\/+$/, '')}/notes/${encodeURIComponent(slug)}`;
}

export interface FeedMeta {
  siteUrl: string;
  title: string;
  description: string;
}

/** RSS 2.0 for published notes, newest first. Notes must already be filtered to published. */
export function buildNotesRss(meta: FeedMeta, notes: NoteItem[]): string {
  const sorted = [...notes]
    .sort((a, b) => parseD1Date(b.createdAt).getTime() - parseD1Date(a.createdAt).getTime())
    .slice(0, MAX_FEED_ITEMS);
  const site = meta.siteUrl.replace(/\/+$/, '');
  const lastBuild = sorted.length
    ? new Date(Math.max(...sorted.map((n) => parseD1Date(n.updatedAt || n.createdAt).getTime())))
    : new Date(0);
  const items = sorted
    .map((n) => {
      const link = notePermalink(site, n.slug);
      const categories = [n.category, ...n.tags].map((t) => `      <category>${escapeXml(t)}</category>`).join('\n');
      return [
        '    <item>',
        `      <title>${escapeXml(n.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <description>${escapeXml(n.summary)}</description>`,
        `      <pubDate>${parseD1Date(n.createdAt).toUTCString()}</pubDate>`,
        categories,
        '    </item>',
      ].join('\n');
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(meta.title)}</title>
    <link>${escapeXml(site)}/</link>
    <description>${escapeXml(meta.description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${escapeXml(site)}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

export function buildSitemap(siteUrl: string, notes: NoteItem[]): string {
  const site = siteUrl.replace(/\/+$/, '');
  const urls = [
    `  <url><loc>${escapeXml(site)}/</loc></url>`,
    ...['/works', '/notes', '/notes/map', '/radar', '/guestbook', '/log'].map(
      (p) => `  <url><loc>${escapeXml(site)}${p}</loc></url>`
    ),
    ...notes.map((n) => {
      const lastmod = parseD1Date(n.updatedAt || n.createdAt).toISOString().slice(0, 10);
      return `  <url><loc>${escapeXml(notePermalink(site, n.slug))}</loc><lastmod>${lastmod}</lastmod></url>`;
    }),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}
