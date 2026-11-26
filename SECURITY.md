# Security Policy

## 支持版本 (Supported Versions)

当前仅对生产部署的主干版本提供安全维护与补丁修复：

| 版本 | 状态 |
| :--- | :--- |
| `v1.x` (`main`) | :white_check_mark: 持续维护 |

---

## 漏洞反馈方式 (Reporting a Vulnerability)

如果你在 **`viikly.com`**、**`me.viikly.com`** 或本仓库源码中发现了潜在安全隐患（如鉴权绕过、SSRF、CSRF、XSS、路径穿越或敏感信息泄露），请**不要**直接在公开 Issue 中披露利用细节。

请通过邮件联系项目维护者：
- **联系邮箱**：`hello@viikly.com`
- **邮件建议包含**：受影响页面/接口、复现步骤、潜在影响范围与修复建议。

维护者会在收到报告后尽快核实并安排修复。

---

## 纵深防御架构摘要 (Security Design)

- **域名级管理面隔离**：主域名 `viikly.com` 在 Nginx 层直接对 `/manage-portal` 与 `/api/admin/*` 返回 `404`。
- **双重管理鉴权**：`me.viikly.com` 的 `/manage-portal` 与 `/api/admin/*` 采用外层 Nginx HTTP Basic Auth + 内层 Hono HMAC-SHA256 `HttpOnly` Cookie 校验，并附带严格 `Origin` 同源 CSRF 校验。
- **代码分包隔离**：`ManagePortal` 仅通过路由级 `React.lazy()` 独立打包，公开首页主包不引入任何后台文案与逻辑。
- **SSRF 与协议白名单**：子域名探针与 URL 校验严格封锁内网、回环及云元数据 IP 段并禁用重定向跟随；图片与链接均强制校验合法协议。
- **文件上传防护**：仅允许白名单内的静态图片格式（PNG/JPEG/WebP/GIF），经二进制魔数校验及 `sharp` 剥离 EXIF 并统一转码为 WebP 后存储。
- **边缘抗爆破与反扫描**：Nginx 启用分级速率/并发限流（`limit_req` / `limit_conn`）、扫描器 UA 与漏洞路径 `444` 静默丢弃及未知 Host TLS 握手拒绝（`ssl_reject_handshake on`），宿主机配合 `fail2ban`（白名单放行回环与管理组网段）实现按行为自动封禁，在不阻断境外正常访问的前提下拦截脚本扫爆与高频 CC。
- **零密钥入库**：所有生产密钥、证书与访问凭证均驻留服务器本地（权限最小化），严禁提交至 Git 仓库或出现在公开 Issue/PR 中。
