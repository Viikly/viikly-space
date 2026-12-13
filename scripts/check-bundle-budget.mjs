#!/usr/bin/env node
// Performance budget (#44): gzip size of what the browser must download before first render.
// Counts the entry <script type="module">, every <link rel="modulepreload"> and every
// <link rel="stylesheet"> referenced by dist/index.html. Fonts are excluded (lazy by unicode-range).
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

// KiB, gzip. Targets from #44 are js 180 / css 40. CJK @font-face rules load as a separate
// stylesheet after first paint since #57, so the CSS budgets are ratcheted down to just above
// the measured entry CSS (portal ~14.5, me ~16.6).
// `enforce: false` reports only: apps/me is being rebuilt in #23 and gets real budgets then.
const BUDGETS = {
  portal: { js: 180, css: 20, enforce: true },
  me: { js: 300, css: 25, enforce: false },
};

const root = process.cwd();
let failed = false;
const rows = [];

for (const [app, budget] of Object.entries(BUDGETS)) {
  const dist = path.join(root, 'apps', app, 'dist');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  const refs = (re) => [...html.matchAll(re)].map((m) => m[1]).filter((u) => u.startsWith('/assets/'));
  const js = new Set([
    ...refs(/<script[^>]+type="module"[^>]+src="([^"]+)"/g),
    ...refs(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
  ]);
  const css = new Set(refs(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g));
  const size = (files) =>
    [...files].reduce((sum, f) => sum + gzipSync(fs.readFileSync(path.join(dist, f))).length, 0) / 1024;
  const jsKb = size(js);
  const cssKb = size(css);
  for (const [kind, actual, limit] of [
    ['js', jsKb, budget.js],
    ['css', cssKb, budget.css],
  ]) {
    const ok = actual <= limit;
    if (!ok && budget.enforce) failed = true;
    const mark = ok ? '✓' : budget.enforce ? '✗' : '!';
    rows.push(`${mark} ${app.padEnd(6)} ${kind.padEnd(3)} ${actual.toFixed(1).padStart(7)} KiB gzip / budget ${limit} KiB${budget.enforce ? '' : ' (report only)'}`);
  }
}

console.log(rows.join('\n'));
if (process.env.GITHUB_STEP_SUMMARY) {
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Bundle budget\n\n\`\`\`\n${rows.join('\n')}\n\`\`\`\n`);
}
if (failed) {
  console.error('Bundle budget exceeded. Trim the entry chunk or raise the budget deliberately in scripts/check-bundle-budget.mjs.');
  process.exit(1);
}
