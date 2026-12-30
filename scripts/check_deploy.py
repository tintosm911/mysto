#!/usr/bin/env python3
"""天机道长 · 部署配置门禁

为什么需要这个门禁
==================

部署事故里最贵的两类，都不是「代码写错」，而是「配置看着对、线上悄悄坏」：

1. **密钥进镜像层** —— `.env` 被 `.gitignore` 忽略了，但 Docker 的 ``COPY . .``
   读的是**文件系统**不是 git。没有 ``.dockerignore`` 时，密钥就烤进了镜像层，
   任何能拉到镜像的人都能 ``docker history`` 出来。

2. **PUBLIC_BASE_URL 静默回落 localhost** —— 支付渠道的 notify_url / return_url
   会指向 localhost，回调永远收不到，订单永远停在 pending，
   而且**不报任何错**，只在真实交易那一刻才暴露。

这两类都不该靠「上线时记得检查」。本门禁把它们变成 CI 里的硬失败。

检查项
======

[A] 容器构建
[B] 编排
[C] systemd 服务
[D] nginx 反代
[E] 生产配置 fail-fast（含 5 组正负向验证）
[F] 环境变量样例
[G] 文档引用的文件（防空头引用）
[H] 合并后的仓库结构（前后端同仓）

用法：python scripts/check_deploy.py
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

FAILURES: list[str] = []
PASSED = 0


def check(cond: bool, label: str, detail: str = "") -> bool:
    global PASSED
    if cond:
        PASSED += 1
        print(f"  \033[32m✓\033[0m {label}")
        return True
    msg = f"{label}" + (f" —— {detail}" if detail else "")
    FAILURES.append(msg)
    print(f"  \033[31m✗\033[0m {msg}")
    return False


def read(rel: str) -> str:
    p = ROOT / rel
    return p.read_text(encoding="utf-8") if p.exists() else ""


def section(title: str) -> None:
    print(f"\n\033[1m[{title}]\033[0m")


# ============================================================
# [A] 容器构建
# ============================================================
section("[A] 容器构建")

di = read(".dockerignore")
check(bool(di), ".dockerignore 存在", "缺失 → .env 会被 COPY 进镜像层")
if di:
    lines = [l.strip() for l in di.splitlines()]
    check(".env" in lines, ".dockerignore 排除了 .env",
          "缺失 → 密钥进镜像层（.gitignore 挡不住 Docker 的 COPY）")
    check(any(l.startswith("*.db") or l.startswith("db/*.db") for l in lines),
          ".dockerignore 排除了数据库文件", "缺失 → 数据库被烤进镜像")
    check(".git" in lines, ".dockerignore 排除了 .git", "缺失 → 整个 git 历史进镜像")

df = read("Dockerfile")
check(bool(df), "Dockerfile 存在")
if df:
    user_lines = [l.strip() for l in df.splitlines() if l.strip().upper().startswith("USER ")]
    check(bool(user_lines) and user_lines[-1].lower() != "user root",
          "Dockerfile 最后一个 USER 不是 root",
          f"当前：{user_lines[-1] if user_lines else '（没有 USER 指令）'}")
    check("HEALTHCHECK" in df, "Dockerfile 有 HEALTHCHECK", "编排器无法判断服务是否就绪")
    check("EXPOSE 7860" in df, "Dockerfile 声明了 EXPOSE 7860")
    check("DEPLOY_ENV=prod" in df, "Dockerfile 设置了 DEPLOY_ENV=prod",
          "缺失 → 生产配置校验不会生效")
    check("/app/db" in df, "Dockerfile 声明了数据库目录", "缺失 → 订单数据无处持久化")

# ============================================================
# [B] 编排
# ============================================================
section("[B] 编排")

dc = read("docker-compose.yml")
check(bool(dc), "docker-compose.yml 存在")
if dc:
    check("tianji-db" in dc and "/app/db" in dc,
          "compose 给数据库目录挂了卷", "缺失 → docker compose down 一次就丢单")
    check("127.0.0.1:7860:7860" in dc,
          "7860 只绑回环地址", "缺失 → 后端端口直接暴露公网")
    check("env_file" in dc and ".env" in dc, "compose 用 env_file 注入密钥")
    check("DEPLOY_ENV" in dc and "prod" in dc, "compose 设置了 DEPLOY_ENV=prod")
    check("restart: always" in dc.replace(" ", " "), "compose 设了 restart: always")

# ============================================================
# [C] systemd
# ============================================================
section("[C] systemd 服务")

sv = read("deploy/tianji-bot.service")
check(bool(sv), "deploy/tianji-bot.service 存在")
if sv:
    user = ""
    for line in sv.splitlines():
        if line.strip().startswith("User="):
            user = line.split("=", 1)[1].strip()
    check(user not in ("", "root"), "systemd 用非 root 运行", f"当前 User={user or '（未设）'}")
    check("ProtectSystem=strict" in sv, "systemd 开了 ProtectSystem=strict",
          "缺失 → 进程可改整个文件系统")
    check("ReadWritePaths=" in sv and "/opt/tianji-bot/db" in sv,
          "systemd 只放开数据库目录可写", "缺失 → 数据库写不进去，或全盘可写")
    check("Restart=always" in sv, "systemd 配了自动重启")
    check("EnvironmentFile=/etc/tianji-bot/env" in sv,
          "密钥放在 /etc/tianji-bot/env（不在代码目录）",
          "缺失 → 密钥会进 git / 备份 / 镜像")
    check("NoNewPrivileges=true" in sv, "systemd 开了 NoNewPrivileges")
    check("CapabilityBoundingSet=" in sv, "systemd 清空了 capability 集合")
    check("MemoryMax=" in sv, "systemd 设了内存上限")

# ============================================================
# [D] nginx
# ============================================================
section("[D] nginx 反代")

ng = read("deploy/nginx.conf")
check(bool(ng), "deploy/nginx.conf 存在")
if ng:
    check("proxy_buffering off" in ng,
          "nginx 关闭了 proxy_buffering",
          "缺失 → /api/chat 的 SSE 会被缓冲，道长的回复变成一次性蹦出来")
    check("proxy_pass http://127.0.0.1:7860" in ng, "nginx 把 /api/ 反代到后端")
    check("location /api/" in ng, "nginx 有 /api/ location")
    check(".well-known/acme-challenge" in ng, "nginx 留了 ACME 校验路径",
          "缺失 → certbot 签不出证书")
    check("return 301 https://" in ng, "nginx 把 HTTP 跳到 HTTPS")
    check("ssl_protocols TLSv1.2 TLSv1.3" in ng, "nginx 只开 TLS 1.2/1.3")
    check("try_files $uri" in ng, "nginx 有静态站回退规则")
    check("proxy_read_timeout 300s" in ng, "nginx 给长对话留了足够超时")
    check("root /var/www/tianji-ge" in ng, "nginx 指向静态站目录")

# ============================================================
# [E] 生产配置 fail-fast
# ============================================================
section("[E] 生产配置 fail-fast")


def run_config(env_overrides: dict[str, str]) -> tuple[int, str]:
    """在子进程里 import config，返回 (退出码, 输出)。"""
    env = dict(os.environ)
    # 去掉可能从父进程继承的干扰项
    for k in ("PUBLIC_BASE_URL", "ALLOWED_ORIGINS", "DEPLOY_ENV"):
        env.pop(k, None)
    env.update(env_overrides)
    # 子进程强制 UTF-8 输出：Windows 默认 GBK 编不了错误信息里的中文
    env["PYTHONIOENCODING"] = "utf-8"
    proc = subprocess.run(
        [sys.executable, "-c", "import config; print('CONFIG_OK')"],
        cwd=str(ROOT), env=env,
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        timeout=60,
    )
    return proc.returncode, (proc.stdout or b"").decode("utf-8", errors="replace")


cfg_src = read("config.py")
check("_validate_prod_config" in cfg_src, "config.py 有生产配置校验函数")
check('DEPLOY_ENV' in cfg_src and 'IS_PROD' in cfg_src, "config.py 有 DEPLOY_ENV / IS_PROD 开关")

# E1：prod 且没配 PUBLIC_BASE_URL → 必须拒绝启动
code, out = run_config({"DEPLOY_ENV": "prod", "PUBLIC_BASE_URL": ""})
check(code != 0 and "PUBLIC_BASE_URL" in out,
      "prod 缺 PUBLIC_BASE_URL 时拒绝启动",
      f"退出码 {code}；输出：{out.strip()[:160]}")

# E2：prod 且用了 http → 必须拒绝启动
code, out = run_config({"DEPLOY_ENV": "prod", "PUBLIC_BASE_URL": "http://mysto.fun"})
check(code != 0 and "https" in out,
      "prod 用非 https 的 PUBLIC_BASE_URL 时拒绝启动",
      f"退出码 {code}；输出：{out.strip()[:160]}")

# E3：prod 且指向本机 → 必须拒绝启动
code, out = run_config({"DEPLOY_ENV": "prod", "PUBLIC_BASE_URL": "https://localhost:7860"})
check(code != 0, "prod 的 PUBLIC_BASE_URL 指向本机时拒绝启动", f"退出码 {code}")

# E4：prod 且 CORS 全开 → 必须拒绝启动
code, out = run_config({
    "DEPLOY_ENV": "prod",
    "PUBLIC_BASE_URL": "https://mysto.fun",
    "ALLOWED_ORIGINS": "*",
})
check(code != 0 and "CORS" in out,
      "prod 的 ALLOWED_ORIGINS 含 '*' 时拒绝启动",
      f"退出码 {code}；输出：{out.strip()[:160]}")

# E5：prod 且 ALLOWED_ORIGINS 不含本站 origin → 必须拒绝启动
code, out = run_config({
    "DEPLOY_ENV": "prod",
    "PUBLIC_BASE_URL": "https://mysto.fun",
    "ALLOWED_ORIGINS": "https://example.com",
})
check(code != 0 and "ALLOWED_ORIGINS" in out,
      "prod 的 ALLOWED_ORIGINS 不含本站 origin 时拒绝启动",
      f"退出码 {code}；输出：{out.strip()[:160]}")

# E6：配置齐全 → 必须能启动
code, out = run_config({
    "DEPLOY_ENV": "prod",
    "PUBLIC_BASE_URL": "https://mysto.fun",
    "ALLOWED_ORIGINS": "https://mysto.fun,https://www.mysto.fun",
})
check(code == 0 and "CONFIG_OK" in out,
      "prod 配置齐全时正常启动",
      f"退出码 {code}；输出：{out.strip()[:160]}")

# E7：dev 模式不得被这套校验拦住（否则打断本地开发和既有门禁）
code, out = run_config({"DEPLOY_ENV": "dev", "PUBLIC_BASE_URL": ""})
check(code == 0, "dev 模式不受生产校验影响（不打断本地开发）", f"退出码 {code}；输出：{out.strip()[:160]}")

# ============================================================
# [F] 环境变量样例
# ============================================================
section("[F] 环境变量样例")

ex = read(".env.example")
check(bool(ex), ".env.example 存在")
if ex:
    for key in ("PUBLIC_BASE_URL", "ALLOWED_ORIGINS", "DEPLOY_ENV"):
        check(key in ex, f".env.example 声明了 {key}")
    for key in (
        "SILICONFLOW_API_KEY", "HUPIJIAO_APP_ID", "HUPIJIAO_APP_SECRET",
        "LEMONSQUEEZY_API_KEY", "LEMONSQUEEZY_STORE_ID", "LEMONSQUEEZY_WEBHOOK_SECRET",
        "LEMONSQUEEZY_VARIANT_SINGLE", "LEMONSQUEEZY_VARIANT_MONTHLY",
        "LEMONSQUEEZY_VARIANT_YEARLY",
        "COINBASE_API_KEY", "COINBASE_WEBHOOK_SECRET",
    ):
        check(key in ex, f".env.example 声明了 {key}")

# ============================================================
# [G] 文档引用的文件必须真实存在
# ============================================================
section("[G] 文档引用的文件（防空头引用）")

# 背景：本项目出过两次「代码/文档引用了一份根本不存在的东西」——
#   1. 前端 compliance.js 引用了一份从未创建的 spec 文件；
#   2. DEPLOY.md 的 cron 示例引用了从未创建的 deploy/upload-backup.sh。
# 这类引用在文档里看起来完全合理，只有机器能查出来。
deploy_md = read("DEPLOY.md")
referenced_local = [
    "deploy/install.sh",
    "deploy/deploy.sh",
    "deploy/backup.sh",
    "deploy/tianji-bot.service",
    "deploy/nginx.conf",
    "scripts/check_deploy.py",
    "Dockerfile",
    "docker-compose.yml",
    ".dockerignore",
    ".env.example",
]
for rel in referenced_local:
    check((ROOT / rel).exists(), f"DEPLOY.md 引用的 {rel} 存在", "文件不存在 → 照文档操作必然失败")

# 扫描所有 markdown 里的仓库内相对路径引用
import re  # noqa: E402

# 合并后的仓库结构：ROOT 是仓库根（后端），ROOT/web 是前端。
# 前端有自己一整套 scripts/ tests/ assets/ docs/，所以每份文档的「仓库根」
# 必须按它所在的位置判定 —— 前端文档里的 `assets/x.js` 指的是 web/assets/x.js，
# 不是仓库根下的 assets/x.js。用错根就会把真实存在的文件报成缺失。
WEB_ROOT = ROOT / "web"
MD_FILES = (
    list(ROOT.glob("*.md"))
    + list(ROOT.glob("docs/**/*.md"))
    + list(WEB_ROOT.glob("*.md"))
    + list(WEB_ROOT.glob("docs/**/*.md"))
)
path_pattern = re.compile(
    r"`([A-Za-z0-9_./-]+\.(?:sh|py|md|yml|yaml|conf|service|example|js|mjs|html|css))`"
)
# 合并前是两个仓库，合并后前端在 web/ 下 —— 旧前缀映射到真实位置
LEGACY_PREFIX_MAP = {"tianji-bot/": ROOT, "tianji-ge/": WEB_ROOT}
KNOWN_DIRS = ("deploy/", "scripts/", "docs/", "tools/", "db/", "pay/",
              "assets/", "tests/", "web/")


def doc_base(md: Path) -> Path:
    """文档所属的仓库根：web/ 下的文档以 web/ 为根，其余以仓库根为根。"""
    try:
        md.relative_to(WEB_ROOT)
        return WEB_ROOT
    except ValueError:
        return ROOT


def resolve_ref(cand: str, base: Path) -> bool:
    """路径是否真实存在：文档自己的根 → 仓库根 → 前端目录 → 兄弟目录。"""
    for root in (base, ROOT, WEB_ROOT):
        if (root / cand).exists():
            return True
    try:
        for sibling in ROOT.parent.iterdir():
            if sibling.is_dir() and (sibling / cand).exists():
                return True
    except OSError:
        pass
    return False


missing_refs: list[str] = []
for md in MD_FILES:
    base = doc_base(md)
    text = md.read_text(encoding="utf-8")
    for m in path_pattern.finditer(text):
        cand = m.group(1)
        if cand.startswith(("http", "www", "mailto:")):
            continue
        if cand.startswith("/"):
            # 以 / 开头是站点绝对路径（如 `/terms.html`），不是仓库内路径
            continue
        # 旧仓库前缀 → 合并后的真实位置，映射后必须真的存在
        rewritten = cand
        for pref, target in LEGACY_PREFIX_MAP.items():
            if cand.startswith(pref):
                rest = cand[len(pref):]
                if not (target / rest).exists():
                    missing_refs.append(f"{md.relative_to(ROOT)} → {cand}（合并后位置也不存在）")
                rewritten = None
                break
        if rewritten is None:
            continue
        if "/" not in rewritten and not rewritten.startswith(KNOWN_DIRS):
            continue
        if not resolve_ref(rewritten, base):
            missing_refs.append(f"{md.relative_to(ROOT)} → {cand}")
check(not missing_refs, "所有 markdown 里的仓库内路径引用都真实存在",
      "缺失：" + "; ".join(missing_refs[:6]))

# ============================================================
section("[H] 合并后的仓库结构（前后端同仓）")
# ============================================================
# 背景：前端此前是独立仓库，只存在于某一台开发机的磁盘上。DEPLOY.md
# 写着「前端已并入 mysto 仓库的 web/ 子目录」，但那句话说早了 —— 仓库里
# 根本没有 web/ 目录。文档里的「已并入」必须为真，否则照文档操作必然扑空。
check(WEB_ROOT.is_dir(), "前端已真的并入 web/ 子目录",
      "web/ 不存在 → DEPLOY.md 说的「已并入」是空头声明")
check((WEB_ROOT / "index.html").exists(), "web/index.html 存在",
      "静态站入口缺失")
check((WEB_ROOT / "assets" / "config.js").exists(), "web/assets/config.js 存在",
      "API 基址的唯一真相源缺失")
check((WEB_ROOT / "tests").is_dir(), "web/tests/ 存在",
      "前端 158 项测试不在仓库里 → 门禁会漏掉前端")
check(not (WEB_ROOT / ".github").exists(),
      "web/.github 不存在",
      "GitHub 只跑仓库根目录的 workflows；放在 web/ 里的 workflow 永远不会执行")
root_ci = ROOT / ".github" / "workflows" / "ci.yml"
check(root_ci.exists(), "根目录 CI workflow 存在", "没有 CI → 门禁只跑在本地")
if root_ci.exists():
    ci_text = root_ci.read_text(encoding="utf-8")
    check("web/tests" in ci_text or "working-directory: web" in ci_text,
          "根 CI 里跑前端门禁",
          "根 CI 没跑前端门禁 → 前端改动没有云端把关")
    check("check_deploy" in ci_text and "check_sse" in ci_text,
          "根 CI 里跑后端部署与 SSE 门禁",
          "根 CI 漏了后端门禁")

# ============================================================
section("[I] 从 bundle 部署的能力（代码未推远端时的救命通道）")
# ============================================================
# 背景：远端仓库可能落后于本机（没 push、或 push 失败）。此时照 DEPLOY.md
# 的常规命令 clone，会拉到**旧版本**代码 —— 部署出来的站点是旧的，
# 而且全程不报错。这是最容易踩、也最难发现的坑。
# bundle 是本机那份代码的完整快照，服务器直接用它，拿到什么就是什么。
install_sh = (ROOT / "deploy" / "install.sh").read_text(encoding="utf-8")
deploy_sh = (ROOT / "deploy" / "deploy.sh").read_text(encoding="utf-8")
deploy_md = (ROOT / "DEPLOY.md").read_text(encoding="utf-8")

# 用正则 + 词边界，而不是字符串包含：
# "*.bundle" 是 "*.bundleX" 的子串，纯 contains 会让这条门禁永远为真（空断言）。
_bundle_re = re.compile(r'REPO_URL"?\s*==\s*\*\.bundle\b')
check(_bundle_re.search(install_sh) and "IS_BUNDLE" in install_sh,
      "install.sh 认得 .bundle 源",
      "install.sh 不支持 bundle → 代码没推远端时只能拉到旧版本")
check("FETCH_HEAD" in install_sh,
      "install.sh 对 bundle 源按提交取（不 pull）",
      "bundle 是只读快照，pull 会失败")
_deploy_bundle_re = re.compile(r'get-url origin\)"?\s*==\s*\*\.bundle\b')
check(_deploy_bundle_re.search(deploy_sh) and "FETCH_HEAD" in deploy_sh,
      "deploy.sh 对 bundle 源也能更新",
      "更新脚本没处理 bundle 源")
check("从 bundle 部署" in deploy_md and "mysto-" in deploy_md,
      "DEPLOY.md 写了 bundle 部署步骤",
      "文档没写这条 → 用户只会照 clone 那两行，部署出旧版本")
check("origin/main..HEAD" in deploy_md,
      "DEPLOY.md 提醒先确认远端是否落后",
      "不提醒的话，没 push 的人根本不知道该走哪条路")

# ============================================================
section("[J] API 基址注入（防「上线了却是演示模式」）")
# ============================================================
# 静态站没有构建步骤，仓库里只能写死一份 API 基址，而安全默认是空串
# （演示模式，一个网络请求都不发）。如果部署时不注入 /api，
# 上线的就是一个「页面能开、按钮能点、但永远收不到数据」的站 —— 不报错。
set_api = ROOT / "deploy" / "set-api-base.sh"
check(set_api.exists(), "deploy/set-api-base.sh 存在",
      "没有注入脚本 → 上线的是演示模式")
if set_api.exists():
    s = set_api.read_text(encoding="utf-8")
    for page in ("index.html", "pay-preview.html", "pay-success.html"):
        check(page in s, f"注入脚本覆盖 {page}",
              f"{page} 没被覆盖 → 它的 API 基址仍是演示模式")
    check("die" in s and "grep -q" in s,
          "注入脚本改写后会回读校验",
          "不回读校验 = 改写失败也照样上线（静默失败）")
    check(s.count("die") >= 2,
          "注入脚本在校验失败时中止",
          "校验失败必须中止部署，不能带着演示模式上线")

# 只认真正的命令行（^ + 空白 + bash），不认注释里出现的同名字符串 ——
# 否则把调用注释掉，门禁照样全绿（曾经栽过：字符串包含匹配的空断言）。
_inject_call = re.compile(r'^\s*bash\s+\S*set-api-base\.sh', re.M)
check(_inject_call.search(install_sh) is not None,
      "install.sh 会注入 API 基址",
      "首次安装不注入 → 上线即演示模式")
check(_inject_call.search(deploy_sh) is not None,
      "deploy.sh 会重新注入 API 基址",
      "★ rsync --delete 会覆盖掉部署时的改写；不重新注入的话，"
      "站点会在每次更新后静默退化成不联网的演示站")

# ============================================================
# 结果
# ============================================================
total = PASSED + len(FAILURES)
print(f"\n检查项：{total}")
if FAILURES:
    print("\033[31m=== FAIL ===\033[0m")
    for f in FAILURES:
        print(f"  · {f}")
    sys.exit(1)
print("\033[32m=== PASS ===\033[0m  部署配置自洽，不会静默坏。")
