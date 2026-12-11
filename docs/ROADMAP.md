# viikly-space 演进路线图与技术决策（Phase 0 – Phase 3）

本文档固化 `viikly.com`、`me.viikly.com` 与 `assets.viikly.com` 完成 Cloudflare 迁移后的分期演进路线、架构边界与验收规范。各阶段独立分支开发、独立测试验收，严禁一次性堆积未验证功能。

---

## 核心工程原则（全阶段通用）

1. **视觉与设计保持**：完整保留 `viikly.com` 白昼晴空水镜风格与 `me.viikly.com` 白昼机能风 FUI（Bento 网格 + Yui 看板娘立绘与人设），不引入暗黑霓虹、Three.js 或境外字体 CDN，不做无关 UI 重构。
2. **免费套餐与成本红线**：始终保持 Cloudflare Free（Pages + Workers Free + D1 Free + R2 Standard 免费层 + Zero Trust Free + Zone Free），配置预算告警与缓存防刷；不升级 Workers Paid / Zone Pro；绝不影响同账号下其他无关项目。
3. **安全与管理隔离不降级**：维持 `viikly.com` 管理接口 `404`、Host-only Session Cookie、严格同源 CSRF、Zero Trust Access（生产后台 + 全 `*.pages.dev` 锁死）、`workers_dev: false`、`preview_urls: false`、Zone WAF 与 10s 限流。
4. **可演进的数据变更**：生产数据库扩展统一采用版本化迁移脚本（`apps/server/migrations/*.sql`），禁止覆盖已有用户数据。
5. **保持轻量**：不引入与个人站点体量不匹配的重型中间件或复杂基础设施。

---

## 品牌与模块命名规范（已定稿）

| 模块 / 位置 | 定稿命名 | 说明 |
| :--- | :--- | :--- |
| 整体品牌 | `Viikly` | 大标题视觉展示使用全大写均匀字距 `VIIKLY`（`tracking-[0.18em]`），不拆写为空格分隔 |
| 主站门户 | `Viikly Space` | `viikly.com` |
| 个人主页 | `Viikly // Me` | `me.viikly.com` |
| 管理后台 | `Viikly // Control` | `/manage-portal` |
| 文章手记 | `观测手记 // FIELD NOTES` | 包容技术拆解与日常随笔 |
| 生活切片 | `此刻状态 // NOW` | 个人实时近况与状态胶囊 |
| Yui 向导 | `晴空向导 // YUI GUIDE` | 站内 AI 导览与推荐 |
| 留言墙 | `晴空留言 // GUESTBOOK` | 访客先审后发留言板 |
| 友情链接 | `星轨友链 // ORBITAL LINKS` | 站长手动维护的友链墙 |

---

## Phase 0：Cloudflare v2.0.0 正式基线固化（已完成）

- **目标**：冻结已经上线验证通过的 Cloudflare 全家桶版本，建立可追溯、可随时回滚的代码与数据基线。
- **范围**：
  - 核查 Git 工作区、分支状态与安全扫描（确保零密钥、零本地数据库/备份文件入库）；
  - 导出远端生产 D1 数据库（`viikly-db`）全量基线 SQL 快照（存入已忽略的 `backups/` 目录）；
  - 只读复核 Cloudflare 生产基线（Zone、DNS、Pages、Worker 路由与环境变量、R2、Access、WAF/Rate Limit/Cache Rules、月度 `$1` 预算告警及外部项目零影响）；
  - 完成全仓构建、类型检查、安全回归（`test:security`）、本地 Wrangler E2E（`test:e2e`）及高危依赖审计，形成独立分支本地基线提交。

---

## v3.0.0：晴空线 · Seikū Line 重建（当前版本，已上线）

- **里程碑**：v3.0（跟踪 issue #23，PR #50 合入 `main`），版本号 `3.0.0`，变更明细见 [CHANGELOG](./CHANGELOG.md)。
- **视觉**：`me.viikly.com` 重构为日系铁路隐喻的「晴空线」：四张手绘天空插画按时刻交叉淡化 + WebGL 着色器（光束、星空流星、点击涟漪、雨），原创新干线驶过高架，列车雾帘换站转场；VK00 始发至 VK05 终点六站（造物车厢编组、手记发车标、星盘路线图、留言駅ノート、终点沿线大事记），站内竖向导览条。默认向导仍是 Observatory Companion 水晶，角色立绘只经后台运行时上传。
- **提前交付**：下文 Phase 1–3 的后端已全部合入（迁移 `0001`–`0005`），并在 v3.0.0 中接入首批前端：NOW 跑马灯与 GitHub 热力图、翻牌发车标、实况天气胶囊、情境台词、留言（先审后发 + Turnstile）、星轨友链、手记阅读数/点赞/生长阶段/反链，以及后台统计与各项编辑器。
- **后续**：Phase 1–3 中尚未完成的部分对应 GitHub 里程碑 v3.1 / v3.2 / v3.3。

---

## Phase 1（v3.1）：内容体验升级、Now 生活切片与隐私友好统计

- **建议分支**：`feat/phase1-notes-now-analytics`
- **数据库迁移**：`apps/server/migrations/0001_phase1_notes_and_now.sql`（为 `notes` 增加 `views_count`、`likes_count`，保持现有内容零丢失）。
- **核心功能**：
  1. **学习手记体验与 SEO 升级（无完整 SSR 框架）**：
     - 独立文章路由 `/notes/:slug`（同时向后兼容 `#note-<slug>`）；
     - 在 Worker 挂载 `/notes/*` 极简边缘 `HTMLRewriter`，注入文章级 `<title>`、`description`、Open Graph 与 Canonical 元数据，供社交平台与搜索引擎抓取；
     - **边界强验证**：部署前实测确认静态 HTML 获取不受 `*.pages.dev` Access 锁定阻断（可通过官方 Pages `ASSETS` 或白名单静默方式规避死循环），并严格测试路由匹配、防递归头、安全响应头、缓存头与不存在 slug 的 `404` 行为；
     - 补充文章目录（TOC）、标签检索增强、上下篇导航、动态 `/rss.xml` 与 `/sitemap.xml`。
  2. **轻量阅读量与星芒点赞计数**：
     - 接口：`POST /api/public/notes/:slug/view` 与 `POST /api/public/notes/:slug/like`；
     - 采用**基于服务端密钥的 HMAC-SHA256 IP 标识** + `caches.default` 节点级短窗去重 + D1 原子增量更新；
     - **约束声明**：`caches.default` 仅作为轻量节点级去重（非全局强一致性硬限制）；计数接口若出现异常或接近额度，支持配置开关优雅降级停用，绝不影响文章正常阅读等主流程。
  3. **「此刻 / Now」生活切片与 GitHub 蓝色点阵热力图**：
     - `site_config` 新增 `now_status` 与 `github_activity` 公开只读配置（Zod 契约定义于 `packages/shared`）；
     - 使用**最小权限只读 Fine-grained PAT**（`GITHUB_TOKEN` 存于 Worker Secret，仅读公开资料）+ **每 6 小时 Worker Cron Trigger** 拉取官方 GraphQL 贡献日历与最近活跃仓库并持久化快照到 D1（零仓库写权限、零私密信息）；
     - 后台 `/manage-portal` 增加「Now 切片编辑」、「GitHub 快照手动刷新」按钮、最后成功同步时间展示与同步异常状态提示。
  4. **Cloudflare Web Analytics**：
     - 为生产站点开启免费零 Cookie 真实访问统计（LCP/INP/CLS 与 PV/UV）。

---

## Phase 2（v3.2）：Yui 看板娘智能向导 + Turnstile 通用人机验证基座

- **建议分支**：`feat/phase2-yui-ai-guide`
- **数据库迁移**：`apps/server/migrations/0002_phase2_ai_quota.sql`（AI 全局每日原子计数表 `ai_daily_usage`）。
- **核心功能**：
  1. **通用 Turnstile 模块（供 Phase 2 & Phase 3 共用）**：
     - 申请免费 Cloudflare Turnstile Widget；
     - 前后端抽离统一验签组件与服务端 Siteverify 中间件，不依赖 Worker 实例内存实现全局防刷。
  2. **Yui 智能站点向导**：
     - 保留现有 `HeroIdentityCard` 的 Yui 立绘与轻快看板娘人设；
     - 基于 D1 实时公开数据（`profile`、`now_status`、`projects`、`skills`、`timeline`、`notes` 摘要），在后台按关键词拼装上下文给 Workers AI（`env.AI`），支持回答访客关于站长与技术栈的问题，并**返回受控白名单内的站内导航/文章/作品直达推荐卡片**（点击直接跳转或打开对应手记/项目）。
  3. **真实功耗实测与全局配额保护**：
     - 上线前必须实测候选开源模型在真实中文站点问答下的 **Neurons 单次消耗**，据此设定保守默认日上限（远低于 Workers AI 每日 10,000 Neurons 免费额度）；
     - 统一使用 D1 原子条件更新（`UPDATE ai_daily_usage SET count = count + 1 WHERE day = ? AND count < ?`）实现跨边缘节点全局限流；打满后 Yui 切换温柔提示并停用 AI 请求，不影响主站其余接口。

---

## Phase 3（v3.3）：晴空留言墙、观测站友链与完整后台业务统计

- **建议分支**：`feat/phase3-guestbook-friends-stats`
- **数据库迁移**：`apps/server/migrations/0003_phase3_guestbook_friends.sql`（`guestbook_messages` 与 `friend_links` 表）。
- **核心功能**：
  1. **晴空留言墙（Guestbook）**：
     - 不引入用户注册/登录体系；直接复用 Phase 2 的 Turnstile 服务端验签中间件；
     - 严格纯文本防 XSS 与外链规范；**默认先审后发（`PENDING`）**；
     - 后台 `/manage-portal` 提供留言审核（通过 / 隐藏 / 删除）与「站长回复」编辑功能。
  2. **星轨友链（Orbital Links）**：
     - 由站长在 `/manage-portal` 后台全权手动增删改排序管理（零未审核外部提交）。
  3. **完整后台业务仪表盘**：
     - 在 `/manage-portal` 顶部聚合展示：公开手记总阅读与点赞 Top 排行、留言墙待审核数量提醒、GitHub 快照同步状态、当日 Yui AI 全局配额用量及近 7 日趋势概览。

---

## Future：远期独立规划（Phase 3 之后，不改变 Phase 1–3 顺序）

1. **全站四语言国际化（`简体中文 / English / Deutsch / 日本語`）**
   - **定位**：独立于 Phase 1–3 的远期功能（当前阶段已完成仓库 README 的四语言国际化，站点本体 i18n 暂不实施）。
   - **规划范围**：
     - 为 `Viikly Space`（`viikly.com`）与 `Viikly // Me`（`me.viikly.com`）接入轻量客户端/边缘国际化方案，保持双站白昼机能风导航与胶囊设计不臃肿；
     - 提供四语言切换器与本地/URL 偏好持久化（如 `?lang=` 或语言前缀路由）；
     - 规划 `观测手记 // FIELD NOTES`、`此刻状态 // NOW` 与 `晴空向导 // YUI GUIDE` 的多语言内容存储或回退机制，以及面向搜索引擎的 `hreflang` / Open Graph 多语言元标签；
     - 保持零境外字体阻塞与免费套餐边缘渲染预算。
2. **子域名矩阵扩展（Future Milestone）**
   - 在 Phase 1–3 全部稳定验收后，继续在 Cloudflare Pages / Workers 免费额度下推进 `aster.viikly.com`（轻量 AI 智能体工作流实验场）与 `kit.viikly.com`（白昼二次元 FUI 组件库与动效文档站）。

