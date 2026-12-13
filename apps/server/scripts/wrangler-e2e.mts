import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type * as NodeSqlite from 'node:sqlite';
import { exportSqliteFile } from './export-sqlite-to-d1.mts';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof NodeSqlite;

const SERVER_DIR = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(SERVER_DIR, '..', '..');
const WRANGLER_BIN = path.join(path.dirname(require.resolve('wrangler/package.json')), 'bin', 'wrangler.js');
const WORKER_PORT = 8788;
const PORTAL_PAGES_PORT = 8791;
const ME_PAGES_PORT = 8792;
const WORKER_INSPECTOR_PORT = 9231;
const PORTAL_INSPECTOR_PORT = 9232;
const ME_INSPECTOR_PORT = 9233;
// Stand-in for the me Pages SPA shell that /notes SEO (#3) rewrites (ME_SHELL_ORIGIN in .dev.vars)
const SHELL_PORT = 8793;
const SHELL_HTML =
  '<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8" /><title>Shell Title</title>' +
  '<meta name="description" content="Shell description" /></head><body><div id="root"></div></body></html>';
const TEST_SECRET = 'wrangler-e2e-strong-secret-2026-11-27';

function runWranglerSync(args: string[], cwd = SERVER_DIR): string {
  return execFileSync(process.execPath, [WRANGLER_BIN, ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function spawnWrangler(args: string[], cwd = SERVER_DIR): { proc: ChildProcess; getLogs: () => string } {
  const proc = spawn(process.execPath, [WRANGLER_BIN, ...args], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: process.platform !== 'win32',
  });
  let logs = '';
  proc.stdout?.on('data', (d: Buffer) => {
    logs += d.toString('utf8');
  });
  proc.stderr?.on('data', (d: Buffer) => {
    logs += d.toString('utf8');
  });
  return { proc, getLogs: () => logs };
}

async function stopChild(proc: ChildProcess): Promise<void> {
  if (proc.exitCode !== null || proc.signalCode !== null) return;

  const waitExit = (ms: number): Promise<void> =>
    new Promise((resolve) => {
      if (proc.exitCode !== null || proc.signalCode !== null) {
        resolve();
        return;
      }
      const timer = setTimeout(() => {
        proc.off('close', onClose);
        resolve();
      }, ms);
      const onClose = () => {
        clearTimeout(timer);
        resolve();
      };
      proc.once('close', onClose);
    });

  if (process.platform === 'win32' && proc.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      proc.kill();
    }
    await waitExit(3000);
    return;
  }

  if (proc.pid) {
    try {
      process.kill(-proc.pid, 'SIGTERM');
    } catch {
      proc.kill('SIGTERM');
    }
    await waitExit(3000);
    if (proc.exitCode === null && proc.signalCode === null) {
      try {
        process.kill(-proc.pid, 'SIGKILL');
      } catch {
        proc.kill('SIGKILL');
      }
      await waitExit(1000);
    }
  }
}

interface WorkerResponse {
  status: number;
  headers: {
    get(name: string): string | null;
    getSetCookie(): string[];
  };
  text(): Promise<string>;
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
}

async function workerRequest(
  pathAndQuery: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer | Uint8Array | FormData;
  } = {}
): Promise<WorkerResponse> {
  const method = init.method || 'GET';
  const reqHeaders: Record<string, string | number> = { ...(init.headers || {}) };
  let bodyBuf: Buffer | undefined;

  if (init.body !== undefined) {
    if (init.body instanceof FormData) {
      const encoded = new Request('http://127.0.0.1', { method: 'POST', body: init.body });
      const contentType = encoded.headers.get('content-type');
      if (contentType && !Object.keys(reqHeaders).some((k) => k.toLowerCase() === 'content-type')) {
        reqHeaders['Content-Type'] = contentType;
      }
      bodyBuf = Buffer.from(await encoded.arrayBuffer());
    } else if (typeof init.body === 'string') {
      bodyBuf = Buffer.from(init.body, 'utf8');
    } else {
      bodyBuf = Buffer.from(init.body);
    }
    reqHeaders['Content-Length'] = bodyBuf.byteLength;
  }

  return await new Promise<WorkerResponse>((resolve, reject) => {
    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: WORKER_PORT,
        path: pathAndQuery,
        method,
        headers: reqHeaders,
        rejectUnauthorized: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const rawBody = Buffer.concat(chunks);
          const rawSetCookie = res.headers['set-cookie'];
          const setCookies = Array.isArray(rawSetCookie)
            ? rawSetCookie
            : rawSetCookie
              ? [rawSetCookie]
              : [];
          const normalizedHeaders = new Map<string, string>();
          for (const [k, v] of Object.entries(res.headers)) {
            if (v === undefined) continue;
            normalizedHeaders.set(k.toLowerCase(), Array.isArray(v) ? v.join(', ') : v);
          }
          resolve({
            status: res.statusCode ?? 0,
            headers: {
              get(name: string): string | null {
                return normalizedHeaders.get(name.toLowerCase()) ?? null;
              },
              getSetCookie(): string[] {
                return setCookies;
              },
            },
            async text(): Promise<string> {
              return rawBody.toString('utf8');
            },
            async json(): Promise<unknown> {
              return JSON.parse(rawBody.toString('utf8'));
            },
            async arrayBuffer(): Promise<ArrayBuffer> {
              return rawBody.buffer.slice(rawBody.byteOffset, rawBody.byteOffset + rawBody.byteLength) as ArrayBuffer;
            },
          });
        });
      }
    );
    req.on('error', reject);
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

async function waitForWorker(proc: ChildProcess, getLogs: () => string): Promise<void> {
  for (let i = 0; i < 120; i++) {
    if (proc.exitCode !== null || proc.signalCode !== null) {
      throw new Error(`Local https worker exited unexpectedly (${proc.exitCode ?? proc.signalCode}). Logs:\n${getLogs()}`);
    }
    try {
      const res = await workerRequest('/api/health');
      if (res.status > 0) return;
    } catch {
      // keep polling local wrangler port
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for local https worker. Logs:\n${getLogs()}`);
}

async function waitForHttp(url: string, proc: ChildProcess, getLogs: () => string): Promise<void> {
  for (let i = 0; i < 120; i++) {
    if (proc.exitCode !== null || proc.signalCode !== null) {
      throw new Error(`Local server for ${url} exited unexpectedly (${proc.exitCode ?? proc.signalCode}). Logs:\n${getLogs()}`);
    }
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // keep polling local wrangler port
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}. Logs:\n${getLogs()}`);
}

function testD1SchemaSeedAndMigration(tmpRoot: string): string {
  const mainPersist = path.join(tmpRoot, 'd1-main');
  const migratePersist = path.join(tmpRoot, 'd1-migrate');

  runWranglerSync(['d1', 'execute', 'viikly-db', '--local', '--persist-to', mainPersist, '--file=schema.sql']);
  runWranglerSync(['d1', 'execute', 'viikly-db', '--local', '--persist-to', mainPersist, '--file=seed.sql']);

  // Mutate rows as a user would, then re-run seed.sql to verify strict idempotency
  runWranglerSync([
    'd1',
    'execute',
    'viikly-db',
    '--local',
    '--persist-to',
    mainPersist,
    '--command',
    "UPDATE projects SET title = 'User Kept Title' WHERE slug = 'aster'; UPDATE skills SET badge_text = 'USER_KEEP' WHERE name = 'TypeScript / JavaScript';",
  ]);
  runWranglerSync(['d1', 'execute', 'viikly-db', '--local', '--persist-to', mainPersist, '--file=seed.sql']);

  // Versioned migrations apply on top of existing data and are tracked (second run is a no-op)
  runWranglerSync(['d1', 'migrations', 'apply', 'viikly-db', '--local', '--persist-to', mainPersist]);
  runWranglerSync(['d1', 'migrations', 'apply', 'viikly-db', '--local', '--persist-to', mainPersist]);

  const verifyRaw = runWranglerSync([
    'd1',
    'execute',
    'viikly-db',
    '--local',
    '--persist-to',
    mainPersist,
    '--json',
    '--command',
    "SELECT (SELECT title FROM projects WHERE slug = 'aster') AS proj_title, (SELECT badge_text FROM skills WHERE name = 'TypeScript / JavaScript') AS skill_badge, (SELECT COUNT(*) FROM skills) AS skill_count, (SELECT COUNT(*) FROM timeline) AS timeline_count, (SELECT SUM(views_count) + SUM(likes_count) FROM notes) AS engagement_total;",
  ]);
  const verifyJson = JSON.parse(verifyRaw) as Array<{
    results: Array<{
      proj_title: string;
      skill_badge: string;
      skill_count: number;
      timeline_count: number;
      engagement_total: number;
    }>;
  }>;
  const row = verifyJson[0].results[0];
  assert.equal(row.proj_title, 'User Kept Title');
  assert.equal(row.skill_badge, 'USER_KEEP');
  assert.equal(row.skill_count, 10);
  assert.equal(row.timeline_count, 4);
  assert.equal(row.engagement_total, 0);
  console.log('[1/7] WRANGLER_D1_IDEMPOTENCY_OK');

  // Test SQLite -> D1 migration export + import into a clean local D1 instance
  const legacyDbPath = path.join(tmpRoot, 'legacy-ecs.db');
  const sqlite = new DatabaseSync(legacyDbPath);
  sqlite.exec(fs.readFileSync(path.join(SERVER_DIR, 'schema.sql'), 'utf8'));
  sqlite.exec(fs.readFileSync(path.join(SERVER_DIR, 'seed.sql'), 'utf8'));
  sqlite
    .prepare("UPDATE projects SET cover_url = '/uploads/legacy-cover.webp' WHERE slug = 'aster'")
    .run();
  sqlite
    .prepare(
      "INSERT INTO notes (slug, title, summary, content_md, category, tags, published, sort_order) VALUES ('migrated-note', 'Migrated Note', 'From SQLite', 'Hello D1', 'Migration', '[\"D1\"]', 1, 5)"
    )
    .run();
  sqlite.close();

  const exportOut = path.join(tmpRoot, 'exported');
  const { sqlPath } = exportSqliteFile({
    dbPath: legacyDbPath,
    outDir: exportOut,
    stripBeian: true,
    r2Base: 'https://assets.viikly.com',
  });

  runWranglerSync(['d1', 'execute', 'viikly-db', '--local', '--persist-to', migratePersist, '--file=schema.sql']);
  runWranglerSync([
    'd1',
    'execute',
    'viikly-db',
    '--local',
    '--persist-to',
    migratePersist,
    '--file',
    sqlPath,
  ]);
  const migratedRaw = runWranglerSync([
    'd1',
    'execute',
    'viikly-db',
    '--local',
    '--persist-to',
    migratePersist,
    '--json',
    '--command',
    "SELECT (SELECT cover_url FROM projects WHERE slug = 'aster') AS cover_url, (SELECT COUNT(*) FROM notes WHERE slug = 'migrated-note') AS note_found;",
  ]);
  const migratedJson = JSON.parse(migratedRaw) as Array<{
    results: Array<{ cover_url: string; note_found: number }>;
  }>;
  assert.equal(migratedJson[0].results[0].cover_url, 'https://assets.viikly.com/uploads/legacy-cover.webp');
  assert.equal(migratedJson[0].results[0].note_found, 1);
  console.log('[2/7] SQLITE_TO_D1_MIGRATION_IMPORT_OK');

  return mainPersist;
}

function checkWorkerBundleSize(): void {
  const workerBundle = path.join(SERVER_DIR, 'dist', 'index.js');
  assert.ok(fs.existsSync(workerBundle), 'Worker build output missing at apps/server/dist/index.js');
  const bytes = fs.statSync(workerBundle).size;
  const kb = Number((bytes / 1024).toFixed(2));
  assert.ok(bytes < 3 * 1024 * 1024, `Worker bundle too large for Free tier: ${kb} KiB`);
  console.log(`[3/7] WORKER_BUNDLE_LIMIT_OK (${kb} KiB raw)`);
}

async function testWorkerLiveEndpoints(persistDir: string): Promise<void> {
  const devVarsPath = path.join(SERVER_DIR, '.dev.vars');
  const hadDevVars = fs.existsSync(devVarsPath);
  const prevDevVars = hadDevVars ? fs.readFileSync(devVarsPath, 'utf8') : null;
  fs.writeFileSync(
    devVarsPath,
    `ADMIN_SECRET=${TEST_SECRET}\nNOTES_ENGAGEMENT_SECRET=e2e-engagement-secret-0123456789\nME_SHELL_ORIGIN=http://127.0.0.1:${SHELL_PORT}\n`,
    'utf8'
  );
  let shellHits = 0;
  const shellServer = http.createServer((req, res) => {
    shellHits += 1;
    assert.equal(req.headers['x-viikly-shell'], '1');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Strict-Transport-Security': 'max-age=60' });
    res.end(SHELL_HTML);
  });
  await new Promise<void>((resolve) => shellServer.listen(SHELL_PORT, '127.0.0.1', resolve));

  const worker = spawnWrangler([
    'dev',
    '--local',
    '--local-protocol',
    'https',
    '--infer-origin-from-routes=false',
    '--ip',
    '127.0.0.1',
    '--port',
    String(WORKER_PORT),
    '--inspector-port',
    String(WORKER_INSPECTOR_PORT),
    '--show-interactive-dev-session=false',
    '--persist-to',
    persistDir,
  ]);

  try {
    await waitForWorker(worker.proc, worker.getLogs);

    // Public endpoints
    const healthRes = await workerRequest('/api/health');
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; runtime: string };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.runtime, 'cloudflare-workers');

    const portalRes = await workerRequest('/api/public/portal');
    assert.equal(portalRes.status, 200);
    const portalData = (await portalRes.json()) as {
      compliance: { siteName: string; icpNumber: string; showOpenSourceLinks: boolean; openSourceUrl: string };
      portal: { headline: string };
    };
    assert.equal(portalData.compliance.siteName, 'Viikly Space');
    assert.equal(portalData.compliance.icpNumber, '');
    assert.equal(portalData.compliance.showOpenSourceLinks, false);

    const meRes = await workerRequest('/api/public/me');
    assert.equal(meRes.status, 200);
    const meData = (await meRes.json()) as {
      compliance: { showOpenSourceLinks: boolean; openSourceUrl: string };
      profile: {
        name: string;
        mascotEnabled: boolean;
        mascotName: string;
        mascotImageUrl: string;
        dialogues: string[];
      };
      skills: unknown[];
      notes: Array<{ slug: string }>;
      socials: Array<{ platform: string }>;
    };
    assert.equal(meData.profile.mascotEnabled, true);
    assert.equal(meData.profile.mascotImageUrl, '');
    assert.equal(meData.compliance.showOpenSourceLinks, false);
    assert.equal(meData.skills.length, 10);
    assert.ok(meData.notes.length >= 2);
    assert.ok(meData.socials.some((s) => s.platform === 'Bilibili'));

    // Turnstile public config stays disabled until both keys are configured.
    // The public site key is a committed var (wrangler.jsonc); the secret is not set in e2e.
    const turnstileRes = await workerRequest('/api/public/turnstile');
    assert.equal(turnstileRes.status, 200);
    const turnstile = (await turnstileRes.json()) as { enabled: boolean; siteKey: string };
    assert.equal(turnstile.enabled, false);
    assert.equal(typeof turnstile.siteKey, 'string');

    // Field Notes engagement: atomic increments + per-visitor dedupe
    const noteSlug = 'cloudflare-pages-workers-d1-r2-migration';
    const visitor = { 'CF-Connecting-IP': '203.0.113.50' };
    const engagement0 = (await (await workerRequest(`/api/public/notes/${noteSlug}/engagement`)).json()) as {
      enabled: boolean;
      views: number;
      likes: number;
    };
    assert.equal(engagement0.enabled, true);
    const view1 = await workerRequest(`/api/public/notes/${noteSlug}/view`, { method: 'POST', headers: visitor });
    assert.equal(view1.status, 200);
    const view1Json = (await view1.json()) as { views: number; counted: boolean };
    assert.equal(view1Json.counted, true);
    assert.equal(view1Json.views, engagement0.views + 1);
    const view2Json = (await (
      await workerRequest(`/api/public/notes/${noteSlug}/view`, { method: 'POST', headers: visitor })
    ).json()) as { views: number; counted: boolean };
    assert.equal(view2Json.counted, false);
    assert.equal(view2Json.views, view1Json.views);
    const likeJson = (await (
      await workerRequest(`/api/public/notes/${noteSlug}/like`, { method: 'POST', headers: visitor })
    ).json()) as { likes: number };
    assert.equal(likeJson.likes, engagement0.likes + 1);
    assert.equal((await workerRequest('/api/public/notes/no-such-note/view', { method: 'POST' })).status, 404);
    assert.equal((await workerRequest('/api/public/notes/..%2Fx/view', { method: 'POST' })).status, 404);
    const foreignOrigin = await workerRequest(`/api/public/notes/${noteSlug}/like`, {
      method: 'POST',
      headers: { Host: 'me.viikly.com', Origin: 'https://evil.example' },
    });
    assert.equal(foreignOrigin.status, 403);

    // Dynamic feeds (served once me.viikly.com routes are enabled)
    const rssRes = await workerRequest('/rss.xml');
    assert.equal(rssRes.status, 200);
    assert.match(rssRes.headers.get('content-type') || '', /application\/rss\+xml/);
    assert.ok((await rssRes.text()).includes(`/notes/${noteSlug}</link>`));
    const sitemapRes = await workerRequest('/sitemap.xml');
    assert.equal(sitemapRes.status, 200);
    assert.ok((await sitemapRes.text()).includes(`/notes/${noteSlug}</loc>`));
    assert.equal((await workerRequest('/rss.xml', { headers: { Host: 'viikly.com' } })).status, 404);

    // Article-level SEO (#3): the SPA shell gets the note's own <head>
    const notePage = await workerRequest(`/notes/${noteSlug}`);
    assert.equal(notePage.status, 200);
    assert.match(notePage.headers.get('content-type') || '', /text\/html/);
    assert.equal(notePage.headers.get('cache-control'), 'no-cache');
    assert.equal(notePage.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(notePage.headers.get('strict-transport-security'), 'max-age=60');
    const noteHtml = await notePage.text();
    assert.ok(noteHtml.includes('<div id="root"></div>'), 'shell body kept');
    assert.ok(!noteHtml.includes('Shell Title') && !noteHtml.includes('Shell description'));
    assert.match(noteHtml, /<title>[^<]+ · VK02 手记 \/\/ [^<]+<\/title>/);
    assert.ok(noteHtml.includes(`<link rel="canonical" href="https://127.0.0.1:${WORKER_PORT}/notes/${noteSlug}" />`));
    assert.ok(noteHtml.includes('<meta property="og:type" content="article" />'));
    assert.ok(noteHtml.includes('"@type":"BlogPosting"'));
    assert.equal(noteHtml.match(/<title>/g)?.length, 1);

    const notesIndex = await workerRequest('/notes');
    assert.equal(notesIndex.status, 200);
    assert.ok((await notesIndex.text()).includes('<meta property="og:type" content="website" />'));

    const mapPage = await workerRequest('/notes/map');
    assert.equal(mapPage.status, 200);
    assert.ok((await mapPage.text()).includes('<title>手记线网图 · VK02 手记'));

    for (const missing of ['/notes/no-such-note', '/notes/Bad_Slug', '/notes/a/b', '/notes/%E0%A4%A']) {
      const res = await workerRequest(missing);
      assert.equal(res.status, 404, missing);
      assert.equal(res.headers.get('x-robots-tag'), 'noindex');
      const html = await res.text();
      assert.ok(html.includes('<meta name="robots" content="noindex" />'), missing);
      assert.ok(!html.includes('rel="canonical"'), missing);
    }
    assert.equal((await workerRequest(`/notes/${noteSlug}`, { headers: { Host: 'viikly.com' } })).status, 404);
    assert.equal((await workerRequest(`/notes/${noteSlug}`, { headers: { 'X-Viikly-Shell': '1' } })).status, 508);
    assert.ok(shellHits >= 6);

    // Probe anti-recursion header check
    const recRes = await workerRequest('/api/public/probe', {
      headers: { 'x-viikly-probe': '1' },
    });
    assert.equal(recRes.status, 400);

    // Main portal host (viikly.com) must return 404 on admin & upload endpoints
    const portalAdminRes = await workerRequest('/api/admin/snapshot', {
      headers: { Host: 'viikly.com' },
    });
    assert.equal(portalAdminRes.status, 404);

    const portalUploadRes = await workerRequest('/api/upload', {
      method: 'POST',
      headers: { Host: 'viikly.com', Origin: 'https://viikly.com' },
    });
    assert.equal(portalUploadRes.status, 404);
    console.log('[4/7] WRANGLER_PUBLIC_AND_HOST_ISOLATION_OK');

    // Unauthenticated & CSRF checks
    assert.equal((await workerRequest('/api/admin/snapshot', { headers: { Host: 'me.viikly.com' } })).status, 401);

    const badOriginRes = await workerRequest('/api/admin/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: 'me.viikly.com',
        Origin: 'https://evil.example',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ secret: TEST_SECRET }),
    });
    assert.equal(badOriginRes.status, 403);

    const siblingOriginRes = await workerRequest('/api/admin/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Host: 'me.viikly.com',
        Origin: 'https://viikly.com',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ secret: TEST_SECRET }),
    });
    assert.equal(siblingOriginRes.status, 403);

    // Rate limiting after 5 failures
    for (let i = 0; i < 5; i++) {
      const failRes = await workerRequest('/api/admin/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'cf-connecting-ip': '198.51.100.77',
          Host: 'me.viikly.com',
          Origin: 'https://me.viikly.com',
          'X-Forwarded-Proto': 'https',
        },
        body: JSON.stringify({ secret: 'wrong-password' }),
      });
      assert.equal(failRes.status, 401);
    }
    const lockedRes = await workerRequest('/api/admin/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': '198.51.100.77',
        Host: 'me.viikly.com',
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ secret: TEST_SECRET }),
    });
    assert.equal(lockedRes.status, 429);

    // Valid login sets strictly Host-only cookie (no Domain attribute!)
    const loginRes = await workerRequest('/api/admin/auth/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'cf-connecting-ip': '198.51.100.88',
        Host: 'me.viikly.com',
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
      },
      body: JSON.stringify({ secret: TEST_SECRET }),
    });
    assert.equal(loginRes.status, 200);
    const setCookies = loginRes.headers.getSetCookie();
    const sessionCookieLine = setCookies.find((c) => c.includes('viikly_admin_session=')) || '';
    assert.ok(sessionCookieLine.includes('viikly_admin_session='));
    assert.ok(/httponly/i.test(sessionCookieLine));
    assert.ok(/samesite=strict/i.test(sessionCookieLine));
    assert.ok(/secure/i.test(sessionCookieLine));
    assert.equal(/domain=/i.test(sessionCookieLine), false, 'Admin cookie MUST be Host-only (no Domain=)');
    const cookieHeader = sessionCookieLine.split(';')[0];

    const authHeaders = {
      Cookie: cookieHeader,
      Host: 'me.viikly.com',
      Origin: 'https://me.viikly.com',
      'X-Forwarded-Proto': 'https',
    };

    const meAuth = (await (await workerRequest('/api/admin/auth/me', { headers: authHeaders })).json()) as {
      authenticated: boolean;
    };
    assert.equal(meAuth.authenticated, true);
    console.log('[5/7] WRANGLER_AUTH_HOST_ONLY_COOKIE_AND_CSRF_OK');

    // NOW status: hidden until enabled, admin editable, GitHub refresh reports missing config
    const now0 = (await (await workerRequest('/api/public/now')).json()) as {
      now: { enabled: boolean; items: unknown[] };
      github: unknown;
    };
    assert.equal(now0.now.enabled, false);
    assert.equal(now0.github, null);
    const badNow = await workerRequest('/api/admin/config/now', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, items: [{ label: 'Link', value: 'x', url: 'javascript:alert(1)' }] }),
    });
    assert.equal(badNow.status, 400);
    const putNow = await workerRequest('/api/admin/config/now', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, headline: 'Building', body: 'v3', items: [{ label: 'Reading', value: 'SICP' }] }),
    });
    assert.equal(putNow.status, 200);
    const now1 = (await (await workerRequest('/api/public/now')).json()) as {
      now: { enabled: boolean; headline: string; updatedAt: string; items: Array<{ value: string }> };
    };
    assert.equal(now1.now.headline, 'Building');
    assert.equal(now1.now.items[0].value, 'SICP');
    assert.ok(now1.now.updatedAt);
    const unauthNow = await workerRequest('/api/admin/config/now', {
      method: 'PUT',
      headers: { Host: 'me.viikly.com', Origin: 'https://me.viikly.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert.equal(unauthNow.status, 401);
    // Guestbook & friend links (#31 / #32): public reads, fail-closed submit, admin CRUD, insights
    const gbList = (await (await workerRequest('/api/public/guestbook')).json()) as { enabled: boolean; total: number };
    assert.equal(gbList.enabled, true);
    assert.equal(gbList.total, 0);
    const gbBad = await workerRequest('/api/public/guestbook', {
      method: 'POST',
      headers: { Host: 'me.viikly.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname: 'x', content: '<img src=x onerror=alert(1)>' }),
    });
    assert.equal(gbBad.status, 400);
    const gbNoTurnstile = await workerRequest('/api/public/guestbook', {
      method: 'POST',
      headers: { Host: 'me.viikly.com', 'Content-Type': 'application/json', 'CF-Turnstile-Response': 'tok' },
      body: JSON.stringify({ nickname: '旅人', content: '你好，晴空' }),
    });
    assert.equal(gbNoTurnstile.status, 503, 'guestbook must fail closed without Turnstile secret');
    const unauthGb = await workerRequest('/api/admin/guestbook', { headers: { Host: 'me.viikly.com' } });
    assert.equal(unauthGb.status, 401);
    assert.equal((await workerRequest('/api/admin/insights', { headers: { Host: 'viikly.com' } })).status, 404);

    const friendRes = await workerRequest('/api/admin/friends', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Orbit Friend', url: 'https://friend.example/', description: 'hi', sortOrder: 5 }),
    });
    assert.equal(friendRes.status, 201);
    const friend = (await friendRes.json()) as { id: number };
    const dupFriend = await workerRequest('/api/admin/friends', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Dup', url: 'https://friend.example/' }),
    });
    assert.equal(dupFriend.status, 409);
    const badFriend = await workerRequest('/api/admin/friends', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad', url: 'javascript:alert(1)' }),
    });
    assert.equal(badFriend.status, 400);
    let publicFriends = (await (await workerRequest('/api/public/friends')).json()) as { items: Array<{ name: string }> };
    assert.deepEqual(publicFriends.items.map((f) => f.name), ['Orbit Friend']);
    const hideFriend = await workerRequest(`/api/admin/friends/${friend.id}`, {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Orbit Friend', url: 'https://friend.example/', enabled: false }),
    });
    assert.equal(hideFriend.status, 200);
    publicFriends = (await (await workerRequest('/api/public/friends')).json()) as { items: Array<{ name: string }> };
    assert.equal(publicFriends.items.length, 0, 'disabled friend links are hidden');
    const insights = (await (await workerRequest('/api/admin/insights', { headers: authHeaders })).json()) as {
      notes: { available: boolean; totalViews: number };
      guestbook: { available: boolean; pending: number };
      friends: { total: number; enabled: number };
      github: { configured: boolean };
    };
    assert.equal(insights.notes.available, true);
    assert.ok(insights.notes.totalViews >= 1);
    assert.equal(insights.guestbook.available, true);
    assert.deepEqual(insights.friends, { available: true, total: 1, enabled: 0 });
    assert.equal(insights.github.configured, false);

    // 晴空環状線 webring (#46, migration 0004): only curated members are redirect targets
    const ringOn = await workerRequest(`/api/admin/friends/${friend.id}`, {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Orbit Friend', url: 'https://friend.example/', inRing: true, ringOrder: 1 }),
    });
    assert.equal(ringOn.status, 200);
    assert.equal(((await ringOn.json()) as { inRing: boolean; ringStatus: string }).ringStatus, 'unknown');
    const ringNext = await workerRequest('/api/ring/next?from=https://evil.example/');
    assert.equal(ringNext.status, 302);
    assert.equal(ringNext.headers.get('location'), 'https://friend.example/');
    const ringAlone = await workerRequest('/api/ring/next?from=friend.example');
    assert.equal(ringAlone.headers.get('location'), 'https://me.viikly.com/', 'alone on the ring falls back home');
    const ringPub = (await (await workerRequest('/api/public/ring')).json()) as {
      enabled: boolean;
      members: Array<{ name: string; online: boolean }>;
    };
    assert.equal(ringPub.enabled, true);
    assert.deepEqual(ringPub.members, [
      { name: 'Orbit Friend', url: 'https://friend.example/', description: '', avatarUrl: '', online: true },
    ]);
    assert.equal(
      (await workerRequest(`/api/admin/friends/${friend.id}`, { method: 'DELETE', headers: authHeaders })).status,
      200
    );

    // Yui Guide (#48): off by default and fails closed
    assert.deepEqual(await (await workerRequest('/api/public/guide')).json(), { enabled: false, remaining: 0, limit: 0 });
    const guideRes = await workerRequest('/api/public/guide', {
      method: 'POST',
      headers: { Host: 'me.viikly.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: '你好' }),
    });
    assert.equal(guideRes.status, 503);
    const insightsAi = (await (await workerRequest('/api/admin/insights', { headers: authHeaders })).json()) as {
      ai: { today: number; last7Days: unknown[] } | null;
    };
    assert.equal(insightsAi.ai?.today, 0);
    assert.equal(insightsAi.ai?.last7Days.length, 7);

    const refresh = await workerRequest('/api/admin/github/refresh', { method: 'POST', headers: authHeaders });
    assert.equal(refresh.status, 503, 'refresh without GITHUB_TOKEN must report missing config');
    const ghStatus = (await (await workerRequest('/api/admin/github/status', { headers: authHeaders })).json()) as {
      status: { configured: boolean };
    };
    assert.equal(ghStatus.status.configured, false);

    // Live weather (#36): off by default, never calls Open-Meteo until enabled
    const weather0 = await workerRequest('/api/public/weather');
    assert.equal(weather0.status, 200);
    const weather0Json = (await weather0.json()) as { enabled: boolean; weather: unknown; attribution: string };
    assert.equal(weather0Json.enabled, false);
    assert.equal(weather0Json.weather, null);
    assert.ok(weather0Json.attribution.includes('Open-Meteo'));
    assert.equal((await workerRequest('/api/admin/config/weather', { headers: { Host: 'me.viikly.com' } })).status, 401);
    const badWeather = await workerRequest('/api/admin/config/weather', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true, label: 'x', latitude: 120, longitude: 0 }),
    });
    assert.equal(badWeather.status, 400);
    const putWeather = await workerRequest('/api/admin/config/weather', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false, label: '上海', latitude: 31.230416, longitude: 121.473701 }),
    });
    assert.equal(putWeather.status, 200);
    const weatherCfg = (await (await workerRequest('/api/admin/config/weather', { headers: authHeaders })).json()) as {
      config: { enabled: boolean; label: string; latitude: number; longitude: number };
    };
    assert.deepEqual(weatherCfg.config, { enabled: false, label: '上海', latitude: 31.23, longitude: 121.47 });
    const weatherRefresh = await workerRequest('/api/admin/weather/refresh', { method: 'POST', headers: authHeaders });
    assert.equal(weatherRefresh.status, 409, 'refresh while disabled must not reach Open-Meteo');

    // Departures board (#34): seeded published notes show up, drafts never do, edge-cacheable
    const depRes = await workerRequest('/api/public/departures');
    assert.equal(depRes.status, 200);
    assert.equal(depRes.headers.get('cache-control'), 'public, max-age=300');
    const dep = (await depRes.json()) as { items: Array<{ kind: string; href: string; track: number }>; generatedAt: string };
    assert.ok(dep.items.length > 0 && dep.items.length <= 12);
    assert.ok(dep.items.some((i) => i.kind === 'note' && i.href.startsWith('/notes/') && i.track === 3));
    assert.ok(!Number.isNaN(Date.parse(dep.generatedAt)));

    // Note network (#40, migration 0005): [[wiki links]] parsed on save → backlinks + map
    const seededSlug = 'cloudflare-pages-workers-d1-r2-migration';
    const linkNote = await workerRequest('/api/admin/notes', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'e2e-garden-seed',
        title: 'Garden Seed',
        summary: 'links back',
        contentMd: `参见 [[${seededSlug}|迁移笔记]]`,
        tags: ['Garden'],
        growthStage: 'seedling',
      }),
    });
    assert.equal(linkNote.status, 201);
    const linkNoteJson = (await linkNote.json()) as { id: number; growthStage: string };
    assert.equal(linkNoteJson.growthStage, 'seedling');
    const backlinks = (await (await workerRequest(`/api/public/notes/${seededSlug}/backlinks`)).json()) as {
      enabled: boolean;
      items: Array<{ slug: string; growthStage: string }>;
    };
    assert.deepEqual(backlinks, { enabled: true, items: [{ slug: 'e2e-garden-seed', title: 'Garden Seed', summary: 'links back', growthStage: 'seedling' }] });
    const network = (await (await workerRequest('/api/public/note-network')).json()) as {
      enabled: boolean;
      lines: Array<{ tag: string; stations: string[] }>;
      links: Array<{ from: string; to: string }>;
    };
    assert.equal(network.enabled, true);
    assert.deepEqual(network.lines.find((l) => l.tag === 'Garden')?.stations, ['e2e-garden-seed']);
    assert.ok(network.links.some((l) => l.from === 'e2e-garden-seed' && l.to === seededSlug));
    assert.equal((await workerRequest('/api/public/notes/..%2Fx/backlinks')).status, 404);
    const rebuild = await workerRequest('/api/admin/notes/links/rebuild', { method: 'POST', headers: authHeaders });
    assert.equal(rebuild.status, 200);
    assert.ok(((await rebuild.json()) as { links: number }).links >= 1);
    assert.equal(
      (await workerRequest(`/api/admin/notes/${linkNoteJson.id}`, { method: 'DELETE', headers: authHeaders })).status,
      200
    );
    assert.deepEqual(
      ((await (await workerRequest(`/api/public/notes/${seededSlug}/backlinks`)).json()) as { items: unknown[] }).items,
      []
    );

    // Companion script (#45): shipped defaults until the owner saves; plain text enforced
    const script0 = (await (await workerRequest('/api/public/companion-script')).json()) as {
      enabled: boolean;
      cooldownSeconds: number;
      lines: Record<string, string[]>;
    };
    assert.equal(script0.enabled, true);
    assert.ok(script0.lines['first-visit'].length > 0);
    assert.equal((await workerRequest('/api/admin/config/companion-script', { headers: { Host: 'me.viikly.com' } })).status, 401);
    const badScript = await workerRequest('/api/admin/config/companion-script', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines: { idle: ['<script>alert(1)</script>'] } }),
    });
    assert.equal(badScript.status, 400);
    const putScript = await workerRequest('/api/admin/config/companion-script', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ cooldownSeconds: 45, lines: { idle: ['E2E 哈欠'] } }),
    });
    assert.equal(putScript.status, 200);
    const script1 = (await (await workerRequest('/api/public/companion-script')).json()) as typeof script0;
    assert.equal(script1.cooldownSeconds, 45);
    assert.deepEqual(script1.lines.idle, ['E2E 哈欠']);
    assert.deepEqual(script1.lines['first-visit'], [], 'a saved script replaces the defaults wholesale');

    // CRUD + Duplicate Slug Conflict + R2 Upload / Reconcile / Delete + Backup & Restore
    const createNoteRes = await workerRequest('/api/admin/notes', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'e2e-test-note',
        title: 'Wrangler E2E Note',
        summary: 'Created via real Worker',
        contentMd: '# E2E',
        category: 'Test',
        tags: ['D1'],
        published: true,
        sortOrder: 99,
      }),
    });
    assert.equal(createNoteRes.status, 201);
    const createdNote = (await createNoteRes.json()) as { id: number; slug: string };

    const dupNoteRes = await workerRequest('/api/admin/notes', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        slug: 'e2e-test-note',
        title: 'Dup',
        summary: 'Dup',
        contentMd: 'Dup',
        category: 'Test',
        tags: [],
        published: true,
        sortOrder: 99,
      }),
    });
    assert.equal(dupNoteRes.status, 409);

    // #35 share ticket: PNG 1200×630 only, lands at og/notes/<slug>.png, shows up as og:image
    const pngHeader = (w: number, h: number) => {
      const buf = new Uint8Array(64);
      buf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
      new DataView(buf.buffer).setUint32(16, w);
      new DataView(buf.buffer).setUint32(20, h);
      return buf;
    };
    const ticketUpload = (bytes: Uint8Array, id = createdNote.id, headers: Record<string, string> = authHeaders) => {
      const form = new FormData();
      form.append('file', new File([bytes], 'ticket.png', { type: 'image/png' }));
      return workerRequest(`/api/admin/notes/${id}/ticket`, { method: 'PUT', headers, body: form });
    };
    assert.ok([401, 403].includes((await ticketUpload(pngHeader(1200, 630), createdNote.id, {})).status));
    assert.equal((await ticketUpload(new TextEncoder().encode('GIF89a-not-a-png'))).status, 400);
    assert.equal((await ticketUpload(pngHeader(800, 600))).status, 400);
    assert.equal((await ticketUpload(pngHeader(1200, 630), 999999)).status, 404);
    const ticketRes = await ticketUpload(pngHeader(1200, 630));
    assert.equal(ticketRes.status, 200);
    assert.equal(((await ticketRes.json()) as { key: string }).key, 'og/notes/e2e-test-note.png');
    const ticketPage = await (await workerRequest('/notes/e2e-test-note')).text();
    assert.match(ticketPage, /<meta property="og:image" content="https:\/\/assets\.viikly\.com\/og\/notes\/e2e-test-note\.png\?v=[a-z0-9]+" \/>/);
    assert.ok(ticketPage.includes('<meta name="twitter:card" content="summary_large_image" />'));
    const noTicketPage = await (await workerRequest(`/notes/${'cloudflare-pages-workers-d1-r2-migration'}`)).text();
    assert.ok(!noTicketPage.includes('og:image'), 'no ticket uploaded → no og:image');

    // Reject fake image bytes
    const fakeForm = new FormData();
    fakeForm.append('file', new File([new TextEncoder().encode('not-a-real-png-header')], 'bad.png', { type: 'image/png' }));
    const badUploadRes = await workerRequest('/api/upload', {
      method: 'POST',
      headers: authHeaders,
      body: fakeForm,
    });
    assert.equal(badUploadRes.status, 400);

    // Reject oversized >5MB
    const bigBuf = new Uint8Array(5 * 1024 * 1024 + 32);
    bigBuf.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const bigForm = new FormData();
    bigForm.append('file', new File([bigBuf], 'huge.png', { type: 'image/png' }));
    const bigUploadRes = await workerRequest('/api/upload', {
      method: 'POST',
      headers: authHeaders,
      body: bigForm,
    });
    assert.equal(bigUploadRes.status, 400);

    // Valid R2 upload
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1]);
    const goodForm = new FormData();
    goodForm.append('file', new File([pngBytes], 'diagram.png', { type: 'image/png' }));
    const goodUploadRes = await workerRequest('/api/upload', {
      method: 'POST',
      headers: authHeaders,
      body: goodForm,
    });
    assert.equal(goodUploadRes.status, 201);
    const uploadedAsset = (await goodUploadRes.json()) as { filename: string; url: string };
    assert.ok(uploadedAsset.url.startsWith('https://assets.viikly.com/uploads/'));

    // Reconcile D1 vs R2 must show 0 drift
    const recCheckRes = await workerRequest('/api/admin/uploads/reconcile', { headers: authHeaders });
    assert.equal(recCheckRes.status, 200);
    const recCheck = (await recCheckRes.json()) as {
      totalInDb: number;
      totalInR2: number;
      orphanedInR2: string[];
      missingInR2: string[];
    };
    assert.equal(recCheck.totalInDb, 1);
    assert.equal(recCheck.totalInR2, 1);
    assert.deepEqual(recCheck.orphanedInR2, []);
    assert.deepEqual(recCheck.missingInR2, []);

    // Delete R2 upload
    const delUploadRes = await workerRequest(
      `/api/admin/uploads?key=${encodeURIComponent(uploadedAsset.filename)}`,
      { method: 'DELETE', headers: authHeaders }
    );
    assert.equal(delUploadRes.status, 200);

    const recAfterDel = (await (
      await workerRequest('/api/admin/uploads/reconcile', { headers: authHeaders })
    ).json()) as { totalInDb: number; totalInR2: number };
    assert.equal(recAfterDel.totalInDb, 0);
    assert.equal(recAfterDel.totalInR2, 0);

    // Soundscape (#91): audio upload is magic-checked, served same-origin with Range support
    const soundscape0 = (await (await workerRequest('/api/public/soundscape')).json()) as {
      enabled: boolean;
      fallbackVoices: boolean;
      tracks: Record<string, { src: string; title: string }>;
    };
    assert.equal(soundscape0.enabled, true);
    assert.equal(soundscape0.fallbackVoices, true);
    assert.deepEqual(soundscape0.tracks, {});
    const fakeAudioForm = new FormData();
    fakeAudioForm.append('file', new File([pngBytes], 'song.mp3', { type: 'audio/mpeg' }));
    assert.equal(
      (await workerRequest('/api/admin/uploads/audio', { method: 'POST', headers: authHeaders, body: fakeAudioForm })).status,
      400,
      'a PNG renamed to .mp3 is rejected'
    );
    const unauthAudioForm = new FormData();
    unauthAudioForm.append('file', new File([new Uint8Array([0x4f, 0x67, 0x67, 0x53, ...new Array(60).fill(7)])], 'a.ogg'));
    assert.equal(
      (
        await workerRequest('/api/admin/uploads/audio', {
          method: 'POST',
          headers: { Host: 'me.viikly.com', Origin: 'https://me.viikly.com' },
          body: unauthAudioForm,
        })
      ).status,
      401,
      'audio upload requires the admin session'
    );
    const oggBytes = new Uint8Array([0x4f, 0x67, 0x67, 0x53, ...Array.from({ length: 96 }, (_, i) => i)]);
    const audioForm = new FormData();
    audioForm.append('file', new File([oggBytes], 'rain.ogg', { type: 'audio/ogg' }));
    const audioUploadRes = await workerRequest('/api/admin/uploads/audio', {
      method: 'POST',
      headers: authHeaders,
      body: audioForm,
    });
    assert.equal(audioUploadRes.status, 201);
    const audioAsset = (await audioUploadRes.json()) as { filename: string; mimeType: string };
    assert.match(audioAsset.filename, /^uploads\/\d{4}\/\d{2}\/[\w-]+\.ogg$/);
    assert.equal(audioAsset.mimeType, 'audio/ogg');
    const badSoundscape = await workerRequest('/api/admin/config/soundscape', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ tracks: { 'amb-rain': { key: '../../etc/passwd' } } }),
    });
    assert.equal(badSoundscape.status, 400);
    const putSoundscape = await workerRequest('/api/admin/config/soundscape', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tracks: {
          'amb-rain': { key: audioAsset.filename, title: 'E2E Rain', license: 'CC0' },
          'cue-click': { key: audioAsset.filename, title: 'E2E Click' },
        },
        cuesEnabled: false,
        playlists: { dusk: [{ key: audioAsset.filename, title: 'E2E Dusk 1' }, { key: audioAsset.filename, title: 'E2E Dusk 2' }] },
      }),
    });
    assert.equal(putSoundscape.status, 200);
    const soundscape1 = (await (await workerRequest('/api/public/soundscape')).json()) as typeof soundscape0;
    assert.equal(soundscape1.tracks['amb-rain'].title, 'E2E Rain');
    const cueView = soundscape1 as unknown as { cuesEnabled: boolean; tracks: Record<string, { title: string }> };
    assert.equal(cueView.tracks['cue-click'].title, 'E2E Click');
    assert.equal(cueView.cuesEnabled, false);
    assert.deepEqual(
      (soundscape1 as unknown as { playlists: Record<string, Array<{ title: string }>> }).playlists.dusk.map((t) => t.title),
      ['E2E Dusk 1', 'E2E Dusk 2']
    );
    const audioSrc = soundscape1.tracks['amb-rain'].src;
    assert.equal(audioSrc, `/api/public/audio/${audioAsset.filename}`);
    const fullAudio = await workerRequest(audioSrc);
    assert.equal(fullAudio.status, 200);
    assert.equal(fullAudio.headers.get('content-type'), 'audio/ogg');
    assert.equal(new Uint8Array(await fullAudio.arrayBuffer()).length, oggBytes.length);
    const rangeAudio = await workerRequest(audioSrc, { headers: { Range: 'bytes=4-9' } });
    assert.equal(rangeAudio.status, 206);
    assert.equal(rangeAudio.headers.get('content-range'), `bytes 4-9/${oggBytes.length}`);
    assert.deepEqual(Array.from(new Uint8Array(await rangeAudio.arrayBuffer())), [0, 1, 2, 3, 4, 5]);
    assert.equal((await workerRequest('/api/public/audio/uploads/2026/12/missing.ogg')).status, 404);
    // Clean up so the media counts below stay as before
    await workerRequest('/api/admin/config/soundscape', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(
      (
        await workerRequest(`/api/admin/uploads?key=${encodeURIComponent(audioAsset.filename)}`, {
          method: 'DELETE',
          headers: authHeaders,
        })
      ).status,
      200
    );

    // Mascot & Open-Source Link Configuration Roundtrip + Legacy JSON Hydration
    const mascotPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 2]);
    const mascotForm = new FormData();
    mascotForm.append('file', new File([mascotPng], 'mascot.png', { type: 'image/png' }));
    const mascotUploadRes = await workerRequest('/api/upload', {
      method: 'POST',
      headers: authHeaders,
      body: mascotForm,
    });
    assert.equal(mascotUploadRes.status, 201);
    const mascotAsset = (await mascotUploadRes.json()) as { filename: string; url: string };

    const snapshotBeforeRes = await workerRequest('/api/admin/snapshot', { headers: authHeaders });
    assert.equal(snapshotBeforeRes.status, 200);
    const snapshotBefore = (await snapshotBeforeRes.json()) as {
      profile: Record<string, unknown>;
      compliance: Record<string, unknown>;
    };

    const setMascotRes = await workerRequest('/api/admin/config/profile', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...snapshotBefore.profile,
        mascotEnabled: true,
        mascotName: 'Sky Companion',
        mascotImageUrl: mascotAsset.url,
        dialogues: ['Custom mascot dialogue ✦'],
      }),
    });
    assert.equal(setMascotRes.status, 200);

    const meCustomMascot = (await (await workerRequest('/api/public/me')).json()) as {
      profile: { mascotEnabled: boolean; mascotName: string; mascotImageUrl: string; dialogues: string[] };
    };
    assert.equal(meCustomMascot.profile.mascotEnabled, true);
    assert.equal(meCustomMascot.profile.mascotName, 'Sky Companion');
    assert.equal(meCustomMascot.profile.mascotImageUrl, mascotAsset.url);
    assert.deepEqual(meCustomMascot.profile.dialogues, ['Custom mascot dialogue ✦']);

    // Disable mascot & reset mascot image URL
    const disableMascotRes = await workerRequest('/api/admin/config/profile', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...snapshotBefore.profile,
        mascotEnabled: false,
        mascotImageUrl: '',
      }),
    });
    assert.equal(disableMascotRes.status, 200);
    const meDisabledMascot = (await (await workerRequest('/api/public/me')).json()) as {
      profile: { mascotEnabled: boolean; mascotImageUrl: string };
    };
    assert.equal(meDisabledMascot.profile.mascotEnabled, false);
    assert.equal(meDisabledMascot.profile.mascotImageUrl, '');

    // Toggle open-source repo links ON then restore OFF
    const enableOssRes = await workerRequest('/api/admin/config/compliance', {
      method: 'PUT',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...snapshotBefore.compliance,
        showOpenSourceLinks: true,
        openSourceUrl: 'https://github.com/Viikly/viikly-space',
      }),
    });
    assert.equal(enableOssRes.status, 200);
    const portalOssOn = (await (await workerRequest('/api/public/portal')).json()) as {
      compliance: { showOpenSourceLinks: boolean; openSourceUrl: string };
    };
    assert.equal(portalOssOn.compliance.showOpenSourceLinks, true);
    assert.equal(portalOssOn.compliance.openSourceUrl, 'https://github.com/Viikly/viikly-space');

    // Restore original defaults & clean up mascot upload before backup test
    assert.equal(
      (
        await workerRequest('/api/admin/config/profile', {
          method: 'PUT',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshotBefore.profile),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await workerRequest('/api/admin/config/compliance', {
          method: 'PUT',
          headers: { ...authHeaders, 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshotBefore.compliance),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await workerRequest(`/api/admin/uploads?key=${encodeURIComponent(mascotAsset.filename)}`, {
          method: 'DELETE',
          headers: authHeaders,
        })
      ).status,
      200
    );

    // JSON Backup & Atomic Restore
    const backupRes = await workerRequest('/api/admin/backup', { headers: authHeaders });
    assert.equal(backupRes.status, 200);
    const backupText = await backupRes.text();

    // Delete the E2E note, confirm gone
    assert.equal(
      (await workerRequest(`/api/admin/notes/${createdNote.id}`, { method: 'DELETE', headers: authHeaders })).status,
      200
    );
    const notesAfterDel = (await (await workerRequest('/api/public/notes')).json()) as {
      items: Array<{ slug: string }>;
    };
    assert.equal(notesAfterDel.items.some((n) => n.slug === 'e2e-test-note'), false);

    // Invalid restore rejected without touching DB
    const badRestore = await workerRequest('/api/admin/restore', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({ invalid: true }),
    });
    assert.equal(badRestore.status, 400);

    // Valid restore brings note back atomically
    const goodRestore = await workerRequest('/api/admin/restore', {
      method: 'POST',
      headers: { ...authHeaders, 'Content-Type': 'application/json' },
      body: backupText,
    });
    assert.equal(goodRestore.status, 200);
    const notesAfterRestore = (await (await workerRequest('/api/public/notes')).json()) as {
      items: Array<{ slug: string }>;
    };
    assert.equal(notesAfterRestore.items.some((n) => n.slug === 'e2e-test-note'), true);

    // Logout & verify logout invalidates session
    const logoutRes = await workerRequest('/api/admin/auth/logout', {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(logoutRes.status, 200);
    console.log('[6/7] WRANGLER_CRUD_R2_AND_BACKUP_RESTORE_OK');
  } finally {
    await stopChild(worker.proc);
    await new Promise<void>((resolve) => shellServer.close(() => resolve()));
    if (prevDevVars !== null) {
      fs.writeFileSync(devVarsPath, prevDevVars, 'utf8');
    } else if (fs.existsSync(devVarsPath)) {
      fs.unlinkSync(devVarsPath);
    }
  }
}

async function testPagesSpaAndHeaders(tmpRoot: string): Promise<void> {
  const portalDist = path.join(REPO_ROOT, 'apps', 'portal', 'dist');
  const meDist = path.join(REPO_ROOT, 'apps', 'me', 'dist');
  const portalPersist = path.join(tmpRoot, 'pages-portal');
  const mePersist = path.join(tmpRoot, 'pages-me');

  const portalPages = spawnWrangler(
    [
      'pages',
      'dev',
      portalDist,
      '--ip',
      '127.0.0.1',
      '--port',
      String(PORTAL_PAGES_PORT),
      '--inspector-port',
      String(PORTAL_INSPECTOR_PORT),
      '--show-interactive-dev-session=false',
      '--persist-to',
      portalPersist,
      '--compatibility-date=2026-11-27',
    ],
    REPO_ROOT
  );

  try {
    await waitForHttp(`http://127.0.0.1:${PORTAL_PAGES_PORT}/`, portalPages.proc, portalPages.getLogs);

    const portalHome = await fetch(`http://127.0.0.1:${PORTAL_PAGES_PORT}/`);
    assert.equal(portalHome.status, 200);
    assert.equal(portalHome.headers.get('cache-control'), 'no-cache');
    assert.equal(portalHome.headers.get('x-content-type-options'), 'nosniff');

    // viikly.com is a single page: unknown paths must be a real 404 (noindex), not a soft-200 SPA fallback
    const portalMissing = await fetch(`http://127.0.0.1:${PORTAL_PAGES_PORT}/definitely-missing-route`);
    assert.equal(portalMissing.status, 404);
    const portalMissingHtml = await portalMissing.text();
    assert.ok(portalMissingHtml.includes('<div id="root">'));
    assert.ok(portalMissingHtml.includes('name="robots" content="noindex"'));

    const portalImg = await fetch(`http://127.0.0.1:${PORTAL_PAGES_PORT}/images/sky-mirror-bg.webp`);
    assert.equal(portalImg.status, 200);
    const portalImgCache = portalImg.headers.get('cache-control') || '';
    assert.ok(portalImgCache.includes('max-age=604800'));
    assert.equal(portalImgCache.includes('immutable'), false);
  } finally {
    await stopChild(portalPages.proc);
  }

  const mePages = spawnWrangler(
    [
      'pages',
      'dev',
      meDist,
      '--ip',
      '127.0.0.1',
      '--port',
      String(ME_PAGES_PORT),
      '--inspector-port',
      String(ME_INSPECTOR_PORT),
      '--show-interactive-dev-session=false',
      '--persist-to',
      mePersist,
      '--compatibility-date=2026-11-27',
    ],
    REPO_ROOT
  );

  try {
    await waitForHttp(`http://127.0.0.1:${ME_PAGES_PORT}/`, mePages.proc, mePages.getLogs);

    // Deep-route SPA refresh on /manage-portal must return 200 index.html with no-cache
    const meDeep = await fetch(`http://127.0.0.1:${ME_PAGES_PORT}/manage-portal`);
    assert.equal(meDeep.status, 200);
    assert.equal(meDeep.headers.get('cache-control'), 'no-cache');
    const meHtml = await meDeep.text();
    assert.ok(meHtml.includes('<div id="root">'));

    const meAssets = fs.readdirSync(path.join(meDist, 'assets')).filter((f) => f.endsWith('.js'));
    const assetRes = await fetch(`http://127.0.0.1:${ME_PAGES_PORT}/assets/${meAssets[0]}`);
    assert.equal(assetRes.status, 200);
    assert.equal(assetRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');
    console.log('[7/7] WRANGLER_PAGES_SPA_AND_HEADERS_OK');
  } finally {
    await stopChild(mePages.proc);
  }
}

async function main(): Promise<void> {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'viikly-wrangler-e2e-'));
  try {
    const persistDir = testD1SchemaSeedAndMigration(tmpRoot);
    checkWorkerBundleSize();
    await testWorkerLiveEndpoints(persistDir);
    await testPagesSpaAndHeaders(tmpRoot);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

await main();
