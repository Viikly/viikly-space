# viikly.com 个人品牌数字矩阵

本项目为 **`viikly.com`**（新海诚式晴空水波与玻璃棱镜传送门）与 **`me.viikly.com`**（白昼机能风二次元 FUI + Bento 个人主页及隐身后台）的一体化 `pnpm` Monorepo 全栈工程，专为中国大陆个人备案合规与 **阿里云 2核2G / 40GB ECS** 极致低内存占用设计。

- **GitHub 仓库**：`https://github.com/Viikly/viikly-space.git`
- **协作与 PR 规范手册**：请阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)
- **AI 编程代理接手指南**：请阅读 [AGENTS.md](./AGENTS.md)

---

## 目录结构

```text
viikly-space/
├── .github/workflows/deploy.yml   # GitHub Actions 云端编译并同步至 ECS
├── apps/
│   ├── portal/                    # 主域名 viikly.com（GLSL 晴空水波传送门）
│   ├── me/                        # me.viikly.com（BA/终末地风 FUI 主页 + 懒加载 /manage-portal）
│   └── server/                    # Hono + Node.js 原生 node:sqlite (WAL) 轻量后端
├── packages/
│   └── shared/                    # 共享 TypeScript 类型与 Zod 校验契约
└── deploy/
    ├── nginx/viikly-main.conf     # 主域名 + me 子域名生产 Nginx（含 Basic Auth）
    ├── nginx/subdomain.conf.example # 未来新子域名（如 aster.viikly.com）接入模板
    ├── systemd/viikly-api.service # 后端守护进程（MemoryMax=256M）
    └── scripts/setup-ecs.sh       # 2C2G ECS 一键初始化脚本
```

---

## 本地开发

> 环境要求：Node.js `>= 22.13`（推荐 `24 LTS`），`pnpm 10+`（或 `corepack pnpm`）。

```bash
# 1. 复制环境变量
cp .env.example .env

# 2. 安装依赖
pnpm install

# 3. 并行启动后端 (3100)、主站 (5173) 与个人主页 (5174)
pnpm dev
```

- 主域名预览：`http://localhost:5173`
- 个人主页预览：`http://localhost:5174`
- 隐藏后台预览：`http://localhost:5174/manage-portal`（默认开发密钥见 `.env.example` 中的 `ADMIN_SECRET`）

---

## 阿里云 2C2G ECS 首次部署指南

### 1. 阿里云 DNS 解析
在阿里云云解析 DNS 添加 3 条 **A 记录** 指向 ECS 公网 IP：
- `@` → `<ECS_IP>`
- `www` → `<ECS_IP>`
- `*` → `<ECS_IP>`（泛解析，之后新上线任何子域名都无需再配 DNS）

### 2. 初始化服务器环境
登录 ECS（Ubuntu 22.04/24.04 或 Debian 12）：
```bash
sudo bash deploy/scripts/setup-ecs.sh
```

### 3. 申请泛域名 HTTPS 证书（`acme.sh` + 阿里云 DNS）
```bash
curl https://get.acme.sh | sh
source ~/.bashrc

export Ali_Key="你的阿里云AccessKeyId"
export Ali_Secret="你的阿里云AccessKeySecret"

~/.acme.sh/acme.sh --issue --dns dns_ali -d viikly.com -d '*.viikly.com'
~/.acme.sh/acme.sh --install-cert -d viikly.com \
  --fullchain-file /etc/nginx/ssl/viikly.com/fullchain.pem \
  --key-file       /etc/nginx/ssl/viikly.com/privkey.pem \
  --reloadcmd     "systemctl reload nginx"
```

### 4. 配置隐身后台第一道锁（HTTP Basic Auth）与环境变量
```bash
# 创建 Basic Auth 访问账密
sudo htpasswd -c /etc/nginx/.viikly_htpasswd admin

# 创建后端环境变量
sudo tee /opt/viikly/.env > /dev/null <<'EOF'
NODE_ENV=production
PORT=3100
HOST=127.0.0.1
DATA_DIR=/var/lib/viikly
UPLOAD_DIR=/var/lib/viikly/uploads
ADMIN_SECRET=请替换为32位以上高强度随机密钥
CORS_ORIGINS=https://viikly.com,https://me.viikly.com
EOF
sudo chmod 600 /opt/viikly/.env
sudo chown www-data:www-data /opt/viikly/.env
```

### 5. 启用 Nginx 与 systemd 服务
```bash
sudo cp deploy/nginx/viikly-main.conf /etc/nginx/conf.d/viikly-main.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

sudo cp deploy/systemd/viikly-api.service /etc/systemd/system/viikly-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now viikly-api
```

### 6. 配置 GitHub Actions 自动部署
在 GitHub 仓库 `Settings -> Secrets and variables -> Actions` 添加：
- `ECS_HOST`：服务器公网 IP
- `ECS_USER`：SSH 登录用户名（如 `ubuntu` 或有 sudo 免密权限的部署用户）
- `ECS_PORT`：SSH 端口（默认 `22`）
- `ECS_SSH_KEY`：SSH 私钥全文

推送至 `main` 分支后，GitHub Actions 会自动在云端完成编译并增量同步至服务器。

---

## 3 步上线新子域名项目（如 `aster.viikly.com`）

1. 将新项目构建产物放入 `/var/www/aster`（或将后端运行在 ECS 本地端口如 `127.0.0.1:4000`）。
2. 复制 `deploy/nginx/subdomain.conf.example` 为 `/etc/nginx/conf.d/aster.conf`，修改域名后执行 `sudo nginx -t && sudo systemctl reload nginx`。
3. 访问 `https://me.viikly.com/manage-portal` 新增一条项目记录并勾选展示到传送门/个人主页即可生效。
