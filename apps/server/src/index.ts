import { TURNSTILE_TOKEN_HEADER } from '@viikly/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  type AppBindings,
  type AppEnv,
  getCorsOrigins,
  getRequestHostname,
  isLocalRequestHost,
} from './env.js';
import {
  enforceAdminHostPolicy,
  requireAdmin,
  requireTrustedAdminOrigin,
} from './middleware/auth.js';
import { adminRoutes, handleR2Upload } from './routes/admin.js';
import { communityPublicRoutes } from './routes/community.js';
import { feedRoutes } from './routes/feeds.js';
import { guideRoutes } from './routes/guide.js';
import { notePageRoutes } from './routes/notePages.js';
import { publicRoutes } from './routes/public.js';
import { GITHUB_CRON, syncGitHubActivity } from './services/github.js';
import { syncWeather } from './services/weather.js';
import { probeRing } from './services/ring.js';

const app = new Hono<AppEnv>();

// Security headers on all API responses
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'SAMEORIGIN');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
});

// Explicit CORS allowlist for viikly.com / me.viikly.com (plus localhost Vite dev origins only locally)
app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      if (!origin) return '';
      const allowed = getCorsOrigins(c.env);
      if (allowed.includes(origin)) return origin;

      const reqHost = getRequestHostname(c);
      if (
        isLocalRequestHost(reqHost) &&
        /^http:\/\/(localhost|127\.0\.0\.1):(5173|5174|8787|8788|8789)$/.test(origin)
      ) {
        return origin;
      }
      return '';
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', TURNSTILE_TOKEN_HEADER],
  })
);

// Public read endpoints
app.route('/api', publicRoutes);
app.route('/api', communityPublicRoutes);
app.route('/api', guideRoutes);

// Unified R2 upload endpoint + admin routes (strictly 404 on viikly.com; guarded on me.viikly.com)
app.post(
  '/api/upload',
  enforceAdminHostPolicy,
  requireTrustedAdminOrigin,
  requireAdmin,
  handleR2Upload
);
app.use('/api/admin/*', enforceAdminHostPolicy);
app.route('/api/admin', adminRoutes);

// me.viikly.com feeds (needs explicit Worker routes, see routes/feeds.ts)
app.route('/', feedRoutes);
// me.viikly.com/notes and /notes/:slug: SPA shell + article-level <head> (#3, routes/notePages.ts)
app.route('/', notePageRoutes);

app.notFound((c) => c.json({ error: 'Not Found' }, 404));

app.onError((err, c) => {
  let pathname = c.req.path;
  try {
    pathname = new URL(c.req.url).pathname;
  } catch {
    // keep path fallback
  }
  console.error(
    JSON.stringify({
      message: 'unhandled error',
      error: err instanceof Error ? err.message : String(err),
      path: pathname,
    })
  );
  return c.json({ error: 'Internal Server Error' }, 500);
});

export default {
  fetch: app.fetch,
  // Cron Triggers (wrangler.jsonc): GitHub snapshot + webring probe every 6h (#4/#46), weather every 30 min (#36).
  async scheduled(controller, env, ctx) {
    if (controller.cron === GITHUB_CRON) {
      ctx.waitUntil(syncGitHubActivity(env.DB, env, 'cron').then(() => undefined));
      // #46: webring liveness rides on the same 6-hourly trigger (no extra cron slot)
      ctx.waitUntil(
        probeRing(env.DB).then(
          (r) => console.log(JSON.stringify({ message: 'ring probe', ...r })),
          (err: unknown) => console.warn(JSON.stringify({ message: 'ring probe failed', error: String(err) }))
        )
      );
    } else {
      ctx.waitUntil(syncWeather(env.DB).then(() => undefined));
    }
  },
} satisfies ExportedHandler<AppBindings>;
