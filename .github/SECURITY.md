# Security Policy

## 支持版本 (Supported Versions)

当前仅对主干版本提供安全维护与补丁修复：

| 版本 | 状态 |
| :--- | :--- |
| `v2.x` (`main`, Cloudflare 全栈) | :white_check_mark: 持续维护 |
| `v1.x`（旧 ECS 归档版本） | :x: 已停止维护（归档于 `archive/ecs-docker/`） |

---

## 漏洞反馈方式 (Reporting a Vulnerability)

如果你在 **`viikly.com`**、**`me.viikly.com`**、**`assets.viikly.com`** 或本仓库源码中发现了潜在安全隐患（如鉴权绕过、SSRF、CSRF、XSS、路径穿越或敏感信息泄露），请**不要**直接在公开 Issue 中披露利用细节。

请通过邮件联系项目维护者：
- **联系邮箱**：`hello@viikly.com`
- **邮件建议包含**：受影响页面/接口、复现步骤、潜在影响范围与修复建议。

---

## 纵深防御架构摘要 (Security Design)

- **Host 级管理面隔离与边界锁死**：生产环境下，Zone WAF 会在边缘直接拦截主域名 `viikly.com` 对 `/manage-portal`、`/api/admin/*` 与 `/api/upload` 的探测并返回 **`403`**；同时 Worker 应用层保持兜底隔离，对 `viikly.com/api/admin/*` 与 `/api/upload` 直接返回 **`404`**。生产 Worker 禁用 `workers.dev` 与预览 URL（`workers_dev: false`、`preview_urls: false`），并通过 **Cloudflare Zero Trust Access** 锁定 `me.viikly.com/manage-portal*`、`me.viikly.com/api/admin/*`、`me.viikly.com/api/upload` 以及所有 `*.pages.dev` 默认/预览域名，叠加 Zone 限流规则。
- **Host-only 会话与同源 CSRF**：管理后台登录仅下发 **Host-only Cookie**（不设 `Domain=`，不跨子域共享），`HttpOnly; SameSite=Strict; Secure`；所有变更请求强制通过 Web Crypto HMAC-SHA256 验签与严格 `Origin` / `Referer` 同源校验。
- **代码分包隔离**：`ManagePortal` 仅通过路由级 `React.lazy()` 独立打包，公开首页主包不引入任何后台文案与逻辑。
- **SSRF 与防递归探针**：`services/probe.ts` 仅允许 `*.viikly.com` 非 `/api/*` 目标，携带 `X-Viikly-Probe: 1` 防环头，禁用自动重定向并校验最多 1 跳合法目标。
- **R2 上传防伪与一致性**：禁用 R2 公开测试域 `r2.dev`，图床自定义域名 `assets.viikly.com` 配置忽略 Query String 的边缘缓存 rule 与月度预算告警；服务端强制校验文件大小（`1B–5MB`）与二进制魔数（PNG/JPEG/WebP/GIF），写入 R2 后再写 D1（D1 写入异常时自动回滚删除 R2 对象）。
- **零密钥入库**：生产 `ADMIN_SECRET` 仅通过 `wrangler secret put ADMIN_SECRET` 托管，本地测试仅存 `.dev.vars`（已 `.gitignore`），严禁提交至 Git 仓库或暴露私有账号/Zone ID。
