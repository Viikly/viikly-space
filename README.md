# viikly-space — `viikly.com` & `me.viikly.com` 个人品牌数字矩阵

[![CI Quality Gate](https://github.com/Viikly/viikly-space/actions/workflows/ci.yml/badge.svg)](https://github.com/Viikly/viikly-space/actions/workflows/ci.yml)
![License: MIT](https://img.shields.io/badge/License-MIT-0EA5E9?style=flat-square)
![Node.js >=22.13](https://img.shields.io/badge/Node.js-%3E%3D22.13%20%7C%2024%20LTS-10B981?style=flat-square&logo=node.js&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-0EA5E9?style=flat-square&logo=react&logoColor=white)
![TypeScript 5.8](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Hono + SQLite WAL](https://img.shields.io/badge/Hono-node%3Asqlite%20WAL-6366F1?style=flat-square)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)

> **线上站点**：主站传送门 [`https://viikly.com`](https://viikly.com) · 个人档案主页 [`https://me.viikly.com`](https://me.viikly.com)

本项目为 **`viikly.com`**（新海诚式晴空水镜与玻璃棱镜传送门）与 **`me.viikly.com`**（白昼机能风二次元 FUI 个人档案、Markdown 学习手记与隐身控制台）的一体化 `pnpm` Monorepo 全栈工程，专为**中国大陆个人备案合规**与 **阿里云 2核2G / 40GB ECS** 极致低内存运行而设计。

- **AI 代理接手规范**：[AGENTS.md](./AGENTS.md)
- **协作与 PR 规范手册**：[.github/CONTRIBUTING.md](./.github/CONTRIBUTING.md)
- **生产部署与运维手册**：[docs/DEPLOY.md](./docs/DEPLOY.md)
- **安全政策与纵深防御**：[.github/SECURITY.md](./.github/SECURITY.md)
- **版本变更记录**：[docs/CHANGELOG.md](./docs/CHANGELOG.md) · 开源协议：[MIT LICENSE](./LICENSE)

---

## 核心特性

### 1. 主域名传送门 `viikly.com`（`@viikly/portal`）
- **WebGL 晴空水镜着色器**：地平线分层微锐化、透视湖面波纹、Kelvin 船行尾波 SDF + 3-octave FBM 泡沫与晴空 / 黄昏 / 清晨三时段天光切换。
- **治愈系视听体验**：纯 Web Audio 合成湖畔微风与三首钢琴环境音胶囊、实时双时区悬浮时钟、3D 磨砂玻璃棱镜卡片折射交互。
- **全站瞬达检索 & 在线探针**：内置 `Ctrl+K` / `Cmd+K` Spotlight 检索面板与子域名实时健康状态预览。

### 2. 白昼机能风个人主页 `me.viikly.com`（`@viikly/me`）
- **洁净白昼 FUI 美学**：`#F2F5F9` 精密点阵底图 × 45° 切角面板 × 三边出血式立绘 Hero 构图 × 可交互 Yui 看板娘 Galgame 对话气泡。
- **学习手记专栏（Study Notes）**：支持代码高亮与表格排版的 Markdown 阅读抽屉，支持 URL `#note-<slug>` 直达与后台实时编辑发布。
- **路由级隐身管理台（`/manage-portal`）**：通过 `React.lazy()` 独立分包隔离，公开主页零后台代码混入，支持项目矩阵、学习手记、档案技能、时间轴、图库上传与 SQLite 一键热备。

### 3. 轻量高安全后端（`@viikly/server` + `@viikly/shared`）
- **单进程零外置库**：基于 `Hono` + Node 24 原生内置 `node:sqlite`（WAL 模式），常驻内存约 `60–80MB`。
- **纵深防御体系**：主站管理路径 `404` 隔离、Basic Auth + HMAC-SHA256 `HttpOnly` Cookie 双重鉴权、严格 `Origin` CSRF 防护、SSRF 封锁（禁重定向/禁内网元数据地址）与 `sharp` 二进制魔数 WebP 图片转码。

---

## 目录结构

```text
viikly-space/
├── .github/
│   ├── ISSUE_TEMPLATE/             # 功能需求与缺陷报告表单模板
│   ├── workflows/
│   │   ├── ci.yml                  # PR / main 自动化质量与合规门禁
│   │   └── deploy.yml              # 手动 / 可选自动构建与 ECS 同步流水线
│   ├── CONTRIBUTING.md             # 分支、Commit、设计红线与 PR 验收手册
│   ├── SECURITY.md                 # 安全响应策略与纵深防御说明
│   ├── dependabot.yml              # 自动化依赖检查与分组配置
│   └── pull_request_template.md    # PR 合规与验收检查清单
├── apps/
│   ├── portal/                     # 主域名 viikly.com（GLSL 晴空水镜传送门）
│   ├── me/                         # me.viikly.com（白昼 FUI 主页 + 学习手记 + 懒加载控制台）
│   └── server/                     # Hono + node:sqlite (WAL) 后端 + 安全回归脚本
├── deploy/
│   ├── nginx/                      # 宿主机 / Docker 反代配置与新子域名模板
│   ├── systemd/                    # 后端守护进程单元（MemoryMax=256M）
│   └── scripts/                    # ECS 初始化与每日热备份脚本（backup-ecs.sh）
├── docs/
│   ├── CHANGELOG.md                # 版本变更记录
│   └── DEPLOY.md                   # 2C2G ECS 原生与 Docker 完整部署指引
├── packages/
│   └── shared/                     # 共享 TypeScript 类型与 Zod 校验契约
└── AGENTS.md                       # AI 编程代理护栏与工程避坑指南
```

---

## 本地开发

> 环境要求：Node.js `>= 22.13.0`（推荐 `24 LTS`），`pnpm 10+`（Windows 无全局 `pnpm` 时可先 `$env:COREPACK_ENABLE_DOWNLOAD_PROMPT="0"` 后使用 `corepack pnpm`）。

```bash
# 1. 复制环境变量
cp .env.example .env

# 2. 安装依赖
pnpm install

# 3. 并行启动后端 (3100)、主站 (5173) 与个人主页 (5174)
pnpm dev

# 4. 运行全仓类型检查、生产构建与安全回归测试
pnpm --filter @viikly/shared build
pnpm -r typecheck
pnpm build
pnpm --filter @viikly/server run test:security
```

- 主域名预览：`http://localhost:5173`
- 个人主页预览：`http://localhost:5174`
- 隐藏后台预览：`http://localhost:5174/manage-portal`（开发密钥见 `.env.example` 中的 `ADMIN_SECRET`）

---

## 生产部署与演进路线

- **生产部署**：支持 **原生 `systemd` + 宿主机 Nginx**（推荐，内存更省）与 **Docker Compose** 两种方案，完整步骤与备份恢复脚本见 [docs/DEPLOY.md](./docs/DEPLOY.md)。
- **演进路线（Roadmap）**：
  - **V1.0（已上线）**：双站白昼体验、学习手记、实时探针、安全加固与个人 ICP 合规落地。
  - **V1.1（进行中）**：公安联网备案挂牌、CI/CD 质量门禁完善与 2C2G 轻量巡检告警。
  - **V2.0（规划中）**：`aster.viikly.com` AI 实验场、`kit.viikly.com` FUI 组件文档站及手记目录/RSS 增强（详见仓库 Issues 与 Milestones）。
