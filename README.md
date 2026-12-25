<p align="center">
  <a href="./README.md"><strong>简体中文</strong></a> &nbsp;|&nbsp;
  <a href="./docs/i18n/README.en.md">English</a> &nbsp;|&nbsp;
  <a href="./docs/i18n/README.de.md">Deutsch</a> &nbsp;|&nbsp;
  <a href="./docs/i18n/README.ja.md">日本語</a>
</p>

<p align="center">
  <img src="./docs/assets/readme/hero-banner.svg" alt="Viikly Space — Clear-Sky Observatory & Daylight FUI Personal Matrix" width="100%" />
</p>

<h1 align="center">Viikly Space</h1>

<p align="center">
  <strong>晴空水镜之下，把代码、日常与灵感收进一座白昼观测站。</strong><br />
  双 <strong>Cloudflare Pages</strong> 前端（<a href="https://viikly.com"><code>viikly.com</code></a> &amp; <a href="https://me.viikly.com"><code>me.viikly.com</code></a>）× 单 <strong>Hono Edge Worker</strong> × <strong>D1</strong> × <strong>R2</strong> 全球边缘全栈个人空间。
</p>

<p align="center">
  <a href="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml"><img src="https://github.com/Viikly/viikly-space/actions/workflows/ci.yml/badge.svg" alt="CI Quality & Security Gate" /></a>
  <a href="https://github.com/Viikly/viikly-space/releases/tag/v3.0.0"><img src="https://img.shields.io/badge/Release-v3.0.0-0EA5E9?style=flat-square&logo=github" alt="Release v3.0.0" /></a>
  <img src="https://img.shields.io/badge/Cloudflare-Edge%20Stack-F38020?style=flat-square&logo=cloudflare&logoColor=white" alt="Cloudflare Edge Stack" />
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a> &nbsp;·&nbsp;
  <a href="#%E5%AE%9E%E6%99%AF%E5%B1%95%E7%A4%BA">实景预览</a> &nbsp;·&nbsp;
  <a href="#%E8%BE%B9%E7%BC%98%E5%85%A8%E6%A0%88%E6%9E%B6%E6%9E%84">技术架构</a> &nbsp;·&nbsp;
  <a href="./docs/ROADMAP.md">演进路线</a>
</p>

---

## 实景展示

`Viikly Space` 以「晴空、光影与秩序」作为统一的视觉起点：主门户是一片随天光流动的晴空水镜，个人主页则是以日系铁路为主题的「晴空线 · Seikū Line」白昼机能风站点。下图中 `viikly.com` 为 **`v2.0.0` 正式线上实拍**，`me.viikly.com` 展示的则是**开源默认态自带的 Observatory Companion 晴空棱镜向导**；个人生产站点中的定制角色立绘通过私有 R2 与后台独立托管，不随开源代码库打包分发：

### 双站桌面端总览（Desktop `1440×900`）

<table>
  <tr>
    <td width="50%" align="center">
      <a href="https://viikly.com"><img src="./docs/assets/readme/portal-clear.png" alt="Viikly Space 晴空模式主页实景" width="100%" /></a><br />
      <strong><code>viikly.com</code> — Viikly Space 晴空水镜门户</strong><br />
      <sub>自定义 WebGL 片元着色器渲染晴空、云影倒映、Kelvin 船行尾波与实时子域名探针</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com"><img src="./docs/assets/readme/me-hero.png" alt="Viikly // Me 晴空线站台大厅（默认晴空棱镜向导）" width="100%" /></a><br />
      <strong><code>me.viikly.com</code> — Viikly // Me 晴空线 · Seikū Line</strong><br />
      <sub>四张手绘天空插画 × WebGL 天光调色与丁达尔光束 × 高架上驶过的插画新干线 × 默认 Observatory Companion 棱镜向导与车内广播栏</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/assets/readme/portal-sunset-shutter.png" alt="Viikly Space 黄昏天光与双层平推开窗卡片交互" width="100%" /><br />
      <strong>黄昏天光 × 双层静止平推开窗交互</strong><br />
      <sub>切换暮霞天光后，卡片概览表层向左滑出，原地展开延迟监测、摘要与技术标签</sub>
    </td>
    <td width="50%" align="center">
      <a href="https://me.viikly.com/works"><img src="./docs/assets/readme/me-works.png" alt="造物站：新干线涂装的作品车厢编组" width="100%" /></a><br />
      <strong>造物站 — 作品车厢编组</strong><br />
      <sub>每个作品是一节新干线涂装车厢，换站时列车带着雾帘穿过画面揭开下一站</sub>
    </td>
  </tr>
</table>

### 移动端自适应体验（Mobile `390×844`）

<p align="center">
  <a href="https://viikly.com"><img src="./docs/assets/readme/portal-mobile.png" alt="viikly.com 移动端晴空门户" width="240" /></a>
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <a href="https://me.viikly.com"><img src="./docs/assets/readme/me-mobile.png" alt="me.viikly.com 移动端个人档案" width="240" /></a>
  <br /><br />
  <sub><strong><code>viikly.com</code> Mobile</strong>（紧凑天光胶囊与航线卡片） &nbsp;·&nbsp; <strong><code>me.viikly.com</code> Mobile</strong>（看板娘与车内广播置顶的响应式站台）</sub>
</p>

---

## 视觉语言与品牌矩阵

| 模块 / 域 | 定稿品牌命名 | 阶段状态 | 定位与视觉规范 |
| :--- | :--- | :---: | :--- |
| **主站门户** | **Viikly Space** (`viikly.com`) | `v3.0.0 已上线` | 新海诚式晴空水镜与光学棱镜观测站，坚持高明度白昼视觉 |
| **个人主页** | **Viikly // Me** (`me.viikly.com`) | `v3.0.0 已上线` | 日系铁路主题白昼机能风「晴空线」（`#F2F5F9` 底图 × `#FFFFFF` 切角面板 × `#0EA5E9` 晴空青） |
| **管理后台** | **Viikly // Control** (`/manage-portal`) | `v3.0.0 已上线` | `React.lazy()` 独立分包并受 Zero Trust Access 保护，公开包零暴露 |
| **技术与生活手记** | **观测手记 // FIELD NOTES** | `v3.0.0 已上线` · `v3.1 升级` | 专栏阅读、R2 传图、阅读数/点赞、生长阶段与 `[[双链]]` 反链已上线；v3.1 补独立路由与边缘 SEO |
| **实时切片 & 热力图** | **此刻状态 // NOW** | `v3.0.0 已上线` | NOW 跑马灯 + 每 6 小时 GitHub GraphQL D1 快照蓝点阵热力图 |
| **AI 站点向导** | **晴空向导 // YUI GUIDE** | `v3.2 规划中` | 后端（公开数据上下文 + Workers AI + D1 全局日配额）已就绪、默认关闭；前端对话随 v3.2 上线 |
| **访客互动与友链** | **晴空留言 // GUESTBOOK** & **星轨友链 // ORBITAL LINKS** | `v3.0.0 已上线` | 先审后发 + Turnstile 人机校验 + 后台审核、访客可在留言下接着回复、手动管理友链与业务统计 |

---

## 核心特性（v3.0.0）

<table>
  <tr>
    <td width="50%" valign="top">
      <h4>晴空水镜门户 · <code>apps/portal</code></h4>
      <ul>
        <li><strong>自研 WebGL 片元着色器</strong>：地平线分层锐化、透视水波倒影、Kelvin 船行尾波 SDF + FBM 泡沫与 4-point 星芒。</li>
        <li><strong>三时段天光与双时区时钟</strong>：晴空 / 黄昏 / 清晨即时切换（<code>DPR ≤ 1.5</code>，切后台自动暂停渲染）。</li>
        <li><strong>纯 Web Audio 合成音景</strong>：实时程序合成湖畔微风与三首钢琴环境音，零外部音频资源请求。</li>
        <li><strong>静止双层开窗棱镜卡片</strong>：原地平滑推开详情与子域名实时探针结果，配合 <code>Ctrl/Cmd+K</code> Spotlight 全局直达。</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h4>机能风个人空间 · <code>apps/me</code></h4>
      <ul>
        <li><strong>晴空线 · Seikū Line（v3.0）</strong>：四张手绘天空插画随本地时刻交叉切换，WebGL 着色器负责调色、丁达尔光束、星空与流星，只随鼠标轻微视差；高架上定时驶过插画新干线；鼠标移动与点击时溅出细小光片；换站有列车雾帘转场；造物（车厢编组）、手记（发车标）、星盘（能力路线图）、留言（駅ノート留言簿）、终点（沿线大事记）五站。</li>
        <li><strong>沿线实况</strong>：NOW 跑马灯、GitHub 蓝点阵热力图、翻牌发车标、实况天气胶囊与情境台词；留言站先审后发并经 Turnstile 校验；手记支持阅读数、点赞、生长阶段与 <code>[[双链]]</code> 反向链接；站内竖向导览条随滚动高亮。</li>
        <li><strong>可定制看板娘模块（Mascot &amp; Guide）</strong>：默认呈现原创白昼机能风 <strong>Observatory Companion</strong> 晴空棱镜向导，支持在后台开关模块、上传/替换/删除 R2 自定义立绘、设置名称与互动台词，并在加载失败时自动优雅回退至默认向导，预留 Phase 2 智能向导扩展能力。</li>
        <li><strong>Markdown 传图与阅读</strong>：支持从剪贴板粘贴或拖拽图片直接上传至 Cloudflare R2（可选浏览端轻量化 WebP 预处理）。</li>
        <li><strong>自托管排印字体</strong>：内置 <code>Noto Sans SC</code>、<code>Noto Serif SC</code>、<code>Plus Jakarta Sans</code> 与 <code>JetBrains Mono</code>，无境外字体 CDN 阻塞。</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <h4>Cloudflare 边缘 API 与纵深防御 · <code>apps/server</code> + <code>packages/shared</code></h4>
      <ul>
        <li><strong>统一 Hono 边缘内核</strong>：单 Worker 同时服务 <code>viikly.com/api/*</code> 与 <code>me.viikly.com/api/*</code>，生产环境关闭默认 <code>workers.dev</code> 与预览 URL。</li>
        <li><strong>D1 事务与 R2 一致性</strong>：具备幂等初始化、<code>db.batch()</code> 原子 JSON 备份/恢复、R2 二进制魔数校验与 D1 写入失败自动回滚删 R2 的一致性对账。</li>
        <li><strong>分层管理隔离与防刷</strong>：生产环境下 Zone WAF 在边缘拦截主域名管理路径探测（返回 <code>403</code>），Worker 应用层对主域名管理与上传接口兜底返回 <code>404</code>；结合 Zero Trust Access、Host-only HMAC 会话、严格同源 CSRF 与只读白名单探针实现纵深防御（细则见 <a href="./.github/SECURITY.md">安全策略</a>）。</li>
      </ul>
    </td>
  </tr>
</table>

---

## 边缘全栈架构

> 从单机 ECS + SQLite 完整演进至 **Cloudflare 免费套餐边缘全栈**（React 19 + WebGL + Hono + D1 + R2）：全球边缘低延迟直连、零宿主机运维开销，并与阿里云企业邮箱 DNS 记录（`MX / SPF / DKIM / DMARC` 灰云直连）零中断共存。

<p align="center">
  <img src="./docs/assets/readme/architecture.svg" alt="Viikly Space v2.0.0 Cloudflare 边缘全栈架构图" width="100%" />
</p>

- **严格域名收口**：生产前端与后端代码均不硬编码默认平台域名（`*.pages.dev` / `*.workers.dev` / `*.r2.dev`），静态图床统一收口至自定义域名 `assets.viikly.com`（具体缓存规则、免费额度与预算护栏见 [docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md)）。
- **可追溯容灾路径**：支持后台 `Viikly // Control` 一键导出 JSON 快照与原子恢复、命令行 `wrangler d1 export`、D1 原生 7 天 Time Travel，以及 `rclone` 双向同步 R2 图片资产。

---

## 演进路线（已上线 vs 规划中）

> 本仓库严格区分 **当前 `v3.0.0` 已投产能力** 与 **Phase 1–3 及远期规划**，按阶段独立分支推进与验收，完整技术边界见 [docs/ROADMAP.md](./docs/ROADMAP.md)。

<table>
  <thead>
    <tr>
      <th align="left" width="160">阶段</th>
      <th align="center" width="110">状态</th>
      <th align="left" width="742">核心范围与边界</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Phase 0 (<code>v2.0.0</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>Cloudflare 全家桶迁移上线、双站视觉/交互固化、零默认域名与 Zero Trust 隔离、D1/R2 备份基线与 Release 发布</td>
    </tr>
    <tr>
      <td><strong><code>v3.0.0</code> 晴空线</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/LIVE-10B981?style=flat-square" alt="LIVE" /></td>
      <td>晴空线视觉重建（手绘天空 + WebGL 着色器、新干线高架、列车雾帘转场、留言站 VK04 在内的六站），并提前上线 v3.1–v3.3 的后端与首批前端：NOW、热力图、发车标、实况天气、情境台词、留言、友链、手记互动与后台统计</td>
    </tr>
    <tr>
      <td><strong>Phase 1 (<code>v3.1</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>已上线：手记阅读数/点赞与 RSS/Sitemap、<code>此刻状态 // NOW</code> 与 GitHub 热力图、翻牌发车标、CI 视觉回归。待做：<code>/notes/:slug</code> 独立路由与边缘 <code>HTMLRewriter</code> SEO、目录、手记车票分享卡、驿站印章、换乘转场、Cloudflare Web Analytics</td>
    </tr>
    <tr>
      <td><strong>Phase 2 (<code>v3.2</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>已上线：通用 Turnstile、实况天气、情境台词、音景（随天空时段交叉淡化的背景音乐、雨声与风声、列车驶过音效，音频由后台上传）；<code>晴空向导 // YUI GUIDE</code> 后端就绪（默认关闭）。待做：向导前端对话、写真模式</td>
    </tr>
    <tr>
      <td><strong>Phase 3 (<code>v3.3</code>)</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/IN%20PROGRESS-F59E0B?style=flat-square" alt="IN PROGRESS" /></td>
      <td>已上线：<code>晴空留言 // GUESTBOOK</code>、<code>星轨友链 // ORBITAL LINKS</code>、<code>Viikly // Control</code> 业务统计，以及知识线网与晴空環状線后端。待做：<code>/notes/map</code> 线网图、环线前台入口、季节限定事件</td>
    </tr>
    <tr>
      <td><strong>Future（远期）</strong></td>
      <td align="center"><img src="https://img.shields.io/badge/BACKLOG-64748B?style=flat-square" alt="BACKLOG" /></td>
      <td><strong>全站四语言国际化（简体中文 / English / Deutsch / 日本語）</strong>（不改变 Phase 1–3 顺序）与子域名矩阵扩展（<code>aster.viikly.com</code>、<code>kit.viikly.com</code>）</td>
    </tr>
  </tbody>
</table>

---

## 本地开发与验证

> 环境要求：**Node.js `>= 22.13.0`**（推荐 `24 LTS`）与 **`pnpm 10+`**（Windows 环境可先设 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT="0"` 后使用 `corepack pnpm`）。

```bash
# 1. 准备本地密钥（勿提交至 Git）
cp apps/server/.dev.vars.example apps/server/.dev.vars

# 2. 安装依赖、编译共享契约并生成 Wrangler 绑定类型
pnpm install
pnpm --filter @viikly/shared build
pnpm --filter @viikly/server run types

# 3. 初始化本地 Wrangler D1 数据库（幂等脚本，不覆盖已有数据）
pnpm --filter @viikly/server run db:init:local

# 4. 启动本地 Worker API (8787) 与双站 Vite 开发服务 (5173 / 5174)
pnpm dev

# 5. 提交前全套检查：类型检查 + 三端构建 + 安全回归 + 真实 Wrangler 本地 E2E
pnpm -r typecheck && pnpm build
pnpm --filter @viikly/server run test:security
pnpm --filter @viikly/server run test:e2e
```

<details>
<summary><strong>自托管与看板娘自定义配置指南</strong></summary>

1. **域名与 Wrangler 配置替换**：Fork 本仓库后，将 [apps/server/wrangler.jsonc](./apps/server/wrangler.jsonc) 中的 `database_id`、自定义路由（`routes`）以及 `R2_PUBLIC_BASE_URL`、`CORS_ORIGINS`、`ADMIN_ALLOWED_HOSTS` 替换为你的自有域名（详见 [docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md)）。
2. **自定义看板娘立绘与文案**：部署后登录个人站隐藏控制台 `/manage-portal` → **个人档案 &amp; 实时状态**，即可直接开关看板娘模块、修改角标名称与气泡台词，或上传自定义立绘至你的 R2 图床；删除立绘或加载失败时会自动恢复默认 **Observatory Companion** 晴空棱镜向导。
3. **开源仓库入口开关**：在控制台 **站点信息 &amp; 主站文案** 中可设置仓库地址并按需开启 **「展示 GitHub 开源仓库入口」**（默认关闭，推荐确认仓库公开后再开启）。

</details>

<details>
<summary><strong>展开 Monorepo 目录结构总览</strong></summary>

```text
viikly-space/
├── apps/
│   ├── portal/                 # viikly.com (Cloudflare Pages：晴空水镜门户)
│   ├── me/                     # me.viikly.com (Cloudflare Pages：个人主页 & 懒加载管理台)
│   └── server/                 # Hono Cloudflare Worker API + schema.sql / seed.sql / E2E
├── packages/
│   └── shared/                 # 前后端共享 TypeScript 类型与 Zod 校验契约
├── docs/
│   ├── i18n/                   # README 多语言版本 (en / de / ja)
│   ├── assets/readme/          # README 共用视觉资产（Banner、架构图与实景截图）
│   ├── DEPLOY-CLOUDFLARE.md    # Cloudflare 部署、迁库与企业邮箱保留指南
│   ├── ROADMAP.md              # Phase 0–3 与远期规划定稿路线图
│   └── CHANGELOG.md            # 版本变更日志
├── archive/ecs-docker/         # 原阿里云 2C2G ECS 与 Docker Compose 方案历史归档
├── .github/                    # CI/CD 工作流 (ci.yml / deploy.yml)、安全策略与协作模板
└── AGENTS.md                   # AI 编程代理接手规范与工程红线
```

</details>

---

## 工程文档与治理

| 文档 | 说明 |
| :--- | :--- |
| **[docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md)** | Cloudflare Pages + Workers + D1 + R2 部署、免费额度、迁库与阿里云企业邮箱留存手册 |
| **[docs/ROADMAP.md](./docs/ROADMAP.md)** | Phase 0–3 分期技术决策、定稿命名表与远期四语言规划 |
| **[AGENTS.md](./AGENTS.md)** | AI 编程代理护栏、视觉/安全红线、D1/R2 细节与交付前必检命令 |
| **[.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md)** | 分支、Commit 规范、设计红线与 PR 验收检查清单 |
| **[.github/SECURITY.md](./.github/SECURITY.md)** | 漏洞披露通道、Zero Trust 隔离、WAF 边界与纵深防御摘要 |
| **[ASSETS-LICENSE.md](./ASSETS-LICENSE.md)** | 原创代码、SVG、AI 插画、自托管字体与第三方素材的授权边界总览 |
| **[docs/CHANGELOG.md](./docs/CHANGELOG.md)** | `v3.0.0`、`v2.x` 与 `v1.0.0` 完整变更记录 |
| **[archive/ecs-docker/](./archive/ecs-docker/README.md)** | 原单机 ECS (`systemd` + Nginx + `node:sqlite`) 与 Docker 历史配置归档 |

---

## 致谢

这个小站由一个人和几位不知疲倦的伙伴一起搭起来，谨此致谢：

| 方向 | 致谢对象 | 贡献 |
| :--- | :--- | :--- |
| AI 绘图 | **Gemini Nano Banana 3** | 晴空水镜天空插画、新干线列车插画、角色补全与素材修补 |
| AI 编程 | **Claude Opus 5.5** · **Gemini 4 Neon** | 架构设计、前后端实现、代码审查、测试与一次又一次的重构 |
| 托管与边缘 | **[Cloudflare](https://www.cloudflare.com/)** | Pages / Workers / D1 / R2 免费层，让双站与 API 无需自管服务器即可运行在全球边缘 |
| 前端 | [React](https://react.dev/) · [Vite](https://vite.dev/) · [Tailwind CSS](https://tailwindcss.com/) · [Framer Motion](https://motion.dev/) · [Lucide](https://lucide.dev/) | 界面、构建、样式、动效与图标 |
| 后端与契约 | [Hono](https://hono.dev/) · [Zod](https://zod.dev/) · [Wrangler](https://developers.cloudflare.com/workers/wrangler/) | 边缘 API 路由、前后端共享数据校验与本地/远端部署工具链 |
| 测试与类型 | [Playwright](https://playwright.dev/) · [TypeScript](https://www.typescriptlang.org/) | E2E 与视觉回归测试、全仓类型安全 |
| 开放数据 | [Open-Meteo](https://open-meteo.com/) | 免密钥的开放天气数据接口 |
| 字体 | `Noto Sans SC` / `Noto Serif SC` · `Plus Jakarta Sans` · `JetBrains Mono` · [Fontsource](https://fontsource.org/) | 中西文排版字体（`SIL OFL 1.1`）及其自托管分发 |

也感谢所有开源维护者——这个站点的每一行代码，都站在你们的肩膀上。

---

## 开源协议

本项目原创源代码及原创工程 SVG 依据 **[MIT License](./LICENSE)** 开源发布。

> **素材与第三方权利边界说明**：代码与各类视觉素材遵循分层授权边界（详见 **[ASSETS-LICENSE.md](./ASSETS-LICENSE.md)**）。MIT 协议**仅适用于本仓库原创源代码与原创项目 SVG**；仓库不含第三方动漫角色立绘，站长自行上传至 R2 的自定义图片由站长自行承担版权合规责任；AI 生成场景插画（Google Gemini）及内置自托管字体（`Noto Sans SC` / `Noto Serif SC` / `Plus Jakarta Sans` / `JetBrains Mono`，遵循 `SIL OFL 1.1`）均受各自条款与原许可约束。

---

<p align="center">
  <strong>Designed &amp; built by Viikly.</strong><br />
  <sub>Clear skies, mirror water, and quiet builds at the edge.</sub><br /><br />
  <a href="https://viikly.com">viikly.com</a> &nbsp;·&nbsp;
  <a href="https://me.viikly.com">me.viikly.com</a><br />
  <sub>Copyright © 2026 Viikly</sub>
</p>
