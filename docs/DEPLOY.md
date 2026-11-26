# DEPLOY.md — 阿里云 2核2G / 40GB ECS 生产部署指南

本指南覆盖 `viikly.com`（**Viikly的学习笔记**，`闽ICP备2026046989号-1`）与 `me.viikly.com`（个人档案、Markdown 学习手记、作品墙与隐藏管理台）的两种生产部署方式：**原生 systemd + Nginx（最省内存，推荐）** 与 **Docker Compose（镜像一键发布）**。

---

## 1. 硬件预算与架构适配（2C2G / 40GB）

| 组件 | 内存限制 | 持久化位置 | 说明 |
| :--- | :--- | :--- | :--- |
| Node.js 24 Hono API + `node:sqlite` (WAL) | ~70MB（上限 `256M–384M`） | `/var/lib/viikly/viikly.db` & `uploads/` | 零 MySQL/Redis 守护进程开销 |
| Nginx 双域名反代与静态直出 | ~20MB（上限 `128M`） | `/var/www/viikly/{portal,me}` | Gzip + `.woff2`/`.webp`/`.svg` 365 天强缓存 |
| 2GB Swap 保护 | 2GB | `/swapfile` | 防止突发构建或并发探测导致 OOM |

---

## 2. 一次性服务器前置准备

### 2.1 初始化环境（Swap、Node 24、Nginx、目录权限）

```bash
sudo bash deploy/scripts/setup-ecs.sh
```

### 2.2 申请 `*.viikly.com` 泛域名 HTTPS 证书

将证书存放至 `/etc/nginx/ssl/viikly.com/fullchain.pem` 与 `privkey.pem`（推荐 `acme.sh --dns dns_ali` 自动续期）。

### 2.3 配置隐藏管理后台第一重密码锁（Basic Auth）

```bash
sudo htpasswd -c /etc/nginx/.viikly_htpasswd viikly
```

### 2.4 生成 `.env` 环境变量（严禁提交仓库）

```dotenv
NODE_ENV=production
PORT=3100
HOST=127.0.0.1
DATA_DIR=/var/lib/viikly
UPLOAD_DIR=/var/lib/viikly/uploads
ADMIN_SECRET=替换为至少32位随机高强度密钥
CORS_ORIGINS=https://viikly.com,https://me.viikly.com
```

---

## 3. 方式 A：原生 `systemd` + 宿主机 Nginx（推荐）

1. 复制构建产物或由 `.github/workflows/deploy.yml` 自动同步：
   - API 服务端代码：`apps/server/dist` + `node_modules` → `/opt/viikly/server/`
   - 主站前端静态包：`apps/portal/dist/*` → `/var/www/viikly/portal/`
   - 个人页前端静态包：`apps/me/dist/*` → `/var/www/viikly/me/`
2. 安装服务与 Nginx 站点配置：

```bash
sudo cp deploy/systemd/viikly-api.service /etc/systemd/system/viikly-api.service
sudo cp deploy/nginx/viikly-main.conf /etc/nginx/conf.d/viikly-main.conf
sudo systemctl daemon-reload
sudo systemctl enable --now viikly-api
sudo nginx -t && sudo systemctl reload nginx
```

---

## 4. 方式 B：Docker Compose 容器化部署

1. 在项目根目录放置 `.env`（至少包含 `ADMIN_SECRET=...`），确认 `./data` 存在并可写：

```bash
mkdir -p data/uploads
docker compose up -d --build
```

2. 查看服务健康与内存占用：

```bash
docker compose ps
docker stats --no-stream
```

- SQLite 数据库（`viikly.db`、`viikly.db-wal`、`viikly.db-shm`）与上传 WebP 图片持久化于宿主机 `./data`，容器重建零数据丢失。
- `api` 容器限制 `384M`、`nginx` 容器限制 `128M`，总计严格控制在 2C2G 安全水位内。

---

## 5. 上线后必检验证清单

1. **主站隔离验证**：`curl -I https://viikly.com/manage-portal` 与 `https://viikly.com/api/admin/snapshot` 均返回 `404`。
2. **个人页公网健康**：访问 `https://viikly.com` 与 `https://me.viikly.com`，确认底部备案名称为 `Viikly的学习笔记`，备案号 `闽ICP备2026046989号-1` 链接至 `https://beian.miit.gov.cn/`，且公开页面无任何登录入口。
3. **实时探针与手记接口**：
   - `curl https://viikly.com/api/public/probe` 返回子域名延迟数据（60 秒缓存生效）。
   - `curl https://me.viikly.com/api/public/notes` 返回已发布学习手记。
4. **管理控制台备份与定时全量快照**：通过 `https://me.viikly.com/manage-portal`（Basic Auth + `ADMIN_SECRET` 双重校验）点击「导出 SQLite 备份」，验证可下载完整 `.db` 单文件快照；生产 ECS 建议每日通过 `cron` 定时运行全量备份脚本（同时导出 WAL 一致性 `.db` 快照与 `/var/lib/viikly/uploads/` 图片目录），并保留定期在测试环境解压恢复验证：

```bash
# 每日 03:30 备份 SQLite 快照 + uploads 图片（保留 14 天）
30 3 * * * /usr/bin/bash /opt/viikly/deploy/scripts/backup-ecs.sh >> /var/log/viikly-backup.log 2>&1
```

---

## 6. 抗爆破、反扫描与按量带宽风控建议

1. **Nginx 行为级限流（不封禁境外正常访客）**：`deploy/nginx/viikly-main.conf` 已内置分级 `limit_req`（后台 `15r/m`、API `10r/s`、静态资源 `30r/s`）与并发上限（`limit_conn 30`），对直接扫 IP、未知 Host 握手及 `/.env`、`/.git`、`*.php` 等扫描路径直接返回 `444` 静默断连。
2. **宿主机 `fail2ban` 自动拉黑**：建议启用 `sshd`、`nginx-http-auth` 与 `viikly-ratelimit`（盯住持续触发 `429` 的 IP）并配合 `ufw` 封禁 6 小时，同时在 `ignoreip` 中保留 `127.0.0.1/8`、`::1` 与管理专用虚拟网段（如 `100.64.0.0/10`）。
3. **按量计费带宽上限保护**：若 ECS 采用按使用流量计费，建议在云控制台将公网带宽峰值调至贴合实际需求的合理区间（例如 `10–20 Mbps`）并开启账户余额/消费预警，防止脚本恶意压测在账单延迟出账期间消耗超额流量。
