# AGENTS.md — AI 编程代理接手指南

欢迎接手 `viikly-space`（`viikly.com` & `me.viikly.com`）。在修改任何代码前，请先完整阅读本文件与 `CONTRIBUTING.md`。

---

## 1. 项目概览

- **仓库地址**：`https://github.com/Viikly/viikly-space.git`
- **架构**：`pnpm` Monorepo（`packages/shared` + `apps/portal` + `apps/me` + `apps/server`）
- **运行目标**：阿里云 2核2G / 40GB ECS（Ubuntu/Debian + Nginx 泛域名反代 + `systemd` 单进程 Node 24 + `node:sqlite`）。

## 2. 不可违背的核心护栏（Guardrails）

1. **视觉与主题红线**：
   - `apps/portal`（`viikly.com`）：新海诚式晴空水镜 + 磨砂玻璃棱镜。**禁止暗黑背景、紫粉霓虹、星空、Three.js**。
   - `apps/me`（`me.viikly.com`）：《蔚蓝档案》/《终末地》风格白昼机能风 FUI（`#F2F5F9` 点阵底图、`#FFFFFF` 切角面板、`#0EA5E9` 晴空青强调色）。**禁止暗黑/故障风**。
2. **中国大陆个人 ICP 备案与隐私合规红线**：
   - `apps/portal` 和 `apps/me` 的公开页面（`HomePage.tsx`）**严禁**出现登录按钮、后台入口、评论区、留言板或任何交互式提交表单。
   - `apps/me/src/pages/ManagePortal.tsx` 必须通过 `React.lazy()` 在 `App.tsx` 中延迟加载，不得打入公开主 JS 包。
   - 双站底部必须完整保留 `ComplianceFooter`（ICP 备案号 + 公安联网备案号占位开关）。
3. **无境外阻塞依赖**：
   - 禁止引入 `fonts.googleapis.com` 等境外 CDN 资源。

## 3. 已知工程细节与避坑指南

- **`node:sqlite` 与 `tsup` 打包陷阱**：
  - 本项目服务端使用 Node.js 内置 `node:sqlite`（避免 `better-sqlite3` 的跨平台 C++ 编译开销）。
  - `esbuild`/`tsup` 默认会剥离 `node:` 前缀，而 Node 仅允许通过 `node:sqlite` 导入该模块。因此 `apps/server/src/db/database.ts` **必须保留** `createRequire(import.meta.url)('node:sqlite')` 的写法，切勿改回顶层静态 `import ... from 'node:sqlite'`。
- **Windows 本地 `corepack pnpm`**：
  - 若宿主机未全局安装 `pnpm`，在 PowerShell 中请使用 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT="0"; corepack pnpm ...`。
  - 根 `package.json` 的 `build`/`typecheck` 脚本在无全局 `pnpm` 时直接分包运行更稳妥：
    ```bash
    corepack pnpm --filter @viikly/shared build
    corepack pnpm -r typecheck
    corepack pnpm --filter @viikly/server build
    corepack pnpm --filter @viikly/portal build
    corepack pnpm --filter @viikly/me build
    ```
- **WebGL 与 Canvas 性能**：
  - `SkyWaterCanvas.tsx` 和 `InteractiveGridCanvas.tsx` 必须保持 `DPR <= 1.5`、监听 `document.hidden` 暂停帧循环、尊重 `prefers-reduced-motion`。
- **数据模型修改流程**：
  - 修改任何接口字段前，先更新 `packages/shared/src/index.ts` 中的 Zod Schema 与 TypeScript 类型，再同步调整 `apps/server`、`apps/portal` 和 `apps/me`。

## 4. 交付前必检命令

在提交或回复用户前，务必确认以下命令全部通过（退出码 `0`）：
1. `corepack pnpm --filter @viikly/shared build`
2. `corepack pnpm -r typecheck`
3. `corepack pnpm --filter @viikly/server build`、`@viikly/portal build`、`@viikly/me build`
4. 检查 `apps/me/dist/assets/` 中 `ManagePortal-*.js` 为独立 chunk，且主 `index-*.js` 不含 `STEALTH CONSOLE` 字样。
5. 若修改后端路由或数据库逻辑，使用临时 `DATA_DIR` 启动 `apps/server/dist/index.js` 验证 `/api/health`、公开接口、401 鉴权拦截及 `/api/admin/backup`。
