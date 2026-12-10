# Changelog

All notable changes to `viikly-space` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- **Portal (`viikly.com`) review pass (#28)**: reduced-motion visitors no longer get a black background after resize/rotation, and WebGL context loss/restore is handled; the sky-water shader prefers `highp` so long sessions stay smooth on phone GPUs; Spotlight (⌘K / Ctrl K) is a proper combobox with focus trap, focus return and Enter scoped to the search field; subdomain cards drop a stray tab stop and no longer show ONLINE before the probe answers.
- **Loading & SEO**: render-blocking CSS cut by about half (variable Latin/serif fonts, three static CJK weights, no legacy `.woff`), background image preloaded; consistent title, Open Graph/Twitter cards, canonical, theme-color, apple-touch-icon and `<noscript>` content; unknown paths now return a real `404` (`noindex`) instead of a soft-200.
- **Accessibility & polish**: animations follow `prefers-reduced-motion`, AA contrast on the active sky-theme pill, accessible names match visible labels, iOS silent-switch audio, probe polling pauses in hidden tabs, platform-aware shortcut hint and touch-specific interaction hint.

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
