import type { FriendLinkItem, RingPublicPayload } from '@viikly/shared';
import { isMissingSchemaError, listRingMembers, recordRingProbe } from '../db/community.js';
import { DEFAULT_ME_SITE_URL } from './feeds.js';

export const RING_NAME = '晴空環状線';
const PROBE_TIMEOUT_MS = 5_000;
const USER_AGENT = 'Viikly-Ring/1.0 (+https://viikly.com)';
const OWN_HOST_RE = /(^|\.)viikly\.com$/;
/** Free plan allows 50 subrequests per invocation; each member may take two (HEAD then GET). */
export const RING_PROBE_MAX = 20;

export type RingDirection = 'next' | 'prev' | 'random';

function normalizeHost(raw: string): string {
  const value = raw.trim().toLowerCase();
  if (!value) return '';
  try {
    const host = new URL(value.includes('://') ? value : `https://${value}`).hostname;
    return host.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Only public https hostnames: no credentials, IP literals or local names (the probe is a server-side fetch). */
export function isProbeableRingUrl(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false;
  const host = u.hostname.toLowerCase();
  if (!host.includes('.') || host.endsWith('.local') || host.endsWith('.internal') || host === 'localhost') return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) return false;
  return true;
}

/**
 * Pick the redirect target. Members that the probe marked `down` are skipped, but the
 * caller's own site still anchors the walk so prev/next stay consistent around it.
 */
export function pickRingTarget(
  members: FriendLinkItem[],
  direction: RingDirection,
  from: string,
  random: () => number = Math.random
): FriendLinkItem | null {
  const fromHost = normalizeHost(from);
  const at = fromHost ? members.findIndex((m) => normalizeHost(m.url) === fromHost) : -1;
  const usable = (m: FriendLinkItem, i: number) => m.ringStatus !== 'down' && i !== at;
  const n = members.length;
  if (direction === 'random') {
    const pool = members.filter(usable);
    return pool.length ? pool[Math.floor(random() * pool.length) % pool.length] : null;
  }
  const step = direction === 'next' ? 1 : -1;
  // Unknown visitor: next starts at the first station, prev at the last.
  let i = at === -1 ? (direction === 'next' ? -1 : n) : at;
  for (let k = 0; k < n; k++) {
    i = (i + step + n) % n;
    if (usable(members[i], i)) return members[i];
  }
  return null;
}

export async function resolveRingRedirect(db: D1Database, direction: RingDirection, from: string): Promise<string> {
  let members: FriendLinkItem[] = [];
  try {
    members = await listRingMembers(db);
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
  }
  // Every target comes from the owner-curated table and is re-checked: never an open redirect.
  const target = pickRingTarget(members, direction, from);
  return target && isProbeableRingUrl(target.url) ? target.url : `${DEFAULT_ME_SITE_URL}/`;
}

export async function getRingPublic(db: D1Database): Promise<RingPublicPayload> {
  try {
    const members = await listRingMembers(db);
    return {
      enabled: true,
      name: RING_NAME,
      members: members.map((m) => ({
        name: m.name,
        url: m.url,
        description: m.description,
        avatarUrl: m.avatarUrl,
        online: m.ringStatus !== 'down',
      })),
    };
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
    return { enabled: false, name: RING_NAME, members: [] };
  }
}

export async function probeRingMember(url: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  if (!isProbeableRingUrl(url)) return false;
  const attempt = async (method: 'HEAD' | 'GET') => {
    const res = await fetchImpl(url, {
      method,
      // A redirect already proves the site answers; never follow it to another host
      redirect: 'manual',
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    await res.body?.cancel().catch(() => undefined);
    return res.status;
  };
  try {
    let status = await attempt('HEAD');
    if (status === 405 || status === 403) status = await attempt('GET');
    return status > 0 && status < 400;
  } catch {
    return false;
  }
}

export interface RingProbeSummary {
  checked: number;
  up: number;
  down: number;
  checkedAt: string;
}

/** Cron: probe every member (our own hosts are always considered up). */
export async function probeRing(
  db: D1Database,
  fetchImpl: typeof fetch = fetch,
  now: Date = new Date()
): Promise<RingProbeSummary> {
  const at = now.toISOString();
  let members: FriendLinkItem[] = [];
  try {
    members = await listRingMembers(db);
  } catch (err) {
    if (!isMissingSchemaError(err)) throw err;
  }
  let up = 0;
  for (const m of members.slice(0, RING_PROBE_MAX)) {
    let host = '';
    try {
      host = new URL(m.url).hostname;
    } catch {
      /* invalid → probe fails */
    }
    const ok = OWN_HOST_RE.test(host) || (await probeRingMember(m.url, fetchImpl));
    await recordRingProbe(db, m.id, ok, at);
    if (ok) up++;
  }
  const checked = Math.min(members.length, RING_PROBE_MAX);
  return { checked, up, down: checked - up, checkedAt: at };
}
