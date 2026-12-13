import type { NoteItem } from '@viikly/shared';
import { notePermalink, parseD1Date } from './feeds.js';

/**
 * Article-level SEO for me.viikly.com/notes/* (#3).
 *
 * The SPA shell (index.html) is the same for every route, so crawlers and link-preview bots
 * (QQ / WeChat / X / Discord) only ever saw the generic site title. The Worker fetches that
 * shell and, with HTMLRewriter, swaps in the note's own title / description and appends
 * canonical + Open Graph + JSON-LD. Everything here is pure string building so it can be
 * unit-tested outside workerd; routes/notePages.ts does the streaming rewrite.
 */

/** Same rule as the SPA router and NoteInputSchema. */
export const NOTE_PAGE_SLUG_RE = /^[a-z0-9-]{1,80}$/;

/** Station name the me site uses for the notes deck (lineConfig.ts: VK02 手记). */
export const NOTES_STATION_LABEL = 'VK02 手记';

export interface PageSeo {
  title: string;
  description: string;
  canonical: string;
  /** 404 pages get `noindex` and no canonical/OG. */
  notFound: boolean;
  ogType: 'website' | 'article';
  siteName: string;
  image?: string;
  publishedTime?: string;
  modifiedTime?: string;
  tags?: string[];
  author?: string;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** One-line plain description, clipped for search snippets. */
export function clipDescription(raw: string, max = 160): string {
  const flat = raw.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function isoDate(raw: string): string {
  return parseD1Date(raw).toISOString();
}

export function noteArticleSeo(
  note: NoteItem,
  ctx: { siteUrl: string; siteName: string; author: string; image?: string }
): PageSeo {
  return {
    title: `${note.title} · ${NOTES_STATION_LABEL} // ${ctx.siteName}`,
    description: clipDescription(note.summary),
    canonical: notePermalink(ctx.siteUrl, note.slug),
    notFound: false,
    ogType: 'article',
    siteName: ctx.siteName,
    image: ctx.image,
    publishedTime: isoDate(note.createdAt),
    modifiedTime: isoDate(note.updatedAt),
    tags: note.tags,
    author: ctx.author,
  };
}

export function notesIndexSeo(ctx: { siteUrl: string; siteName: string; author: string }): PageSeo {
  return {
    title: `${NOTES_STATION_LABEL} · ${ctx.author} // ${ctx.siteName}`,
    description: clipDescription(`${ctx.author} 的观测手记：学习笔记、工程记录与想法。`),
    canonical: `${ctx.siteUrl.replace(/\/+$/, '')}/notes`,
    notFound: false,
    ogType: 'website',
    siteName: ctx.siteName,
  };
}

export function notesMapSeo(ctx: { siteUrl: string; siteName: string; author: string }): PageSeo {
  return {
    title: `手记线网图 · ${NOTES_STATION_LABEL} // ${ctx.siteName}`,
    description: clipDescription(`${ctx.author} 的手记线网图：标签是线路，手记是车站，同属多个标签的手记是换乘站。`),
    canonical: `${ctx.siteUrl.replace(/\/+$/, '')}/notes/map`,
    notFound: false,
    ogType: 'website',
    siteName: ctx.siteName,
  };
}

export function notFoundSeo(siteName: string): PageSeo {
  return {
    title: `VK?? · 此站不存在 // ${siteName}`,
    description: '这一站不存在，或者这篇手记还没有发车。',
    canonical: '',
    notFound: true,
    ogType: 'website',
    siteName,
  };
}

/** `<script type="application/ld+json">` must not contain a literal `</script>`. */
export function jsonLdScript(data: unknown): string {
  const json = JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return `<script type="application/ld+json">${json}</script>`;
}

/** Tags appended to `<head>`; every value is escaped. */
export function buildHeadTags(seo: PageSeo): string {
  const meta = (attr: 'name' | 'property', key: string, value: string) =>
    `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;

  if (seo.notFound) return '<meta name="robots" content="noindex" />';

  const out: string[] = [
    `<link rel="canonical" href="${escapeHtml(seo.canonical)}" />`,
    meta('property', 'og:type', seo.ogType),
    meta('property', 'og:site_name', seo.siteName),
    meta('property', 'og:title', seo.title),
    meta('property', 'og:description', seo.description),
    meta('property', 'og:url', seo.canonical),
    meta('property', 'og:locale', 'zh_CN'),
  ];
  if (seo.image) {
    out.push(meta('property', 'og:image', seo.image));
    out.push(meta('property', 'og:image:width', '1200'));
    out.push(meta('property', 'og:image:height', '630'));
  }
  out.push(meta('name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary'));
  out.push(meta('name', 'twitter:title', seo.title));
  out.push(meta('name', 'twitter:description', seo.description));
  if (seo.image) out.push(meta('name', 'twitter:image', seo.image));

  if (seo.ogType === 'article') {
    if (seo.publishedTime) out.push(meta('property', 'article:published_time', seo.publishedTime));
    if (seo.modifiedTime) out.push(meta('property', 'article:modified_time', seo.modifiedTime));
    for (const tag of seo.tags ?? []) out.push(meta('property', 'article:tag', tag));
    out.push(
      jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: seo.title.split(' · ')[0],
        description: seo.description,
        url: seo.canonical,
        mainEntityOfPage: seo.canonical,
        datePublished: seo.publishedTime,
        dateModified: seo.modifiedTime,
        keywords: seo.tags?.join(', ') || undefined,
        inLanguage: 'zh-CN',
        ...(seo.image ? { image: seo.image } : {}),
        ...(seo.author ? { author: { '@type': 'Person', name: seo.author } } : {}),
      })
    );
  }
  return out.join('\n    ');
}
