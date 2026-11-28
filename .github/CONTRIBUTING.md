# 项目规范与协作开发手册（`viikly-space`）

本手册面向所有协作者（人类开发者及 AI 编程代理），旨在确保 **`viikly.com`** 与 **`me.viikly.com`** 在 Cloudflare 边缘架构下保持 **白昼高明度视觉一致性**、**严格纵深防御安全边界** 与 **免费额度内的轻量化运行**。

---

## 一、 仓库架构与模块边界

本仓库采用 **`pnpm workspace`** 组织的 TypeScript Monorepo：

| 路径 | 包名 | 职责与边界 |
| :--- | :--- | :--- |
| `packages/shared/` | `@viikly/shared` | 前后端共享类型与 **Zod 校验 Schema**（含学习手记、实时探针、Spotlight 契约、备份恢复与 URL 白名单校验）。任何数据结构变更必须先更新此包并执行编译。 |
| `apps/portal/` | `@viikly/portal` | **主域名 `viikly.com`（Cloudflare Pages）**：新海诚式晴空水镜 WebGL 着色器 + 三时段天光 + Web Audio 音景 + 3D 磨砂棱镜传送门 + Spotlight。含 `_redirects` 与 `_headers`，**严禁出现任何后台或交互表单**。 |
| `apps/me/` | `@viikly/me` | **个人主页 `me.viikly.com`（Cloudflare Pages）**：白昼机能风二次元 FUI（BA / 终末地风格）+ Bento 网格 + Markdown 学习手记专栏 + Spotlight。隐藏后台 `ManagePortal` **必须保持路由级 `React.lazy()` 独立分包**，支持 R2 粘贴/拖拽传图。 |
| `apps/server/` | `@viikly/server` | **统一边缘后端 (`Hono` + Cloudflare Workers + D1 + R2)**：单 Worker 挂载 `viikly.com/api/*` 与 `me.viikly.com/api/*`，提供公开只读接口、R2 图床上传、D1 原子恢复、安全回归与真实 Wrangler E2E 测试。 |
| `docs/` & `.github/` | — | [DEPLOY-CLOUDFLARE.md](../docs/DEPLOY-CLOUDFLARE.md)、[CHANGELOG.md](../docs/CHANGELOG.md)、[SECURITY.md](./SECURITY.md)、`workflows/ci.yml` & `deploy.yml`、Issue Forms 与 PR 模板。 |
| `archive/ecs-docker/` | — | 原阿里云 2C2G ECS (`systemd` + Nginx + `node:sqlite`) 与 Docker Compose 归档配置。 |

---

## 二、 本地开发环境与常用命令

- **Node.js**：`>= 22.13.0`（推荐 `24 LTS`）
- **包管理器**：`pnpm 10.x`（Windows 无全局 `pnpm` 时执行 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT = "0"; corepack pnpm ...`）
- **常用命令**：
  - `pnpm --filter @viikly/shared build`：编译共享类型包（修改 `packages/shared` 后必跑）。
  - `pnpm --filter @viikly/server run types`：根据 `wrangler.jsonc` 重新生成 `worker-configuration.d.ts`。
  - `pnpm --filter @viikly/server run db:init:local`：初始化本地 Wrangler D1 表结构与幂等种子数据。
  - `pnpm -r typecheck`：全仓 TypeScript 严格检查。
  - `pnpm build`：`server`（`wrangler deploy --dry-run`）、`portal`、`me` 生产打包。
  - `pnpm --filter @viikly/server run test:security` & `test:e2e`：安全回归与真实 Wrangler 本地集成测试。

---

## 三、 设计系统与视觉红线（不可违反）

### 1. 主域名 `viikly.com`（`apps/portal`）
- **美学定位**：新海诚式晴空水镜与光学棱镜观测站。
- **核心特征**：高明度晴空渐变、立体逆光云影、丁达尔日光、底部水镜倒影与点击涟漪、3D 磨砂玻璃棱镜卡片。
- **严禁引入**：暗黑赛博背景、紫粉霓虹发光、星空/星系粒子、以及重型 3D 库（如 `Three.js`）。

### 2. 个人主页 `me.viikly.com`（`apps/me`）
- **美学定位**：洁净白昼机能风二次元 FUI（《蔚蓝档案》Schale OS × 《明日方舟：终末地》浅色精密工业网格）。
- **色彩规范**：底色 `#F2F5F9`，面板 `#FFFFFF` + 45° 斜切角（`.fui-chamfer`）+ `1px` 精密边框，主强调色夏莱晴空青 `#0EA5E9`，状态灯点缀限定琥珀黄 `#F59E0B` 与翠绿 `#10B981`。
- **严禁引入**：暗黑模式、故障风（Glitch）、高饱和霓虹阴影。

### 3. 性能与资源加载规范
- **零外部阻塞字体**：**禁止**引用 `fonts.googleapis.com` 等境外 CDN 字体，统一使用自托管本地字体包。
- **精确边缘缓存**：仅对带内容哈希的 `/assets/*` 使用 `public, max-age=31536000, immutable`；普通文件名的 `/images/*` 使用 `public, max-age=604800, stale-while-revalidate=86400`，HTML 入口保持 `no-cache`。
- **Canvas / WebGL 约束**：DPR 上限锁定 `1.5`；监听 `document.hidden` 在切后台时暂停 `requestAnimationFrame`；兼容 `prefers-reduced-motion: reduce`。

---

## 四、 安全、域名收口与隐私红线

> [!CAUTION]
> **任何 PR 触犯以下任意一条红线，直接驳回合并：**

1. **管理面隔离与零默认域名硬编码**：
   - `viikly.com`（`apps/portal`）与 `me.viikly.com` 公开主页（`HomePage.tsx`）**不允许**出现管理员登录入口或后台跳转链接；若新增访客互动表单（如留言板/评论区），必须同时具备防刷限流、人机校验与防 XSS 措施。
   - 构建后的 `apps/me/dist/assets/index-*.js` 主包中不得包含 `ManagePortal` 代码（必须维持 `React.lazy()` 独立分包）。
   - 前后端代码中禁止硬编码 `*.pages.dev`、`*.workers.dev` 或 `*.r2.dev` 默认域名；接口统一走 `/api/*`，图床统一走 `R2_PUBLIC_BASE_URL`（默认 `https://assets.viikly.com`）。
   - V1.0 未部署的子域名保留占位卡片并禁用跳出，防止出现死链。
2. **认证、CSRF 与上传防伪（详见 [SECURITY.md](./SECURITY.md)）**：
   - 主域名 `viikly.com` 访问 `/api/admin/*` 与 `POST /api/upload` 必须由 Worker 直接返回 `404`。
   - 管理登录仅设置 `me.viikly.com` 同源 **Host-only Cookie**（禁止设置 `Domain=.viikly.com`），搭配 Web Crypto HMAC-SHA256 与严格 `Origin` / `Referer` CSRF 校验。
   - `POST /api/upload` 必须在服务端强制校验 `1B–5MB` 与二进制魔数（PNG/JPEG/WebP/GIF），先写 R2 后写 D1 并实现 D1 失败自动删 R2 的回滚补偿。
   - `services/probe.ts` 必须保持 `*.viikly.com` 白名单、拒绝 `/api/*` 自递归、`X-Viikly-Probe` 防环与 `redirect: 'manual'`。
   - `apps/*/public/robots.txt` 禁止出现 `/manage-portal` 或 `/api/admin` 等敏感路径。
3. **零敏感信息入库与入口收口**：
   - 严禁在任何代码、文档、`wrangler.jsonc`、Commit、Issue 或 PR 中出现真实姓名、证件号、私密配置、公网 IP、私有账号 ID 或任何密钥/`ADMIN_SECRET`。
   - 生产 Worker 必须保持 `"workers_dev": false` 与 `"preview_urls": false`，双 `*.pages.dev` 与 `me.viikly.com` 管理接口均受 Zero Trust Access 保护，防止绕过生产策略。

---

## 五、 Git 分支、提交规范与 PR 验收标准

- **分支命名**：`feat/<desc>`、`fix/<desc>`、`security/<desc>`、`migration/<desc>`、`docs/<desc>`、`chore/<desc>`。
- **Commit 规范**：`<type>(<scope>): <简洁描述>`（`feat` / `fix` / `style` / `security` / `refactor` / `perf` / `chore` / `docs`）。
- **PR 合并前强制验收清单**（与 [.github/workflows/ci.yml](./workflows/ci.yml) 对齐）：
  1. `shared` 编译 + `wrangler types` + 全仓 `typecheck` + `server/portal/me` `build` 全绿；
  2. `dist/` 包含 `_redirects` & `_headers`、`ManagePortal-*.js` 独立分包、零 `*.pages.dev`/`*.workers.dev`/`*.r2.dev`；
  3. `pnpm --filter @viikly/server run test:security` 与 `pnpm --filter @viikly/server run test:e2e` 全部通过。
