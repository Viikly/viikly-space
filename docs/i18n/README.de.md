<p align="center">
  <a href="../../README.md">简体中文</a> &nbsp;|&nbsp;
  <a href="./README.en.md">English</a> &nbsp;|&nbsp;
  <a href="./README.de.md"><strong>Deutsch</strong></a> &nbsp;|&nbsp;
  <a href="./README.ja.md">日本語</a>
</p>

<p align="center">
  <img src="../assets/readme/hero-banner.svg" alt="Viikly Space — Clear-Sky Observatory & Daylight FUI Personal Matrix" width="100%" />
</p>

<h1 align="center">Viikly Space</h1>

<p align="center">
  <strong>Unter klarem Himmel und ruhigem Wasser — ein digitales Observatorium für Code, Notizen und eigene Experimente.</strong><br />
  Zwei <strong>Cloudflare Pages</strong>-Frontends (<a href="https://viikly.com"><code>viikly.com</code></a> &amp; <a href="https://me.viikly.com"><code>me.viikly.com</code></a>) × ein gemeinsamer <strong>Hono Edge Worker</strong> × <strong>D1</strong> × <strong>R2</strong>.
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
  <a href="#live-vorschau">Live-Vorschau</a> &nbsp;·&nbsp;
  <a href="#cloudflare-edge-architektur">Edge-Architektur</a> &nbsp;·&nbsp;
  <a href="../ROADMAP.md">Roadmap</a>
</p>

---

## Live-Vorschau

Geprägt von hellem Tageslicht, atmosphärischer Optik und klarer Informationsstruktur verbindet **Viikly Space** ein von Makoto Shinkai inspiriertes Himmel-und-See-Portal mit **Seikū Line**, einer persönlichen Seite im Tageslicht-FUI-Stil mit japanischem Eisenbahn-Thema. Unten zeigt `viikly.com` **produktive `v2.0.0`-Aufnahmen**, während die `me.viikly.com`-Ansichten den **Open-Source-Standard mit dem hauseigenen Observatory Companion als Standard-Guide** darstellen (individuelles Charakter-Artwork auf der Live-Seite des Autors wird privat über R2 ausgeliefert und nicht im Repository verteilt):

### Desktop-Ansicht im Vergleich (`1440×900`)

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://viikly.com"><img src="../assets/readme/portal-clear.png" alt="Viikly Space Clear-Sky Portal Live-Screenshot" width="100%" /></a><br />
      <strong><code>viikly.com</code> — Viikly Space Klarhimmel-Portal</strong><br />
      <sub>Eigener WebGL-Fragment-Shader mit Horizontschärfung, Wasserspiegelung, Kelvin-Kielwellen &amp; Live-Subdomain-Probe</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com"><img src="../assets/readme/me-hero.png" alt="Viikly // Me Seikū Line Bahnsteighalle mit Standard-Observatory-Companion" width="100%" /></a><br />
      <strong><code>me.viikly.com</code> — Viikly // Me · Seikū Line</strong><br />
      <sub>Vier handgemalte Himmelsbilder × WebGL-Lichtfärbung &amp; Lichtstrahlen × illustrierter Shinkansen auf dem Viadukt × Standard-Observatory-Companion mit Zugdurchsage-Leiste</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="../assets/readme/portal-sunset-shutter.png" alt="Abendrot-Voreinstellung mit zweischichtiger Schiebekarte" width="100%" /><br />
      <strong>Abendrot-Modus × Zweischichtige Schiebekarte</strong><br />
      <sub>Beim Hover gleitet die Deckschicht ruhig zur Seite und gibt Latenzen, Kurzbeschreibung &amp; Tech-Tags frei</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com/works"><img src="../assets/readme/me-works.png" alt="Station Werke: Projekte als Shinkansen-Wagenreihung" width="100%" /></a><br />
      <strong>Station Werke — Wagenreihung</strong><br />
      <sub>Jedes Projekt ist ein Wagen in Shinkansen-Lackierung; beim Stationswechsel fährt ein Zug mit Nebelschleier durchs Bild und enthüllt die nächste Station</sub>
    </td>
  </tr>
</table>

### Responsive Ansicht auf Mobilgeräten (`390×844`)

<p align="center">
  <a href="https://viikly.com"><img src="../assets/readme/portal-mobile.png" alt="viikly.com mobile Ansicht" width="240" /></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://me.viikly.com"><img src="../assets/readme/me-mobile.png" alt="me.viikly.com mobile Ansicht" width="240" /></a>
  <br /><br />
  <sub><strong><code>viikly.com</code> Mobil</strong> (Kompakte Himmelssteuerung &amp; Routenkarten) &nbsp;·&nbsp; <strong><code>me.viikly.com</code> Mobil</strong> (Responsiver Bahnsteig mit Guide &amp; Durchsage-Leiste oben)</sub>
</p>

---

## Designsprache & Markenmatrix

| Bereich / Modul | Festgelegte Benennung | Status | Gestaltung & Abgrenzung |
| :--- | :--- | :---: | :--- |
| **Hauptportal** | **Viikly Space** (`viikly.com`) | `v3.0.0 Live` | Klares Tageslicht-Observatorium am Wasserspiegel mit Glasoptik |
| **Persönliche Seite** | **Viikly // Me** (`me.viikly.com`) | `v3.0.0 Live` | Tageslicht-FUI „Seikū Line“ mit japanischem Eisenbahn-Thema (`#F2F5F9` Raster × `#FFFFFF` Facettenpanels × `#0EA5E9` Himmelcyan) |
| **Admin-Konsole** | **Viikly // Control** (`/manage-portal`) | `v3.0.0 Live` | Isolierter `React.lazy()`-Chunk hinter Zero Trust Access; kein Link auf öffentlichen Seiten |
| **Artikel & Notizen** | **观测手记 // FIELD NOTES** | `v3.0.0 Live` · `v3.1 Upgrade` | Reader, R2-Upload, Aufrufe/Likes, Wachstumsstufen &amp; `[[Wiki-Link]]`-Rückverweise live; v3.1 ergänzt Einzelrouten &amp; Edge-SEO |
| **Status & Aktivität** | **此刻状态 // NOW** | `v3.0.0 Live` | NOW-Laufband + 6-stündlicher GitHub-GraphQL-Snapshot in D1 als himmelblaue Heatmap |
| **KI-Begleiterin** | **晴空向导 // YUI GUIDE** | `v3.2 Geplant` | Backend (öffentliche D1-Daten, Workers AI, atomares Tageslimit) bereit und standardmäßig aus; Chat-Oberfläche folgt mit v3.2 |
| **Gästebuch & Links** | **晴空留言 // GUESTBOOK** &amp; **星轨友链 // ORBITAL LINKS** | `v3.0.0 Live` | Vorab moderiertes Gästebuch (mit Turnstile) samt Antworten von Besuchern und Betreiber, gepflegte Linkliste &amp; Admin-Statistiken |

---

## Kernfunktionen (v3.0.0)

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>Klarhimmel-Portal · <code>apps/portal</code></h4>
      <ul>
        <li><strong>Eigener WebGL-Fragment-Shader</strong>: Scharfer Horizont, perspektivische Seewellen, Kelvin-Kielwasser-SDF mit FBM-Schaum &amp; 4-Punkt-Funkeln.</li>
        <li><strong>Drei Tageszeiten &amp; Dual-Zeitzonen-Uhr</strong>: Nahtloser Wechsel zwischen Klarhimmel, Abendrot und Morgendämmerung (<code>DPR ≤ 1.5</code>, automatische Pause bei inaktivem Tab).</li>
        <li><strong>Reine Web-Audio-Klangwelt</strong>: Prozedural synthetisierte Seebrise und drei thematische Piano-Klanglandschaften ohne externe Audiodateien.</li>
        <li><strong>Zweischichtige Prismen-Karten</strong>: Ruhige Schiebe-Animation mit Live-Status-Badge sowie globale <code>Ctrl/Cmd+K</code>-Spotlight-Suche.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>Tageslicht-FUI-Bereich · <code>apps/me</code></h4>
      <ul>
        <li><strong>Seikū Line (v3.0)</strong>: Vier handgemalte Himmelsbilder blenden je nach Ortszeit über, ein WebGL-Shader übernimmt Farbgebung, Lichtstrahlen, Sterne und Sternschnuppen (nur leichte Zeiger-Parallaxe); ein illustrierter Shinkansen fährt über das Viadukt; beim Bewegen und Klicken sprühen kleine Lichtplättchen; Stationswechsel mit Zug-und-Schleier-Übergang; fünf Stationen: Werke (Wagenreihung), Notizen (Abfahrtstafel), Skills (Liniennetz), Gästebuch (Bahnhofsbuch) und Endstation (Streckenchronik).</li>
        <li><strong>Live-Daten an der Strecke</strong>: NOW-Laufband, himmelblaue GitHub-Heatmap, Fallblatt-Abfahrtstafel, Live-Wetter und kontextbezogene Begleiterzeilen; vorab moderiertes Gästebuch mit Turnstile; Aufrufe, Likes, Wachstumsstufen und <code>[[Wiki-Link]]</code>-Rückverweise für Notizen; vertikale Scroll-Spy-Leiste in jeder Station.</li>
        <li><strong>Anpassbares Maskottchen- &amp; Guide-Modul</strong>: Nutzt den originalen Daylight-FUI <strong>Observatory Companion</strong> als Standard-Guide; ein-/ausschaltbar in <code>Viikly // Control</code>, eigener R2-Upload/Tausch/Löschung, anpassbarer Name &amp; Dialogzeilen, automatisches Fehler-Fallback und Phase-2-Erweiterungsstruktur.</li>
        <li><strong>Direkter R2-Bildupload</strong>: Screenshots per Drag &amp; Drop oder Zwischenablage direkt im Markdown-Editor nach Cloudflare R2 hochladen (mit optionaler WebP-Kompression).</li>
        <li><strong>Selbstgehostete Schriften</strong>: Eingebettetes <code>Noto Sans SC</code>, <code>Noto Serif SC</code>, <code>Plus Jakarta Sans</code> &amp; <code>JetBrains Mono</code> ohne blockierende Drittanbieter-CDNs.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h4>Edge-API &amp; Defense in Depth · <code>apps/server</code> + <code>packages/shared</code></h4>
      <ul>
        <li><strong>Einheitlicher Hono Edge Worker</strong>: Bedient <code>viikly.com/api/*</code> und <code>me.viikly.com/api/*</code> gemeinsam; <code>workers.dev</code> &amp; Preview-URLs sind produktiv deaktiviert.</li>
        <li><strong>D1-Transaktionen &amp; R2-Konsistenz</strong>: Idempotente Datenbank-Initialisierung, atomarer JSON-Export/Restore via <code>db.batch()</code>, Magic-Byte-Uploadprüfung mit R2-Rollback bei D1-Fehlern sowie Konsistenzabgleich.</li>
        <li><strong>Abgestufte Isolation &amp; Schutzgrenzen</strong>: In der Produktion blockiert die Zone WAF Admin-/Upload-Abfragen auf der Hauptdomain am Edge (<code>403</code>), abgesichert durch die Worker-Anwendungsebene mit <code>404</code>-Antwort; ergänzt durch Zero Trust Access, Host-only HMAC-Cookies, striktes CSRF und SSRF-geschützte Probes (Details in <a href="../../.github/SECURITY.md">SECURITY.md</a>).</li>
      </ul>
    </td>
  </tr>
</table>

---

## Cloudflare Edge-Architektur

> Sauber migriert von einem einzelnen ECS + SQLite-Server auf den **Cloudflare Free-Tier Edge Stack** (React 19 + WebGL + Hono + D1 + R2) — mit global niedriger Latenz, minimalem Betriebsaufwand und unterbrechungsfreier Koexistenz für Aliyun Enterprise Mail (`MX / SPF / DKIM / DMARC` im DNS-Only-Modus).

<p align="center">
  <img src="../assets/readme/architecture.svg" alt="Viikly Space v2.0.0 Cloudflare Edge Architekturdiagramm" width="100%" />
</p>

- **Konsequente Domain-Hygiene**: Keine fest einprogrammierten Standard-/Preview-Domains (`*.pages.dev`, `*.workers.dev`, `*.r2.dev`) im Code; die Bildauslieferung erfolgt einheitlich über `assets.viikly.com` (Cache-Regeln und Free-Tier-Grenzen stehen in [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)).
- **Nachvollziehbare Datensicherung**: Ein-Klick-JSON-Backup &amp; atomarer Restore in `Viikly // Control`, `wrangler d1 export`, D1 Time Travel (7 Tage) sowie bidirektionaler `rclone`-Abgleich für R2-Assets.

---

## Roadmap (Live vs. Geplant)

> Produktive Funktionen der Version `v3.0.0` sind strikt von kommenden Meilensteinen getrennt. Jede Phase entsteht auf einem eigenen Branch mit unabhängiger Abnahme — Details stehen in [docs/ROADMAP.md](../ROADMAP.md).

<table>
  <thead>
    <tr>
      <th align="left" width="160">Phase</th>
      <th align="center" width="110">Status</th>
      <th align="left" width="742">Umfang &amp; Leitplanken</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Phase 0 (<code>v2.0.0</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Vollständige Cloudflare-Migration, UI-/Interaktions-Feinschliff, Zero Trust &amp; Domain-Isolation, D1/R2-Backup-Baseline und Release</td>
    </tr>
    <tr>
      <td><strong><code>v3.0.0</code> Seikū Line</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Visueller Neubau der Seikū Line (gemalte Himmel + WebGL-Shader, Shinkansen auf dem Viadukt, Zug-und-Schleier-Übergänge, sechs Stationen inkl. Gästebuch VK04); die Backends von v3.1–v3.3 gehen mit ersten Oberflächen vorzeitig live: NOW, Heatmap, Abfahrtstafel, Live-Wetter, Begleiterzeilen, Gästebuch, Linkliste, Notiz-Interaktionen und Admin-Statistiken</td>
    </tr>
    <tr>
      <td><strong>Phase 1 (<code>v3.1</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: Aufrufe/Likes und RSS/Sitemap, <strong>NOW</strong> mit GitHub-Heatmap, Fallblatt-Abfahrtstafel, CI-Visual-Regression. Offen: <code>/notes/:slug</code> mit Edge-<code>HTMLRewriter</code>-SEO, TOC, Ticket-Teilkarten, Stempelrallye, Umstieg vom Portal, Cloudflare Web Analytics</td>
    </tr>
    <tr>
      <td><strong>Phase 2 (<code>v3.2</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: gemeinsames Turnstile, Live-Wetter, Begleiterzeilen, Klanglandschaft (tageszeitabhängige Musik mit Überblendung, Regen-/Windgeräusche, vorbeifahrende Züge; Audio per Admin-Upload); <strong>Yui // Guide</strong>-Backend bereit (standardmäßig aus). Offen: Chat-Oberfläche, Fotomodus, Abfahrtsmelodie</td>
    </tr>
    <tr>
      <td><strong>Phase 3 (<code>v3.3</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>Live: <strong>Guestbook</strong>, <strong>Orbital Links</strong>, Statistiken in <strong>Viikly // Control</strong> sowie Backends für Notiznetz und Webring. Offen: Netzkarte <code>/notes/map</code>, Webring-Oberfläche, saisonale Events</td>
    </tr>
    <tr>
      <td><strong>Future</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/BACKLOG-64748B?style=flat-square" alt="BACKLOG" /></td>
      <td><strong>Viersprachige Website-Lokalisierung (<code>zh-CN / en / de / ja</code>)</strong> (ohne Änderung der Reihenfolge von Phase 1–3) sowie Subdomain-Erweiterung (<code>aster.viikly.com</code>, <code>kit.viikly.com</code>)</td>
    </tr>
  </tbody>
</table>

---

## Lokale Entwicklung & Prüfung

> Voraussetzungen: **Node.js `>= 22.13.0`** (empfohlen `24 LTS`) und **`pnpm 10+`**.

```bash
# 1. Lokale Entwicklungsgeheimnisse anlegen (per .gitignore ausgeschlossen)
cp apps/server/.dev.vars.example apps/server/.dev.vars

# 2. Abhängigkeiten installieren, Shared-Typen bauen & Wrangler-Typen erzeugen
pnpm install
pnpm --filter @viikly/shared build
pnpm --filter @viikly/server run types

# 3. Lokale Wrangler-D1-Datenbank idempotent initialisieren
pnpm --filter @viikly/server run db:init:local

# 4. Lokalen Worker (8787) und beide Vite-Frontends (5173 / 5174) starten
pnpm dev

# 5. Vollständige Prüfung: Typecheck, Builds, Security-Regression & lokaler Wrangler-E2E
pnpm -r typecheck && pnpm build
pnpm --filter @viikly/server run test:security
pnpm --filter @viikly/server run test:e2e
```

<details>
<summary><strong>Self-Hosting &amp; Maskottchen-Konfiguration</strong></summary>

1. **Domains &amp; Wrangler anpassen**: Nach dem Fork in [apps/server/wrangler.jsonc](../../apps/server/wrangler.jsonc) `database_id`, `routes`, `R2_PUBLIC_BASE_URL`, `CORS_ORIGINS` und `ADMIN_ALLOWED_HOSTS` auf die eigenen Domains umstellen (siehe [docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)).
2. **Maskottchen personalisieren**: In `/manage-portal` unter **Profil &amp; Live-Status** lässt sich das Modul aktivieren/deaktivieren, Name und Sprechblasen-Texte festlegen sowie eigenes Artwork nach R2 hochladen; beim Löschen oder bei Ladefehlern wird automatisch der originale **Observatory Companion** wiederhergestellt.
3. **Open-Source-Links steuern**: Unter **Site-Infos &amp; Portal-Texte** kann die Repository-URL hinterlegt und erst nach Umstellung auf Public aktiviert werden (standardmäßig deaktiviert).

</details>

<details>
<summary><strong>Monorepo-Struktur anzeigen</strong></summary>

```text
viikly-space/
├── apps/
│   ├── portal/                 # viikly.com (Cloudflare Pages — Klarhimmel-Portal)
│   ├── me/                     # me.viikly.com (Cloudflare Pages — Persönlicher Bereich & Control)
│   └── server/                 # Hono Cloudflare Worker API + schema.sql / seed.sql / E2E
├── packages/
│   └── shared/                 # Geteilte TypeScript-Typen & Zod-Schemas
├── docs/
│   ├── i18n/                   # Mehrsprachige READMEs (en / de / ja)
│   ├── assets/readme/          # Gemeinsames Hero-Banner, Architekturdiagramm & Live-Screenshots
│   ├── DEPLOY-CLOUDFLARE.md    # Cloudflare-Deployment, DB-Migration & Mail-MX-Anleitung
│   ├── ROADMAP.md              # Phase 0–3 Entscheidungen, Benennungen & Zukunftsplanung
│   └── CHANGELOG.md            # Versionshistorie
├── archive/ecs-docker/         # Archivierte Aliyun-ECS- & Docker-Compose-Konfigurationen
├── .github/                    # Workflows (ci.yml / deploy.yml), SECURITY.md & Issue-Vorlagen
└── AGENTS.md                   # Leitplanken für KI-Agenten & README-Synchronisationsregeln
```

</details>

---

## Dokumentation & Richtlinien

| Dokument | Beschreibung |
| :--- | :--- |
| **[docs/DEPLOY-CLOUDFLARE.md](../DEPLOY-CLOUDFLARE.md)** | Vollständige Anleitung für Pages + Workers + D1 + R2, Free-Tier-Grenzen &amp; Enterprise-Mail-MX |
| **[docs/ROADMAP.md](../ROADMAP.md)** | Phasenplan (`Phase 0–3` &amp; künftige Website-Internationalisierung) und Markenkonventionen |
| **[AGENTS.md](../../AGENTS.md)** | Verbindliche Entwicklungs-, Design-, Sicherheits- und Mehrsprachigkeits-Regeln |
| **[.github/CONTRIBUTING.md](../../.github/CONTRIBUTING.md)** | Branch-Naming, Commit-Stil, visuelle Leitlinien &amp; PR-Abnahmeliste |
| **[.github/SECURITY.md](../../.github/SECURITY.md)** | Sicherheitskonzept (Zero Trust, WAF-Grenzen, Defense in Depth) &amp; Schwachstellenmeldung |
| **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)** | Lizenzabgrenzung für Code, SVGs, KI-Grafiken, lokale Schriften &amp; Drittinhalte |
| **[docs/CHANGELOG.md](../CHANGELOG.md)** | Änderungsprotokoll für `v3.0.0`, `v2.x` und `v1.0.0` |
| **[archive/ecs-docker/](../../archive/ecs-docker/README.md)** | Historisches Archiv der früheren Aliyun-ECS- (`systemd` + Nginx + `node:sqlite`) &amp; Docker-Konfiguration |

---

## Danksagung

Diese kleine Website wurde von einer Person und ein paar unermüdlichen Begleitern gebaut. Herzlichen Dank an:

| Bereich | Dank an | Beitrag |
| :--- | :--- | :--- |
| KI-Bilder | **Gemini Nano Banana 3** | Himmels- und Wasserspiegel-Illustrationen, Shinkansen-Grafiken, Figurenergänzung &amp; Asset-Retusche |
| KI-Programmierung | **Claude Opus 5.5** · **Gemini 4 Neon** | Architektur, Frontend- &amp; Backend-Umsetzung, Code-Review, Tests und unzählige Refactorings |
| Hosting &amp; Edge | **[Cloudflare](https://www.cloudflare.com/)** | Pages / Workers / D1 / R2 im Free Tier – beide Websites und die API laufen ohne eigene Server am globalen Edge |
| Frontend | [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Framer Motion](https://motion.dev/) · [Lucide](https://lucide.dev/) | UI, Build, Styling, Animationen &amp; Icons |
| Backend &amp; Verträge | [Hono](https://hono.dev/) · [Zod](https://zod.dev/) · [Wrangler](https://developers.cloudflare.com/workers/wrangler/) | Edge-API-Routing, gemeinsame Schema-Validierung &amp; lokale/entfernte Deployment-Werkzeuge |
| Tests &amp; Typen | [Playwright](https://playwright.dev/) · [TypeScript](https://www.typescriptlang.org/) | E2E- &amp; visuelle Regressionstests, durchgängige Typsicherheit |
| Offene Daten | [Open-Meteo](https://open-meteo.com/) | Offene Wetterdaten-API ohne API-Schlüssel |
| Schriften | `Noto Sans SC` / `Noto Serif SC` · `Plus Jakarta Sans` · `JetBrains Mono` · [Fontsource](https://fontsource.org/) | CJK- &amp; Latein-Schriften (`SIL OFL 1.1`) und deren lokale Auslieferung |

Und danke an alle Open-Source-Maintainer: Jede Zeile dieser Website steht auf euren Schultern.

---

## Lizenz

Der in diesem Repository enthaltene Original-Quellcode sowie eigene Projekt-SVGs stehen unter der **[MIT-Lizenz](../../LICENSE)**.

> **Hinweis zu Drittinhalten &amp; Medien**: Details zur Lizenzabgrenzung stehen in **[ASSETS-LICENSE.md](../../ASSETS-LICENSE.md)**. Die MIT-Lizenz gilt **ausschließlich für Original-Quellcode und Projekt-SVGs**; das Repository enthält keine Drittanbieter-Charakter-Artworks (selbst über R2 hochgeladene Grafiken liegen in der Verantwortung des Betreibers). KI-generierte Landschaftsgrafiken (Google Gemini) sowie lokal eingebettete Schriften (`Noto Sans SC`, `Noto Serif SC`, `Plus Jakarta Sans`, `JetBrains Mono` unter `SIL OFL 1.1`) unterliegen ihren jeweiligen Bedingungen.

---

<p align="center">
  <strong>Designed &amp; built by Viikly.</strong><br />
  <sub>Clear skies, mirror water, and quiet builds at the edge.</sub><br /><br />
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a><br />
  <sub>Copyright © 2026 Viikly</sub>
</p>
