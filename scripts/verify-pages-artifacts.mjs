#!/usr/bin/env node
// Verifies built Cloudflare Pages artifacts against AGENTS.md guardrails.
// Shared by CI (ci.yml) and the deploy pipeline (deploy.yml).
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const fail = (msg) => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

for (const app of ['portal', 'me']) {
  for (const cfgFile of ['_redirects', '_headers', 'robots.txt']) {
    const p = path.join(root, 'apps', app, 'dist', cfgFile);
    if (!fs.existsSync(p)) fail(`Missing required Cloudflare Pages file in dist: ${p}`);
  }
  const robots = fs.readFileSync(path.join(root, 'apps', app, 'dist', 'robots.txt'), 'utf8');
  if (/manage-portal|\/api\/admin/i.test(robots)) {
    fail(`Security violation: ${app}/dist/robots.txt exposes admin paths`);
  }
}

const assetsDir = path.join(root, 'apps', 'me', 'dist', 'assets');
const files = fs.readdirSync(assetsDir);
const manageChunks = files.filter((f) => /^ManagePortal-.*\.js$/.test(f));
const indexChunks = files.filter((f) => /^index-.*\.js$/.test(f));
if (manageChunks.length !== 1 || indexChunks.length !== 1) {
  fail(`Unexpected me chunks: manage=${manageChunks.join(',')}, index=${indexChunks.join(',')}`);
}
const indexCode = fs.readFileSync(path.join(assetsDir, indexChunks[0]), 'utf8');
if (indexCode.includes('STEALTH CONSOLE')) fail('Guardrail violation in public me index chunk');

const forbiddenDomain = /\.(pages|workers|r2)\.dev/i;
for (const app of ['portal', 'me']) {
  const distDir = path.join(root, 'apps', app, 'dist');
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  for (const file of walk(distDir).filter((f) => /\.(js|html|css|json|txt|xml)$|_headers$|_redirects$/.test(f))) {
    if (forbiddenDomain.test(fs.readFileSync(file, 'utf8'))) {
      fail(`Forbidden default Cloudflare domain found in ${path.relative(root, file)}`);
    }
  }
}

console.log('✓ Cloudflare Pages artifact guardrails OK');
