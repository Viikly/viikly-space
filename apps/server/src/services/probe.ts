import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type {
  ProbeResponsePayload,
  ProbeState,
  ProjectItem,
  SubdomainProbeItem,
} from '@viikly/shared';
import { listProjects } from '../db/database.js';

const CACHE_TTL_MS = 60_000;
const PROBE_TIMEOUT_MS = 3500;
const USER_AGENT = 'Viikly-Probe/1.0 (+https://viikly.com)';

interface CacheEntry {
  expiresAt: number;
  items: SubdomainProbeItem[];
}

let cacheEntry: CacheEntry | null = null;
let inFlightProbe: Promise<SubdomainProbeItem[]> | null = null;

function parseIpv6Hextets(ip: string): number[] | null {
  const clean = ip.trim().toLowerCase().split('%')[0];
  if (!clean || net.isIPv6(clean) === false) return null;

  const dblIdx = clean.indexOf('::');
  if (dblIdx !== -1 && clean.indexOf('::', dblIdx + 2) !== -1) return null;

  const [leftRaw, rightRaw] = dblIdx === -1 ? [clean, ''] : clean.split('::');
  const parsePart = (part: string): number[] | null => {
    if (!part) return [];
    const tokens = part.split(':');
    const out: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1 || !net.isIPv4(tok)) return null;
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
  const clean = ip.trim().toLowerCase().split('%')[0];
  const version = net.isIP(clean);

  if (version === 4) {
    const [a, b, c] = clean.split('.').map(Number);
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT & Alibaba Cloud metadata)
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
    if (a >= 224) return true; // multicast & reserved 224.0.0.0/4+
    return false;
  }

  if (version === 6) {
    const h = parseIpv6Hextets(clean);
    if (!h) return true;
    const isZeroPrefix = h[0] === 0 && h[1] === 0 && h[2] === 0 && h[3] === 0 && h[4] === 0;
    // IPv4-mapped IPv6 ::ffff:0:0/96
    if (isZeroPrefix && h[5] === 0xffff) {
      const mappedIpv4 = `${(h[6] >> 8) & 0xff}.${h[6] & 0xff}.${(h[7] >> 8) & 0xff}.${h[7] & 0xff}`;
      return isPrivateOrReservedIp(mappedIpv4);
    }
    // Unspecified :: or loopback ::1
    if (isZeroPrefix && h[5] === 0 && h[6] === 0 && (h[7] === 0 || h[7] === 1)) return true;
    // Unique local fc00::/7
    if ((h[0] & 0xfe00) === 0xfc00) return true;
    // Link-local fe80::/10
    if ((h[0] & 0xffc0) === 0xfe80) return true;
    // Multicast ff00::/8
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

  const host = parsed.hostname.toLowerCase();
  if (!host || net.isIP(host) !== 0) {
    return false;
  }

  return host === 'viikly.com' || host.endsWith('.viikly.com');
}

async function resolveVerifiedAddresses(hostname: string): Promise<dns.LookupAddress[]> {
  const results = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  if (!results || results.length === 0) {
    throw new Error('DNS lookup returned no addresses');
  }
  for (const addr of results) {
    if (isPrivateOrReservedIp(addr.address)) {
      throw new Error(`Blocked probe target resolving to private/reserved IP: ${addr.address}`);
    }
  }
  return results;
}

async function safeHttpRequest(
  rawUrl: string,
  method: 'HEAD' | 'GET',
  hopsLeft = 1
): Promise<{ statusCode: number }> {
  if (!isAllowedProbeTarget(rawUrl)) {
    throw new Error('Disallowed probe target');
  }

  const parsed = new URL(rawUrl);
  const verifiedAddrs = await resolveVerifiedAddresses(parsed.hostname);
  const isHttps = parsed.protocol === 'https:';
  const defaultPort = isHttps ? 443 : 80;
  const port = parsed.port ? Number(parsed.port) : defaultPort;

  // Bind socket connection strictly to the verified DNS answer (no second DNS lookup / rebinding gap)
  const pinnedLookup = (
    _hostname: string,
    options: dns.LookupOptions | number,
    callback: (
      err: NodeJS.ErrnoException | null,
      address: string | dns.LookupAddress[],
      family?: number
    ) => void
  ) => {
    const wantAll = typeof options === 'object' && options !== null && Boolean(options.all);
    if (wantAll) {
      callback(null, verifiedAddrs);
    } else {
      callback(null, verifiedAddrs[0].address, verifiedAddrs[0].family);
    }
  };

  const result = await new Promise<{ statusCode: number; location?: string }>((resolve, reject) => {
    const req = (isHttps ? https.request : http.request)(
      {
        hostname: parsed.hostname,
        port,
        path: `${parsed.pathname}${parsed.search}`,
        method,
        headers: {
          'User-Agent': USER_AGENT,
          Host: parsed.host,
        },
        lookup: pinnedLookup as unknown as http.RequestOptions['lookup'],
        ...(isHttps ? { servername: parsed.hostname, rejectUnauthorized: true } : {}),
        timeout: PROBE_TIMEOUT_MS,
      },
      (res) => {
        res.resume();
        const locationHeader = Array.isArray(res.headers.location)
          ? res.headers.location[0]
          : res.headers.location;
        resolve({
          statusCode: res.statusCode ?? 0,
          location: locationHeader,
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Probe timeout'));
    });
    req.on('error', reject);
    req.end();
  });

  if (result.statusCode >= 300 && result.statusCode < 400) {
    if (hopsLeft <= 0 || !result.location) {
      throw new Error('Disallowed or exhausted redirect');
    }
    const nextUrl = new URL(result.location, parsed).toString();
    if (!isAllowedProbeTarget(nextUrl)) {
      throw new Error('Blocked redirect outside *.viikly.com');
    }
    return safeHttpRequest(nextUrl, method, hopsLeft - 1);
  }

  return { statusCode: result.statusCode };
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
    let response = await safeHttpRequest(project.subdomainUrl, 'HEAD', 1);
    if (response.statusCode === 405) {
      response = await safeHttpRequest(project.subdomainUrl, 'GET', 1);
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
