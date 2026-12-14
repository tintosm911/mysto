#!/usr/bin/env bash
# ============================================================
# 天机道长 · 数据库备份
# ============================================================
# 备份 SQLite 到 backups/ 并按天保留。
# ⚠ 这个目录只在同一台机器上 —— 必须再同步一份到异地（见 upload-backup.sh）
#
# 用法：
#   bash /opt/tianji-bot/deploy/backup.sh
#
# 加 cron（每天 3:17，错开整点）：
#   17 3 * * * /opt/tianji-bot/deploy/backup.sh
#
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/tianji-bot}"
DB="$APP_DIR/db/tianji.db"
BAK_DIR="$APP_DIR/backups"
KEEP_DAYS="${KEEP_DAYS:-14}"

[[ -f "$DB" ]] || { echo "[x] 找不到数据库 $DB" >&2; exit 1; }

mkdir -p "$BAK_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="$BAK_DIR/tianji-$STAMP.db"

# ★ 用 sqlite3 的 .backup 而不是 cp：
#   WAL 模式下直接 cp 可能拷到不一致的快照（-wal 里还有没合并的事务）。
#   机器上没装 sqlite3 命令行时，退回「停服务 → cp → 起服务」。
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB" ".backup '$OUT'"
else
  echo "[!] 没装 sqlite3 命令行，改用「停服务 → 拷贝 → 起服务」"
  systemctl stop tianji-bot
  cp "$DB" "$OUT"
  systemctl start tianji-bot
fi

gzip -f "$OUT"
chmod 600 "$OUT.gz"

echo "[✓] 备份完成：$OUT.gz"

# 清理过期备份
find "$BAK_DIR" -name 'tianji-*.db.gz' -type f -mtime "+$KEEP_DAYS" -delete
COUNT="$(find "$BAK_DIR" -name 'tianji-*.db.gz' -type f | wc -l)"
echo "[✓] 当前保留 $COUNT 份（保留 $KEEP_DAYS 天）"
