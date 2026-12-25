import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import type * as NodeSqlite from 'node:sqlite';
import { createSessionToken, verifySecret, verifySessionToken } from '../src/middleware/auth.js';
import {
  createNote,
  deleteNote,
  exportFullBackup,
  getComplianceConfig,
  getNoteBySlug,
  getProfileConfig,
  restoreFullBackup,
  updateNote,
} from '../src/db/database.js';
import { extractWikiLinks, getNoteBacklinks, getNoteNetwork, rebuildNoteLinks } from '../src/db/notenet.js';
import { NoteInputSchema } from '@viikly/shared';
import { detectImageType, uploadToR2WithRollback } from '../src/routes/admin.js';
import { isAllowedProbeTarget, isPrivateOrReservedIp } from '../src/services/probe.js';
import { exportSqliteFile } from './export-sqlite-to-d1.mts';
import { GuestbookSubmitSchema, FriendLinkInputSchema } from '@viikly/shared';
import { communityAdminRoutes, communityPublicRoutes } from '../src/routes/community.js';
import { guideRoutes } from '../src/routes/guide.js';
import {
  getAiUsageInsights,
  parseGuideOutput,
  reserveGuideQuota,
  resolveRecommendations,
  sanitizeAnswer,
} from '../src/services/guide.js';
import type { AppBindings } from '../src/env.js';
import { COMPANION_TRIGGERS, CompanionScriptSchema, DEFAULT_COMPANION_LINES } from '@viikly/shared';
import { getCompanionScript, toPublicCompanionScript } from '../src/services/companion.js';
import { WeatherConfigSchema } from '@viikly/shared';
import {
  OPEN_METEO_URL,
  getWeatherPublic,
  getWeatherSyncStatus,
  mapWeatherCode,
  syncWeather,
} from '../src/services/weather.js';
import { setConfigValue } from '../src/db/database.js';
import { DEPARTURES_LIMIT, buildDepartures, getDepartures } from '../src/services/departures.js';
import { NowStatusSchema } from '@viikly/shared';
import { createFriendLink, listFriendLinks, updateFriendLink } from '../src/db/community.js';
import { isProbeableRingUrl, pickRingTarget, probeRing } from '../src/services/ring.js';
import type { FriendLinkItem } from '@viikly/shared';
import { GITHUB_GRAPHQL_URL, mapGitHubResponse, syncGitHubActivity } from '../src/services/github.js';
import type { NoteItem, ProjectItem } from '@viikly/shared';
import { type DedupeStore, hashVisitor, recordNoteEngagement } from '../src/services/engagement.js';
import { buildNotesRss, buildSitemap, escapeXml, parseD1Date } from '../src/services/feeds.js';
import { pngSize, ticketKey } from '../src/services/noteTicket.js';
import { buildHeadTags, clipDescription, jsonLdScript, noteArticleSeo, notFoundSeo } from '../src/services/noteSeo.js';
import { Hono } from 'hono';
import type { AppEnv } from '../src/env.js';
import { requireTurnstile } from '../src/middleware/turnstile.js';
import { TURNSTILE_SITEVERIFY_URL, verifyTurnstileToken } from '../src/services/turnstile.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof NodeSqlite;

const SERVER_DIR = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(SERVER_DIR, '..', '..');

function runSsrfChecks(): void {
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
  assert.equal(isAllowedProbeTarget('https://[::1]/'), false);
  assert.equal(isAllowedProbeTarget('https://evil.com/'), false);
  assert.equal(isAllowedProbeTarget('https://user@viikly.com/'), false);
  assert.equal(isAllowedProbeTarget('https://viikly.com/api/public/probe'), false);
  assert.equal(isAllowedProbeTarget('https://me.viikly.com/api/health'), false);
  assert.equal(isAllowedProbeTarget('file:///etc/passwd'), false);
  console.log('[1/5] SSRF_AND_ANTI_RECURSION_TESTS_OK');
}

async function runWebCryptoAuthChecks(): Promise<void> {
  const secret = 'test-cloudflare-worker-secret-123456';
  assert.equal(await verifySecret(secret, secret), true);
  assert.equal(await verifySecret('wrong-secret', secret), false);
  assert.equal(await verifySecret(`${secret}x`, secret), false);

  const validToken = await createSessionToken(secret, 60_000);
  assert.equal(await verifySessionToken(validToken, secret), true);
  assert.equal(await verifySessionToken(validToken, 'other-secret'), false);
  assert.equal(await verifySessionToken(validToken, null), false);

  const tamperedSig = `${validToken.split('.')[0]}.tampered`;
  assert.equal(await verifySessionToken(tamperedSig, secret), false);

  const expiredToken = await createSessionToken(secret, -5000);
  assert.equal(await verifySessionToken(expiredToken, secret), false);
  console.log('[2/5] WEB_CRYPTO_AUTH_TESTS_OK');
}

async function runUploadValidationAndCompensationChecks(): Promise<void> {
  const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const validWebp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
  ]);
  const fakePng = new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 1, 2, 3, 4]);

  assert.deepEqual(detectImageType(validPng), { ext: 'png', mime: 'image/png' });
  assert.deepEqual(detectImageType(validWebp), { ext: 'webp', mime: 'image/webp' });
  assert.equal(detectImageType(fakePng), null);

  // Verify R2 compensation rollback when D1 write fails after R2 upload succeeds
  const putKeys: string[] = [];
  const deletedKeys: string[] = [];
  const mockBucket = {
    async put(key: string) {
      putKeys.push(key);
      return null;
    },
    async delete(key: string) {
      deletedKeys.push(key);
    },
  } as unknown as R2Bucket;

  const failingDb = {
    prepare() {
      return {
        bind() {
          return {
            async run() {
              throw new Error('Simulated D1 write failure');
            },
          };
        },
      };
    },
  } as unknown as D1Database;

  await assert.rejects(
    () =>
      uploadToR2WithRollback(
        mockBucket,
        failingDb,
        'https://assets.viikly.com',
        'uploads/2026/11/test-rollback.png',
        validPng,
        'image/png'
      ),
    /Simulated D1 write failure/
  );
  assert.deepEqual(putKeys, ['uploads/2026/11/test-rollback.png']);
  assert.deepEqual(deletedKeys, ['uploads/2026/11/test-rollback.png']);
  console.log('[3/5] UPLOAD_MAGIC_AND_R2_ROLLBACK_OK');
}

function runFrontendPagesArtifactsChecks(): void {
  for (const app of ['portal', 'me']) {
    const distDir = path.join(REPO_ROOT, 'apps', app, 'dist');
    const robots = fs.readFileSync(path.join(distDir, 'robots.txt'), 'utf8');
    assert.ok(robots.includes('Disallow: /api/'), `${app}/dist/robots.txt missing Disallow: /api/`);
    assert.equal(
      /manage-portal|\/api\/admin/i.test(robots),
      false,
      `${app}/dist/robots.txt must not expose admin paths`
    );

    const redirects = fs.readFileSync(path.join(distDir, '_redirects'), 'utf8');
    const redirectRules = redirects
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'));
    if (app === 'me') {
      // me.viikly.com is a client-routed SPA (e.g. /manage-portal deep refresh)
      assert.deepEqual(redirectRules, ['/* /index.html 200']);
    } else {
      // viikly.com is a single page: no catch-all rewrite, unknown paths get the real 404.html
      assert.deepEqual(redirectRules, []);
      const notFoundHtml = fs.readFileSync(path.join(distDir, '404.html'), 'utf8');
      assert.ok(notFoundHtml.includes('name="robots" content="noindex"'));
    }

    const headers = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
    assert.ok(headers.includes('/assets/\*\n') || headers.includes('/assets/*'));
    const imagesBlock = headers.split('/images/*')[1]?.split('\n\n')[0] || '';
    assert.equal(
      imagesBlock.includes('immutable'),
      false,
      `${app} _headers must not mark unhashed /images/* as immutable`
    );

    const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.equal(/\.(pages|workers|r2)\.dev|闽ICP备|beian\.miit\.gov\.cn|hero-character\.webp/i.test(html), false);

    if (app === 'me') {
      assert.equal(
        fs.existsSync(path.join(distDir, 'images', 'hero-character.webp')),
        false,
        'me/dist must not bundle excluded third-party character art (hero-character.webp)'
      );
    }

    const assetsDir = path.join(distDir, 'assets');
    for (const file of fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'))) {
      const code = fs.readFileSync(path.join(assetsDir, file), 'utf8');
      assert.equal(
        /\.(pages|workers|r2)\.dev/i.test(code),
        false,
        `Forbidden default Cloudflare domain leaked into ${app}/dist/assets/${file}`
      );
      assert.equal(
        code.includes('hero-character.webp'),
        false,
        `Excluded hero-character.webp reference leaked into ${app}/dist/assets/${file}`
      );
      if (/^index-.*\.js$/.test(file) && app === 'me') {
        assert.equal(code.includes('STEALTH CONSOLE'), false, 'STEALTH CONSOLE leaked into public me bundle');
        assert.equal(code.includes('beian.miit.gov.cn'), false, 'ICP link leaked into public me bundle');
      }
    }
  }
  console.log('[4/5] PAGES_ARTIFACTS_AND_ISOLATION_OK');
}

function runSqliteExporterChecks(tmpDir: string): void {
  const legacyDbPath = path.join(tmpDir, 'legacy.db');
  const legacyDb = new DatabaseSync(legacyDbPath);
  legacyDb.exec(`
    CREATE TABLE site_config (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE projects (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, subdomain_url TEXT NOT NULL, subdomain_label TEXT NOT NULL, summary TEXT NOT NULL, description TEXT NOT NULL, cover_url TEXT NOT NULL, accent_color TEXT NOT NULL, category TEXT NOT NULL, tech_tags TEXT NOT NULL, status TEXT NOT NULL, show_on_portal INTEGER NOT NULL, show_on_me INTEGER NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE skills (id INTEGER PRIMARY KEY AUTOINCREMENT, category TEXT NOT NULL, name TEXT NOT NULL, level INTEGER NOT NULL, badge_text TEXT NOT NULL, sort_order INTEGER NOT NULL);
    CREATE TABLE timeline (id INTEGER PRIMARY KEY AUTOINCREMENT, period TEXT NOT NULL, title TEXT NOT NULL, subtitle TEXT NOT NULL, content TEXT NOT NULL, tag TEXT NOT NULL, sort_order INTEGER NOT NULL);
    CREATE TABLE social_links (id INTEGER PRIMARY KEY AUTOINCREMENT, platform TEXT NOT NULL, handle TEXT NOT NULL, url_or_value TEXT NOT NULL, action_type TEXT NOT NULL, icon_key TEXT NOT NULL, sort_order INTEGER NOT NULL);
    CREATE TABLE media_assets (id INTEGER PRIMARY KEY AUTOINCREMENT, filename TEXT NOT NULL UNIQUE, url TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INTEGER NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE notes (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL, content_md TEXT NOT NULL, category TEXT NOT NULL, tags TEXT NOT NULL, published INTEGER NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  `);
  legacyDb
    .prepare('INSERT INTO site_config VALUES (?, ?, ?)')
    .run(
      'compliance',
      JSON.stringify({
        siteName: 'Viikly的学习笔记',
        icpNumber: '闽ICP备2026046989号-1',
        icpUrl: 'https://beian.miit.gov.cn/',
        psbNumber: '',
        psbCode: '',
        showPsb: false,
        copyrightOwner: 'Viikly',
        siteLaunchDate: '2026-11-24',
      }),
      '2026-11-25'
    );
  legacyDb
    .prepare('INSERT INTO site_config VALUES (?, ?, ?)')
    .run(
      'portal',
      JSON.stringify({
        eyebrow: 'VIIKLY',
        headline: 'Viikly的学习笔记',
        subheadline: 'Sub',
        ambientNote: 'Note',
        coordLabel: 'DOMAIN',
      }),
      '2026-11-25'
    );
  legacyDb
    .prepare('INSERT INTO site_config VALUES (?, ?, ?)')
    .run(
      'profile',
      JSON.stringify({
        name: 'Viikly',
        handle: '@viikly',
        codeId: 'OP-VIIKLY // 01',
        roles: ['SE Student'],
        bio: 'Bio',
        avatarUrl: '/uploads/avatar.webp',
        statusText: 'Online',
        statusState: 'ONLINE',
        location: 'Solar System',
        motto: 'Motto',
        dialogues: ['Hi'],
      }),
      '2026-11-25'
    );
  legacyDb
    .prepare(
      'INSERT INTO media_assets (filename, url, mime_type, size_bytes, created_at) VALUES (?, ?, ?, ?, ?)'
    )
    .run('uploads/2026/11/avatar.webp', '/uploads/avatar.webp', 'image/webp', 2048, '2026-11-25');
  legacyDb.close();

  const outDir = path.join(tmpDir, 'out');
  const { sqlPath, jsonPath } = exportSqliteFile({
    dbPath: legacyDbPath,
    outDir,
    stripBeian: true,
    r2Base: 'https://assets.viikly.com',
  });

  const exportedJson = JSON.parse(fs.readFileSync(jsonPath, 'utf8')) as {
    compliance: { siteName: string; icpNumber: string };
    portal: { headline: string };
    profile: { avatarUrl: string };
    media: Array<{ url: string }>;
  };
  assert.equal(exportedJson.compliance.siteName, 'Viikly Space');
  assert.equal(exportedJson.compliance.icpNumber, '');
  assert.equal(exportedJson.portal.headline, 'Viikly Space');
  assert.equal(exportedJson.profile.avatarUrl, 'https://assets.viikly.com/uploads/avatar.webp');
  assert.equal(exportedJson.media[0].url, 'https://assets.viikly.com/uploads/avatar.webp');
  assert.ok(fs.readFileSync(sqlPath, 'utf8').includes('INSERT INTO site_config'));
  console.log('[5/5] SQLITE_EXPORTER_CHECK_OK');
}

async function runLegacyConfigHydrationChecks(): Promise<void> {
  const legacyRows: Record<string, string> = {
    compliance: JSON.stringify({
      siteName: 'Legacy Site',
      icpNumber: '',
      icpUrl: '',
      psbNumber: '',
      psbCode: '',
      showPsb: false,
      copyrightOwner: 'Viikly',
      siteLaunchDate: '2026-11-26',
    }),
    profile: JSON.stringify({
      name: 'Viikly',
      handle: '@viikly',
      codeId: 'OP-VIIKLY // 01',
      roles: ['SE Student'],
      bio: 'Bio',
      avatarUrl: 'https://assets.viikly.com/uploads/custom.webp',
      statusText: 'Online',
      statusState: 'ONLINE',
      location: 'UTC+8',
      motto: 'Motto',
      dialogues: ['Hello'],
    }),
  };

  const mockDb = {
    prepare() {
      return {
        bind(key: string) {
          return {
            async first() {
              const value = legacyRows[key];
              return value ? { value } : null;
            },
          };
        },
      };
    },
  } as unknown as D1Database;

  const compliance = await getComplianceConfig(mockDb);
  assert.equal(compliance.showOpenSourceLinks, false);
  assert.equal(compliance.openSourceUrl, 'https://github.com/Viikly/viikly-space');

  const profile = await getProfileConfig(mockDb);
  assert.equal(profile.mascotEnabled, true);
  assert.equal(profile.mascotName, 'Observatory Guide');
  assert.equal(profile.avatarUrl, 'https://assets.viikly.com/uploads/custom.webp');
  assert.equal(profile.mascotImageUrl, '');
  console.log('[6/6] LEGACY_CONFIG_HYDRATION_OK');
}

async function runTurnstileChecks(): Promise<void> {
  const calls: { url: string; form: FormData }[] = [];
  const mockFetch = (reply: unknown, status = 200): typeof fetch =>
    (async (url: string, init?: RequestInit) => {
      calls.push({ url: String(url), form: init?.body as FormData });
      return new Response(JSON.stringify(reply), { status });
    }) as typeof fetch;
  const hosts = ['viikly.com', 'me.viikly.com'];
  const base = { secret: 'secret-x', token: 'tok', remoteIp: '203.0.113.9', allowedHostnames: hosts };

  // Fails closed without a secret and never calls siteverify
  let r = await verifyTurnstileToken({ ...base, secret: null, fetchImpl: mockFetch({ success: true }) });
  assert.equal(r.ok, false);
  assert.equal(!r.ok && r.code, 'TURNSTILE_UNAVAILABLE');
  assert.equal(calls.length, 0);

  r = await verifyTurnstileToken({ ...base, token: '  ', fetchImpl: mockFetch({ success: true }) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_MISSING_TOKEN');
  r = await verifyTurnstileToken({ ...base, token: 'x'.repeat(2049), fetchImpl: mockFetch({ success: true }) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_INVALID_TOKEN');
  assert.equal(calls.length, 0);

  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: true, hostname: 'me.viikly.com', action: 'guestbook' }), expectedAction: 'guestbook' });
  assert.equal(r.ok, true);
  assert.equal(calls.at(-1)?.url, TURNSTILE_SITEVERIFY_URL);
  assert.equal(calls.at(-1)?.form.get('secret'), 'secret-x');
  assert.equal(calls.at(-1)?.form.get('response'), 'tok');
  assert.equal(calls.at(-1)?.form.get('remoteip'), '203.0.113.9');

  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: false, 'error-codes': ['timeout-or-duplicate'] }) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_INVALID_TOKEN');
  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: false, 'error-codes': ['invalid-input-secret'] }) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_UNAVAILABLE');
  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: 'true', hostname: 'viikly.com' }) });
  assert.equal(r.ok, false, 'success must be strictly boolean true');
  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: true, hostname: 'evil.example' }) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_HOSTNAME_MISMATCH');
  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({ success: true, hostname: 'viikly.com', action: 'login' }), expectedAction: 'guestbook' });
  assert.equal(!r.ok && r.code, 'TURNSTILE_ACTION_MISMATCH');
  r = await verifyTurnstileToken({ ...base, fetchImpl: mockFetch({}, 500) });
  assert.equal(!r.ok && r.code, 'TURNSTILE_UNAVAILABLE');
  r = await verifyTurnstileToken({ ...base, fetchImpl: (async () => { throw new TypeError('network'); }) as typeof fetch });
  assert.equal(!r.ok && r.code, 'TURNSTILE_UNAVAILABLE');

  // Timeout tolerance: a hanging siteverify is aborted and fails closed
  const hanging = ((_u: string, init?: RequestInit) =>
    new Promise((_res, rej) => init?.signal?.addEventListener('abort', () => rej(init.signal?.reason)))) as typeof fetch;
  const started = Date.now();
  // AbortSignal.timeout timers are unref'd in Node; keep the loop alive for the test.
  const keepAlive = setTimeout(() => {}, 5000);
  r = await verifyTurnstileToken({ ...base, timeoutMs: 50, fetchImpl: hanging });
  clearTimeout(keepAlive);
  assert.equal(!r.ok && r.code, 'TURNSTILE_UNAVAILABLE');
  assert.deepEqual(!r.ok && r.detail, ['timeout']);
  assert.ok(Date.now() - started < 2000);

  // Middleware wiring through Hono
  const env = { TURNSTILE_SECRET_KEY: 'secret-x' } as unknown as AppEnv['Bindings'];
  const makeApp = (reply: unknown) => {
    const app = new Hono<AppEnv>();
    app.post('/guarded', requireTurnstile({ action: 'guestbook', fetchImpl: mockFetch(reply) }), (c) => c.json({ ok: true }));
    return app;
  };
  const okApp = makeApp({ success: true, hostname: 'me.viikly.com', action: 'guestbook' });
  let res = await okApp.request('https://me.viikly.com/guarded', { method: 'POST' }, env);
  assert.equal(res.status, 400);
  assert.equal(((await res.json()) as { code: string }).code, 'TURNSTILE_MISSING_TOKEN');
  res = await okApp.request('https://me.viikly.com/guarded', { method: 'POST', headers: { 'CF-Turnstile-Response': 'tok' } }, env);
  assert.equal(res.status, 200);
  const badApp = makeApp({ success: false, 'error-codes': ['invalid-input-response'] });
  res = await badApp.request('https://me.viikly.com/guarded', { method: 'POST', headers: { 'CF-Turnstile-Response': 'tok' } }, env);
  assert.equal(res.status, 403);
  res = await okApp.request('https://me.viikly.com/guarded', { method: 'POST', headers: { 'CF-Turnstile-Response': 'tok' } }, {} as AppEnv['Bindings']);
  assert.equal(res.status, 503, 'missing secret must fail closed');
  // Dummy test keys report example.com; only accepted for local requests
  const testKeyApp = makeApp({ success: true, hostname: 'example.com', action: 'guestbook' });
  res = await testKeyApp.request('http://localhost:8787/guarded', { method: 'POST', headers: { 'CF-Turnstile-Response': 'tok' } }, env);
  assert.equal(res.status, 200);
  res = await testKeyApp.request('https://me.viikly.com/guarded', { method: 'POST', headers: { 'CF-Turnstile-Response': 'tok' } }, env);
  assert.equal(res.status, 403);
  console.log('[7/7] TURNSTILE_SITEVERIFY_OK');
}

async function runNoteEngagementAndFeedChecks(): Promise<void> {
  const secret = 'engagement-secret-0123456789';
  const h1 = await hashVisitor(secret, '203.0.113.9', 'a', 'view');
  assert.match(h1, /^[0-9a-f]{64}$/);
  assert.equal(h1, await hashVisitor(secret, '203.0.113.9', 'a', 'view'));
  assert.notEqual(h1, await hashVisitor(secret, '203.0.113.9', 'a', 'like'));
  assert.notEqual(h1, await hashVisitor(secret, '203.0.113.9', 'b', 'view'));
  assert.notEqual(h1, await hashVisitor('other-secret-0123456789', '203.0.113.9', 'a', 'view'));
  assert.ok(!h1.includes('203'), 'raw IP must not appear in the fingerprint');

  const counts = { views_count: 0, likes_count: 0 };
  const sqlSeen: string[] = [];
  let missingColumns = false;
  const mockDb = {
    prepare(sql: string) {
      sqlSeen.push(sql);
      return {
        bind(slug: string) {
          return {
            async first() {
              if (missingColumns && /views_count|likes_count/.test(sql)) throw new Error('D1_ERROR: no such column: views_count');
              if (slug !== 'known') return null;
              if (sql.startsWith('UPDATE')) {
                if (sql.includes('views_count = views_count + 1')) counts.views_count++;
                if (sql.includes('likes_count = likes_count + 1')) counts.likes_count++;
              }
              return { ...counts, ok: 1 };
            },
          };
        },
      };
    },
  } as unknown as D1Database;
  const seen = new Map<string, number>();
  const dedupe: DedupeStore = {
    async match(k) { return seen.has(k); },
    async put(k, ttl) { seen.set(k, ttl); },
  };
  const base = { db: mockDb, secret, slug: 'known', ip: '203.0.113.9', dedupe } as const;

  let r = await recordNoteEngagement({ ...base, action: 'view' });
  assert.deepEqual(r, { slug: 'known', enabled: true, views: 1, likes: 0, counted: true });
  r = await recordNoteEngagement({ ...base, action: 'view' });
  assert.equal(r?.counted, false);
  assert.equal(counts.views_count, 1, 'same visitor must be deduplicated');
  r = await recordNoteEngagement({ ...base, action: 'view', ip: '198.51.100.7' });
  assert.equal(r?.views, 2);
  r = await recordNoteEngagement({ ...base, action: 'like' });
  assert.equal(r?.likes, 1);
  assert.ok([...seen.values()].includes(24 * 60 * 60));
  assert.ok(sqlSeen.filter((q) => q.startsWith('UPDATE')).every((q) => q.includes('published = 1')));

  assert.equal(await recordNoteEngagement({ ...base, slug: 'missing', action: 'view' }), null);
  r = await recordNoteEngagement({ ...base, secret: null, action: 'view' });
  assert.deepEqual(r, { slug: 'known', enabled: false, views: 0, likes: 0 });
  missingColumns = true;
  r = await recordNoteEngagement({ ...base, ip: '192.0.2.44', action: 'view' });
  assert.equal(r?.enabled, false, 'missing migration must degrade, not throw');
  missingColumns = false;

  // Feeds: escaping, ordering, permalinks
  assert.equal(escapeXml(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&apos;');
  assert.equal(escapeXml(`ok${String.fromCharCode(1)}`), 'ok', 'XML-illegal control chars are stripped');
  assert.equal(parseD1Date('2026-12-01 08:00:00').toISOString(), '2026-12-01T08:00:00.000Z');
  const note = (slug: string, createdAt: string, title = slug): NoteItem => ({
    id: 1, slug, title, summary: 'S <b>', contentMd: 'x', category: 'Eng', tags: ['D1'], published: true,
    sortOrder: 1, readingMinutes: 1, createdAt, updatedAt: createdAt,
  });
  const rss = buildNotesRss({ siteUrl: 'https://me.viikly.com/', title: 'T & T', description: 'D' }, [
    note('older', '2026-01-01 00:00:00'),
    note('newer', '2026-06-01 00:00:00', '</title><script>'),
  ]);
  assert.ok(rss.indexOf('/notes/newer') < rss.indexOf('/notes/older'), 'newest first');
  assert.ok(rss.includes('<link>https://me.viikly.com/notes/older</link>'));
  assert.ok(!rss.includes('<script>') && rss.includes('&lt;/title&gt;&lt;script&gt;'));
  assert.ok(rss.includes('<title>T &amp; T</title>'));
  const sitemap = buildSitemap('https://me.viikly.com', [note('older', '2026-01-01 00:00:00')]);
  assert.ok(sitemap.includes('<loc>https://me.viikly.com/notes/older</loc><lastmod>2026-01-01</lastmod>'));

  // #3 article-level SEO head tags: every value escaped, JSON-LD cannot break out of <script>
  const evil = note('evil', '2026-06-01 00:00:00', '"><script>alert(1)</script>');
  evil.summary = '</script><img src=x onerror=1> & "q"';
  evil.tags = ['a"b', '</script>'];
  const head = buildHeadTags(
    noteArticleSeo(evil, { siteUrl: 'https://me.viikly.com', siteName: 'Viikly', author: 'V' })
  );
  assert.ok(!head.includes('<script>alert') && !head.includes('<img'), 'no raw markup from note fields');
  assert.equal(head.match(/<\/script>/g)?.length, 1, 'only the JSON-LD closing tag');
  assert.ok(head.includes('<link rel="canonical" href="https://me.viikly.com/notes/evil" />'));
  assert.ok(head.includes('content="a&quot;b"'));
  assert.ok(head.includes('"datePublished":"2026-06-01T00:00:00.000Z"'));
  assert.ok(!jsonLdScript({ x: '</script><!--' }).slice(35, -9).includes('<'));
  const missingHead = buildHeadTags(notFoundSeo('Viikly'));
  assert.equal(missingHead, '<meta name="robots" content="noindex" />');
  assert.equal(clipDescription('a\n\n b'), 'a b');
  assert.equal(clipDescription('x'.repeat(200)).length, 160);
  // #35 ticket PNG header parsing
  const ihdr = new Uint8Array(32);
  ihdr.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(ihdr.buffer).setUint32(16, 1200);
  new DataView(ihdr.buffer).setUint32(20, 630);
  assert.deepEqual(pngSize(ihdr), { width: 1200, height: 630 });
  assert.equal(pngSize(new TextEncoder().encode('\u0089PNG fake but not really')), null);
  assert.equal(ticketKey('a-b'), 'og/notes/a-b.png');
  const withImage = buildHeadTags(
    noteArticleSeo(evil, { siteUrl: 'https://me.viikly.com', siteName: 'V', author: 'V', image: 'https://assets.viikly.com/og/notes/evil.png?v=1' })
  );
  assert.ok(withImage.includes('<meta property="og:image" content="https://assets.viikly.com/og/notes/evil.png?v=1" />'));
  assert.ok(withImage.includes('"image":"https://assets.viikly.com/og/notes/evil.png?v=1"'));
  console.log('[8/8] NOTE_ENGAGEMENT_FEEDS_AND_SEO_OK');
}

async function runGitHubSnapshotChecks(): Promise<void> {
  // #116: Workers throw on redirect: 'error' (without the fetch_redirect_error flag) before any
  // request is sent, so outbound syncs silently always fail. Node's fetch accepts it, hence a static guard.
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : e.name.endsWith('.ts') ? [path.join(dir, e.name)] : []
    );
  for (const file of walk(path.join(SERVER_DIR, 'src'))) {
    const code = fs.readFileSync(file, 'utf8').replace(/\/\/.*$/gm, '');
    assert.ok(!/redirect:\s*['"]error['"]/.test(code), `${path.relative(SERVER_DIR, file)} uses redirect: 'error'`);
  }

  const gqlBody = {
    data: {
      user: {
        login: 'octo',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 7,
            weeks: [
              { contributionDays: [
                { date: '2026-12-06', contributionCount: 0, contributionLevel: 'NONE' },
                { date: '2026-12-07', contributionCount: 7, contributionLevel: 'FOURTH_QUARTILE' },
              ] },
            ],
          },
        },
        repositories: {
          nodes: [
            { name: 'live', url: 'https://github.com/octo/live', description: null, stargazerCount: 3, pushedAt: '2026-12-07T00:00:00Z', isArchived: false, primaryLanguage: { name: 'TypeScript', color: '#3178c6' } },
            { name: 'old', url: 'https://github.com/octo/old', description: 'x', stargazerCount: 0, pushedAt: '2020-01-01T00:00:00Z', isArchived: true, primaryLanguage: null },
          ],
        },
      },
    },
  };
  const snap = mapGitHubResponse(gqlBody, new Date('2026-12-10T00:00:00Z'));
  assert.equal(snap.totalContributions, 7);
  assert.deepEqual(snap.weeks[0].map((d) => d.level), [0, 4]);
  assert.deepEqual(snap.recentRepos.map((r) => r.name), ['live'], 'archived repos are skipped');
  assert.equal(snap.recentRepos[0].description, '');
  assert.throws(() => mapGitHubResponse({ errors: [{ message: 'boom' }] }, new Date()), /boom/);
  assert.throws(() => mapGitHubResponse({ data: { user: null } }, new Date()), /not found/);
  // A javascript: URL from upstream must not pass the shared schema
  const evil = structuredClone(gqlBody);
  evil.data.user.repositories.nodes[0].url = 'javascript:alert(1)';
  assert.throws(() => mapGitHubResponse(evil, new Date()), /schema/);

  // Sync persists to site_config, keeps the old snapshot on failure and never leaks the token
  const store = new Map<string, string>();
  const db = {
    prepare(sql: string) {
      return {
        bind(...args: string[]) {
          return {
            async first() {
              const v = store.get(args[0]);
              return v === undefined ? null : { value: v };
            },
            async run() {
              if (sql.includes('INSERT INTO site_config')) store.set(args[0], args[1]);
              return { success: true };
            },
          };
        },
      };
    },
  } as unknown as D1Database;
  const env = { GITHUB_TOKEN: 'ghp_SUPERSECRET', GITHUB_LOGIN: 'octo' } as unknown as AppBindings;
  let seenAuth = '';
  let status = await syncGitHubActivity(db, env, 'cron', (async (url: string, init?: RequestInit) => {
    assert.equal(url, GITHUB_GRAPHQL_URL);
    seenAuth = String((init?.headers as Record<string, string>).Authorization);
    return new Response(JSON.stringify(gqlBody), { status: 200 });
  }) as typeof fetch);
  assert.equal(seenAuth, 'Bearer ghp_SUPERSECRET');
  assert.equal(status.lastError, '');
  assert.ok(status.lastSuccessAt);
  const firstSnapshot = store.get('github_activity');
  assert.ok(firstSnapshot?.includes('"login":"octo"'));

  status = await syncGitHubActivity(db, env, 'manual', (async () => new Response('{}', { status: 401 })) as typeof fetch);
  assert.match(status.lastError, /401/);
  assert.ok(status.lastSuccessAt, 'last success is preserved');
  assert.equal(store.get('github_activity'), firstSnapshot, 'failed sync keeps previous snapshot');
  assert.ok(![...store.values()].some((v) => v.includes('SUPERSECRET')), 'token never persisted');

  const unconfigured = await syncGitHubActivity(db, { GITHUB_LOGIN: 'octo' } as unknown as AppBindings, 'cron');
  assert.equal(unconfigured.configured, false);
  const badLogin = await syncGitHubActivity(db, { GITHUB_TOKEN: 't', GITHUB_LOGIN: '../x' } as unknown as AppBindings, 'cron');
  assert.equal(badLogin.configured, false);
  console.log('[9/9] GITHUB_SNAPSHOT_SYNC_OK');
}

/** `before` stops ahead of that migration to test an un-migrated production database. */
function createSqliteD1(before?: string): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.join(SERVER_DIR, 'schema.sql'), 'utf8'));
  for (const f of fs.readdirSync(path.join(SERVER_DIR, 'migrations')).sort()) {
    if (before && f >= before) break;
    sqlite.exec(fs.readFileSync(path.join(SERVER_DIR, 'migrations', f), 'utf8'));
  }
  type Bindable = string | number | null;
  const makeStmt = (sql: string, args: Bindable[] = []) => ({
    bind: (...next: Bindable[]) => makeStmt(sql, next),
    async first<T>() {
      return (sqlite.prepare(sql).get(...args) as T | undefined) ?? null;
    },
    async all<T>() {
      return { results: sqlite.prepare(sql).all(...args) as T[] };
    },
    async run() {
      const r = sqlite.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
  });
  return {
    prepare: (sql: string) => makeStmt(sql),
    batch: async (stmts: ReturnType<typeof makeStmt>[]) => Promise.all(stmts.map((st) => st.all())),
  } as unknown as D1Database;
}

async function runGuestbookAndFriendsChecks(): Promise<void> {
  // Plain-text validation
  const ok = GuestbookSubmitSchema.safeParse({ nickname: ' 旅人\u200B ', content: '晴空真好看！\r\n\n\n\n下次再来' });
  assert.ok(ok.success);
  assert.equal(ok.success && ok.data.nickname, '旅人');
  assert.equal(ok.success && ok.data.content, '晴空真好看！\n\n下次再来');
  for (const content of [
    '<script>alert(1)</script>',
    '看看 https://spam.example',
    '加我 www.spam',
    '访问 cheap-pills.xyz 了解',
    'javascript:alert(1)',
    'x',
    'a'.repeat(501),
  ]) {
    assert.equal(GuestbookSubmitSchema.safeParse({ nickname: 'n', content }).success, false, content);
  }
  assert.equal(GuestbookSubmitSchema.safeParse({ nickname: 'a\nb', content: 'hello there' }).success, false);
  for (const nickname of ['Viikly', ' viikly ', 'ＶＩＩＫＬＹ', 'V iikly']) {
    assert.equal(GuestbookSubmitSchema.safeParse({ nickname, content: 'hello there' }).success, false, nickname);
  }
  assert.equal(GuestbookSubmitSchema.safeParse({ nickname: 'Viikly的朋友', content: 'hello there' }).success, true);
  assert.equal(GuestbookSubmitSchema.safeParse({ nickname: 'n', content: 'hello there', parentId: -1 }).success, false);
  assert.equal(FriendLinkInputSchema.safeParse({ name: 'x', url: 'http://a.example' }).success, false);
  assert.equal(FriendLinkInputSchema.safeParse({ name: 'x', url: 'https://u:p@a.example' }).success, false);
  assert.equal(FriendLinkInputSchema.safeParse({ name: 'x', url: 'javascript:alert(1)' }).success, false);
  assert.equal(FriendLinkInputSchema.safeParse({ name: 'x', url: 'https://friend.example/' }).success, true);

  // Full submit -> moderate -> publish flow against a real SQLite schema + migrations
  const db = createSqliteD1();
  const env = {
    DB: db,
    NOTES_ENGAGEMENT_SECRET: 'visitor-hash-secret-0123456789',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
  } as unknown as AppEnv['Bindings'];
  const app = new Hono<AppEnv>();
  app.route('/api', communityPublicRoutes);
  app.route('/api/admin', communityAdminRoutes);

  const originalFetch = globalThis.fetch;
  let siteverifyCalls = 0;
  globalThis.fetch = (async () => {
    siteverifyCalls++;
    return new Response(JSON.stringify({ success: true, hostname: 'me.viikly.com', action: 'guestbook' }));
  }) as typeof fetch;
  try {
    const submit = (body: unknown, ip = '203.0.113.7', extra: Record<string, string> = {}) =>
      app.request(
        'https://me.viikly.com/api/public/guestbook',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Turnstile-Response': 'tok', 'CF-Connecting-IP': ip, ...extra },
          body: JSON.stringify(body),
        },
        env
      );

    let res = await submit({ nickname: 'n', content: '<b>x</b>' });
    assert.equal(res.status, 400);
    assert.equal(siteverifyCalls, 0, 'invalid input must not spend a Turnstile token');
    res = await submit({ nickname: 'n', content: 'hello world' }, '203.0.113.7', { Origin: 'https://evil.example' });
    assert.equal(res.status, 403);
    res = await app.request('https://viikly.com/api/public/guestbook', { method: 'POST' }, env);
    assert.equal(res.status, 404, 'guestbook only lives on me.viikly.com');

    res = await submit({ nickname: '旅人', content: '第一条留言' });
    assert.equal(res.status, 201);
    const { id } = (await res.json()) as { id: number; status: string };
    assert.equal(siteverifyCalls, 1);
    res = await submit({ nickname: '旅人', content: '第二条留言' });
    assert.equal(res.status, 201);
    res = await submit({ nickname: '旅人', content: '第三条太快了' });
    assert.equal(res.status, 429, 'per-visitor D1 rate limit');
    res = await submit({ nickname: '另一位', content: '换个访客可以' }, '198.51.100.9');
    assert.equal(res.status, 201);

    const stored = (await db.prepare('SELECT visitor_hash, status FROM guestbook_messages WHERE id = ?').bind(id).first()) as {
      visitor_hash: string;
      status: string;
    };
    assert.equal(stored.status, 'PENDING', 'messages default to PENDING');
    assert.match(stored.visitor_hash, /^[0-9a-f]{64}$/);

    let list = (await (await app.request('https://me.viikly.com/api/public/guestbook', {}, env)).json()) as {
      items: unknown[];
      total: number;
    };
    assert.equal(list.total, 0, 'pending messages are not public');

    res = await app.request(
      `https://me.viikly.com/api/admin/guestbook/${id}`,
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'APPROVED', reply: '谢谢！' }) },
      env
    );
    assert.equal(res.status, 200);
    list = (await (await app.request('https://me.viikly.com/api/public/guestbook', {}, env)).json()) as {
      items: Array<{ id: number; reply: string; repliedAt: string } & Record<string, unknown>>;
      total: number;
    };
    assert.equal(list.total, 1);
    assert.equal(list.items[0].reply, '谢谢！');
    assert.ok(list.items[0].repliedAt);
    assert.equal('visitor_hash' in list.items[0] || 'visitorHash' in list.items[0], false, 'fingerprint never public');

    // Visitor replies (#122): moderated, one flat level, separate limits, only under public messages
    const adminPut = (target: number, body: unknown) =>
      app.request(
        `https://me.viikly.com/api/admin/guestbook/${target}`,
        { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
        env
      );
    type Thread = { id: number; reply: string; replies: Array<{ id: number; content: string; reply: string }> };
    const publicList = async () =>
      (await (await app.request('https://me.viikly.com/api/public/guestbook', {}, env)).json()) as {
        repliesEnabled: boolean;
        total: number;
        items: Thread[];
      };
    assert.equal((await submit({ nickname: '旅人', content: '回复待审留言', parentId: id + 1 })).status, 404);
    assert.equal((await submit({ nickname: '旅人', content: '回复不存在的', parentId: 9999 })).status, 404);
    // This visitor already used up the new-message window above, yet can keep talking in a thread
    const replyIds: number[] = [];
    for (let i = 0; i < 6; i++) {
      res = await submit({ nickname: '旅人', content: `接着说 ${i}`, parentId: id });
      assert.equal(res.status, 201);
      replyIds.push(((await res.json()) as { id: number }).id);
    }
    assert.equal((await submit({ nickname: '旅人', content: '太多了吧', parentId: id })).status, 429);
    assert.equal((await publicList()).items[0].replies.length, 0, 'pending replies are not public');
    res = await adminPut(replyIds[0], { status: 'APPROVED', reply: '收到' });
    const moderated = (await res.json()) as { parent: { id: number; nickname: string } | null };
    assert.equal(moderated.parent?.id, id);
    assert.equal((await adminPut(replyIds[1], { status: 'APPROVED' })).status, 200);
    assert.equal(
      (await submit({ nickname: '路人', content: '不能回复回复', parentId: replyIds[0] }, '198.51.100.20')).status,
      404,
      'threads are one level deep'
    );
    let threads = await publicList();
    assert.equal(threads.repliesEnabled, true);
    assert.equal(threads.total, 1, 'replies do not count as messages');
    assert.deepEqual(threads.items[0].replies.map((r) => [r.id, r.reply]), [[replyIds[0], '收到'], [replyIds[1], '']]);
    assert.equal(JSON.stringify(threads).includes('visitor_hash') || JSON.stringify(threads).includes('status'), false);
    await adminPut(id, { status: 'HIDDEN' });
    assert.equal((await publicList()).total, 0, 'hiding a message hides its thread');
    await adminPut(id, { status: 'APPROVED' });

    res = await app.request(`https://me.viikly.com/api/admin/guestbook/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'BOGUS' }) }, env);
    assert.equal(res.status, 400);
    res = await app.request(`https://me.viikly.com/api/admin/guestbook/${id}`, { method: 'DELETE' }, env);
    assert.equal(res.status, 200);
    res = await app.request(`https://me.viikly.com/api/admin/guestbook/${id}`, { method: 'DELETE' }, env);
    assert.equal(res.status, 404);

    const orphans = (await db.prepare('SELECT COUNT(*) AS n FROM guestbook_messages WHERE parent_id = ?').bind(id).first()) as { n: number };
    assert.equal(orphans.n, 0, 'deleting a message deletes its replies');

    // Before migration 0006 the guestbook keeps working, just without replies
    const legacyEnv = { ...env, DB: createSqliteD1('0006') } as AppEnv['Bindings'];
    const legacySubmit = (body: unknown) =>
      app.request(
        'https://me.viikly.com/api/public/guestbook',
        { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Turnstile-Response': 'tok' }, body: JSON.stringify(body) },
        legacyEnv
      );
    res = await legacySubmit({ nickname: '旅人', content: '迁移之前的留言' });
    assert.equal(res.status, 201);
    const legacyId = ((await res.json()) as { id: number }).id;
    res = await app.request(
      `https://me.viikly.com/api/admin/guestbook/${legacyId}`,
      { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'APPROVED' }) },
      legacyEnv
    );
    assert.equal(res.status, 200);
    assert.equal((await legacySubmit({ nickname: '旅人', content: '还不能回复', parentId: legacyId })).status, 503);
    threads = (await (await app.request('https://me.viikly.com/api/public/guestbook', {}, legacyEnv)).json()) as typeof threads;
    assert.equal(threads.repliesEnabled, false);
    assert.equal(threads.total, 1);
    assert.equal((await app.request('https://me.viikly.com/api/admin/guestbook', {}, legacyEnv)).status, 200);
    res = await app.request(`https://me.viikly.com/api/admin/guestbook/${legacyId}`, { method: 'DELETE' }, legacyEnv);
    assert.equal(res.status, 200);

    // Missing visitor-hash secret fails closed before Turnstile
    res = await app.request(
      'https://me.viikly.com/api/public/guestbook',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname: 'n', content: 'hello world' }) },
      { ...env, NOTES_ENGAGEMENT_SECRET: '' } as AppEnv['Bindings']
    );
    assert.equal(res.status, 503);
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log('[10/10] GUESTBOOK_AND_FRIENDS_OK');
}

async function runYuiGuideChecks(): Promise<void> {
  // Output filtering
  assert.equal(
    sanitizeAnswer('<think>secret plan</think>你好<script>alert(1)</script> 看 https://evil.example/x 和 www.evil.cn ！'),
    '你好alert(1) 看  和  ！'
  );
  assert.equal(sanitizeAnswer('a'.repeat(2000)).length, 600);
  assert.deepEqual(parseGuideOutput('前言 {"answer":"嗨","recommend":["note:a", 3]} 尾巴'), { answer: '嗨', recommend: ['note:a'] });
  assert.deepEqual(parseGuideOutput('just text'), { answer: 'just text', recommend: [] });

  // Global quota: atomic conditional update never exceeds the limit
  const db = createSqliteD1();
  assert.equal(await reserveGuideQuota(db, 2, '2020-01-01'), 1);
  assert.equal(await reserveGuideQuota(db, 2, '2020-01-01'), 0);
  assert.equal(await reserveGuideQuota(db, 2, '2020-01-01'), null);
  assert.equal(await reserveGuideQuota(db, 2, '2020-01-02'), 1, 'quota resets per UTC day');
  const usage = await getAiUsageInsights(db, 2, new Date('2020-01-02T12:00:00Z'));
  assert.equal(usage.today, 1);
  assert.deepEqual(usage.last7Days.slice(-2), [
    { day: '2020-01-01', count: 2 },
    { day: '2020-01-02', count: 1 },
  ]);

  // Seed one published + one draft note and a LIVE + DEV project
  await db
    .prepare(
      "INSERT INTO notes (slug, title, summary, content_md, published) VALUES ('pub', 'Public', 'S', 'x', 1), ('draft', 'Draft', 'S', 'x', 0)"
    )
    .run();
  await db
    .prepare(
      `INSERT INTO projects (slug, title, subdomain_url, subdomain_label, summary, category, status, show_on_me)
       VALUES ('live', 'Live', 'https://live.viikly.com', 'live', 'S', 'Web', 'LIVE', 1),
              ('wip', 'WIP', 'https://wip.viikly.com', 'wip', 'S', 'Web', 'DEV', 1)`
    )
    .run();

  // Route flow with a fake Workers AI binding that tries to inject markup, links and drafts
  let aiCalls = 0;
  let lastPrompt = '';
  const fakeAi = {
    async run(_model: string, input: { messages: Array<{ content: string }> }) {
      aiCalls++;
      lastPrompt = input.messages.map((m) => m.content).join('\n');
      return {
        response:
          '{"answer":"<b>推荐</b>看看 https://evil.example","recommend":["note:pub","note:draft","note:missing","project:live","project:wip","https://evil.example"]}',
      };
    },
  };
  const env = {
    DB: db,
    AI: fakeAi,
    YUI_GUIDE_ENABLED: 'true',
    YUI_GUIDE_DAILY_LIMIT: '3',
    TURNSTILE_SECRET_KEY: 'turnstile-secret',
  } as unknown as AppEnv['Bindings'];
  const app = new Hono<AppEnv>();
  app.route('/api', guideRoutes);
  const ask = (question: unknown, e = env) =>
    app.request(
      'https://me.viikly.com/api/public/guide',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Turnstile-Response': 'tok' },
        body: JSON.stringify({ question }),
      },
      e
    );

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ success: true, hostname: 'me.viikly.com', action: 'yui-guide' }))) as typeof fetch;
  try {
    let res = await ask('<script>');
    assert.equal(res.status, 400);
    assert.equal(aiCalls, 0);
    res = await ask('你好', { ...env, YUI_GUIDE_ENABLED: 'false' } as AppEnv['Bindings']);
    assert.equal(res.status, 503, 'off by default unless explicitly enabled');

    res = await ask('有什么推荐的？');
    assert.equal(res.status, 200);
    const body = (await res.json()) as { answer: string; recommendations: Array<{ type: string; slug: string; href: string }>; quota: { remaining: number } };
    assert.equal(body.answer, '推荐看看');
    assert.deepEqual(
      body.recommendations.map((r) => `${r.type}:${r.slug}:${r.href}`),
      ['note:pub:/notes/pub', 'project:live:https://live.viikly.com']
    );
    assert.ok(!lastPrompt.includes('note:draft'), 'drafts never reach the model context');
    assert.ok(!lastPrompt.includes('ADMIN_SECRET'));
    assert.equal(body.quota.remaining, 2);

    await ask('再来一个');
    await ask('第三个');
    res = await ask('第四个');
    assert.equal(res.status, 429, 'daily quota exhausted degrades gracefully');
    assert.equal(aiCalls, 3);

    const cfg = (await (await app.request('https://me.viikly.com/api/public/guide', {}, env)).json()) as { enabled: boolean; remaining: number };
    assert.deepEqual(cfg, { enabled: true, remaining: 0, limit: 3 });
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.equal(resolveRecommendations(['note:pub'], { notes: [], projects: [] }).length, 0);
  console.log('[11/11] YUI_GUIDE_QUOTA_AND_FILTER_OK');
}

async function runWeatherChecks(): Promise<void> {
  // WMO code mapping
  assert.equal(mapWeatherCode(0), 'clear');
  assert.equal(mapWeatherCode(3), 'cloudy');
  assert.equal(mapWeatherCode(45), 'fog');
  assert.equal(mapWeatherCode(61), 'rain');
  assert.equal(mapWeatherCode(65), 'heavy-rain');
  assert.equal(mapWeatherCode(95), 'heavy-rain');
  assert.equal(mapWeatherCode(73), 'snow');
  assert.equal(mapWeatherCode(99), 'heavy-rain');

  // City-level precision only: coordinates are rounded to 2 decimals (~1 km)
  const cfg = WeatherConfigSchema.parse({ enabled: true, label: '上海', latitude: 31.230416, longitude: 121.473701 });
  assert.equal(cfg.latitude, 31.23);
  assert.equal(cfg.longitude, 121.47);
  assert.equal(WeatherConfigSchema.safeParse({ latitude: 91, longitude: 0 }).success, false);
  assert.equal(WeatherConfigSchema.parse({}).enabled, false, 'weather is off by default');

  const db = createSqliteD1();
  const now = new Date('2026-06-15T04:30:00Z');
  let calls = 0;
  let lastUrl = '';
  const okFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls++;
    lastUrl = String(url);
    assert.equal(init?.redirect, 'manual');
    return new Response(
      JSON.stringify({ current: { time: '2026-06-15T04:15', temperature_2m: 27.46, weather_code: 61, wind_speed_10m: 9.04, is_day: 1 } })
    );
  }) as typeof fetch;

  // Disabled → no outbound request, public payload says disabled
  assert.equal((await syncWeather(db, okFetch, now)).skipped, true);
  assert.equal(calls, 0);
  assert.deepEqual((await getWeatherPublic(db, now)).weather, null);

  await setConfigValue(db, 'weather_config', cfg);
  await syncWeather(db, okFetch, now);
  assert.equal(calls, 1);
  assert.ok(lastUrl.startsWith(`${OPEN_METEO_URL}?`));
  assert.ok(lastUrl.includes('latitude=31.23') && lastUrl.includes('longitude=121.47'));
  let pub = await getWeatherPublic(db, now);
  assert.equal(pub.enabled, true);
  assert.equal(pub.weather?.condition, 'rain');
  assert.equal(pub.weather?.temperatureC, 27.5);
  assert.equal(pub.weather?.observedAt, '2026-06-15T04:15:00.000Z');
  assert.ok(pub.attribution.includes('Open-Meteo'));
  assert.ok(!JSON.stringify(pub).includes('31.23'), 'coordinates never leak to the public payload');

  // Upstream failure keeps the last good snapshot and records the error
  const badFetch = (async () => new Response('nope', { status: 503 })) as typeof fetch;
  const later = new Date(now.getTime() + 30 * 60 * 1000);
  const status = await syncWeather(db, badFetch, later);
  assert.equal(status.lastError, 'Open-Meteo responded with HTTP 503');
  assert.equal(status.lastSuccessAt, now.toISOString());
  assert.equal((await getWeatherSyncStatus(db)).lastAttemptAt, later.toISOString());
  assert.equal((await getWeatherPublic(db, later)).weather?.condition, 'rain');

  // Malformed upstream body is rejected
  const junkFetch = (async () => new Response(JSON.stringify({ current: { weather_code: 'x' } }))) as typeof fetch;
  assert.equal((await syncWeather(db, junkFetch, later)).lastError, 'Open-Meteo response missing current weather');

  // Stale snapshot (> 3 h) degrades to unknown instead of showing old weather
  pub = await getWeatherPublic(db, new Date(now.getTime() + 4 * 60 * 60 * 1000));
  assert.equal(pub.enabled, true);
  assert.equal(pub.weather, null);
  console.log('[12/12] WEATHER_SYNC_AND_PRIVACY_OK');
}

async function runDeparturesChecks(): Promise<void> {
  const now = new Date('2026-06-15T12:00:00Z');
  const note = (slug: string, createdAt: string, published = true) =>
    ({
      id: 1, slug, title: `Note ${slug}`, summary: 's', contentMd: 'x', category: 'Engineering', tags: [],
      published, sortOrder: 100, readingMinutes: 4, createdAt, updatedAt: createdAt,
    }) as NoteItem;
  const project = (slug: string, status: 'LIVE' | 'DEV', url = `https://${slug}.viikly.com`) =>
    ({
      id: 1, slug, title: slug, subdomainUrl: url, subdomainLabel: `${slug}.viikly.com`, summary: 's', description: '',
      coverUrl: '', accentColor: '#0EA5E9', category: 'Web', techTags: [], status, showOnPortal: false, showOnMe: true,
      sortOrder: 1, createdAt: '2026-01-01 00:00:00', updatedAt: '2026-06-10 08:00:00',
    }) as unknown as ProjectItem;
  const board = buildDepartures(
    {
      notes: [note('fresh', '2026-06-14 09:00:00'), note('old', '2026-05-01 09:00:00'), note('draft', '2026-06-15 11:00:00', false)],
      github: {
        login: 'x', fetchedAt: '', totalContributions: 0, weeks: [],
        recentRepos: [
          { name: 'viikly-space', url: 'https://github.com/x/viikly-space', description: 'd', language: 'TypeScript', languageColor: '', stars: 3, pushedAt: '2026-06-15T10:00:00Z' },
          { name: 'bad', url: 'javascript:alert(1)', description: '', language: '', languageColor: '', stars: 0, pushedAt: '2026-06-15T11:30:00Z' },
        ],
      },
      now: NowStatusSchema.parse({ enabled: true, headline: '正在读《雪国》', updatedAt: '2026-06-13T00:00:00Z' }),
      projects: [project('live', 'LIVE'), project('wip', 'DEV'), project('http', 'LIVE', 'http://insecure.example')],
    },
    now
  );
  assert.deepEqual(
    board.items.map((i) => `${i.kind}:${i.track}:${i.id}`),
    ['code:1:code:viikly-space', 'note:3:note:fresh', 'now:2:now', 'project:4:project:live', 'note:3:note:old'],
    'newest first; drafts, DEV projects, non-https links dropped'
  );
  assert.equal(board.items[1].remark, '新着');
  assert.equal(board.items[1].href, '/notes/fresh');
  assert.equal(board.items[1].at, '2026-06-14T09:00:00.000Z');
  assert.equal(board.items[4].remark, '4 min');
  assert.equal(board.items[0].remark, '★3');

  // Disabled NOW never shows up, and the board is capped
  const many = buildDepartures(
    {
      notes: Array.from({ length: 20 }, (_, i) => note(`n${i}`, `2026-06-${String(i + 1).padStart(2, '0')} 00:00:00`)),
      github: null,
      now: NowStatusSchema.parse({ enabled: false, headline: 'secret', updatedAt: '2026-06-15T00:00:00Z' }),
      projects: Array.from({ length: 20 }, (_, i) => project(`p${i}`, 'LIVE')),
    },
    now
  );
  assert.equal(many.items.length, DEPARTURES_LIMIT);
  assert.ok(!many.items.some((i) => i.kind === 'now'));

  // Against D1: empty database still answers
  const db = createSqliteD1();
  const fromDb = await getDepartures(db, now);
  assert.ok(Array.isArray(fromDb.items));
  assert.ok(fromDb.items.every((i) => i.kind !== 'note' || !i.id.includes('draft')));
  console.log('[13/13] DEPARTURES_BOARD_OK');
}

async function runWebringChecks(): Promise<void> {
  // Probe target validation (server-side fetch)
  assert.equal(isProbeableRingUrl('https://friend.example/'), true);
  for (const bad of ['http://friend.example', 'https://127.0.0.1', 'https://[::1]/', 'https://localhost', 'https://a.local', 'https://u:p@friend.example', 'https://friend.example:8443', 'javascript:alert(1)']) {
    assert.equal(isProbeableRingUrl(bad), false, bad);
  }

  // Walk order: skip down members and the caller itself, wrap around
  const m = (id: number, host: string, ringStatus: FriendLinkItem['ringStatus'] = 'up') =>
    ({ id, name: host, url: `https://${host}/`, ringStatus }) as FriendLinkItem;
  const ring = [m(1, 'a.example'), m(2, 'b.example', 'down'), m(3, 'c.example'), m(4, 'viikly.com')];
  assert.equal(pickRingTarget(ring, 'next', 'a.example')?.id, 3, 'down member skipped');
  assert.equal(pickRingTarget(ring, 'next', 'https://www.c.example/blog')?.id, 4, 'from accepts URLs and www.');
  assert.equal(pickRingTarget(ring, 'next', 'viikly.com')?.id, 1, 'wraps around');
  assert.equal(pickRingTarget(ring, 'prev', 'a.example')?.id, 4);
  assert.equal(pickRingTarget(ring, 'next', 'stranger.example')?.id, 1);
  assert.equal(pickRingTarget(ring, 'prev', '')?.id, 4);
  assert.equal(pickRingTarget(ring, 'next', 'c.example', () => 0)?.id, 4);
  for (let i = 0; i < 20; i++) {
    const r = pickRingTarget(ring, 'random', 'a.example');
    assert.ok(r && r.id !== 1 && r.id !== 2, 'random never returns caller or down member');
  }
  assert.equal(pickRingTarget([m(1, 'a.example')], 'next', 'a.example'), null, 'alone on the ring');

  // D1 + routes
  const db = createSqliteD1();
  const a = await createFriendLink(db, FriendLinkInputSchema.parse({ name: 'A', url: 'https://a.example/', inRing: true, ringOrder: 1 }));
  const b = await createFriendLink(db, FriendLinkInputSchema.parse({ name: 'B', url: 'https://b.example/', inRing: true, ringOrder: 2 }));
  await createFriendLink(db, FriendLinkInputSchema.parse({ name: 'Off', url: 'https://off.example/', inRing: false }));
  await createFriendLink(db, FriendLinkInputSchema.parse({ name: 'Me', url: 'https://me.viikly.com/', inRing: true, ringOrder: 3 }));
  assert.equal(a.inRing, true);
  assert.equal(a.ringStatus, 'unknown');

  const fetched: string[] = [];
  const fakeFetch = (async (url: string | URL | Request, init?: RequestInit) => {
    fetched.push(`${init?.method} ${String(url)}`);
    assert.equal(init?.redirect, 'manual');
    return new Response(null, { status: String(url).includes('b.example') ? 503 : 301 });
  }) as typeof fetch;
  let summary = await probeRing(db, fakeFetch, new Date('2026-06-15T00:00:00Z'));
  assert.deepEqual(summary, { checked: 3, up: 2, down: 1, checkedAt: '2026-06-15T00:00:00.000Z' });
  assert.ok(!fetched.some((f) => f.includes('viikly.com')), 'own hosts are never fetched');
  assert.ok(!fetched.some((f) => f.includes('off.example')));
  let byName = Object.fromEntries((await listFriendLinks(db)).map((f) => [f.name, f]));
  assert.equal(byName.A.ringStatus, 'up');
  assert.equal(byName.B.ringStatus, 'unknown', 'one failure is not enough');
  assert.equal(byName.B.ringFailCount, 1);
  summary = await probeRing(db, fakeFetch, new Date('2026-06-15T06:00:00Z'));
  byName = Object.fromEntries((await listFriendLinks(db)).map((f) => [f.name, f]));
  assert.equal(byName.B.ringStatus, 'down');
  assert.equal(byName.B.ringCheckedAt, '2026-06-15T06:00:00.000Z');

  // Changing a member's URL resets its probe state
  const moved = await updateFriendLink(db, b.id, FriendLinkInputSchema.parse({ name: 'B', url: 'https://b2.example/', inRing: true, ringOrder: 2 }));
  assert.equal(moved?.ringStatus, 'unknown');
  assert.equal(moved?.ringFailCount, 0);
  await updateFriendLink(db, b.id, FriendLinkInputSchema.parse({ name: 'B', url: 'https://b.example/', inRing: true, ringOrder: 2 }));
  await probeRing(db, fakeFetch);
  await probeRing(db, fakeFetch);

  const app = new Hono<AppEnv>();
  app.route('/api', communityPublicRoutes);
  const env = { DB: db } as unknown as AppEnv['Bindings'];
  const go = async (path: string) => {
    const res = await app.request(`https://viikly.com${path}`, {}, env);
    assert.equal(res.status, 302);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return res.headers.get('location');
  };
  assert.equal(await go('/api/ring/next?from=a.example'), 'https://me.viikly.com/', 'down B skipped');
  assert.equal(await go('/api/ring/prev?from=me.viikly.com'), 'https://a.example/');
  assert.equal(await go('/api/ring/next?from=https://evil.example/'), 'https://a.example/', 'unknown from never echoes back');
  assert.equal(await go('/api/ring/next?from=//evil.example'), 'https://a.example/');
  const randomTarget = await go('/api/ring/random?from=a.example');
  assert.equal(randomTarget, 'https://me.viikly.com/');
  const pub = (await (await app.request('https://viikly.com/api/public/ring', {}, env)).json()) as {
    enabled: boolean;
    members: Array<{ name: string; online: boolean }>;
  };
  assert.equal(pub.enabled, true);
  assert.deepEqual(pub.members.map((x) => `${x.name}:${x.online}`), ['A:true', 'B:false', 'Me:true']);
  assert.ok(!JSON.stringify(pub).includes('ringFailCount'), 'probe internals stay admin-only');

  // Empty ring falls back to the me site, never to the caller-supplied host
  const emptyEnv = { DB: createSqliteD1() } as unknown as AppEnv['Bindings'];
  const empty = await app.request('https://viikly.com/api/ring/next?from=https://evil.example', {}, emptyEnv);
  assert.equal(empty.headers.get('location'), 'https://me.viikly.com/');
  console.log('[14/14] WEBRING_REDIRECT_AND_PROBE_OK');
}

async function runNoteNetworkChecks(): Promise<void> {
  // Parser: plain + labelled links, dedupe, no self links, code ignored, junk rejected
  assert.deepEqual(
    extractWikiLinks('见 [[webgl-water]] 和 [[cf-d1|D1 笔记]]，再 [[webgl-water]]；自己 [[me]]；`[[in-code]]`\n```\n[[fenced]]\n```\n[[Bad Slug]] [[../etc]]', 'me'),
    ['webgl-water', 'cf-d1']
  );
  assert.equal(extractWikiLinks(Array.from({ length: 80 }, (_, i) => `[[n${i}]]`).join(' ')).length, 50);

  const db = createSqliteD1();
  const mk = (slug: string, body: string, extra: Record<string, unknown> = {}) =>
    NoteInputSchema.parse({ slug, title: `T ${slug}`, summary: 's', contentMd: body, tags: ['WebGL'], ...extra });
  const water = await createNote(db, mk('water', '水面', { growthStage: 'budding', tags: ['WebGL', 'Shader'] }));
  assert.equal(water.growthStage, 'budding');
  const sky = await createNote(db, mk('sky', '参考 [[water]]'));
  assert.equal(sky.growthStage, 'evergreen', 'new notes default to evergreen');
  await createNote(db, mk('secret', '草稿也提到 [[water]]', { published: false }));

  let back = await getNoteBacklinks(db, 'water');
  assert.equal(back.enabled, true);
  assert.deepEqual(back.items.map((i) => i.slug), ['sky'], 'draft sources never leak');

  // Update without growthStage keeps the stored stage (older editors)
  const { growthStage: _g, ...withoutStage } = mk('water', '水面 v2 → [[sky]]', { tags: ['WebGL', 'Shader'] });
  const updated = await updateNote(db, water.id, withoutStage);
  assert.equal(updated?.growthStage, 'budding');
  assert.deepEqual((await getNoteBacklinks(db, 'sky')).items.map((i) => i.slug), ['water']);

  // Renaming a note moves its outgoing links
  await updateNote(db, water.id, { ...withoutStage, slug: 'water-v2', growthStage: 'seedling' });
  assert.deepEqual((await getNoteBacklinks(db, 'sky')).items.map((i) => i.slug), ['water-v2']);
  assert.equal((await getNoteBySlug(db, 'water-v2'))?.growthStage, 'seedling');

  // Network: published only, lines per tag, links only between published notes
  const net = await getNoteNetwork(db);
  assert.deepEqual(net.stations.map((st) => st.slug).sort(), ['sky', 'water-v2']);
  assert.deepEqual(net.lines.find((l) => l.tag === 'WebGL')?.stations.sort(), ['sky', 'water-v2']);
  assert.deepEqual(net.lines.find((l) => l.tag === 'Shader')?.stations, ['water-v2']);
  assert.deepEqual(net.links, [{ from: 'water-v2', to: 'sky' }], 'sky → water dangles after rename; draft links hidden');
  assert.ok(!JSON.stringify(net).includes('secret'));

  // Delete removes outgoing links; backup round-trip keeps stages and re-indexes links
  await deleteNote(db, sky.id);
  assert.equal((await getNoteNetwork(db)).links.length, 0);
  await createNote(db, mk('sky', '回来了 [[water-v2]]'));
  const backup = await exportFullBackup(db);
  assert.equal(backup.notes.find((n) => n.slug === 'water-v2')?.growthStage, 'seedling');
  const db2 = createSqliteD1();
  await restoreFullBackup(db2, backup);
  assert.equal((await getNoteBySlug(db2, 'water-v2'))?.growthStage, 'seedling');
  assert.deepEqual((await getNoteBacklinks(db2, 'water-v2')).items.map((i) => i.slug), ['sky']);
  assert.deepEqual(await rebuildNoteLinks(db2), { notes: 3, links: 3 });
  console.log('[15/15] NOTE_NETWORK_BACKLINKS_OK');
}

async function runCompanionScriptChecks(): Promise<void> {
  // Every trigger has a pool, defaults stay valid under the schema's own limits
  const defaults = CompanionScriptSchema.parse({ lines: DEFAULT_COMPANION_LINES });
  assert.deepEqual(Object.keys(defaults.lines).sort(), [...COMPANION_TRIGGERS].sort());
  assert.equal(Object.keys(CompanionScriptSchema.parse({}).lines).length, COMPANION_TRIGGERS.length);
  assert.ok(defaults.cooldownSeconds >= 20);

  // Plain text only, unknown triggers rejected, anti-chatter floor enforced
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: ['<img src=x onerror=alert(1)>'] } }).success, false);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: ['< / script>'] } }).success, false);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: ['心 <3 你 > 我'] } }).success, true);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { 'made-up': ['x'] } }).success, false);
  assert.equal(CompanionScriptSchema.safeParse({ cooldownSeconds: 5 }).success, false);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: ['x'.repeat(121)] } }).success, false);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: Array(21).fill('x') } }).success, false);
  assert.deepEqual(CompanionScriptSchema.parse({ lines: { idle: [' 打了个\u200B 哈欠\u0007 '] } }).lines.idle, ['打了个 哈欠']);
  assert.equal(CompanionScriptSchema.safeParse({ lines: { idle: ['\u200B '] } }).success, false, 'blank after cleaning');

  // Storage: defaults until saved, corrupt rows fall back, disabled → empty pools publicly
  const db = createSqliteD1();
  assert.deepEqual((await getCompanionScript(db)).lines['late-night'], DEFAULT_COMPANION_LINES['late-night']);
  await setConfigValue(db, 'companion_script', { lines: { idle: ['<b>bad</b>'] } });
  assert.deepEqual((await getCompanionScript(db)).lines.idle, DEFAULT_COMPANION_LINES.idle, 'invalid stored value ignored');
  await setConfigValue(db, 'companion_script', CompanionScriptSchema.parse({ enabled: false, lines: { idle: ['zzz'] } }));
  const pub = toPublicCompanionScript(await getCompanionScript(db));
  assert.equal(pub.enabled, false);
  assert.ok(Object.values(pub.lines).every((pool) => pool.length === 0));
  console.log('[16/16] COMPANION_SCRIPT_OK');
}

async function runSoundscapeChecks(): Promise<void> {
  const { detectAudioType, serveAudioObject, toPublicSoundscape } = await import('../src/services/soundscape.js');
  const { SoundscapeConfigSchema } = await import('@viikly/shared');

  const pad = (head: number[]) => new Uint8Array([...head, ...new Array(16).fill(0)]);
  assert.deepEqual(detectAudioType(pad([0x49, 0x44, 0x33, 0x04])), { ext: 'mp3', mime: 'audio/mpeg' });
  assert.deepEqual(detectAudioType(pad([0xff, 0xfb, 0x90, 0x64])), { ext: 'mp3', mime: 'audio/mpeg' });
  assert.deepEqual(detectAudioType(pad([0x4f, 0x67, 0x67, 0x53])), { ext: 'ogg', mime: 'audio/ogg' });
  assert.deepEqual(
    detectAudioType(pad([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x41, 0x56, 0x45])),
    { ext: 'wav', mime: 'audio/wav' }
  );
  assert.deepEqual(
    detectAudioType(pad([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20])),
    { ext: 'm4a', mime: 'audio/mp4' }
  );
  // WebP (RIFF....WEBP), PNG and HTML are not audio
  assert.equal(detectAudioType(pad([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50])), null);
  assert.equal(detectAudioType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), null);
  assert.equal(detectAudioType(new TextEncoder().encode('<html><script>alert(1)</script>')), null);

  // Config: keys must be uploaded audio; text is plain; URLs http(s) only
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'music-noon': { key: '../secrets.mp3' } } }).success, false);
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'music-noon': { key: 'uploads/2026/12/a.png' } } }).success, false);
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'music-noon': { credit: '<img src=x onerror=1>' } } }).success, false);
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'music-noon': { sourceUrl: 'javascript:alert(1)' } } }).success, false);
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'music-bogus': {} } }).success, false);
  const cfg = SoundscapeConfigSchema.parse({
    tracks: { 'music-noon': { key: 'uploads/2026/12/1-abc.mp3', title: 'Noon', license: 'CC0' } },
  });
  // #95: a legacy single-track music slot is migrated into its period's playlist
  const pub = toPublicSoundscape(cfg);
  assert.equal(pub.tracks['music-noon'], undefined);
  assert.deepEqual(pub.playlists.noon.map((t) => t.src), ['/api/public/audio/uploads/2026/12/1-abc.mp3']);
  assert.equal(pub.playlists.noon[0].title, 'Noon');
  assert.deepEqual(pub.playlists.dawn, []);
  const { normalizeSoundscapeConfig } = await import('@viikly/shared');
  const migrated = normalizeSoundscapeConfig(cfg);
  assert.equal(migrated.tracks['music-noon'].key, '');
  assert.equal(migrated.playlists.noon.length, 1);
  assert.equal(normalizeSoundscapeConfig(migrated).playlists.noon.length, 1, 'migration is idempotent');
  const list = SoundscapeConfigSchema.parse({
    playlists: {
      night: [
        { key: 'uploads/2026/12/a.mp3', title: 'A' },
        { key: '', title: 'empty slot is dropped' },
        { key: 'uploads/2026/12/b.ogg', title: 'B' },
      ],
    },
  });
  assert.deepEqual(toPublicSoundscape(list).playlists.night.map((t) => t.title), ['A', 'B']);
  assert.equal(
    SoundscapeConfigSchema.safeParse({ playlists: { night: Array.from({ length: 9 }, () => ({})) } }).success,
    false,
    'playlists are capped'
  );
  assert.equal(SoundscapeConfigSchema.safeParse({ playlists: { night: [{ key: 'x/../../a.mp3' }] } }).success, false);
  assert.deepEqual(toPublicSoundscape({ ...cfg, enabled: false }).tracks, {});
  assert.deepEqual(toPublicSoundscape({ ...cfg, enabled: false }).playlists.noon, []);
  assert.equal(toPublicSoundscape({ ...cfg, enabled: false }).fallbackVoices, false);
  // #114: UI cue slots share the same key rules and default to synth cues on their own bus
  assert.equal(SoundscapeConfigSchema.safeParse({ tracks: { 'cue-click': { key: '../x.mp3' } } }).success, false);
  assert.equal(SoundscapeConfigSchema.safeParse({ cueVolume: 2 }).success, false);
  const cues = toPublicSoundscape(
    SoundscapeConfigSchema.parse({ tracks: { 'cue-arrive': { key: 'uploads/2026/12/chime.wav', gain: 0.5 } } })
  );
  assert.equal(cues.tracks['cue-arrive']?.src, '/api/public/audio/uploads/2026/12/chime.wav');
  assert.equal(cues.tracks['cue-click'], undefined);
  assert.equal(cues.cuesEnabled, true);
  assert.equal(cues.cueVolume, 0.7);

  // Audio proxy only serves audio keys under uploads/
  let fetched: string[] = [];
  const bucket = {
    async get(key: string) {
      fetched.push(key);
      return null;
    },
  } as unknown as R2Bucket;
  const req = new Request('https://me.viikly.com/api/public/audio/x');
  for (const bad of ['uploads/2026/12/a.png', 'notes/secret.mp3', 'uploads/2026/12/../../x.mp3', 'backup.json']) {
    const res = await serveAudioObject(bucket, bad, req);
    assert.equal(res.status, 404);
  }
  assert.deepEqual(fetched, []);
  fetched = [];
  assert.equal((await serveAudioObject(bucket, 'uploads/2026/12/ok-1.ogg', req)).status, 404);
  assert.deepEqual(fetched, ['uploads/2026/12/ok-1.ogg']);
  console.log('[17/17] SOUNDSCAPE_OK');
}

async function main(): Promise<void> {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'viikly-sec-test-'));
  try {
    runSsrfChecks();
    await runWebCryptoAuthChecks();
    await runUploadValidationAndCompensationChecks();
    runFrontendPagesArtifactsChecks();
    runSqliteExporterChecks(tmpDir);
    await runLegacyConfigHydrationChecks();
    await runGitHubSnapshotChecks();
    await runTurnstileChecks();
    await runNoteEngagementAndFeedChecks();
    await runGuestbookAndFriendsChecks();
    await runYuiGuideChecks();
    await runWeatherChecks();
    await runDeparturesChecks();
    await runWebringChecks();
    await runNoteNetworkChecks();
    await runCompanionScriptChecks();
    await runSoundscapeChecks();
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

await main();
