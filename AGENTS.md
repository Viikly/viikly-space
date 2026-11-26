# AGENTS.md — AI 编程代理接手指南

欢迎接手 `viikly-space`（`viikly.com` & `me.viikly.com`）。在修改任何代码前，请先完整阅读本文件、[.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md) 与 [.github/SECURITY.md](./.github/SECURITY.md)。

---

## 1. 项目概览

- **仓库地址**：`https://github.com/Viikly/viikly-space.git`
- **架构**：`pnpm` Monorepo（`packages/shared` + `apps/portal` + `apps/me` + `apps/server` + `deploy`）
- **核心模块**：
  - `apps/portal`：主站 `viikly.com`（`SkyWaterCanvas.tsx` WebGL 晴空水镜、三时段天光切换、Web Audio 湖畔音景、`PortalCard.tsx` 3D 折射棱镜、`SpotlightModal.tsx`）。
  - `apps/me`：个人主页 `me.viikly.com`（`AmbientSkyBackdrop.tsx`、`HeroIdentityCard.tsx` + Yui 对话气泡、`StudyNotesSection.tsx` Markdown 专栏、`SpotlightModal.tsx` 与懒加载 `ManagePortal.tsx` + `NotesEditor.tsx`）。
  - `apps/server`：`Hono` 统一 API、`node:sqlite` (WAL) 持久化、`services/probe.ts` 缓存式子域名探针、`sharp` WebP 转码与 `scripts/security-regression.mts` 安全回归套件。
  - `deploy` & `docs`：Nginx 站点配置、`systemd` 守护单元、`docs/DEPLOY.md` 与 `deploy/scripts/backup-ecs.sh` 热备份脚本。
- **运行目标**：阿里云 2核2G / 40GB ECS（Ubuntu/Debian + Nginx 泛域名反代 + `systemd` 单进程 Node 24 + `node:sqlite` WAL）。

## 2. 不可违背的核心护栏（Guardrails）

1. **视觉与主题红线**：
   - `apps/portal`（`viikly.com`）：新海诚式晴空水镜 + 磨砂玻璃棱镜。**禁止暗黑背景、紫粉霓虹、星空、Three.js**。
   - `apps/me`（`me.viikly.com`）：《蔚蓝档案》/《终末地》风格白昼机能风 FUI（`#F2F5F9` 点阵底图、`#FFFFFF` 切角面板、`#0EA5E9` 晴空青强调色）。**禁止暗黑/故障风**。
2. **中国大陆个人 ICP / 公安备案与隐私合规红线**：
   - `apps/portal` 和 `apps/me` 的公开页面（`HomePage.tsx`）**严禁**出现登录按钮、后台入口、评论区、留言板或任何交互式提交表单；公开文案避免使用「留言」「评论」等易引发审核误判的字样（状态气泡固定使用「此刻状态」）。
   - `apps/me/src/pages/ManagePortal.tsx` 必须通过 `React.lazy()` 在 `App.tsx` 中延迟加载，不得打入公开主 JS 包。
   - 双站底部必须完整保留 `ComplianceFooter`（ICP 备案号 + 公安联网备案号占位开关）。
   - V1.0 未部署的子域名（如 `aster` / `kit` / `notes`）保持占位卡片状态并禁止点击跳出，避免死链。
3. **无境外阻塞依赖**：
   - 禁止引入 `fonts.googleapis.com` 等境外 CDN 资源，字体统一使用自托管本地字体包。
4. **安全与隐私红线**：
   - 严禁在源码、文档、Commit、Issue 或 PR 中出现真实姓名、证件信息、服务器公网 IP、任何密钥/Token/AccessKey；
   - `apps/server/src/services/probe.ts` 必须保持 SSRF 防护（禁用重定向、封锁内网/回环/云元数据 IP、白名单校验）；
   - `apps/*/public/robots.txt` 禁止暴露 `/manage-portal` 等管理路径，仅保留 `Allow: /` 与 `Disallow: /api/`。

## 3. 已知工程细节与避坑指南

- **`node:sqlite` 与 `tsup` 打包陷阱**：
  - 本项目服务端使用 Node.js 内置 `node:sqlite`（避免 `better-sqlite3` 的跨平台 C++ 编译开销）。
  - `esbuild`/`tsup` 默认会剥离 `node:` 前缀，而 Node 仅允许通过 `node:sqlite` 导入该模块。因此 `apps/server/src/db/database.ts` **必须保留** `createRequire(import.meta.url)('node:sqlite')` 的写法，切勿改回顶层静态 `import ... from 'node:sqlite'`。
- **Windows 本地 `corepack pnpm`**：
  - 若宿主机未全局安装 `pnpm`，在 PowerShell 中请使用 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT="0"; corepack pnpm ...`。
  - 根 `package.json` 的 `build`/`typecheck` 脚本在无全局 `pnpm` 时直接分包运行更稳妥：
    ```powershell
    corepack pnpm --filter @viikly/shared build
    corepack pnpm -r typecheck
    corepack pnpm --filter @viikly/server build
    corepack pnpm --filter @viikly/portal build
    corepack pnpm --filter @viikly/me build
    ```
- **WebGL 与 Canvas 性能**：
  - `SkyWaterCanvas.tsx` 必须保持 `DPR <= 1.5`、监听 `document.hidden` 暂停帧循环、尊重 `prefers-reduced-motion`；`AmbientSkyBackdrop.tsx` 与纯 CSS 动效同样需遵循降低动态偏好。
- **数据模型修改流程**：
  - 修改任何接口字段前，先更新 `packages/shared/src/index.ts` 中的 Zod Schema 与 TypeScript 类型，再同步调整 `apps/server`、`apps/portal` 和 `apps/me`。
- **生产 ECS 运维避坑**：
  - Nginx 主站点需显式绑定宿主机主网卡 IP（避免与 `tailscale0` 占用 `443` 冲突），`ufw` 仅放行 `22` / `80` / `443`，严禁对公网暴露 `3100`。
  - 对 `/var/lib/viikly/viikly.db` 执行任何命令行维护前，必须先跑一次全量备份脚本，并以 `www-data` 用户身份执行写入，确保 `viikly.db` / `-wal` / `-shm` 属主一致。

## 4. 交付前必检命令

在提交或回复用户前，务必确认以下命令全部通过（退出码 `0`）：
1. `corepack pnpm --filter @viikly/shared build`
2. `corepack pnpm -r typecheck`
3. `corepack pnpm --filter @viikly/server build`、`@viikly/portal build`、`@viikly/me build`
4. 检查 `apps/me/dist/assets/` 中 `ManagePortal-*.js` 为独立 chunk，且主 `index-*.js` 不含 `STEALTH CONSOLE` 与 `近况留言` 字样。
5. `corepack pnpm --filter @viikly/server run test:security`（验证 SSRF 单测、`/api/health`、公开接口、401 鉴权拦截、非破坏性迁移、`robots.txt` 与 `/api/admin/backup`）。
6. 依赖改动时运行 `corepack pnpm audit --audit-level=high` 确认无高危/严重漏洞。
