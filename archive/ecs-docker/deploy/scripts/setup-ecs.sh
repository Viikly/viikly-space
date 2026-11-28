#!/usr/bin/env bash
set -euo pipefail

echo ">>> [1/5] 检查并配置 2GB Swap（保护 2核2G ECS 防 OOM）..."
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo ">>> [2/5] 安装 Nginx、apache2-utils 与基础工具..."
apt-get update -y
apt-get install -y nginx apache2-utils curl ca-certificates gnupg socat

echo ">>> [3/5] 安装 Node.js 24 LTS（若未安装）..."
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
fi

echo ">>> [4/5] 创建运行目录与数据持久化权限..."
mkdir -p /var/www/viikly/portal /var/www/viikly/me
mkdir -p /opt/viikly/server /var/lib/viikly/uploads
mkdir -p /etc/nginx/ssl/viikly.com
chown -R www-data:www-data /var/lib/viikly /opt/viikly /var/www/viikly

echo ">>> [5/5] 初始化完成！接下来请按顺序完成 3 个一次性动作："
echo "  1) 使用 acme.sh 申请 *.viikly.com 泛域名证书到 /etc/nginx/ssl/viikly.com/"
echo "  2) 创建 Basic Auth 密码文件: sudo htpasswd -c /etc/nginx/.viikly_htpasswd admin"
echo "  3) 创建 /opt/viikly/.env 并启用 viikly-api.service 与 nginx（详见 README.md）"
