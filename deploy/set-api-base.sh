#!/usr/bin/env bash
# 把部署产物里的 API 基址设成同域反代（默认 /api）
#
# 为什么必须有这一步
# ====================
# 静态站没有构建步骤，没法像后端那样按 DEPLOY_ENV 注入环境变量，
# 所以仓库里只能写死一份基址。而仓库里的默认值是 ''（演示模式）——
# 演示模式下一个网络请求都不发：聊天不通、支付不通、许愿池不扣款。
#
# 于是「代码上线了，但站点其实是演示模式」就成了一个**静默失败**：
# 页面照常打开、按钮照常能点，只是永远收不到数据，也不会报错。
#
# 所以这个脚本在部署时改写基址，**改完立刻回读校验**，
# 校验不过直接退出 —— 不允许把演示模式带上线。
#
# 用法：set-api-base.sh <web_dir>       （API_BASE 可覆盖，默认 /api）
set -euo pipefail

WEB_DIR="${1:?用法: set-api-base.sh <web_dir>}"
API_BASE="${API_BASE:-/api}"

die() { printf '\033[1;31m[x]\033[1m %s\n' "$*" >&2; exit 1; }

# 用了 config.js 的页面 = 会发网络请求的页面，少一个都不行
PAGES=(index.html pay-preview.html pay-success.html)

echo "    设置 API 基址 → $API_BASE"

for page in "${PAGES[@]}"; do
  f="$WEB_DIR/$page"
  [[ -f "$f" ]] || die "$page 不存在（部署产物不完整）"

  if grep -q "window.TIANJI_API_BASE = '$API_BASE'" "$f"; then
    echo "      $page 已是 $API_BASE"
    continue
  fi

  if grep -q "window.TIANJI_API_BASE = ''" "$f"; then
    # 仓库里的内联覆盖：把演示模式改成正式基址。
    # 整行替换（.* 到行尾）—— 否则部署后残留一句「留空 = 演示模式」在正式站上误导人。
    sed -i "s|window\.TIANJI_API_BASE = '';.*|window.TIANJI_API_BASE = '$API_BASE';|" "$f"
  else
    # 没有内联覆盖（会回落 config.js 的默认空串 = 演示模式）→ 在 </body> 前补一行。
    # 放在 </body> 前是安全的：内联脚本先跑，defer 的 config.js 随后读到它。
    sed -i "s|</body>|<script>window.TIANJI_API_BASE = '$API_BASE';</script>\n</body>|" "$f"
  fi

  grep -q "window.TIANJI_API_BASE = '$API_BASE'" "$f" \
    || die "$page 的 API 基址改写失败 —— 不能带着演示模式上线"
  echo "      $page → $API_BASE"
done

# 回读校验：三个页面都必须指向正式基址
for page in "${PAGES[@]}"; do
  f="$WEB_DIR/$page"
  [[ -f "$f" ]] || die "$page 不存在"
  grep -q "window.TIANJI_API_BASE = '$API_BASE'" "$f" \
    || die "$page 仍是演示模式 —— 上线后聊天/支付全废且不报错"
done

echo "    API 基址全部为 $API_BASE ✓"
