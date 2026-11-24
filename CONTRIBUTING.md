# 项目规范与协作开发手册（`viikly-space`）

本手册面向所有协作者（人类开发者及 AI 编程代理），旨在确保 **`viikly.com`** 与 **`*.viikly.com`** 矩阵在长期迭代中保持 **白昼高明度视觉一致性**、**中国大陆个人 ICP 备案合规性** 以及 **阿里云 2核2G ECS 极致低内存运行**。

---

## 一、 仓库架构与模块边界

本仓库采用 **`pnpm workspace`** 组织的 TypeScript Monorepo：

| 路径 | 包名 | 职责与边界 |
| :--- | :--- | :--- |
| `packages/shared/` | `@viikly/shared` | 前后端共享类型与 **Zod 校验 Schema**。任何数据结构变更必须先更新此包并执行编译。 |
| `apps/portal/` | `@viikly/portal` | **主域名 `viikly.com`**：新海诚式晴空水镜 WebGL 着色器 + 3D 磨砂棱镜传送门 + 双备案底栏。**严禁出现任何后台或交互表单**。 |
| `apps/me/` | `@viikly/me` | **个人主页 `me.viikly.com`**：白昼机能风二次元 FUI（BA / 终末地风格）+ Bento 网格。隐藏后台 `ManagePortal` **必须保持路由级 `React.lazy()` 独立分包**。 |
| `apps/server/` | `@viikly/server` | **统一后端 (`Hono` + 原生 `node:sqlite`)**：单进程提供 `/api/public/*`、`/api/admin/*` 与 WebP 图片转码上传。 |
| `deploy/` | — | 生产环境 Nginx 配置、新子域名模板、`systemd` 守护脚本与 ECS 初始化脚本。 |

---

## 二、 本地开发环境与包管理约定

- **Node.js**：`>= 22.13.0`（推荐 `24 LTS`，原生内置 `node:sqlite`，无需 C++ 编译环境）。
- **包管理器**：`pnpm 10.x`。若 Windows 本机未将 `pnpm` 加入全局 `PATH`，请使用：
  ```powershell
  $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = "0"
  corepack pnpm install
  ```
- **常用命令**：
  - `pnpm --filter @viikly/shared build`：编译共享类型包（修改 `packages/shared` 后必跑）。
  - `pnpm -r typecheck`：全仓 TypeScript 严格检查（`noUnusedLocals` / `noUnusedParameters` 已开启）。
  - `pnpm --parallel --filter "@viikly/*" dev`：并行启动后端 (`3100`)、主站 (`5173`) 与个人主页 (`5174`)。
  - `pnpm --filter @viikly/server build` / `@viikly/portal build` / `@viikly/me build`：生产打包。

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

### 3. 性能、动效与国内访问规范
- **零外部阻塞字体**：**禁止**在 HTML/CSS 中引用 `fonts.googleapis.com` 等境外 CDN 字体，统一使用本机高性能中文无衬线 + 等宽字体栈。
- **Canvas / WebGL 约束**：DPR 上限锁定 `1.5`；必须监听 `document.hidden` 在切后台时暂停 `requestAnimationFrame`；必须兼容 `prefers-reduced-motion: reduce`。

---

## 四、 个人 ICP 备案合规与安全红线

> [!CAUTION]
> **任何 PR 触犯以下任意一条红线，直接驳回合并：**

1. **公开面零交互与零后台引用**：
   - `viikly.com`（`apps/portal`）与 `me.viikly.com` 公开主页（`HomePage.tsx`）**绝对不允许**出现登录按钮、注册入口、后台跳转链接、评论区、留言板或公开表单。
   - 构建后的 `apps/me/dist/assets/index-*.js` 主包中不得包含 `ManagePortal` 代码（必须维持 `React.lazy()` 独立分包）。
2. **双备案底栏不可缺失**：
   - 双站底部必须保留动态读取自 `compliance` 的 ICP 备案号链接（指向 `https://beian.miit.gov.cn/`）与公安备案开关位。
3. **主站实质内容**：
   - `viikly.com` 不得改为纯 HTTP 301/302 跳转至子域名，必须保留完整的中文欢迎语与站内导航卡片。
4. **管理端纵深防御**：
   - `/api/admin/*` 所有写接口必须走 `requireAdmin` 中间件校验 HMAC-SHA256 `HttpOnly` Cookie；
   - 文件上传必须做二进制魔数校验（PNG/JPEG/WebP/GIF）、大小限制（≤ 5MB）与路径穿越防护。

---

## 五、 阿里云 2核2G ECS 与新子域名接入规范

- **禁止在 ECS 上运行 `pnpm build`**：所有前端/后端编译必须在本地或 GitHub Actions（`ubuntu-latest`）完成，ECS 仅接收构建产物运行（服务端运行内存预算上限 `256MB`）。
- **新增子域名（如 `aster.viikly.com`）标准流程**：
  1. 复制 `deploy/nginx/subdomain.conf.example` 为 `/etc/nginx/conf.d/<slug>.conf`，复用 `/etc/nginx/ssl/viikly.com/` 泛域名证书。
  2. `sudo nginx -t && sudo systemctl reload nginx`。
  3. 登录 `https://me.viikly.com/manage-portal` 添加项目条目，按需勾选是否同步展示在 `viikly.com` 与 `me.viikly.com`。

---

## 六、 Git 分支、提交规范与 PR 验收标准

### 1. 分支命名规范
- `main`：受保护的生产发布分支，推送至 `main` 会触发 `.github/workflows/deploy.yml` 自动构建部署。
- 功能开发：`feat/<简短英文描述>`（例如 `feat/portal-water-mirror`）
- 缺陷修复：`fix/<简短英文描述>`（例如 `fix/sqlite-tsup-prefix`）
- 视觉/动效调优：`style/<简短英文描述>`
- 文档/运维：`docs/<描述>` 或 `chore/<描述>`

### 2. Commit Message 规范（Conventional Commits）
格式：`<type>(<scope>): <简洁描述>`

- `feat`：新功能 / 新模块
- `fix`：Bug 修复
- `style`：视觉样式、布局或动效调整（不改业务逻辑）
- `refactor`：代码结构重构
- `perf`：性能优化（内存、FPS、包体积）
- `chore`：依赖升级、CI/CD、Nginx/systemd 配置
- `docs`：文档、注释与开发手册

示例：
- `feat(portal): add 4-layer water mirror shader and 3d prism cards`
- `fix(server): load node:sqlite via createRequire for tsup bundle`
- `docs: add CONTRIBUTING and AI handoff guide`

### 3. PR 合并前强制验收清单（Acceptance Criteria）
发起 PR 或提交给维护者验收前，必须全部满足：
1. **类型与构建全绿**：
   - `packages/shared` 编译通过；
   - 全部 4 个工作区（`shared` / `server` / `portal` / `me`）`typecheck` 零报错；
   - `server`、`portal`、`me` 生产 `build` 成功。
2. **分包与隐私隔离校验**：
   - `apps/me/dist/assets/ManagePortal-*.js` 独立存在；
   - 公开页面无任何登录/后台入口或敏感硬编码密钥。
3. **接口与存储回归（如改动 `server` 或 `shared`）**：
   - `/api/health`、`GET /api/public/portal`、`GET /api/public/me` 返回结构符合 `@viikly/shared` 契约；
   - 未鉴权访问 `/api/admin/*` 返回 `401`；图片上传与 `/api/admin/backup` 正常。
4. **浏览器实机视觉验收（如改动前端）**：
   - 桌面端（`1280×800`）与移动端（`390×844`）均无横向溢出、文字遮挡或卡片换行错位；
   - 浏览器 Console 零报错、Network 无非预期 4xx/5xx 请求；
   - 严格符合白昼美学规范（无暗黑/霓虹污染）。
