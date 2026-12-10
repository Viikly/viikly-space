#!/usr/bin/env node
// Static audit: the automated deploy pipeline must never seed, reset or
// otherwise write production D1 data. Schema changes stay a manual, reviewed step.
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const targets = [
  '.github/workflows/deploy.yml',
  // Scripts that deploy.yml invokes via `pnpm --filter @viikly/server run deploy`
  { file: 'apps/server/package.json', scripts: ['build', 'deploy'] },
];

const forbidden = [
  { re: /seed\.sql/i, why: 'references seed.sql' },
  { re: /\bd1\s+execute\b/i, why: 'runs `wrangler d1 execute`' },
  { re: /\bd1\s+migrations\s+apply\b/i, why: 'applies D1 migrations' },
  { re: /\bd1\s+(delete|import)\b/i, why: 'deletes/imports a D1 database' },
  { re: /\bdb:init/i, why: 'runs a db:init script' },
  { re: /--remote\b/i, why: 'targets a remote resource with --remote' },
];

const problems = [];
for (const t of targets) {
  const file = typeof t === 'string' ? t : t.file;
  const raw = fs.readFileSync(path.join(root, file), 'utf8');
  let text = raw;
  if (typeof t !== 'string') {
    const pkg = JSON.parse(raw);
    text = t.scripts.map((s) => `${s}: ${pkg.scripts?.[s] ?? ''}`).join('\n');
  } else {
    // Ignore YAML comments so the file can document what it must not do.
    text = raw
      .split('\n')
      .filter((l) => !l.trim().startsWith('#'))
      .join('\n');
  }
  for (const { re, why } of forbidden) {
    if (re.test(text)) problems.push(`${file} ${why}`);
  }
}

if (problems.length) {
  for (const p of problems) console.error(`✗ ${p}`);
  console.error('Deploy pipeline must never write production D1 data. Run schema/seed changes manually.');
  process.exit(1);
}
console.log('✓ Deploy pipeline audit OK: no seed / D1 write / --remote commands');
