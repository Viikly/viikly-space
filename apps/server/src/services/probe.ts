import net from 'node:net';
import type { ProbeResponsePayload, ProbeState, ProjectItem, SubdomainProbeItem } from '@viikly/shared';
import { listProjects } from '../db/database.js';

const CACHE_TTL_MS = 60_000;
const PROBE_TIMEOUT_MS = 3500;

interface CacheEntry {
  expiresAt: number;
  items: SubdomainProbeItem[];
}

let cacheEntry: CacheEntry | null = null;
let inFlightProbe: Promise<SubdomainProbeItem[]> | null = null;

function isAllowedProbeTarget(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return false;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || net.isIP(host) !== 0) {
    return false;
  }

  return host === 'viikly.com' || host.endsWith('.viikly.com');
}

async function probeSingleProject(project: ProjectItem): Promise<SubdomainProbeItem> {
  const checkedAt = new Date().toISOString();

  if (project.status === 'ARCHIVED') {
    return {
      projectId: project.id,
      slug: project.slug,
      subdomainLabel: project.subdomainLabel,
      url: project.subdomainUrl,
      state: 'OFFLINE',
      statusCode: null,
      latencyMs: null,
      checkedAt,
    };
  }

  if (!isAllowedProbeTarget(project.subdomainUrl)) {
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
    let response = await fetch(project.subdomainUrl, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      headers: {
        'User-Agent': 'Viikly-Probe/1.0 (+https://viikly.com)',
      },
    });

    if (response.status === 405) {
      response.body?.cancel().catch(() => undefined);
      response = await fetch(project.subdomainUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        headers: {
          'User-Agent': 'Viikly-Probe/1.0 (+https://viikly.com)',
        },
      });
    }

    response.body?.cancel().catch(() => undefined);
    const latencyMs = Math.max(1, Math.round(performance.now() - startedAt));

    let state: ProbeState = 'ONLINE';
    if (response.status >= 500) {
      state = project.status === 'DEV' ? 'DEV' : 'OFFLINE';
    } else if (response.status >= 400) {
      state = 'DEGRADED';
    }

    return {
      projectId: project.id,
      slug: project.slug,
      subdomainLabel: project.subdomainLabel,
      url: project.subdomainUrl,
      state,
      statusCode: response.status,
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

export async function getSubdomainProbes(): Promise<ProbeResponsePayload> {
  const now = Date.now();
  if (cacheEntry && cacheEntry.expiresAt > now) {
    return {
      items: cacheEntry.items,
      cached: true,
      ttlSeconds: Math.round(CACHE_TTL_MS / 1000),
    };
  }

  if (!inFlightProbe) {
    inFlightProbe = (async () => {
      const portalProjects = listProjects({ portalOnly: true });
      const items = await Promise.all(portalProjects.map(probeSingleProject));
      cacheEntry = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        items,
      };
      return items;
    })().finally(() => {
      inFlightProbe = null;
    });
  }

  const items = await inFlightProbe;
  return {
    items,
    cached: false,
    ttlSeconds: Math.round(CACHE_TTL_MS / 1000),
  };
}
