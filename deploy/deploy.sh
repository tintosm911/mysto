#!/usr/bin/env bash
# ============================================================
# 天机道长 · 更新部署（systemd + venv 路线）
# ============================================================
# 拉新代码 → 装依赖 → 重启 → 健康检查 → 自动回滚
#
# 用法（服务器上）：
#   bash /opt/tianji-bot/deploy/deploy.sh
#
# 失败自动回滚到上一个提交 —— 上线时最怕「更新完服务起不来」。

set -euo pipefail

APP_DIR="${APP_DIR:-/opt/tianji-bot}"
WEB_DIR="${WEB_DIR:-/var/www/tianji-ge}"
BRANCH="${BRANCH:-main}"

log()  { printf '\n\033[1;36m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[!]\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31m[x]\033[0m %s\n' "$*" >&2; exit 1; }

cd "$APP_DIR"

# ---------- 记住当前提交，失败时回滚 ----------
PREV_COMMIT="$(git rev-parse HEAD)"
log "当前提交 $PREV_COMMIT"

health_ok() {
  # 给服务 10 秒启动时间
  for _ in $(seq 1 10); do
    if curl -fsS --max-time 3 http://127.0.0.1:7860/api/health >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  return 1
}

rollback() {
  warn "健康检查未通过，回滚到 $PREV_COMMIT"
  git -C "$APP_DIR" checkout --detach "$PREV_COMMIT" || true
  "$APP_DIR/.venv/bin/pip" install -q -r "$APP_DIR/requirements.txt" || true
  systemctl restart tianji-bot || true
  if health_ok; then
    warn "已回滚并恢复正常"
  else
    warn "回滚后仍不健康，请人工介入：journalctl -u tianji-bot -n 100"
  fi
}

# ---------- 拉代码 ----------
log "拉取最新代码"
# origin 指向本地 bundle 时不能 pull（bundle 是只读快照），只能按提交取
if [[ "$(git remote get-url origin)" == *.bundle ]]; then
  git fetch origin "$BRANCH"
  git checkout -B "$BRANCH" FETCH_HEAD
else
  git fetch --all --tags
  git checkout "$BRANCH"
  git pull --ff-only origin "$BRANCH"
fi

# ---------- 依赖 ----------
log "更新依赖"
./.venv/bin/pip install -q --upgrade pip
./.venv/bin/pip install -q -r requirements.txt

# ---------- 静态站 ----------
# 前端与后端在同一份仓库（web/ 子目录）——一次拉取，两边版本永远一致。
if [[ -d "$APP_DIR/web" ]]; then
  log "同步静态站"
  mkdir -p "$WEB_DIR"
  rsync -a --delete "$APP_DIR/web/" "$WEB_DIR/"
  chown -R root:root "$WEB_DIR"
  # ★ 关键：rsync --delete 会把部署时改写的 API 基址覆盖回仓库里的演示模式。
  # 不重新注入的话，站点会在每次更新后静默退化成「不联网的演示站」。
  bash "$APP_DIR/deploy/set-api-base.sh" "$WEB_DIR"
fi

# ---------- 重启 ----------
log "重启后端"
systemctl restart tianji-bot

log "健康检查"
if health_ok; then
  log "✓ 服务健康"
  curl -s http://127.0.0.1:7860/api/health; echo
  echo
  log "部署完成：$(git -C "$APP_DIR" rev-parse --short HEAD)"
else
  rollback
  exit 1
fi

# ---------- 顺手提醒备份 ----------
log "数据库备份"
if [[ -f "$APP_DIR/db/tianji.db" ]]; then
  mkdir -p "$APP_DIR/backups"
  cp "$APP_DIR/db/tianji.db" "$APP_DIR/backups/tianji-$(date +%Y%m%d-%H%M%S).db"
  echo "  已备份到 $APP_DIR/backups/"
  echo "  ⚠ 这个目录不进 git，记得同步到异地 / 对象存储"
fi
