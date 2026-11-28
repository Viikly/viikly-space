import type {
  ProbeResponsePayload,
  ProbeState,
  ProjectItem,
  SubdomainProbeItem,
} from '@viikly/shared';
import { listProjects } from '../db/database.js';

const CACHE_TTL_SECONDS = 60;
const PROBE_TIMEOUT_MS = 3500;
const USER_AGENT = 'Viikly-Probe/1.0 (+https://viikly.com)';
export const PROBE_HEADER = 'x-viikly-probe';

function isIpv4Literal(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

function parseIpv6Hextets(ip: string): number[] | null {
  const raw = ip.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!raw || !raw.includes(':')) return null;

  const dblIdx = raw.indexOf('::');
  if (dblIdx !== -1 && raw.indexOf('::', dblIdx + 2) !== -1) return null;

  const [leftRaw, rightRaw] = dblIdx === -1 ? [raw, ''] : raw.split('::');
  const parsePart = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1 || !isIpv4Literal(tok)) return null;
        const octets = tok.split('.').map(Number);
        out.push(((octets[0] << 8) | octets[1]) >>> 0, ((octets[2] << 8) | octets[3]) >>> 0);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(Number.parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parsePart(leftRaw);
  const right = parsePart(rightRaw);
  if (!left || !right) return null;

  if (dblIdx === -1) {
    return left.length === 8 ? left : null;
  }
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...Array<number>(missing).fill(0), ...right];
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  if (!clean) return true;

  if (isIpv4Literal(clean)) {
    const [a, b, c] = clean.split('.').map(Number);
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && c === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a >= 224) return true;
    return false;
  }

  const h = parseIpv6Hextets(clean);
  if (h) {
    const isZeroPrefix = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;
    if (isZeroPrefix && h[5] === 0xffff) {
      const mappedIpv4 = `${(h[6] >> 8) & 0xff}.${h[6] & 0xff}.${(h[7] >> 8) & 0xff}.${h[7] & 0xff}`;
      return isPrivateOrReservedIp(mappedIpv4);
    }
    if (isZeroPrefix && h[5] === 0 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true;
    if ((h[0] & 0xfe00) === 0xfc00) return true;
    if ((h[0] & 0xffc0) === 0xfe80) return true;
    if ((h[0] & 0xff00) === 0xff00) return true;
    return false;
  }

  return true;
}

export function isAllowedProbeTarget(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  if (parsed.username || parsed.password) {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || isIpv4Literal(host) || host.includes(':') || parseIpv6Hextets(host) !== null) {
    return false;
  }

  // Reject /api/* targets to prevent probe self-recursion
  if (parsed.pathname === '/api' || parsed.pathname.startsWith('/api/')) {
    return false;
  }

  return host === 'viikly.com' || host.endsWith('.viikly.com');
}

async function safeFetchProbe(
  rawUrl: string,
  method: 'HEAD' | 'GET',
  hopsLeft = 1
): Promise<{ statusCode: number }> {
  if (!isAllowedProbeTarget(rawUrl)) {
    throw new Error('Disallowed probe target');
  }

  const res = await fetch(rawUrl, {
    method,
    redirect: 'manual',
    headers: {
      'User-Agent': USER_AGENT,
      'X-Viikly-Probe': '1',
    },
    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
  });

  // Drain/cancel body to release socket immediately in Workers runtime
  await res.body?.cancel().catch(() => undefined);

  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (hopsLeft <= 0 || !location) {
      throw new Error('Disallowed or exhausted redirect');
    }
    const nextUrl = new URL(location, rawUrl).toString();
    if (!isAllowedProbeTarget(nextUrl)) {
      throw new Error('Blocked redirect outside *.viikly.com');
    }
    return safeFetchProbe(nextUrl, method, hopsLeft - 1);
  }

  return { statusCode: res.status };
}

async function probeSingleProject(project: ProjectItem): Promise<SubdomainProbeItem> {
  const checkedAt = new Date().toISOString();

  if (project.status === 'ARCHIVED' || !isAllowedProbeTarget(project.subdomainUrl)) {
    return {
      projectId: project.id,
      slug: project.slug,
      subdomainLabel: project.subdomainLabel,
      url: project.subdomainUrl,
      state: project.status === 'DEV' ? 'DEV' : 'OFFLINE',
      statusCode: null,
      latencyMs: null,
      checkedAt,
    };
  }

  const startedAt = performance.now();
  try {
    let response = await safeFetchProbe(project.subdomainUrl, 'HEAD', 1);
    if (response.statusCode === 405) {
      response = await safeFetchProbe(project.subdomainUrl, 'GET', 1);
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    let state: ProbeState = 'ONLINE';
    if (response.statusCode >= 500 || response.statusCode === 0) {
      state = project.status === 'DEV' ? 'DEV' : 'OFFLINE';
    } else if (response.statusCode >= 400) {
      state = 'DEGRADED';
    }

    return {
      projectId: project.id,
      slug: project.slug,
      subdomainLabel: project.subdomainLabel,
      url: project.subdomainUrl,
      state,
      statusCode: response.statusCode,
      latencyMs,
      checkedAt,
    };
  } catch {
    return {
      projectId: project.id,
      slug: project.slug,
      subdomainLabel: project.subdomainLabel,
      url: project.subdomainUrl,
      state: project.status === 'DEV' ? 'DEV' : 'OFFLINE',
      statusCode: null,
      latencyMs: null,
      checkedAt,
    };
  }
}

export interface ProbeExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

export async function getSubdomainProbes(
  db: D1Database,
  requestUrl: string,
  ctx?: ProbeExecutionContext
): Promise<ProbeResponsePayload> {
  const cacheStorage = typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }) : null;
  const edgeCache = cacheStorage?.default;
  const cacheKeyUrl = new URL('/__internal/probe-cache-v1', requestUrl).toString();
  const cacheReq = new Request(cacheKeyUrl, { method: 'GET' });

  if (edgeCache) {
    const cachedRes = await edgeCache.match(cacheReq);
    if (cachedRes) {
      const cachedItems = (await cachedRes.json()) as SubdomainProbeItem[];
      return {
        items: cachedItems,
        cached: true,
        ttlSeconds: CACHE_TTL_SECONDS,
      };
    }
  }

  const portalProjects = await listProjects(db, { portalOnly: true });
  const items = await Promise.all(portalProjects.map(probeSingleProject));

  if (edgeCache) {
    const cacheRes = new Response(JSON.stringify(items), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
      },
    });
    if (ctx) {
      ctx.waitUntil(edgeCache.put(cacheReq, cacheRes));
    } else {
      await edgeCache.put(cacheReq, cacheRes);
    }
  }

  return {
    items,
    cached: false,
    ttlSeconds: CACHE_TTL_SECONDS,
  };
}
