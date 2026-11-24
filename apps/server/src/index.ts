import fs from 'node:fs';
import path from 'node:path';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { config } from './config.js';
import { ensureSeeded } from './db/seed.js';
import { adminRoutes } from './routes/admin.js';
import { publicRoutes } from './routes/public.js';

ensureSeeded();

const app = new Hono();

// Basic security headers
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// Restrictive CORS for local Vite dev or explicit cross-origin requests
app.use(
  '/api/*',
  cors({
    origin: (origin) => {
      if (!origin) return '';
      return config.corsOrigins.includes(origin) ? origin : '';
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  })
);

// Public & Admin APIs
app.route('/api', publicRoutes);
app.route('/api/admin', adminRoutes);

// Static upload serving fallback for local dev (Nginx serves /uploads directly in production)
const MIME_BY_EXT: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
};

app.get('/uploads/:filename', async (c) => {
  const filename = c.req.param('filename');
  if (!/^[a-zA-Z0-9_-]+\.(webp|png|jpg|jpeg|gif)$/.test(filename)) {
    return c.notFound();
  }
  const resolved = path.resolve(config.uploadDir, filename);
  const rootDir = path.resolve(config.uploadDir);
  if (!resolved.startsWith(rootDir + path.sep)) {
    return c.notFound();
  }
  try {
    const fileBuf = await fs.promises.readFile(resolved);
    const ext = path.extname(filename).toLowerCase();
    c.header('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
    c.header('Cache-Control', 'public, max-age=2592000, immutable');
    return c.body(new Uint8Array(fileBuf));
  } catch {
    return c.notFound();
  }
});

app.notFound((c) => c.json({ error: 'Not Found' }, 404));

serve(
  {
    fetch: app.fetch,
    hostname: config.host,
    port: config.port,
  },
  (info) => {
    console.log(`[viikly-api] listening on http://${info.address}:${info.port}`);
  }
);
