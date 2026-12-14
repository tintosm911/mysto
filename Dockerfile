# ============================================================
# 天机道长 · 后端生产镜像
# ============================================================
# 与 systemd + venv 路线二选一。
#   · 首选（简单、易备份数据库）：deploy/install.sh 里的 systemd 路线
#   · 备选（要环境隔离）：本 Dockerfile + docker-compose.yml
#
# ⚠ 无论走哪条路线，db/ 目录必须用卷或真实目录持久化：
#   订单、用户、会员状态、许愿池全在这一个 SQLite 文件里，
#   容器一重建就没了 —— 而订单是钱。
#
# 依赖先装再拷代码：改业务代码时不必重装依赖，镜像层缓存命中率高。

FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    DEPLOY_ENV=prod

WORKDIR /app

# 依赖层：只有 requirements.txt 变化时才失效
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# 代码层
COPY . .

# 非 root 运行：镜像被拿下也不能直接拿 root
RUN groupadd -r tianji \
 && useradd -r -g tianji -d /app -s /usr/sbin/nologin tianji \
 && mkdir -p /app/db \
 && chown -R tianji:tianji /app/db \
 && chmod 700 /app/db

USER tianji

# 数据库目录（compose 里挂 named volume 到这里）
VOLUME ["/app/db"]

EXPOSE 7860

# 健康检查：编排器靠它判断「起来了没」，别用 curl（slim 镜像里没有）
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:7860/api/health', timeout=4).status==200 else 1)"

CMD ["python", "server.py"]
