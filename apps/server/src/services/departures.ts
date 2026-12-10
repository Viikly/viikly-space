import type {
  DepartureItem,
  DepartureKind,
  DeparturesPayload,
  GitHubActivitySnapshot,
  NoteItem,
  NowStatus,
  ProjectItem,
} from '@viikly/shared';
import { listNotes, listProjects } from '../db/database.js';
import { parseD1Date } from './feeds.js';
import { getGitHubSnapshot, getNowStatus } from './github.js';

export const DEPARTURES_LIMIT = 12;
export const DEPARTURES_CACHE_SECONDS = 300;
const PER_KIND_LIMIT = 6;
const NEW_ARRIVAL_MS = 3 * 24 * 60 * 60 * 1000;

const TRACKS: Record<DepartureKind, number> = { code: 1, now: 2, note: 3, project: 4 };

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

export interface DepartureSources {
  notes: NoteItem[];
  github: GitHubActivitySnapshot | null;
  now: NowStatus;
  projects: ProjectItem[];
}

/** Pure merge step, kept separate from D1 so it can be tested directly. */
export function buildDepartures(src: DepartureSources, now: Date = new Date()): DeparturesPayload {
  const items: DepartureItem[] = [];

  const notes = src.notes
    .filter((n) => n.published)
    .map((n) => ({ n, at: parseD1Date(n.createdAt) }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, PER_KIND_LIMIT);
  for (const { n, at } of notes) {
    items.push({
      id: `note:${n.slug}`,
      kind: 'note',
      at: at.toISOString(),
      title: clip(n.title, 60),
      detail: clip(n.category, 40),
      href: `/notes/${encodeURIComponent(n.slug)}`,
      track: TRACKS.note,
      remark: now.getTime() - at.getTime() <= NEW_ARRIVAL_MS ? '新着' : `${n.readingMinutes} min`,
    });
  }

  // The snapshot only ever holds public repositories (#4 queries privacy: PUBLIC).
  for (const repo of (src.github?.recentRepos ?? []).slice(0, PER_KIND_LIMIT)) {
    const at = new Date(repo.pushedAt);
    if (Number.isNaN(at.getTime()) || !isHttps(repo.url)) continue;
    items.push({
      id: `code:${repo.name}`,
      kind: 'code',
      at: at.toISOString(),
      title: clip(repo.name, 60),
      detail: clip(repo.language || repo.description, 40),
      href: repo.url,
      track: TRACKS.code,
      remark: repo.stars > 0 ? `★${repo.stars}` : '—',
    });
  }

  const nowAt = new Date(src.now.updatedAt);
  if (src.now.enabled && src.now.headline && !Number.isNaN(nowAt.getTime())) {
    items.push({
      id: 'now',
      kind: 'now',
      at: nowAt.toISOString(),
      title: clip(src.now.headline, 60),
      detail: clip(src.now.body, 60),
      href: '/#now',
      track: TRACKS.now,
      remark: src.now.items.length ? `${src.now.items.length} 件` : '—',
    });
  }

  const projects = src.projects
    .filter((p) => p.status === 'LIVE' && p.showOnMe && isHttps(p.subdomainUrl))
    .map((p) => ({ p, at: parseD1Date(p.updatedAt) }))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, PER_KIND_LIMIT);
  for (const { p, at } of projects) {
    items.push({
      id: `project:${p.slug}`,
      kind: 'project',
      at: at.toISOString(),
      title: clip(p.title, 60),
      detail: clip(p.subdomainLabel, 40),
      href: p.subdomainUrl,
      track: TRACKS.project,
      remark: 'LIVE',
    });
  }

  items.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
  return { items: items.slice(0, DEPARTURES_LIMIT), generatedAt: now.toISOString() };
}

export async function getDepartures(db: D1Database, now: Date = new Date()): Promise<DeparturesPayload> {
  const [notes, github, nowStatus, projects] = await Promise.all([
    listNotes(db, { publishedOnly: true }),
    getGitHubSnapshot(db),
    getNowStatus(db),
    listProjects(db, { meOnly: true }),
  ]);
  return buildDepartures({ notes, github, now: nowStatus, projects }, now);
}
