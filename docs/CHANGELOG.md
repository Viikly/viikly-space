# Changelog

All notable changes to `viikly-space` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
