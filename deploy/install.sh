#!/usr/bin/env bash
# ============================================================
# 天机道长 · VPS 一键安装（systemd + venv 路线）
# ============================================================
# 在**全新的** Ubuntu 22.04/24.04 服务器上以 root 执行：
#   bash deploy/install.sh
#
# 做完这套，机器上会有：
#   · /opt/tianji-bot          代码 + 虚拟环境（只读给服务进程）
#   · /etc/tianji-bot/env     密钥（root:tianji 0600，不在代码目录）
#   · tianji-bot.service      systemd 服务
#   · /var/www/tianji-ge      静态站
#   · nginx 同域反代 + certbot 自动 HTTPS
#
# 幂等：重复跑安全（会跳过已完成的步骤）。

set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/tintosm911/mysto.git}"
REPO_BRANCH="${REPO_BRANCH:-main}"
APP_DIR="${APP_DIR:-/opt/tianji-bot}"
WEB_DIR="${WEB_DIR:-/var/www/tianji-ge}"
ENV_DIR="${ENV_DIR:-/etc/tianji-bot}"
DOMAIN="${DOMAIN:-mysto.fun}"
SERVICE_USER="tianji"

log()  { printf '\n\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[!]\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m[x]\033[0m %s\n' "$*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "请用 root 执行（sudo bash deploy/install.sh）"

# ---------------------------------------------------------------
log "1/9 系统包"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq \
  python3 python3-venv python3-pip \
  nginx certbot python3-certbot-nginx \
  git curl ca-certificates ufw rsync

# ---------------------------------------------------------------
log "2/9 防火墙（只开 SSH / HTTP / HTTPS）"
ufw --force reset >/dev/null 2>&1 || true
ufw default deny incoming >/dev/null
ufw default allow outgoing >/dev/null
ufw allow OpenSSH >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw --force enable >/dev/null
ufw status verbose || true

# ---------------------------------------------------------------
log "3/9 服务账号"
if ! id -u "$SERVICE_USER" >/dev/null 2>&1; then
  useradd --system --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$SERVICE_USER"
fi

# ---------------------------------------------------------------
log "4/9 代码"
# 允许 REPO_URL 指向一个本地 git bundle。
# 为什么需要：代码还没推上远端（或远端落后于本机）时，直接从 GitHub clone
# 会拉到旧版本 —— 那是最容易踩的坑：照文档部署，部署出来的却是两个月前的代码。
# bundle 是本机验证过的那份代码的完整快照，服务器拿到的就是它。
IS_BUNDLE=0
if [[ "$REPO_URL" == *.bundle ]]; then
  IS_BUNDLE=1
fi
if [[ -d "$APP_DIR/.git" ]]; then
  git -C "$APP_DIR" remote set-url origin "$REPO_URL" 2>/dev/null || true
  if [[ $IS_BUNDLE -eq 1 ]]; then
    # bundle 是只读快照，不能 pull，只能按提交取
    git -C "$APP_DIR" fetch origin "$REPO_BRANCH"
    git -C "$APP_DIR" checkout -B "$REPO_BRANCH" FETCH_HEAD
  else
    git -C "$APP_DIR" fetch --all --tags
    git -C "$APP_DIR" checkout "$REPO_BRANCH"
    git -C "$APP_DIR" pull --ff-only origin "$REPO_BRANCH"
  fi
else
  mkdir -p "$APP_DIR"
  if [[ $IS_BUNDLE -eq 1 ]]; then
    # 本地源不用 --depth（bundle 也没有 shallow 支持）
    git clone --branch "$REPO_BRANCH" "$REPO_URL" "$APP_DIR"
  else
    git clone --depth 1 --branch "$REPO_BRANCH" "$REPO_URL" "$APP_DIR"
  fi
fi

# ---------------------------------------------------------------
log "5/9 虚拟环境与依赖"
cd "$APP_DIR"
python3 -m venv .venv
./.venv/bin/pip install -q --upgrade pip
./.venv/bin/pip install -q -r requirements.txt

mkdir -p "$APP_DIR/db"

# ---------------------------------------------------------------
log "6/9 密钥文件"
mkdir -p "$ENV_DIR"
if [[ ! -f "$ENV_DIR/env" ]]; then
  cp "$APP_DIR/.env.example" "$ENV_DIR/env"
  chmod 640 "$ENV_DIR/env"
  chown root:"$SERVICE_USER" "$ENV_DIR/env"
  warn "已生成 $ENV_DIR/env（来自 .env.example），请务必现在填密钥，否则服务起不来"
else
  echo "  已存在 $ENV_DIR/env，跳过（不覆盖你已填的密钥）"
fi

# ---------------------------------------------------------------
log "7/9 systemd"
install -m 0644 "$APP_DIR/deploy/tianji-bot.service" /etc/systemd/system/tianji-bot.service
systemctl daemon-reload
systemctl enable tianji-bot >/dev/null

chown -R "$SERVICE_USER":"$SERVICE_USER" "$APP_DIR/db"
chmod 700 "$APP_DIR/db"

# ---------------------------------------------------------------
log "8/9 静态站"
# 前端已按拍板并入 mysto 仓库的 web/ 子目录；这里从同一份仓库取，
# 保证前后端版本永远对得上（不会出现「前端比后端新一版」的情况）。
mkdir -p "$WEB_DIR"
if [[ -d "$APP_DIR/web" ]]; then
  echo "  从 $APP_DIR/web 同步静态站"
  rsync -a --delete "$APP_DIR/web/" "$WEB_DIR/"
elif [[ -n "${WEB_REPO_URL:-}" ]]; then
  echo "  从独立前端仓库 $WEB_REPO_URL 同步"
  rm -rf /opt/tianji-ge-src
  git clone --depth 1 "$WEB_REPO_URL" /opt/tianji-ge-src
  rsync -a --delete /opt/tianji-ge-src/ "$WEB_DIR/"
else
  die "找不到静态站：$APP_DIR/web 不存在，也没给 WEB_REPO_URL。请先把前端并入仓库 web/ 子目录。"
fi
# 静态站由 root 拥有，服务进程不需要写
chown -R root:root "$WEB_DIR"

# ---------------------------------------------------------------
# 把 API 基址从演示模式改成正式基址。
# 仓库里的默认值是 ''（演示模式，一个网络请求都不发）——
# 不改的话，上线的是一个「页面能开、按钮能点、但永远收不到数据」的站，
# 而且全程不报错。改完立刻回读校验，校验不过直接中止安装。
bash "$APP_DIR/deploy/set-api-base.sh" "$WEB_DIR"

# ---------------------------------------------------------------
log "9/9 nginx + HTTPS"
cat > /etc/nginx/sites-available/tianji <<NGINXEOF
$(cat "$APP_DIR/deploy/nginx.conf")
NGINXEOF
ln -sf /etc/nginx/sites-available/tianji /etc/nginx/sites-enabled/tianji
rm -f /etc/nginx/sites-enabled/default
nginx -t

# 证书还没签发时，先用 80 端口的站点跑起来
systemctl reload nginx || systemctl restart nginx

echo
log "最后一步：签发 HTTPS 证书"
cat <<EOF

  DNS A 记录已指向本机后，执行：

    certbot --nginx -d ${DOMAIN} -d www.${DOMAIN} \\
      --agree-tos -m support@${DOMAIN} --redirect

  然后填密钥并重启：

    nano ${ENV_DIR}/env
    systemctl restart tianji-bot

  自检：

    curl -s http://127.0.0.1:7860/api/health
    systemctl status tianji-bot
    journalctl -u tianji-bot -f

EOF
