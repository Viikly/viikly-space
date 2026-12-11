# Assets & Third-Party Notices (`ASSETS-LICENSE.md`)

`Viikly Space` separates **open-source source code** from **original visual diagrams**, **AI-generated scenery**, **self-hosted third-party fonts**, and **excluded personal/character artwork**.  
The standard MIT License in [`LICENSE`](./LICENSE) applies **only** where explicitly specified below.

---

## 1. Original Source Code — MIT License

Unless noted otherwise in a specific file header, all source code, SQL schemas/seeds, build/test scripts, CI workflows, and configuration templates under:

- `apps/`
- `packages/`
- `.github/`
- `docs/` (markdown documentation)
- `archive/`

are licensed under the **MIT License** ([`LICENSE`](./LICENSE)), Copyright © 2026 Viikly (Fuqiang Zhang).

---

## 2. Original Project SVGs & Vector Artwork — MIT License

The following original vector graphics authored for this repository are also released under the **MIT License** ([`LICENSE`](./LICENSE)):

- [`docs/assets/readme/hero-banner.svg`](./docs/assets/readme/hero-banner.svg)
- [`docs/assets/readme/architecture.svg`](./docs/assets/readme/architecture.svg)
- [`apps/portal/public/favicon.svg`](./apps/portal/public/favicon.svg) and its 180×180 raster [`apps/portal/public/apple-touch-icon.png`](./apps/portal/public/apple-touch-icon.png)
- [`apps/me/public/favicon.svg`](./apps/me/public/favicon.svg)
- The inline **Observatory Companion** daylight-FUI SVG artwork in [`apps/me/src/components/bento/HeroIdentityCard.tsx`](./apps/me/src/components/bento/HeroIdentityCard.tsx) (served as the default observatory guide)

> **Brand & Domain Clarification**: Personal brand marks, project names, and domain names (`Viikly`, `viikly.com`, `me.viikly.com`, `assets.viikly.com`) are identifiers of the author's personal site. When self-hosting or distributing forks, please replace them with your own brand and domains and do not imply endorsement.

---

## 3. AI-Generated Scenery & Architecture Illustrations

The following non-character environmental illustrations were generated with Google Gemini for repository preview and self-hosting convenience:

- [`apps/portal/public/images/sky-mirror-bg.webp`](./apps/portal/public/images/sky-mirror-bg.webp) and its 1200×630 social-share crop [`apps/portal/public/images/og-cover.jpg`](./apps/portal/public/images/og-cover.jpg)
- [`apps/me/public/images/work-aster.webp`](./apps/me/public/images/work-aster.webp)
- [`apps/me/public/images/work-kit.webp`](./apps/me/public/images/work-kit.webp)
- [`apps/me/public/images/work-notes.webp`](./apps/me/public/images/work-notes.webp)
- [`apps/me/public/images/sky/fuji-range.webp`](./apps/me/public/images/sky/fuji-range.webp) (distant Mt. Fuji range, background cut out and cropped)

These files contain no third-party characters or logos. The author imposes no additional restrictions on keeping them for personal self-hosting or out-of-the-box demonstration; however, they are provided **AS-IS** as sample visual assets without copyrightability warranties across jurisdictions. If you deploy commercially or require unambiguous proprietary copyright ownership, replace them with your own illustrations via static files or Cloudflare R2.

### Self-Hosting Asset Usage & Replacement Guide

| Asset / Category | Status in Open-Source Repo | Guidance for Self-Hosters |
| :--- | :--- | :--- |
| Source code, schemas & build scripts | Bundled (MIT) | Reusable personally & commercially under [`LICENSE`](./LICENSE). |
| `hero-banner.svg`, `architecture.svg`, `favicon.svg` | Bundled (MIT) | Reusable under MIT; replace personal brand/domain text (`Viikly` / `viikly.com`) on your fork. |
| Default **Observatory Companion** guide SVG (`HeroIdentityCard.tsx`) | Bundled (MIT) | Formal default guide artwork; ready to use out of the box or replace with custom R2 art. |
| `sky-mirror-bg.webp`, `work-{aster,kit,notes}.webp`, `sky/fuji-range.webp` (Gemini AI) | Bundled sample art | Safe for personal preview & self-hosting (AS-IS, no warranty); replace for commercial use or strict ownership. |
| `@fontsource/*` bundled webfonts | Bundled (`SIL OFL 1.1`) | Keep upstream copyright/license notices in distributions. |
| Personal domain config, `docs/assets/readme/*.png`, custom R2 mascot | Personal / site-owner supplied | Replace domains (`wrangler.jsonc`) & sample screenshots with your own; host any custom mascot privately in your R2 bucket. |

---

## 4. Excluded Third-Party & Character Artwork (Not Bundled)

This open-source repository **does not include or redistribute** any third-party anime, game, or copyrighted character illustrations (such as *K-ON!* / Yui Hirasawa derivative artwork shown on the author's personal site or earlier private builds).

- By default, `apps/me` renders the original MIT-licensed **Observatory Companion** daylight-FUI default guide (`HeroIdentityCard.tsx`).
- Site owners deploying their own instance may optionally upload custom mascot artwork via `Viikly // Control` (`/manage-portal`) to their own Cloudflare R2 bucket, or disable the mascot showcase altogether.
- Each site owner is solely responsible for ensuring they hold the appropriate rights or licenses for any custom images they upload and host. Third-party character intellectual property is strictly excluded from this repository's MIT License.

---

## 4a. Audio (Soundscape, #91) — Not Bundled

The repository ships **no audio files**. Music, ambience and train recordings for the `me.viikly.com` soundscape are uploaded by the site owner through the admin panel into R2 at runtime, each under its own licence; the title, credit, licence and source link entered there are shown to visitors in the sound panel. When a slot is empty the site falls back to procedurally generated voices (`apps/me/src/lib/soundscape/voices.ts`, MIT, generated in the browser).

---

## 5. Self-Hosted Third-Party Fonts (`SIL Open Font License 1.1`)

To avoid overseas font CDN blocking, `@viikly/me` and `@viikly/portal` bundle open-source fonts via `@fontsource/*` packages (`@viikly/portal` uses the `@fontsource-variable/*` builds for Plus Jakarta Sans, JetBrains Mono and Noto Serif SC). These fonts remain licensed under the **SIL Open Font License, Version 1.1 (OFL-1.1)** by their respective copyright holders:

| Package | Font Family | Copyright / Author | License |
| :--- | :--- | :--- | :--- |
| `@fontsource/noto-sans-sc` | Noto Sans SC | Google Inc. | [SIL OFL 1.1](https://openfontlicense.org/) |
| `@fontsource/noto-serif-sc` | Noto Serif SC | Google Inc. | [SIL OFL 1.1](https://openfontlicense.org/) |
| `@fontsource/plus-jakarta-sans` | Plus Jakarta Sans | Copyright 2020 The Plus Jakarta Sans Project Authors | [SIL OFL 1.1](https://openfontlicense.org/) |
| `@fontsource/jetbrains-mono` | JetBrains Mono | Copyright 2020 The JetBrains Mono Project Authors | [SIL OFL 1.1](https://openfontlicense.org/) |

Full license texts for these fonts are included in their respective npm packages under `node_modules/@fontsource/*/LICENSE` during installation and preserved in built font CSS headers where applicable.

---

## 6. Third-Party npm Dependencies & README Screenshots

- Runtime and build dependencies (`React`, `Hono`, `Framer Motion`, `Lucide Icons`, `Zod`, `marked` / `react-markdown`, `highlight.js`, `Tailwind CSS`, etc.) remain governed by their respective upstream open-source licenses in `package.json` / `pnpm-lock.yaml`.
- Screenshots under `docs/assets/readme/*.png` depict the open-source default state of the software in this repository and are provided for documentation under the same terms as the code/assets shown therein.
