<p align="center">
  <a href="../../README.md">简体中文</a> &nbsp;|&nbsp;
  <a href="./README.en.md"><strong>English</strong></a> &nbsp;|&nbsp;
  <a href="./README.de.md">Deutsch</a> &nbsp;|&nbsp;
  <a href="./README.ja.md">日本語</a>
</p>

<p align="center">
  <img src="../assets/readme/hero-banner.svg" alt="Viikly Space — Clear-Sky Observatory & Daylight FUI Personal Matrix" width="100%" />
</p>

<h1 align="center">Viikly Space</h1>

<p align="center">
  <strong>Beneath a sunlit clear sky and mirror lake — an edge observatory for code, notes, and quiet experiments.</strong><br />
  Dual <strong>Cloudflare Pages</strong> frontends (<a href="https://viikly.com"><code>viikly.com</code></a> &amp; <a href="https://me.viikly.com"><code>me.viikly.com</code></a>) × Unified <strong>Hono Edge Worker</strong> × <strong>D1</strong> × <strong>R2</strong>.
</p>

<p align="center">
  <a href="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml"><img src="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml/badge.svg" alt="CI Quality & Security Gate" /></a>
  <a href="https://github.com/Viikly/viikly-space/releases/tag/v3.0.0"><img src="https://img.shields.io/badge/Release-v3.0.0-0EA5E9?style=flat-square&logo=github" alt="Release v3.0.0" /></a>
  <img src="https://img.shields.io/badge/Cloudflare-Edge%20Stack-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Edge Stack" />
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a> &nbsp;·&nbsp;
  <a href="#live-showcase">Live Showcase</a> &nbsp;·&nbsp;
  <a href="#cloudflare-edge-architecture">Edge Architecture</a> &nbsp;·&nbsp;
  <a href="../ROADMAP.md">Roadmap</a>
</p>

---

## Live Showcase

Built around clear daylight, atmospheric optics, and clean information hierarchy, **Viikly Space** pairs a Makoto Shinkai–inspired sky-and-water portal with **Seikū Line**, a Japanese-railway–themed daylight FUI personal site. Below, `viikly.com` shows **live `v2.0.0` production captures**, while `me.viikly.com` previews the **open-source default Observatory Companion guide** (custom character art on the author's live site is hosted privately in R2 and excluded from the repo):

### Dual-Site Desktop Preview (`1440×900`)

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://viikly.com"><img src="../assets/readme/portal-clear.png" alt="Viikly Space live Clear Sky portal screenshot" width="100%" /></a><br />
      <strong><code>viikly.com</code> — Viikly Space Clear-Sky Gateway</strong><br />
      <sub>Custom WebGL shader rendering sky gradients, lake reflections, Kelvin wakes &amp; live subdomain telemetry</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com"><img src="../assets/readme/me-hero.png" alt="Viikly // Me Seikū Line platform hall with the default Observatory Companion" width="100%" /></a><br />
      <strong><code>me.viikly.com</code> — Viikly // Me · Seikū Line</strong><br />
      <sub>Four hand-painted sky plates × WebGL daylight grading &amp; god rays × an illustrated bullet train crossing the viaduct × default Observatory Companion guide with an on-board announcement bar</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="../assets/readme/portal-sunset-shutter.png" alt="Sunset atmosphere preset with stationary dual-layer shutter card" width="100%" /><br />
      <strong>Sunset Preset × Stationary Sliding Shutter</strong><br />
      <sub>Switching to Sunset shifts the sky &amp; water palette while card hover glides open a stationary detail layer</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com/works"><img src="../assets/readme/me-works.png" alt="Works station: projects as a bullet-train car formation" width="100%" /></a><br />
      <strong>Works Station — Car Formation</strong><br />
      <sub>Each project is a coach in bullet-train livery; switching stations sends a train with a frosted veil across the screen to reveal the next one</sub>
    </td>
  </tr>
</table>

### Responsive Mobile Experience (`390×844`)

<p align="center">
  <a href="https://viikly.com"><img src="../assets/readme/portal-mobile.png" alt="viikly.com mobile responsive screenshot" width="240" /></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://me.viikly.com"><img src="../assets/readme/me-mobile.png" alt="me.viikly.com mobile responsive screenshot" width="240" /></a>
  <br /><br />
  <sub><strong><code>viikly.com</code> Mobile</strong> (Compact sky controls &amp; route cards) &nbsp;·&nbsp; <strong><code>me.viikly.com</code> Mobile</strong> (Responsive platform with the guide &amp; announcement bar up top)</sub>
</p>

---

## Visual Identity & Brand Matrix

| Surface / Module | Canonical Naming | Status | Purpose & Aesthetic Rules |
| :--- | :--- | :---: | :--- |
| **Portal Gateway** | **Viikly Space** (`viikly.com`) | `v3.0.0 Live` | Daylight clear-sky water-mirror observatory with crisp glass optics |
| **Personal Space** | **Viikly // Me** (`me.viikly.com`) | `v3.0.0 Live` | Japanese-railway daylight FUI “Seikū Line” (`#F2F5F9` canvas × `#FFFFFF` chamfer panels × `#0EA5E9` sky cyan) |
| **Stealth Console** | **Viikly // Control** (`/manage-portal`) | `v3.0.0 Live` | Route-level `React.lazy()` chunk behind Zero Trust Access; absent from public bundles |
| **Articles & Essays** | **观测手记 // FIELD NOTES** | `v3.0.0 Live` · `v3.1 Upgrade` | Reader, R2 uploads, views/likes, growth stages and `[[wiki-link]]` backlinks are live; v3.1 adds dedicated routes & edge SEO |
| **Status & Activity** | **此刻状态 // NOW** | `v3.0.0 Live` | NOW ticker + 6-hourly GitHub GraphQL D1 snapshot sky-blue heatmap |
| **AI Site Companion** | **晴空向导 // YUI GUIDE** | `v3.2 Planned` | Backend (public D1 context, Workers AI, atomic daily quota) is ready and off by default; the chat UI ships in v3.2 |
| **Guestbook & Links** | **晴空留言 // GUESTBOOK** & **星轨友链 // ORBITAL LINKS** | `v3.0.0 Live` | Pre-moderated guestbook (Turnstile-protected) with visitor and owner replies, curated friend links & admin analytics |

---

## Core Features (v3.0.0)

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>Clear-Sky Portal · <code>apps/portal</code></h4>
      <ul>
        <li><strong>Custom WebGL Fragment Shader</strong>: Horizon sharpening, perspective water reflections, Kelvin ship-wake SDF with FBM sea foam &amp; 4-point sky sparkles.</li>
        <li><strong>Three Sky Presets &amp; Dual-Timezone Clock</strong>: Instant Clear Sky / Sunset / Dawn transitions (<code>DPR ≤ 1.5</code>, pauses cleanly when tab is hidden).</li>
        <li><strong>Zero-Asset Web Audio Synth</strong>: Procedural lakeside breeze + three theme-adaptive ambient piano soundscapes generated via Web Audio API.</li>
        <li><strong>Stationary Shutter Prism Cards</strong>: Smooth in-place layer reveal with live subdomain probe status + <code>Ctrl/Cmd+K</code> Spotlight search.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>Daylight FUI Space · <code>apps/me</code></h4>
      <ul>
        <li><strong>Seikū Line (v3.0)</strong>: four hand-painted sky plates cross-fade with local time while a WebGL shader handles grading, god rays, stars and meteors (with only subtle pointer parallax); an illustrated bullet train runs along the viaduct; small light chips splash on pointer move and click; station changes play a train-and-veil transition; five stations: Works (car formation), Notes (departure board), Skills (route map), Guestbook (station notebook) and Terminus (line history).</li>
        <li><strong>Live line data</strong>: NOW ticker, sky-blue GitHub heatmap, split-flap departures, live weather capsule and a context-aware companion script; a pre-moderated, Turnstile-checked guestbook station; note views, likes, growth stages and <code>[[wiki-link]]</code> backlinks; an in-station scroll-spy guide rail.</li>
        <li><strong>Customizable Mascot &amp; Guide Module</strong>: Features the original Daylight-FUI <strong>Observatory Companion</strong> as the default guide; supports enabling/disabling, uploading/replacing/deleting custom R2 art, custom badge name &amp; dialogues, graceful image-error fallback, and Phase 2 AI guide hooks.</li>
        <li><strong>R2 Drag/Paste Media Workflow</strong>: Paste or drop images directly in Markdown notes to upload to Cloudflare R2 (with optional client-side WebP prep).</li>
        <li><strong>Self-Hosted Typography</strong>: Bundled <code>Noto Sans SC</code>, <code>Noto Serif SC</code>, <code>Plus Jakarta Sans</code> &amp; <code>JetBrains Mono</code> with zero external font CDN calls.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h4>Edge API &amp; Defense in Depth · <code>apps/server</code> + <code>packages/shared</code></h4>
      <ul>
        <li><strong>Single Hono Edge Worker</strong>: Serves both <code>viikly.com/api/*</code> and <code>me.viikly.com/api/*</code>; production disables default <code>workers.dev</code> &amp; preview URLs.</li>
        <li><strong>D1 Transactions &amp; R2 Consistency</strong>: Idempotent database seeding, atomic <code>db.batch()</code> JSON backup/restore, magic-byte upload validation with automatic R2 rollback on D1 failure, and asset reconciliation.</li>
        <li><strong>Layered Host Isolation &amp; Edge Hardening</strong>: Zone WAF blocks admin/upload probes on the apex domain at the edge (<code>403</code>), backed by Worker application-layer host isolation returning <code>404</code>; paired with Zero Trust Access, Host-only HMAC cookies, strict CSRF, and read-only SSRF guards (details in <a href="../../.github/SECURITY.md">Security Policy</a>).</li>
      </ul>
    </td>
  </tr>
</table>

---

## Cloudflare Edge Architecture

> Migrated cleanly from a single ECS + SQLite host to the **Cloudflare Free-Tier Edge Stack** (React 19 + WebGL + Hono + D1 + R2) — delivering low-latency global access, zero server maintenance, and zero-downtime DNS coexistence with Aliyun Enterprise Mail (`MX / SPF / DKIM / DMARC` on grey-cloud DNS Only).

<p align="center">
  <img src="../assets/readme/architecture.svg" alt="Viikly Space v2.0.0 Cloudflare Edge Architecture Diagram" width="100%" />
</p>

- **Strict Domain Hygiene**: Zero hardcoded platform preview/default domains (`*.pages.dev`, `*.workers.dev`, `*.r2.dev`) across frontend or backend code; static image delivery runs through custom domain `assets.viikly.com` (see [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md) for cache rules and free-tier budget controls).
- **Resilient Backups & Recovery**: One-click JSON snapshot export & atomic restore in `Viikly // Control`, `wrangler d1 export` SQL snapshots, D1 7-day Time Travel, and bidirectional `rclone` R2 asset sync.

---

## Roadmap (Live vs. Planned)

> Live production capabilities are strictly separated from upcoming milestones. Each phase ships on an isolated branch with dedicated verification — full technical details in [docs/ROADMAP.md](../ROADMAP.md).

<table>
  <thead>
    <tr>
      <th align="left" width="160">Phase</th>
      <th align="center" width="110">Status</th>
      <th align="left" width="742">Scope &amp; Guardrails</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Phase 0 (<code>v2.0.0</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Full Cloudflare migration, dual-site visual polish, Zero Trust &amp; domain isolation, D1/R2 backup baseline, and <code>v2.0.0</code> release</td>
    </tr>
    <tr>
      <td><strong><code>v3.0.0</code> Seikū Line</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Seikū Line visual rebuild (painted skies + WebGL shader, bullet train on a viaduct, train-and-veil transitions, six stations including the Guestbook VK04), shipping the v3.1–v3.3 backends early with their first UI: NOW, heatmap, departures, live weather, companion script, guestbook, friend links, note engagement and admin insights</td>
    </tr>
    <tr>
      <td><strong>Phase 1 (<code>v3.1</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: note views/likes and RSS/Sitemap, <strong>NOW</strong> with the GitHub heatmap, split-flap departures, CI visual regression. To do: <code>/notes/:slug</code> routes with edge <code>HTMLRewriter</code> SEO, TOC, ticket share cards, stamp rally, portal-to-line transfer, Cloudflare Web Analytics</td>
    </tr>
    <tr>
      <td><strong>Phase 2 (<code>v3.2</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: reusable Turnstile, live weather, companion script, soundscape (time-of-day music crossfading with the sky, rain/wind ambience, train pass-by sounds; audio uploaded via admin); <strong>Yui // Guide</strong> backend ready (off by default). To do: guide chat UI, photo mode, station melody</td>
    </tr>
    <tr>
      <td><strong>Phase 3 (<code>v3.3</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: <strong>Guestbook</strong>, <strong>Orbital Links</strong>, <strong>Viikly // Control</strong> insights, plus note-network and webring backends. To do: <code>/notes/map</code> network map, webring front end, seasonal events</td>
    </tr>
    <tr>
      <td><strong>Future</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/BACKLOG-64748B?style=flat-square" alt="BACKLOG" /></td>
      <td><strong>Full Website 4-Language i18n (<code>zh-CN / en / de / ja</code>)</strong> (preserving Phase 1–3 order) &amp; subdomain matrix expansion (<code>aster.viikly.com</code>, <code>kit.viikly.com</code>)</td>
    </tr>
  </tbody>
</table>

---

## Quick Start & Verification

> Prerequisites: **Node.js `>= 22.13.0`** (`24 LTS` recommended) and **`pnpm 10+`**.

```bash
# 1. Prepare local dev secrets (gitignored)
cp apps/server/.dev.vars.example apps/server/.dev.vars

# 2. Install workspace dependencies, build shared contracts & generate Wrangler types
pnpm install
pnpm --filter @viikly/shared build
pnpm --filter @viikly/server run types

# 3. Initialize local Wrangler D1 schema & idempotent seed data
pnpm --filter @viikly/server run db:init:local

# 4. Start local Worker API (8787) and both Vite frontends (5173 / 5174)
pnpm dev

# 5. Run full typecheck, production builds, security suite & real Wrangler local E2E
pnpm -r typecheck && pnpm build
pnpm --filter @viikly/server run test:security
pnpm --filter @viikly/server run test:e2e
```

<details>
<summary><strong>Self-Hosting &amp; Mascot Customization Guide</strong></summary>

1. **Domains &amp; Wrangler Config**: After forking, replace `database_id`, `routes`, `R2_PUBLIC_BASE_URL`, `CORS_ORIGINS`, and `ADMIN_ALLOWED_HOSTS` in [apps/server/wrangler.jsonc](../../apps/server/wrangler.jsonc) with your own domains (see [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)).
2. **Customizing the Mascot**: Sign in to `/manage-portal` → **Profile &amp; Live Status** to toggle the mascot showcase, set a custom badge name and interactive dialogue lines, or upload custom artwork to your own R2 bucket; clearing the image or a failed image load automatically restores the default **Observatory Companion** guide.
3. **Open-Source Repo Entry Toggle**: Under **Site Info &amp; Portal Copy**, configure your repository URL and toggle **"Show GitHub Open-Source Links"** (defaults to `false` until your fork/repo is public).

</details>

<details>
<summary><strong>Expand Monorepo Layout</strong></summary>

```text
viikly-space/
├── apps/
│   ├── portal/                 # viikly.com (Cloudflare Pages — Clear-Sky Portal)
│   ├── me/                     # me.viikly.com (Cloudflare Pages — Personal Space & Control)
│   └── server/                 # Hono Cloudflare Worker API + schema.sql / seed.sql / E2E
├── packages/
│   └── shared/                 # Shared TypeScript interfaces & Zod validation schemas
├── docs/
│   ├── i18n/                   # Localized READMEs (en / de / ja)
│   ├── assets/readme/          # Shared hero banner, architecture diagram & live screenshots
│   ├── DEPLOY-CLOUDFLARE.md    # Cloudflare provisioning, DB migration & MX guide
│   ├── ROADMAP.md              # Phase 0–3 decisions, naming & future plans
│   └── CHANGELOG.md            # Release changelog
├── archive/ecs-docker/         # Archived Aliyun 2C2G ECS & Docker Compose configs
├── .github/                    # GitHub Actions (ci.yml / deploy.yml), SECURITY.md & templates
└── AGENTS.md                   # Engineering guardrails & multilingual README sync rules
```

</details>

---

## Documentation & Governance

| Document | Description |
| :--- | :--- |
| **[docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)** | Full Cloudflare Pages + Workers + D1 + R2 setup, free-tier limits, migration & mail MX guide |
| **[docs/ROADMAP.md](../ROADMAP.md)** | Phased roadmap (`Phase 0–3` & Future website i18n), naming table & architectural decisions |
| **[AGENTS.md](../../AGENTS.md)** | Coding agent guardrails, visual/security redlines, D1/R2 rules & verification checklist |
| **[.github/CONTRIBUTING.md](../../.github/CONTRIBUTING.md)** | Branch naming, commit style, design rules & PR acceptance criteria |
| **[.github/SECURITY.md](../../.github/SECURITY.md)** | Vulnerability reporting, Zero Trust isolation, WAF boundary &amp; defense-in-depth overview |
| **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)** | Licensing boundaries for original code, SVGs, AI scenery, self-hosted fonts &amp; excluded third-party art |
| **[docs/CHANGELOG.md](../CHANGELOG.md)** | Detailed release notes for `v3.0.0`, `v2.x` and `v1.0.0` |
| **[archive/ecs-docker/](../../archive/ecs-docker/README.md)** | Historical Aliyun ECS (`systemd` + Nginx + `node:sqlite`) &amp; Docker archive |

---

## Acknowledgements

This little site was built by one person and a few tireless companions. Heartfelt thanks to:

| Area | Thanks to | Contribution |
| :--- | :--- | :--- |
| AI imagery | **Gemini Nano Banana 3** | Sky-and-mirror-water illustrations, Shinkansen train art, character completion &amp; asset touch-ups |
| AI programming | **Claude Opus 5.5** · **Gemini 4 Neon** | Architecture, frontend &amp; backend implementation, code review, tests and countless refactors |
| Hosting &amp; edge | **[Cloudflare](https://www.cloudflare.com/)** | Pages / Workers / D1 / R2 free tier, running both sites and the API at the global edge with no servers to manage |
| Frontend | [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Framer Motion](https://motion.dev/) · [Lucide](https://lucide.dev/) | UI, build tooling, styling, motion &amp; icons |
| Backend &amp; contracts | [Hono](https://hono.dev/) · [Zod](https://zod.dev/) · [Wrangler](https://developers.cloudflare.com/workers/wrangler/) | Edge API routing, shared schema validation &amp; local/remote deployment tooling |
| Testing &amp; types | [Playwright](https://playwright.dev/) · [TypeScript](https://www.typescriptlang.org/) | E2E &amp; visual regression tests, end-to-end type safety |
| Open data | [Open-Meteo](https://open-meteo.com/) | Key-free open weather data API |
| Fonts | `Noto Sans SC` / `Noto Serif SC` · `Plus Jakarta Sans` · `JetBrains Mono` · [Fontsource](https://fontsource.org/) | CJK &amp; Latin typefaces (`SIL OFL 1.1`) and their self-hosted distribution |

And thank you to every open-source maintainer: every line of this site stands on your shoulders.

---

## License

The original source code and original project SVGs in this repository are licensed under the **[MIT License](../../LICENSE)**.

> **Media &amp; Third-Party Scope**: See **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)** for full licensing boundaries. MIT applies **solely to original source code and original project SVGs**; no third-party anime/character illustrations are bundled in this repository (any custom mascot uploaded to R2 remains the site owner's responsibility). AI-generated environmental art (Google Gemini) and bundled self-hosted fonts (`Noto Sans SC`, `Noto Serif SC`, `Plus Jakarta Sans`, `JetBrains Mono` under `SIL OFL 1.1`) remain governed by their respective notices and licenses.

---

<p align="center">
  <strong>Designed &amp; built by Viikly.</strong><br />
  <sub>Clear skies, mirror water, and quiet builds at the edge.</sub><br /><br />
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a><br />
  <sub>Copyright © 2026 Viikly</sub>
</p>
