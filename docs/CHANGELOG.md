# Changelog

All notable changes to `viikly-space` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **Guestbook replies (#122, migration `0006`)**: visitors can reply under any public message (one flat thread, moderated, Turnstile, separate rate limits), and the owner can answer each reply. Owner replies are signed "Viikly" instead of 站长, and visitors cannot use that nickname. Until the migration is applied the guestbook works as before without the reply button.

## [3.0.0] - 2026-12-12 — Seikū Line

`me.viikly.com` is rebuilt as **Seikū Line (晴空线)**, a daylight Japanese-railway site, and the v3.1–v3.3 backends ship together with their first front-end wiring. Full list: [`v2.0.1...v3.0.0`](https://github.com/Viikly/viikly-space/compare/v2.0.1...v3.0.0).

### Added
- **Seikū Line visual rebuild (#23, #50)**: `SkyStage` cross-fades four hand-painted sky plates by local time under a WebGL shader (cloud drift, god rays, stars and meteors, click ripples, rain and grain), replacing the Canvas2D `LivingSky`; Canvas2D birds and petals; an original bullet train (`BulletTrain`) on an electrified viaduct; pointer/click light chips; a train-and-veil station transition. The default guide is still the Observatory Companion crystal; character art is only loaded at runtime from an admin upload.
- **Stations**: Works (car formation, #85: rails span the whole train, nose/tail cars, bogies and gangways in pure SVG/CSS), Notes (split-flap departure board), Skills (route map), **Guestbook VK04** (#86, its own station at `/guestbook`), Terminus VK05 (line history). Navigation, route map and station guide adapt to the station count.
- **Station guide (#88)**: a vertical scroll-spy rail inside each station; any block with `data-guide="…"` joins it.
- **Live data on the site (#78–#82)**:
  - NOW ticker, GitHub contribution heatmap and split-flap departures (`/api/public/departures`).
  - Live weather capsule and a rule-based companion script (`DialogueDirector`: return-visit greetings, time, idle and visibility cues; visitor memory stays in `localStorage`).
  - Guestbook (moderated, Turnstile loaded lazily) and Orbital Links at the terminus.
  - Field Notes view counts, likes, growth stages, `[[slug]]` links and backlinks.
  - `Viikly // Control`: stats bar, NOW / GitHub / weather / script editors, guestbook moderation and replies, friend links, link-index rebuild.
- **Backend (`apps/server`, `packages/shared`)**:
  - Field Notes view/like counters with HMAC-hashed IP de-duplication, `/rss.xml` and `/sitemap.xml` (#26, migration `0001`).
  - NOW status and a 6-hourly GitHub GraphQL snapshot (#27).
  - Reusable Turnstile siteverify middleware (#25).
  - Guestbook, Orbital Links and admin insights (#47, migration `0002`).
  - Yui Guide AI endpoint with a global daily quota and recommendation allow-list (#49, migration `0003`; off by default via `YUI_GUIDE_ENABLED`).
  - Live weather from Open-Meteo every 30 minutes (#54); departures aggregate (#56); Seikū Ring webring with transfer redirects and liveness probes (#60, migration `0004`); note network with growth stages and backlinks (#63, migration `0005`); companion-script config (#64).
- **CI**: hardened Cloudflare deploy pipeline and Web Analytics notes (#24); portal visual regression, bundle budget and axe checks (#51, #52, #66); `shared` is built before server build/deploy (#70).

### Fixed
- **Portal (`viikly.com`) review pass (#28)**: reduced-motion visitors no longer get a black background after resize/rotation, and WebGL context loss/restore is handled; the sky-water shader prefers `highp` so long sessions stay smooth on phone GPUs; Spotlight (⌘K / Ctrl K) is a proper combobox with focus trap, focus return and Enter scoped to the search field; subdomain cards drop a stray tab stop and no longer show ONLINE before the probe answers.
- **Loading & SEO**: render-blocking CSS cut by about half (variable Latin/serif fonts, three static CJK weights, no legacy `.woff`), background image preloaded; consistent title, Open Graph/Twitter cards, canonical, theme-color, apple-touch-icon and `<noscript>` content; unknown paths now return a real `404` (`noindex`) instead of a soft-200.
- **Accessibility & polish**: animations follow `prefers-reduced-motion`, AA contrast on the active sky-theme pill, accessible names match visible labels, iOS silent-switch audio, probe polling pauses in hidden tabs, platform-aware shortcut hint and touch-specific interaction hint.
- Deploy typecheck no longer fails on `TURNSTILE_SITE_KEY` (#89).

### Upgrade notes
- Apply D1 migrations `0001`–`0005` to production: `pnpm --filter @viikly/server exec wrangler d1 migrations apply viikly-db --remote`.
- Worker secrets: `NOTES_ENGAGEMENT_SECRET` (≥ 16 chars), `TURNSTILE_SECRET_KEY`, and optionally `GITHUB_TOKEN` (read-only fine-grained PAT) for the GitHub snapshot. `TURNSTILE_SITE_KEY` is a plain var in `wrangler.jsonc`.
- The Worker now has two cron triggers (GitHub snapshot every 6 hours, weather every 30 minutes).

## [2.0.1] - 2026-11-28 — Open Source Edition

### Changed & Added
- **Code & Personal Asset Separation (`ASSETS-LICENSE.md`)**:
  - Removed third-party character derivative artwork (`hero-character.webp`) from the repository and replaced legacy screenshots with clean captures of the default open-source UI.
  - Added [`ASSETS-LICENSE.md`](../ASSETS-LICENSE.md) clearly separating MIT-licensed source code and original project SVGs (`hero-banner.svg`, `architecture.svg`, `favicon.svg`, and the inline Observatory Companion SVG), Google Gemini sample scenery (`sky-mirror-bg.webp`, `work-{aster,kit,notes}.webp`) with self-hosting reuse/replacement guidance, excluded third-party character IP, and self-hosted `@fontsource/*` (`SIL OFL 1.1`) notices.
- **Customizable Mascot & Guide Module (`@viikly/shared`, `apps/server`, `apps/me`)**:
  - Extended `ProfileConfigSchema` with `mascotEnabled`, `mascotName`, `mascotImageUrl`, and neutral `DEFAULT_MASCOT_DIALOGUES`, cleanly decoupled from `avatarUrl`.
  - Upgraded `HeroIdentityCard` with the original Daylight-FUI **Observatory Companion** default guide SVG, adaptive full-width layout when disabled, and automatic `onError` fallback.
  - Added R2 upload/replace/delete, live preview, dialogue editing, and module toggle controls in `ManagePortal` (`/manage-portal`).
- **Gated Open-Source Repository Entry Points (`apps/portal`, `apps/me`)**:
  - Extended `SiteComplianceConfigSchema` with `openSourceUrl` and `showOpenSourceLinks` (defaults to `false`), rendering a frosted GitHub header/footer link on `viikly.com` and a dedicated `SOURCE CODE · MIT` card on `me.viikly.com` once enabled.
- **Clean Open-Source History**:
  - Published the sanitized repository under `Viikly/viikly-space` (with original private pre-sanitization history archived read-only in `Viikly/viikly-space-archive`). Note: sanitized historical tags (`v1.0.0`, `v2.0.0`) do not contain earlier personal/third-party character assets.

## [2.0.0] - 2026-11-28

### Changed & Added
- **Architecture Migration to Cloudflare Edge Stack**:
  - Migrated `@viikly/server` to **Cloudflare Workers (`Hono`) + D1 (`env.DB`) + R2 (`env.BUCKET`)** with custom domain `https://assets.viikly.com`, disabling `workers.dev` and preview URLs in production (`workers_dev: false`, `preview_urls: false`).
  - Configured dual **Cloudflare Pages** deployments (`viikly-portal` → `viikly.com`, `viikly-me` → `me.viikly.com`) with SPA `_redirects` and precision `_headers` (`immutable` strictly scoped to content-hashed `/assets/*`; 7d + SWR for `/images/*`; `no-cache` for HTML).
  - Updated public site branding to **Viikly Space** and removed domestic ICP/PSB filing UI and schema coupling.
  - Added D1 `schema.sql`, single-row `_viikly_seed_lock` idempotent `seed.sql` (compatible with D1 `SQLITE_MAX_COMPOUND_SELECT` limits), SQLite-to-D1 exporter (`scripts/export-sqlite-to-d1.mts`), atomic `db.batch()` JSON backup/restore (`/api/admin/backup` & `/api/admin/restore`), and D1↔R2 reconciliation (`GET /api/admin/uploads/reconcile`).
  - Integrated browser-side optional Canvas WebP optimization + drag/paste Markdown image uploads (`POST /api/upload`) in `NotesEditor.tsx` with server-side magic-byte validation (`1B–5MB`) and R2 rollback on D1 write failure.
  - Archived previous Aliyun ECS (`systemd` + Nginx + `node:sqlite`) and Docker Compose setup under `archive/ecs-docker/`.
- **Security, Hardening & Verification**:
  - Enforced Web Crypto HMAC-SHA256 Host-only session cookies, strict `Origin`/`Referer` CSRF validation, host `404` admin isolation on `viikly.com`, and pure-JS SSRF/anti-recursion guards in `services/probe.ts`.
  - Documented Zero Trust Access lockdown (production admin endpoints + all `*.pages.dev` default/preview hosts), Free-tier Zone WAF / 10s Rate Limiting, `$1` Budget Alert, Ignore-Query-String Cache Rule (`assets.viikly.com`), and `r2.dev` disablement.
  - Added real local Wrangler D1 + R2 + Worker (`--local-protocol https`) + `wrangler pages dev` integration test suite (`pnpm --filter @viikly/server run test:e2e`) alongside `test:security` and CI guardrails.

## [1.0.0] - 2026-11-26

### Added
- **Portal (`viikly.com` / `@viikly/portal`)**:
  - Full-viewport WebGL clear-sky water-mirror shader (`SkyWaterCanvas`) with horizon sharpening, perspective lake ripples, Kelvin boat wake SDF with 3-octave FBM sea foam, sky 4-point sparkles, and clear/sunset/dawn sky presets.
  - Pure Web Audio lakeside wind & piano soundscape capsule (`SoundscapeCapsule` + `lakesideSynth`), live dual-timezone clock controls, 3D frosted prism portal cards, and unified `Ctrl+K` / `Cmd+K` Spotlight search.
- **Personal Space (`me.viikly.com` / `@viikly/me`)**:
  - Daylight anime FUI layout (`AmbientSkyBackdrop`, 3-edge bleed `HeroIdentityCard` with interactive Yui Galgame dialogue bubbles, `ProjectsMatrix`, `SkillsMatrix`, `ChronicleTimeline`, and `CommLinkBar`).
  - Full-stack Markdown Study Notes column (`StudyNotesSection`) with slide-over reader drawer, deep-link anchors (`#note-<slug>`), and admin CRUD editor (`NotesEditor`).
  - Self-hosted editorial font stack (`Noto Sans SC`, `Noto Serif SC`, `Plus Jakarta Sans`, `JetBrains Mono`) with zero overseas CDN dependencies.
- **Backend & Shared Contracts (`@viikly/server`, `@viikly/shared`)**:
  - Single-process `Hono` API backed by Node 24 built-in `node:sqlite` (WAL mode) with Zod validation schemas, cached subdomain health prober (`/api/public/probe`), `sharp` WebP image conversion, and hot SQLite backup export.
- **Deployment & Governance**:
  - Production native `systemd` + Nginx wildcard HTTPS and Docker Compose deployment specs (`docs/DEPLOY.md`, `deploy/`), automated backup script (`backup-ecs.sh`), `CI Quality & Compliance Gate` workflow, `.github/SECURITY.md`, Issue/PR templates, and `LICENSE`.

### Security & Compliance
- Enforced strict SSRF protections on subdomain probing (redirect blocking, private/loopback/cloud-metadata IP rejection, protocol allowlists).
- Layered admin isolation: `viikly.com` returns `404` on `/manage-portal` and `/api/admin/*`; `me.viikly.com` enforces Nginx HTTP Basic Auth + HMAC-SHA256 `HttpOnly` Cookie + `Origin` CSRF checks.
- Isolated `ManagePortal` into a lazy-loaded Vite chunk; deduplicated Nginx `Cache-Control` headers; hardened HSTS, `nosniff`, `SAMEORIGIN`, and `robots.txt` desensitivity; verified public non-interactive compliance wording (`此刻状态`) and ICP/PSB footer hooks.
