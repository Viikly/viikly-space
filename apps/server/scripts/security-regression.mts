import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import type * as NodeSqlite from 'node:sqlite';
import { isAllowedProbeTarget, isPrivateOrReservedIp } from '../src/services/probe.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof NodeSqlite;

const SERVER_DIR = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(SERVER_DIR, '..', '..');
const SERVER_ENTRY = path.join(SERVER_DIR, 'dist', 'index.js');

const TEST_PORT = 3199;
const TEST_SECRET = 'test-v1-regression-secret-1234567890';

interface RawHttpResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  buf: Buffer;
  text: string;
}

function rawReq(
  method: string,
  reqPath: string,
  headers: Record<string, string> = {},
  bodyStr: string | null = null
): Promise<RawHttpResponse> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port: TEST_PORT, path: reqPath, method, headers },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            buf,
            text: buf.toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (bodyStr !== null) req.write(bodyStr);
    req.end();
  });
}

async function startServer(dataDir: string) {
  assert.ok(fs.existsSync(SERVER_ENTRY), `Built server entry missing: ${SERVER_ENTRY}`);

  const proc = spawn(process.execPath, [SERVER_ENTRY], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(TEST_PORT),
      HOST: '127.0.0.1',
      DATA_DIR: dataDir,
      UPLOAD_DIR: path.join(dataDir, 'uploads'),
      ADMIN_SECRET: TEST_SECRET,
      CORS_ORIGINS: 'https://viikly.com,https://me.viikly.com',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let logs = '';
  proc.stdout.on('data', (chunk: Buffer) => {
    logs += chunk.toString('utf8');
  });
  proc.stderr.on('data', (chunk: Buffer) => {
    logs += chunk.toString('utf8');
  });

  for (let i = 0; i < 40; i++) {
    try {
      const res = await rawReq('GET', '/api/health');
      if (res.status === 200) {
        return { proc, getLogs: () => logs };
      }
    } catch {
      // Wait for server socket
    }
    await new Promise((r) => setTimeout(r, 150));
  }

  proc.kill();
  throw new Error(`Server failed to boot on port ${TEST_PORT}: ${logs}`);
}

async function stopServer(proc: ReturnType<typeof spawn>): Promise<void> {
  if (!proc.killed) {
    proc.kill();
  }
  await new Promise((r) => setTimeout(r, 200));
}

function runSsrfUnitChecks(): void {
  const blockedIps = [
    '127.0.0.1',
    '127.255.255.254',
    '10.0.0.1',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.100.100.200',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    '::ffff:127.0.0.1',
    '::ffff:169.254.169.254',
    '::ffff:100.100.100.200',
    '0:0:0:0:0:ffff:7f00:0001',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'not-an-ip',
  ];
  for (const ip of blockedIps) {
    assert.equal(isPrivateOrReservedIp(ip), true, `Expected blocked private/reserved IP: ${ip}`);
  }

  const publicIps = ['8.8.8.8', '1.1.1.1', '172.32.0.1', '100.128.0.1', '2408:4001::1'];
  for (const ip of publicIps) {
    assert.equal(isPrivateOrReservedIp(ip), false, `Expected allowed public IP: ${ip}`);
  }

  assert.equal(isAllowedProbeTarget('https://me.viikly.com'), true);
  assert.equal(isAllowedProbeTarget('https://viikly.com/path'), true);
  assert.equal(isAllowedProbeTarget('https://127.0.0.1/'), false);
  assert.equal(isAllowedProbeTarget('https://evil.com/'), false);
  assert.equal(isAllowedProbeTarget('file:///etc/passwd'), false);
  console.log('[1/4] SSRF_UNIT_TESTS_OK');
}

async function runProductionServerChecks(tmpDir: string): Promise<void> {
  const server = await startServer(tmpDir);
  try {
    const base = `http://127.0.0.1:${TEST_PORT}`;

    const portalRes = await rawReq('GET', '/api/public/portal');
    assert.equal(portalRes.status, 200);
    const portalData = JSON.parse(portalRes.text) as { compliance: { icpNumber: string } };
    assert.equal(portalData.compliance.icpNumber, '闽ICP备2026046989号-1');

    const meRes = await rawReq('GET', '/api/public/me');
    assert.equal(meRes.status, 200);
    const meData = JSON.parse(meRes.text) as {
      projects: Array<{ slug: string; status: string }>;
      socials: Array<{ urlOrValue: string }>;
    };
    assert.equal(meData.projects.find((p) => p.slug === 'kit')?.status, 'DEV');
    assert.equal(meData.socials.some((s) => s.urlOrValue === 'https://space.bilibili.com/'), false);
    assert.equal(meData.socials.some((s) => s.urlOrValue === 'https://x.com/'), false);

    // Unauthenticated access rejected
    const unauthSnap = await rawReq('GET', '/api/admin/snapshot');
    assert.equal(unauthSnap.status, 401);

    // Sibling-subdomain, cross-site & missing-Origin rejected
    const siblingLogin = await rawReq(
      'POST',
      '/api/admin/auth/login',
      {
        'Content-Type': 'application/json',
        Origin: 'https://aster.viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({ secret: TEST_SECRET })
    );
    assert.equal(siblingLogin.status, 403);

    const evilLogin = await rawReq(
      'POST',
      '/api/admin/auth/login',
      {
        'Content-Type': 'application/json',
        Origin: 'https://evil.example',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({ secret: TEST_SECRET })
    );
    assert.equal(evilLogin.status, 403);

    const missingOriginLogin = await rawReq(
      'POST',
      '/api/admin/auth/login',
      {
        'Content-Type': 'application/json',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({ secret: TEST_SECRET })
    );
    assert.equal(missingOriginLogin.status, 403);

    // Trusted Nginx-forwarded HTTPS exact origin login
    const goodLogin = await rawReq(
      'POST',
      '/api/admin/auth/login',
      {
        'Content-Type': 'application/json',
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({ secret: TEST_SECRET })
    );
    assert.equal(goodLogin.status, 200);
    const setCookieHeader = goodLogin.headers['set-cookie'];
    const setCookie = Array.isArray(setCookieHeader) ? setCookieHeader[0] : String(setCookieHeader ?? '');
    assert.ok(setCookie.includes('HttpOnly'));
    assert.ok(setCookie.includes('SameSite=Strict'));
    assert.ok(setCookie.includes('Secure'));
    const cookiePair = setCookie.split(';')[0];

    // Authenticated sibling-origin write blocked (403)
    const siblingWrite = await rawReq(
      'POST',
      '/api/admin/skills',
      {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({ category: 'Test', name: 'CSRF', level: 3 })
    );
    assert.equal(siblingWrite.status, 403);

    // URL protocol XSS whitelist checks
    const badSocial = await rawReq(
      'POST',
      '/api/admin/socials',
      {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({
        platform: 'XSS',
        handle: '@xss',
        urlOrValue: 'javascript:alert(1)',
        actionType: 'LINK',
        iconKey: 'globe',
      })
    );
    assert.equal(badSocial.status, 400);

    const goodCopySocial = await rawReq(
      'POST',
      '/api/admin/socials',
      {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({
        platform: 'Email2',
        handle: 'alt@viikly.com',
        urlOrValue: 'alt@viikly.com',
        actionType: 'COPY',
        iconKey: 'mail',
      })
    );
    assert.equal(goodCopySocial.status, 201);

    const badProject = await rawReq(
      'POST',
      '/api/admin/projects',
      {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://me.viikly.com',
        'X-Forwarded-Proto': 'https',
        Host: 'me.viikly.com',
      },
      JSON.stringify({
        slug: 'bad-url-test',
        title: 'Bad',
        subdomainUrl: 'javascript:alert(1)',
        subdomainLabel: 'bad.viikly.com',
        summary: 'Test',
        category: 'Tool',
      })
    );
    assert.equal(badProject.status, 400);

    // Fake SVG disguised as PNG upload rejected
    const fakeForm = new FormData();
    fakeForm.append('file', new Blob(['<svg onload=alert(1)></svg>'], { type: 'image/png' }), 'evil.png');
    const badUpload = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { Cookie: cookiePair, Origin: base },
      body: fakeForm,
    });
    assert.equal(badUpload.status, 400);

    // Valid 1x1 PNG -> WebP conversion via sharp
    const png1x1 = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64'
    );
    const goodForm = new FormData();
    goodForm.append('file', new Blob([png1x1], { type: 'image/png' }), 'pixel.png');
    const goodUpload = await fetch(`${base}/api/admin/uploads`, {
      method: 'POST',
      headers: { Cookie: cookiePair, Origin: base },
      body: goodForm,
    });
    assert.equal(goodUpload.status, 201);
    const uploadedAsset = (await goodUpload.json()) as { filename: string };
    assert.ok(uploadedAsset.filename.endsWith('.webp'));

    // Path traversal delete blocked
    const travDel = await rawReq('DELETE', '/api/admin/uploads/..%2Fviikly.db', {
      Cookie: cookiePair,
      Origin: 'https://me.viikly.com',
      'X-Forwarded-Proto': 'https',
      Host: 'me.viikly.com',
    });
    assert.ok(travDel.status === 400 || travDel.status === 404);

    // SQLite backup snapshot header verification
    const backupRes = await rawReq('GET', '/api/admin/backup', { Cookie: cookiePair });
    assert.equal(backupRes.status, 200);
    assert.equal(backupRes.buf.subarray(0, 15).toString('utf8'), 'SQLite format 3');

    console.log('[2/4] PRODUCTION_SECURITY_REGRESSIONS_OK');
  } finally {
    await stopServer(server.proc);
  }
}

async function runReconciliationChecks(tmpDir: string): Promise<void> {
  const dbPath = path.join(tmpDir, 'viikly.db');
  const db = new DatabaseSync(dbPath);
  db.exec("DELETE FROM site_config WHERE key = 'v1_placeholder_cleanup_done'");
  db.exec("UPDATE projects SET status = 'LIVE' WHERE slug = 'kit'");
  db.prepare(
    'INSERT INTO social_links (platform, handle, url_or_value, action_type, icon_key, sort_order) VALUES (?, ?, ?, ?, ?, ?)'
  ).run('Bilibili', 'Viikly_Space', 'https://space.bilibili.com/', 'LINK', 'tv', 30);
  db.prepare(
    'INSERT INTO notes (slug, title, summary, content_md, category, tags, published, sort_order) VALUES (?, ?, ?, ?, ?, ?, 1, 99)'
  ).run('custom-keep', 'Custom Kept Note', 'Summary', '# Keep Me', 'Note', '[]');
  db.close();

  const server2 = await startServer(tmpDir);
  try {
    const meRes = await rawReq('GET', '/api/public/me');
    const meData = JSON.parse(meRes.text) as {
      notes: Array<{ slug: string }>;
      projects: Array<{ slug: string; status: string }>;
      socials: Array<{ urlOrValue: string }>;
    };
    assert.equal(meData.notes.some((n) => n.slug === 'custom-keep'), true);
    assert.equal(meData.projects.find((p) => p.slug === 'kit')?.status, 'DEV');
    assert.equal(meData.socials.some((s) => s.urlOrValue === 'https://space.bilibili.com/'), false);
  } finally {
    await stopServer(server2.proc);
  }

  // Simulate future admin update kit -> LIVE persisting cleanly across restarts
  const db2 = new DatabaseSync(dbPath);
  db2.exec("UPDATE projects SET status = 'LIVE' WHERE slug = 'kit'");
  db2.close();

  const server3 = await startServer(tmpDir);
  try {
    const meRes = await rawReq('GET', '/api/public/me');
    const meData = JSON.parse(meRes.text) as { projects: Array<{ slug: string; status: string }> };
    assert.equal(meData.projects.find((p) => p.slug === 'kit')?.status, 'LIVE');
    console.log('[3/4] NON_DESTRUCTIVE_RECONCILIATION_OK');
  } finally {
    await stopServer(server3.proc);
  }
}

function runRobotsDistChecks(): void {
  const paths = [
    path.join(REPO_ROOT, 'apps', 'portal', 'public', 'robots.txt'),
    path.join(REPO_ROOT, 'apps', 'me', 'public', 'robots.txt'),
    path.join(REPO_ROOT, 'apps', 'portal', 'dist', 'robots.txt'),
    path.join(REPO_ROOT, 'apps', 'me', 'dist', 'robots.txt'),
  ];
  for (const filePath of paths) {
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(content.includes('/manage-portal'), false, `Leaked admin UI path in ${filePath}`);
    assert.equal(content.includes('/api/admin'), false, `Leaked admin API path in ${filePath}`);
  }
  console.log('[4/4] ROBOTS_TXT_DIST_CHECK_OK');
}

async function main(): Promise<void> {
  runSsrfUnitChecks();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'viikly-sec-reg-'));
  try {
    await runProductionServerChecks(tmpDir);
    await runReconciliationChecks(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
  runRobotsDistChecks();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
