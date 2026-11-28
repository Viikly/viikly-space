# 归档目录：阿里云 ECS / Docker 部署方案

本目录保留了从阿里云 2C2G ECS 迁移至 Cloudflare 全家桶之前的原生 `systemd` + Nginx 与 Docker Compose 部署配置文件，以便未来需要迁回传统 VPS 时快速恢复：

- `deploy/nginx/`：宿主机与 Docker 版 Nginx 站点配置（含分级限流、反扫描与泛域名 TLS 模板）
- `deploy/systemd/viikly-api.service`：Node 24 + `node:sqlite` (WAL) 后端守护单元
- `deploy/scripts/setup-ecs.sh` & `backup-ecs.sh`：ECS 初始化与每日热备份脚本
- `Dockerfile` / `docker-compose.yml` / `.dockerignore`：容器化部署编排
- `DEPLOY.md`：原 ECS 完整部署与运维手册

> 当前主架构已切换为 **Cloudflare Pages + Workers + D1 + R2**，最新上线步骤请参考根目录 [docs/DEPLOY-CLOUDFLARE.md](../../docs/DEPLOY-CLOUDFLARE.md)。
