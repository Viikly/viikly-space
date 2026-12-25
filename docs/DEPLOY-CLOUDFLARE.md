# Cloudflare Pages + Workers + D1 + R2 全栈部署与迁移指南

本手册指导你将 `viikly.com`、`me.viikly.com` 与 `assets.viikly.com` 完整部署到 **Cloudflare 免费/按量架构**，同时完整保留现有的 **阿里云企业邮箱** 解析记录（零中断收发邮件）。

---

## 1. 架构拓扑与域名规划

| 组件 | 部署形态 | 自定义域名 | 说明 |
| :--- | :--- | :--- | :--- |
| 主站传送门 (`apps/portal`) | Cloudflare Pages (`viikly-portal`) | `viikly.com`（`www.viikly.com` 重定向） | 纯静态高并发白昼晴空门户 |
| 个人档案与隐身后台 (`apps/me`) | Cloudflare Pages (`viikly-me`) | `me.viikly.com` | Bento 主页、学习手记与 `/manage-portal` |
| 统一 API 后端 (`apps/server`) | Cloudflare Worker (`viikly-api`) | 路由 `viikly.com/api/*` + `me.viikly.com/api/*`，以及 me 站 `/rss.xml`、`/sitemap.xml`、`/notes`、`/notes/*` | Worker 路由优先级高于 Pages 静态回退 |
| 关系型数据库 | Cloudflare D1 (`viikly-db`) | Worker 绑定 `env.DB` | 异步 SQLite 存储配置、手记、项目等 |
| 图片对象存储 | Cloudflare R2 (`viikly-assets`) | `assets.viikly.com` | 全站图床自定义域名，全球边缘缓存 |

---

## 2. 免费额度与潜在费用边界（2026-11 核实）

- **Cloudflare Pages**：静态请求 & 带宽无限免费（Free 套餐单项目最多 20,000 文件、单文件 ≤ 25 MiB），无需信用卡。
- **Cloudflare Workers Free**：每天 **100,000 次请求**、每次请求 **10 ms CPU 时间**（仅计 JS/Wasm 执行时间，不含 D1/R2 异步网络等待）、128 MB 内存（个人站轻量 API 实际单次仅 ~1–2 ms CPU）；超额按 `1027` 拦截不扣费。
- **Cloudflare D1 Free**：**单库上限 500 MB**、账号总容量 **5 GB**（最多 10 库）、每天 **5,000,000 行读**、**100,000 行写**，Time Travel 点时间恢复保留 **7 天**；Free 方案触及上限会拒绝超额写入而**不会自动扣费**。
- **Cloudflare R2**：每月免费 **10 GB** 存储、**100 万次 Class A（写入）**、**1,000 万次 Class B（读取）**、**公网出站流量 $0（永久免费）**。
  - **注意（开通与无硬上限风险）**：R2 与 Cloudflare Zero Trust Access（50 席位内免费）属于按量/团队产品，开通 R2 需在控制台绑定支付方式并通过 Dashboard 点开启用开关；**R2 目前不支持原生硬性消费封顶（Hard Cap）**，超额会继续计费。因此务必在账号下开启 **`$1` 月度 Budget Alert 邮件告警**，保持 `r2.dev` 关闭，并为 `assets.viikly.com` 配置 **忽略 Query String 的 Cache Rule**，防止恶意随机参数绕过缓存消耗 Class B 次数。
- **WAF 与限流免费额度**：每个 Free 域名区包含 **5 条 WAF Custom Rules**（仅支持 `contains`/`starts_with`/`ends_with`/`eq` 等操作符，不支持 `matches` 正则）与 **1 条 Rate Limiting Rule**（10 秒统计窗口，推荐配给 `me.viikly.com` 的 `/api/admin/auth/login` 与 `/api/upload`）。

---

## 3. 从本地到 Cloudflare 上线的完整操作步骤

### Step 1：创建 D1 数据库并回填 `database_id`
```bash
cd apps/server
npx wrangler login
npx wrangler d1 create viikly-db
```
将终端输出的 `database_id` 填入 `apps/server/wrangler.jsonc` 的 `d1_databases[0].database_id`。

### Step 2：创建 R2 存储桶并绑定自定义域名 `assets.viikly.com`
```bash
npx wrangler r2 bucket create viikly-assets
```
在 Cloudflare Dashboard → **R2 → `viikly-assets` → Settings → Custom Domains** 添加 **`assets.viikly.com`**（不要开启未绑定自定义域名的 `r2.dev` 公开测试链接）。

### Step 3：初始化 D1 表结构与数据
- **全新初始化（幂等，安全不覆盖已有数据）**：
  ```bash
  npx wrangler d1 execute viikly-db --remote --file=schema.sql
  npx wrangler d1 execute viikly-db --remote --file=seed.sql
  ```
- **或从旧阿里云 ECS SQLite 数据全量迁移**：
  1. 将旧服务器备份出的 `viikly.db` 下载到本地安全目录；
  2. 执行导出脚本（`--strip-beian` 自动清理备案字段，并将 `/uploads/...` 重写为 `https://assets.viikly.com/uploads/...`）：
     ```bash
     pnpm --filter @viikly/server exec tsx scripts/export-sqlite-to-d1.mts /path/to/viikly.db --out-dir ./migration-out --strip-beian --r2-base https://assets.viikly.com
     ```
  3. 先用 `rclone` 或 `wrangler r2 object put` 把旧 `/var/lib/viikly/uploads/*` 上传到 R2 桶对应 `uploads/...` 键路径；
  4. 导入 D1：
     ```bash
     npx wrangler d1 execute viikly-db --remote --file=schema.sql
     npx wrangler d1 execute viikly-db --remote --file=./migration-out/d1-import.sql
     ```

- **版本化迁移（`apps/server/migrations/`，只增不删、零覆盖）**：初始化或升级后执行一次，Wrangler 会在 `d1_migrations` 表记录已执行版本，重复执行自动跳过：
  ```bash
  npx wrangler d1 migrations apply viikly-db --remote
  ```
  生产升级顺序：**先执行迁移，再部署 Worker**（新 Worker 在迁移未执行时会自动降级，不影响正文阅读）。CI/CD 流水线不会自动执行迁移。
   可选：「此刻状态 // NOW」的 GitHub 贡献热力图（#4）。在 GitHub → Settings → Developer settings 创建 **Fine-grained PAT**（Repository access 选 *Public repositories (read-only)*，无需任何额外权限，设置较短有效期），然后：
   ```bash
   npx wrangler secret put GITHUB_TOKEN
   npx wrangler secret put GITHUB_LOGIN   # 你的 GitHub 用户名
   ```
   Worker 通过 `wrangler.jsonc` 中的 Cron Trigger 每 6 小时拉取一次 GraphQL 并写入 D1 `site_config`；拉取失败时保留上一次快照，仅记录脱敏错误，可在后台手动刷新（`POST /api/admin/github/refresh`，60 秒冷却）。

- **晴空留言 / 星轨友链（#31 / #32）**：同样通过上面的 `migrations apply` 创建 `guestbook_messages` 与 `friend_links` 表。留言提交依赖 `NOTES_ENGAGEMENT_SECRET`（访客指纹）与 Turnstile 两项配置，任一缺失时提交接口一律返回 `503`，公开读取不受影响。迁移 `0006`（#122）增加访客回复所需的 `parent_id` 列，未执行前留言簿照常可用，只是不显示回复入口。

- **晴空向导 YUI GUIDE（#48）**：迁移 `0003` 创建 `ai_daily_usage` 全局日计数表。功能默认关闭，需同时满足：
  1. `wrangler.jsonc` 加入 `"ai": { "binding": "AI" }`；
  2. `vars` 中设置 `"YUI_GUIDE_ENABLED": "true"`，可选 `"YUI_GUIDE_MODEL"`（默认 `@cf/qwen/qwen3-30b-a3b-fp8`）与 `"YUI_GUIDE_DAILY_LIMIT"`（默认 `50` 次/天）；
  3. Turnstile 已配置。

  **上线前先实测 Neurons**：临时把日配额设为 `5`，在本地 `npx wrangler dev --remote` 或预览环境用真实中文问题请求 5 次，再到 Dashboard → **AI → Workers AI → Usage** 查看消耗，按「每日 10,000 Neurons 免费额度 ÷ 单次消耗 × 0.5」取整设置最终日配额。

- **实况天气（#36）**：无需迁移、无需密钥（[Open-Meteo](https://open-meteo.com/) 免费接口，非商业使用免 Key）。默认关闭，Cron `7,37 * * * *` 在关闭时只读取配置、不发外部请求。开启方式（在已登录的后台域 `me.viikly.com` 调用，或等后台 UI 接入）：
  ```bash
  # PUT /api/admin/config/weather —— 只填城市级坐标，服务端会四舍五入到 2 位小数（约 1 km）
  {"enabled": true, "label": "上海", "latitude": 31.23, "longitude": 121.47}
  # 立即拉取一次（60 秒冷却）
  POST /api/admin/weather/refresh
  ```
  公开接口 `GET /api/public/weather` 只返回天气状态、气温、风速与 `label`，**不返回坐标**；快照超过 3 小时视为未知（`weather: null`），前端回退到默认天空。数据许可为 CC BY 4.0，前端展示时须保留接口返回的 `attribution` 文案。

- **发车标 DEPARTURES（#34）**：`GET /api/public/departures` 把已发布手记、GitHub 公开仓库快照（#4）、NOW 状态与 `LIVE` 项目合并成一张按时间倒序的时刻表（最多 12 条），在边缘缓存 5 分钟。无需迁移、密钥或配置；后台改动最多 5 分钟后出现在发车标上。

- **晴空環状線 WEBRING（#46）**：迁移 `0004` 给 `friend_links` 增加 `in_ring`、`ring_order` 与探测状态列（**先跑迁移再部署**，否则后台友链增改会返回 `503`）。在后台友链里把成员的 `inRing` 设为 `true`、用 `ringOrder` 排顺序（本站也可以作为一个成员加入）。成员站在页脚放纯链接即可，无需任何脚本：
  ```html
  <a href="https://viikly.com/api/ring/prev?from=成员域名">← 上一站</a>
  <a href="https://me.viikly.com/">晴空環状線</a>
  <a href="https://viikly.com/api/ring/next?from=成员域名">下一站 →</a>
  ```
  跳转目标只会是后台登记的 https 成员，`from` 只用来定位当前站，从不作为跳转地址（防开放重定向）。6 小时一次的 Cron 顺带探测成员站，连续 2 次失败标记为 `down` 并在跳转时跳过，恢复后自动回到环上；后台可 `POST /api/admin/ring/probe` 立即探测。公开成员列表：`GET /api/public/ring`。

- **知识线网 NOTE NETWORK（#40）**：迁移 `0005` 给 `notes` 增加 `growth_stage`（`seedling` 种子 / `budding` 生长中 / `evergreen` 常青，默认常青）并创建 `note_links` 表。手记正文用 `[[slug]]` 或 `[[slug|显示文字]]` 引用另一篇，保存时自动建立索引（代码块里的不算）。迁移后执行一次 `POST /api/admin/notes/links/rebuild`，给已有手记补建索引。公开接口：`GET /api/public/notes/<slug>/backlinks`（反向链接，只含已发布手记）与 `GET /api/public/note-network`（按标签成线的线网图数据）。未迁移前手记的增删改照常可用，这两个接口返回 `enabled: false`。

- **情境台词 COMPANION SCRIPT（#45）**：无需迁移或密钥，存于 `site_config.companion_script`。未保存前 `GET /api/public/companion-script` 返回内置默认台词；后台 `GET /api/admin/config/companion-script` 同时返回当前台词与默认台词，`PUT` 保存后**整体替换**默认台词（没写的情境就是空池）。每句最多 120 字、每个情境最多 20 句、禁止 HTML 标签，全局冷却不低于 20 秒；可用占位符 `{name}` `{visits}` `{days}` `{note}` `{section}` `{stamps}` 由前端替换。访客的到访记录只保存在浏览器 `localStorage`，不上传服务器。

### Step 4：配置密钥并部署 Workers API（`viikly-api`）
1. 注入管理员强密钥（至少 32 位随机字符）：
   ```bash
   npx wrangler secret put ADMIN_SECRET
   ```
   手记阅读/点赞计数（#3）需要独立的 HMAC 访客指纹密钥（至少 16 位随机字符，与 `ADMIN_SECRET` 不同；未配置时计数功能自动关闭）：
   ```bash
   npx wrangler secret put NOTES_ENGAGEMENT_SECRET
   ```
   需要临时停用时，在 `wrangler.jsonc` 的 `vars` 中设置 `"NOTES_ENGAGEMENT_ENABLED": "false"`。
   可选（Phase 2 访客互动功能上线前配置）：在 Dashboard → **Turnstile** 创建免费 Widget（主机名填 `viikly.com`、`me.viikly.com`），然后
   ```bash
   npx wrangler secret put TURNSTILE_SECRET_KEY
   ```
   并将公开的 Site Key 写入 `wrangler.jsonc` 的 `vars.TURNSTILE_SITE_KEY`（可选 `vars.TURNSTILE_ALLOWED_HOSTNAMES`，默认 `viikly.com,me.viikly.com`）。未配置时 `GET /api/public/turnstile` 返回 `enabled: false`，所有受保护接口一律返回 `503`（失败即拒绝）。本地开发可使用 Cloudflare 官方测试密钥。
2. 启用生产路由并关闭默认 `workers.dev` 与预览 URL：
   在 `apps/server/wrangler.jsonc` 中设置 `"workers_dev": false`、`"preview_urls": false`，并启用 `"routes"`：
   ```jsonc
   "routes": [
     { "pattern": "viikly.com/api/*", "zone_name": "viikly.com" },
     { "pattern": "me.viikly.com/api/*", "zone_name": "viikly.com" },
     { "pattern": "me.viikly.com/rss.xml", "zone_name": "viikly.com" },
     { "pattern": "me.viikly.com/sitemap.xml", "zone_name": "viikly.com" },
     { "pattern": "me.viikly.com/notes", "zone_name": "viikly.com" },
     { "pattern": "me.viikly.com/notes/*", "zone_name": "viikly.com" }
   ]
   ```
   后四条是 #3 的动态订阅与手记文章级 SEO：Worker 从同主机的 `/`（不在任何 Worker 路由里，直接由 Pages 返回）取 SPA 壳，再用 `HTMLRewriter` 换成文章自己的标题、描述、Canonical、Open Graph 与 JSON-LD，正文仍由前端渲染。部署后可用 `curl -s https://me.viikly.com/notes/<slug> | grep og:title` 验证。
3. 部署 Worker：
   ```bash
   pnpm --filter @viikly/server run build
   pnpm --filter @viikly/server run deploy
   ```

### Step 5：部署双前端 Pages 并绑定自定义域名
```bash
# 构建双站产物（自动包含 dist/_redirects 与 dist/_headers）
pnpm --filter @viikly/shared build
pnpm --filter @viikly/portal build
pnpm --filter @viikly/me build

# Wrangler 4.x 创建经典 Pages 项目（加 --force 或通过 Dashboard/API 预建项目）并发布
npx wrangler pages project create viikly-portal --production-branch=main --force
npx wrangler pages deploy apps/portal/dist --project-name=viikly-portal --branch=main

npx wrangler pages project create viikly-me --production-branch=main --force
npx wrangler pages deploy apps/me/dist --project-name=viikly-me --branch=main
```
在 Cloudflare Dashboard 分别为两个 Pages 项目绑定自定义域名：
- `viikly-portal` → `viikly.com` 与 `www.viikly.com`（另配 Dynamic Redirect Rule 将 `www.viikly.com/*` 301 重定向至 `https://viikly.com/*`）
- `viikly-me` → `me.viikly.com`

### Step 6：Zero Trust Access、WAF 与防刷规则加固（切流前必做）
1. **Zero Trust Access 外层锁**：
   - **生产管理路径**：保护 `me.viikly.com/manage-portal`、`me.viikly.com/manage-portal/*`、`me.viikly.com/api/admin/*` 与 `me.viikly.com/api/upload`（仅允许管理员邮箱 OTP 登录）。
   - **默认域与预览域锁死**：分别保护 `viikly-portal.pages.dev` / `*.viikly-portal.pages.dev` 与 `viikly-me.pages.dev` / `*.viikly-me.pages.dev`，防止绕过正式域名策略或泄露预览站点。
2. **Zone WAF / 限流 / 缓存规则**：
   - 在 **Security → WAF → Custom rules** 拦截敏感扫描路径（`.env`、`.git`、`.php`、`wp-admin`）及主站 `viikly.com` 对 `/manage-portal`、`/api/admin/*`、`/api/upload` 的探测；
   - 在 **Rate limiting rules** 为 `me.viikly.com` 的 `/api/admin/auth/login` 与 `/api/upload` 配置 10s 窗口限流；
   - 在 **Caching → Cache Rules** 为 `assets.viikly.com` 配置强缓存 TTL 并勾选忽略 Query String，同时在账号 Notifications 设置 `$1` Monthly Budget Alert。

---

## 4. DNS 迁移与保留阿里云企业邮箱（MX / SPF / DKIM / DMARC）

切换域名 NS 到 Cloudflare 前，**千万不要丢失企业邮箱记录**，按以下步骤零中断迁移：

1. **在阿里云云解析 DNS 导出所有记录**（或完整截图备份），并逐条核对以下企业邮必备记录：

| 类型 | 主机记录 | 记录值 / 指向 | 优先级 | Cloudflare 代理状态 |
| :--- | :--- | :--- | :---: | :--- |
| `MX` | `@` | `mx1.qiye.aliyun.com` / `mx2.qiye.aliyun.com` / `mx3.qiye.aliyun.com` | `5` / `10` / `15` | **灰云（DNS Only）** |
| `TXT` | `@` | `v=spf1 include:spf.qiye.aliyun.com -all` | — | **灰云（DNS Only）** |
| `TXT` | `default._domainkey` | 阿里云控制台完整的 `v=DKIM1; k=rsa; p=...` 公钥全文 | — | **灰云（DNS Only）** |
| `TXT` | `_dmarc` | `v=DMARC1; p=none`（或你自定义的 DMARC 策略） | — | **灰云（DNS Only）** |
| `CNAME` | `mail` / `smtp` / `imap` / `pop3` | `qiye.aliyun.com` / `smtp.qiye.aliyun.com` / `imap.qiye.aliyun.com` / `pop.qiye.aliyun.com` | — | **灰云（DNS Only）** |

2. **在 Cloudflare 添加站点 `viikly.com`**：
   - **关键点**：所有邮件相关记录（`MX`、`TXT` 与 `mail`/`smtp`/`imap`/`pop3`）**绝对不能开启橙色云朵代理（必须保持 DNS Only 灰云）**；Web 记录（`viikly.com`、`www`、`me`、`assets`）开启代理橙云并由 Pages/R2 托管。
3. **去阿里云域名控制台把 DNS 服务器（NS）改为 Cloudflare 分配的两条 NS 地址**。
4. **切换后 10 分钟内完成双向验证**：
   - 使用外部邮箱给 `hello@viikly.com` 发信，并用 `hello@viikly.com` 回复一封测试邮件确认 SPF/DKIM 通过；
   - 访问 `https://viikly.com`、`https://me.viikly.com`、`https://viikly.com/api/health` 与后台上传功能确认全链路通畅。

---

## 5. R2 图床数据备份与数据库一致性运维

1. **结构化数据备份与恢复**：
   - 登录 `https://me.viikly.com/manage-portal` 点击 **「导出 JSON 备份」** 下载完整快照，支持随时通过 **「导入 JSON 恢复」** 走 D1 原子事务恢复；
   - 命令行全量 SQL 备份：`npx wrangler d1 export viikly-db --remote --output=./viikly-d1-backup.sql`。
2. **R2 图片资产独立备份与恢复**：
   - 使用 `rclone` 配置 Cloudflare R2（S3 兼容 API）每日/定期全量拉取同步：`rclone sync cf-r2:viikly-assets ./backups/r2-assets`；恢复时反向执行 `rclone copy ./backups/r2-assets cf-r2:viikly-assets`。
3. **D1 ↔ R2 一致性校验**：
   - 后台「社交渠道 & R2 图库」内置 **「R2 一致性检查」**（调用 `GET /api/admin/uploads/reconcile`），自动比对 `media_assets` 表与 R2 `BUCKET.list('uploads/')`，即时发现并定位孤儿对象（`orphanedInR2`）或失效记录（`missingInR2`）。

---

## 6. 开源自部署与看板娘配置速查

1. **替换个人域名与资源 ID**：
   - Fork 仓库后修改 `apps/server/wrangler.jsonc` 中的 `database_id`、`routes`、`R2_PUBLIC_BASE_URL`、`CORS_ORIGINS` 与 `ADMIN_ALLOWED_HOSTS`；
   - 按需替换 `apps/portal/src/defaults.ts`、`apps/me/src/defaults.ts` 与 `apps/server/seed.sql` 中的示例文案及 `apps/*/public/images/` 插画。
2. **自定义看板娘立绘与文案**：
   - 开源仓库**不内置任何第三方角色立绘**，首次启动后主页自动展示正式默认的白昼机能风 **Observatory Companion** 晴空棱镜向导；
   - 登录 `/manage-portal` → **「个人档案 & 实时状态」**，可在 **「看板娘 / 站点向导模块」** 开关显示、编辑名称与互动台词，或上传/替换/删除 R2 自定义立绘。
   - **向后兼容说明**：老版本生产 D1 数据库中已有的 `profile` 与 `compliance` JSON 记录无需破坏性迁移或重跑 `seed.sql`——Worker 读取时会自动按 Schema 默认值水合（`mascotImageUrl` 独立于普通头像 `avatarUrl`，未配置时默认为 `""`，且 `showOpenSourceLinks` 默认保持 `false`）。
   - **生产平滑升级顺序**：若个人生产站点希望在升级后继续通过私有 R2 展示定制角色立绘，务必先部署新版 `@viikly/server` Worker，再通过新版 `/manage-portal`（或 `PUT /api/admin/config/profile`）上传立绘至 R2 并写入 `mascotImageUrl`，最后再发布新版 `apps/me` Pages（避免依赖旧版管理后台中尚不存在的看板娘表单字段）。
3. **开启开源仓库入口**：
   - 在 `/manage-portal` → **「站点信息 & 主站文案」** 中设置 `openSourceUrl` 并勾选展示开关，即可在主门户顶栏/页脚与个人页联络区显示仓库入口。

---

## 7. GitHub Actions 自动部署与 Cloudflare Web Analytics

### 7.1 最小权限部署凭据
1. Cloudflare Dashboard → **My Profile → API Tokens → Create Custom Token**，仅勾选：
   - Account → **Workers Scripts: Edit**
   - Account → **Cloudflare Pages: Edit**
   - Zone（仅 `viikly.com`）→ **Workers Routes: Edit**
   - 流水线**不需要** D1 / R2 写权限；若 `wrangler deploy` 校验绑定时报 D1 权限错误，仅追加 Account → **D1: Read**。
2. GitHub 仓库 → **Settings → Secrets and variables → Actions**：
   - Secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`
   - Variables（可选）：`AUTO_DEPLOY=true` 开启「push 到 main 自动发布」；不设置时仅能在 Actions 页手动触发（可选 `all` / `api` / `pages`）。
3. 推荐在 **Settings → Environments → production** 添加 Required reviewers，自动发布前仍需你点一次批准。

### 7.2 流水线安全边界
- `.github/workflows/deploy.yml` 发布前完整执行 typecheck、三端构建、产物护栏检查、`test:security` 与真实 Wrangler `test:e2e`，并在发布后探测 `viikly.com/api/health` 与 `me.viikly.com/api/health`。
- `scripts/audit-deploy-safety.mjs` 在 CI 与部署流水线中静态审计：部署路径**禁止**出现 `seed.sql`、`wrangler d1 execute`、`d1 migrations apply`、`--remote` 等写生产 D1 的命令。表结构迁移与种子数据始终由站长手动执行。
- 部署并发组 `cancel-in-progress: false`：不会中途取消正在进行的发布。

### 7.3 Cloudflare Web Analytics（零 Cookie 访客与 Core Web Vitals）
无需改代码，由 Pages 在边缘自动注入信标：
1. Dashboard → **Workers & Pages → `viikly-portal` → Metrics → Web Analytics → Enable**；
2. 对 `viikly-me` 重复一次；
3. 下次部署后生效，在 **Analytics & Logs → Web Analytics** 查看 PV/UV 与 LCP / INP / CLS。

注意：信标脚本来自 `static.cloudflareinsights.com` 并上报到 `cloudflareinsights.com`。当前 `_headers` 未设置 CSP；若将来添加 CSP，需在 `script-src` 与 `connect-src` 放行这两个域名。
