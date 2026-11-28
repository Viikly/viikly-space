# Viikly Space (`viikly-space`) — `viikly.com` & `me.viikly.com` Cloudflare 全栈矩阵

[![CI Quality Gate](https://github.com/Viikly/viikly-space/actions/workflows/ci.yml/badge.svg)](https://github.com/Viikly/viikly-space/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/License-MIT-0EA5E9?style=flat-square)
![Cloudflare Stack](https://img.shields.io/badge/Cloudflare-Pages%20%7C%20Workers%20%7C%20D1%20%7C%20R2-F38020?style=flat-square&logo=cloudflare&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white)
![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-Edge%20API-6366F1?style=flat-square)

> **架构设计**：双 **Cloudflare Pages** 前端（`viikly.com` + `me.viikly.com`）+ 单 **Cloudflare Worker (`Hono`)** 边缘后端 + **D1** 关系数据库 + **R2** 图床（`https://assets.viikly.com`），全球直连且全面适配免费额度。

- **AI 代理接手规范**：[AGENTS.md](./AGENTS.md)
- **协作与 PR 规范手册**：[.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md)
- **Cloudflare 部署与迁移手册**：[docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md)
- **分期演进路线图（Phase 0–3）**：[docs/ROADMAP.md](./docs/ROADMAP.md)
- **安全政策与纵深防御**：[.github/SECURITY.md](./.github/SECURITY.md)
- **版本变更记录**：[docs/CHANGELOG.md](./docs/CHANGELOG.md) · 开源协议：[MIT LICENSE](./LICENSE)
- **历史方案归档**：[archive/ecs-docker/](./archive/ecs-docker/README.md)

---

## 核心特性

### 1. Viikly Space 主站门户 `viikly.com`（`@viikly/portal` → Cloudflare Pages）
- **WebGL 晴空水镜着色器**：地平线分层微锐化、透视湖面波纹、Kelvin 船行尾波 SDF + 3-octave FBM 泡沫与晴空 / 黄昏 / 清晨三时段天光切换。
- **治愈系视听体验**：纯 Web Audio 合成湖畔微风与三首钢琴环境音胶囊、实时双时区悬浮时钟、3D 磨砂玻璃棱镜卡片折射交互。
- **SPA 边缘缓存**：`_redirects` 回退与分级 `_headers`（仅带哈希 `/assets/*` 启用 `immutable`，未带哈希 `/images/*` 使用 7 天 + SWR）。

### 2. Viikly // Me 个人主页 `me.viikly.com`（`@viikly/me` → Cloudflare Pages）
- **洁净白昼 FUI 美学**：`#F2F5F9` 精密点阵底图 × 45° 切角面板 × 三边出血式立绘 Hero 构图 × 可交互 Yui 看板娘 Galgame 对话气泡。
- **观测手记（Field Notes）& R2 传图体验**：Markdown 阅读抽屉支持代码高亮与 `#note-<slug>` 直达；后台 `NotesEditor` 支持 **粘贴 / 拖拽 / 工具栏上传图片至 R2** 并自动插入 `https://assets.viikly.com/uploads/...`。
- **同源隐身管理台 `Viikly // Control`（`/manage-portal`）**：`React.lazy()` 独立分包，同源请求 `/api/admin/*` 与 Host-only 会话 Cookie，支持 JSON 一键备份导出、原子事务恢复及 R2 一致性对账。

### 3. 边缘统一后端（`@viikly/server` → Cloudflare Workers + D1 + R2）
- **原生 D1 数据层**：全异步参数化读写与 `db.batch()` 原子恢复；附带 `schema.sql`、严格幂等 `seed.sql` 及旧 SQLite 数据导出工具 `scripts/export-sqlite-to-d1.mts`。
- **R2 图床与补偿一致性**：统一上传入口 `POST /api/upload` 校验二进制魔数与 5MB 上限，写入 R2 后落库 D1（D1 异常自动删除 R2 对象防孤儿）。
- **纵深防御与免费层成本控制**：主域名 `viikly.com/api/admin/*` 与 `viikly.com/api/upload` 返回 `404`；生产环境禁用 `workers.dev` 与预览 URL（`workers_dev: false`、`preview_urls: false`）；Web Crypto HMAC-SHA256 + Host-only Cookie + 严格同源 CSRF；配合 **Cloudflare Zero Trust Access** 锁定生产后台及全部 `*.pages.dev` 默认/预览域、Zone WAF + 10s 限流、忽略 Query String 的 R2 边缘缓存规则及月度预算告警。

---

## 目录结构

```text
viikly-space/
├── .github/
│   ├── ISSUE_TEMPLATE/             # 功能需求与缺陷报告表单模板
│   ├── workflows/                  # CI 质量门禁 (ci.yml) 与 Cloudflare 手动发布 (deploy.yml)
│   ├── CONTRIBUTING.md             # 分支、Commit、设计红线与 PR 验收手册
│   ├── pull_request_template.md    # PR 变更摘要与红线自检模板
│   ├── SECURITY.md                 # 安全响应策略与纵深防御说明
│   └── dependabot.yml              # 依赖自动检查与分组策略
├── apps/
│   ├── portal/                     # viikly.com Pages 前端（含 _redirects / _headers）
│   ├── me/                         # me.viikly.com Pages 前端 + 懒加载管理台
│   └── server/                     # Hono Workers API + schema.sql / seed.sql / E2E 测试
├── packages/
│   └── shared/                     # 共享 TypeScript 类型与 Zod 校验契约
├── docs/
│   ├── CHANGELOG.md                # 版本变更记录
│   ├── DEPLOY-CLOUDFLARE.md        # Cloudflare 全家桶部署、迁库与邮箱 MX 保留指引
│   └── ROADMAP.md                  # Phase 0–3 演进路线图与技术边界决策
├── archive/ecs-docker/             # 原阿里云 ECS / Docker 部署方案归档
└── AGENTS.md                       # AI 编程代理护栏与工程避坑指南
```

---

## 本地开发与验证

> 环境要求：Node.js `>= 22.13.0`（推荐 `24 LTS`），`pnpm 10+`（Windows 无全局 `pnpm` 时可先 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT="0"` 后使用 `corepack pnpm`）。

```bash
# 1. 复制本地密钥与环境变量
cp apps/server/.dev.vars.example apps/server/.dev.vars

# 2. 安装依赖并生成 Worker 绑定类型
pnpm install
pnpm --filter @viikly/shared build
pnpm --filter @viikly/server run types

# 3. 初始化本地 Wrangler D1 数据库（可安全重复执行）
pnpm --filter @viikly/server run db:init:local

# 4. 启动本地 Wrangler Worker (8787) 与双 Vite 前端 (5173 / 5174)
pnpm dev

# 5. 运行全仓类型检查、构建、安全回归与真实 Wrangler E2E 集成测试
pnpm -r typecheck
pnpm build
pnpm --filter @viikly/server run test:security
pnpm --filter @viikly/server run test:e2e
```

---

## 上线部署

完整 Cloudflare Pages + Workers + D1 + R2 部署流程、免费额度边界、旧 ECS 数据迁移与阿里云企业邮箱 DNS（MX / SPF / DKIM / DMARC）零中断迁移指南，请参见 **[docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md)**。
