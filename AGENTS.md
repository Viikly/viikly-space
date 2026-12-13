# AGENTS.md — AI 编程代理接手指南

欢迎接手 `viikly-space`（`viikly.com` & `me.viikly.com`）。在修改任何代码前，请先完整阅读本文件、[.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md) 与 [.github/SECURITY.md](./.github/SECURITY.md)。

---

## 1. 项目概览

- **仓库地址**：`https://github.com/Viikly/viikly-space.git`
- **架构**：`pnpm` Monorepo（`packages/shared` + `apps/portal` + `apps/me` + `apps/server` + `docs` + `archive/ecs-docker`）
- **运行目标**：**Cloudflare 边缘全栈（双 Pages + Hono Worker + D1 + R2）**：
  - `apps/portal`（Cloudflare Pages → `viikly.com`）：新海诚式晴空水镜 WebGL 着色器、三时段天光切换、Web Audio 湖畔音景、`PortalCard.tsx` 3D 折射棱镜与 `SpotlightModal.tsx`。
  - `apps/me`（Cloudflare Pages → `me.viikly.com`）：「晴空线 · Seikū Line」日系白昼机能风个人站（`components/sky/SkyStage.tsx` 四张天空插画 + WebGL 着色器的连续时刻天空、`BulletTrain.tsx` + `SkyViaduct.tsx` 插画新干线与高架、`StationTransition.tsx` 列车雾帘换站转场、`RouteBar.tsx` 路线图导航、`PlatformHero.tsx` 站台大厅 + 看板娘车内广播、`TrainFormation.tsx` 车厢编组、`DepartureBoard.tsx` 翻牌时刻表、`MetroMap.tsx` 能力路网、`LineHistory.tsx` 沿线轨迹与 `StationSignFooter.tsx` 站名牌页脚），以及懒加载 `ManagePortal.tsx` + `NotesEditor.tsx`（含 R2 粘贴/拖拽传图）。
  - `apps/server`（Cloudflare Workers → 挂载 `viikly.com/api/*` 与 `me.viikly.com/api/*`，另有 `me.viikly.com` 的 `/rss.xml`、`/sitemap.xml`、`/notes`、`/notes/*` 四条路由）：`Hono` 统一 API、Cloudflare **D1 (`env.DB`)** 持久化、**R2 (`env.BUCKET`)** 图床（自定义域名 `https://assets.viikly.com`）、边缘探针 `services/probe.ts`、安全回归与真实 Wrangler 本地 E2E 套件。
  - `archive/ecs-docker`：原阿里云 2C2G ECS (`systemd` + Nginx + `node:sqlite`) 与 Docker Compose 归档配置。

## 2. 不可违背的核心护栏（Guardrails）

1. **视觉与主题红线**：
   - `apps/portal`（`viikly.com`）：新海诚式晴空水镜 + 磨砂玻璃棱镜。**禁止暗黑背景、紫粉霓虹、星空、Three.js**。
   - `apps/me`（`me.viikly.com`）：《蔚蓝档案》/《终末地》风格白昼机能风 FUI（`#F2F5F9` 点阵底图、`#FFFFFF` 切角面板、`#0EA5E9` 晴空青强调色）。**禁止暗黑/故障风**。
2. **管理面隔离、域名收口与隐私安全**：
   - `apps/portal` 和 `apps/me` 的公开页面（`HomePage.tsx`）**严禁**出现管理员登录按钮或后台入口链接（若新增访客留言/评论等互动功能，必须同时在后端启用速率限制、Turnstile 人机校验与严格 XSS 防护）。
   - `apps/me/src/pages/ManagePortal.tsx` 必须通过 `React.lazy()` 在 `App.tsx` 中延迟加载，不得打入公开主 JS 包。
   - **零默认域名硬编码**：前后端代码中严禁出现 `*.pages.dev`、`*.workers.dev`、`*.r2.dev` 硬编码；图床统一走 `R2_PUBLIC_BASE_URL`（默认 `https://assets.viikly.com`），接口走同源 `/api/*`。
   - 尚未部署的子域名（如 `aster` / `kit` / `notes`）保持占位卡片状态并禁止点击跳出，避免死链。
3. **无境外字体 CDN 阻塞**：
   - 禁止引入 `fonts.googleapis.com` 等境外 CDN 字体，字体统一使用自托管本地字体包。
4. **认证、SSRF 与上传安全红线**：
   - 管理 Cookie 必须保持 **Host-only（不设置 `Domain=`）** + `HttpOnly` + `SameSite=Strict` + `Secure`（HTTPS），并仅允许 `me.viikly.com`（与本地开发 `localhost`/`127.0.0.1`）访问 `/api/admin/*` 与 `POST /api/upload`，主域名 `viikly.com` 访问管理路径统一返回 `404`。
   - `services/probe.ts` 必须保持 `*.viikly.com` 白名单、拒绝 `/api/*` 自递归、`X-Viikly-Probe` 防环、禁用自动重定向跟随。
   - 文件上传（`POST /api/upload` / `/api/admin/uploads`）必须在服务端校验 `1B–5MB` 与二进制魔数（PNG/JPEG/WebP/GIF），先写 R2 后写 D1 并带 D1 失败回滚删除 R2 的补偿机制；客户端 WebP 压缩仅作体验优化。
   - 手记分享车票（#35，`PUT /api/admin/notes/:id/ticket`）只收 `≤2MB`、`1200×630` 的 PNG（校验魔数与 IHDR 尺寸），固定写到 R2 `og/notes/<slug>.png`（覆盖写，不进媒体库），改 slug 或删手记时同步删除；图片由后台浏览器 Canvas 生成（`apps/me/src/lib/noteTicketCanvas.ts`），Worker 不渲染图片，只在 `/notes/:slug` 注入 `og:image`。
   - 音景音频上传（`POST /api/admin/uploads/audio`，#91）单独校验 `1B–15MB` 与音频魔数（MP3/Ogg/M4A/WAV），同样先写 R2 后写 D1；访客经同源 `/api/public/audio/uploads/...`（仅放行音频扩展名、支持 Range）播放。**仓库不提交任何音频文件**，音乐/环境音/列车录音/提示音（`cue-*`，#114）一律后台上传并登记署名与许可。
   - 严禁在源码、文档、Commit、Issue 或 PR 中出现真实姓名、证件信息、任何密钥/Token/`ADMIN_SECRET` 或私有环境配置。

## 3. Workers 与 D1/R2 工程细节

- **Wrangler 类型生成与部署细节**：修改 `apps/server/wrangler.jsonc` 中的绑定或环境变量后，务必执行 `corepack pnpm --filter @viikly/server run types` 重新生成 `worker-configuration.d.ts`；生产环境保持 `"workers_dev": false` 与 `"preview_urls": false`，仅开放 `viikly.com/api/*`、`me.viikly.com/api/*` 与 me 站的 `/rss.xml`、`/sitemap.xml`、`/notes`、`/notes/*`（#3：`routes/notePages.ts` 从同主机未被路由的 `/` 取 Pages SPA 壳，用 `HTMLRewriter` 注入文章级标题、描述、Canonical、Open Graph 与 JSON-LD，带 `X-Viikly-Shell` 防环头，不存在的手记返回 `404 + noindex`）；Wrangler 4.x 新建 Pages 项目若需经典模式需附带 `--force`。
- **D1 事务、查询限制与幂等性**：批量写入/全量恢复必须使用 `db.batch([...])`；Cloudflare D1 存在严格的 `SQLITE_MAX_COMPOUND_SELECT` 限制，因此 `apps/server/seed.sql` 必须采用 `_viikly_seed_lock` + 单行 `INSERT ... SELECT`（禁止多行 `UNION ALL`）并保持严格幂等，重复执行不得覆盖已有用户数据。
- **Pages 缓存策略**：`_headers` 中**仅对带内容哈希的 `/assets/*`** 使用 `public, max-age=31536000, immutable`；未带哈希的 `/images/*` 使用 `public, max-age=604800, stale-while-revalidate=86400`，HTML 路由保持 `no-cache`。
- **数据模型修改流程**：先更新 `packages/shared/src/index.ts` 中的 Zod Schema 与 TypeScript 类型并编译，再同步调整 `apps/server`、`apps/portal` 和 `apps/me`。

## 4. 交付前必检命令

在提交或回复用户前，务必确认以下命令全部通过（退出码 `0`）：
1. `corepack pnpm --filter @viikly/shared build`
2. `corepack pnpm --filter @viikly/server run types`
3. `corepack pnpm -r typecheck`
4. `corepack pnpm --filter @viikly/server build`（`wrangler deploy --dry-run`）、`@viikly/portal build`、`@viikly/me build`
5. 检查 `apps/me/dist/assets/` 中 `ManagePortal-*.js` 为独立 chunk，主 `index-*.js` 不含 `STEALTH CONSOLE`，且双站 `dist/` 均含 `_redirects` / `_headers` 且无 `*.pages.dev`/`*.workers.dev`/`*.r2.dev`。
6. `corepack pnpm --filter @viikly/server run test:security`
7. `corepack pnpm --filter @viikly/server run test:e2e`（真实 Wrangler 本地 D1 + R2 + Pages SPA 集成测试）

## 5. README 四语言同步维护约定

- **多语言文件组织**：
  - `README.md`（简体中文，默认首页）
  - `docs/i18n/README.en.md`（English）
  - `docs/i18n/README.de.md`（Deutsch）
  - `docs/i18n/README.ja.md`（日本語）
- **共用视觉资产**：Hero Banner（`hero-banner.svg`）、架构图（`architecture.svg`）与实景截图统一存放在 `docs/assets/readme/`，四个版本通过相对路径共用，禁止复制多份图片或将私密截图/管理页面截图入库。
- **顶部语言切换规范**：所有 README 顶部必须保留居中的四语言蓝色链接（`简体中文 | English | Deutsch | 日本語`），且保证任意两份语言文件间可互相正确跳转。
- **同步与真实性红线**：每当项目架构、上线功能、Phase 状态或定稿品牌命名发生变化时，必须同步更新上述 4 份 README；内容必须严格区分 **当前已上线功能（如 `v3.0.0`）** 与 **Phase 1–3 / Future 规划功能**，不得把尚未实现的功能写成已上线状态。

