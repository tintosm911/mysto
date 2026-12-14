# 天机道长 · 上线部署指南（VPS 路线）

日期：2026-12-14
适用：自有 Ubuntu 22.04 / 24.04 服务器 + 域名 `mysto.fun`
相关：`tianji-ge/docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md`（前端仓库；合并进本仓库后位于 `web/docs/superpowers/specs/`）

---

## 0. 一句话现状

| 项 | 状态 |
|---|---|
| 代码 | ✅ 算法 155/155 + 477 组对拍 + 59 项部署门禁全绿 |
| 服务器 | ❌ 待买（**见 §1 选购清单**） |
| 域名解析 | ❌ `mysto.fun` 目前 NXDOMAIN |
| 支付密钥 | ❌ 10 个键一个都没填 |
| 端到端验收 | ❌ 依赖上面三项 |

---

## 1. 选服务器：照着这份清单买

### 1.1 硬性要求（不满足就别买）

| 项 | 要求 | 为什么 |
|---|---|---|
| **独立 IPv4** | 必须有，IPv6-only 不行 | 支付渠道的 webhook 回调要能访问到你 |
| **系统** | Ubuntu 22.04 / 24.04 | 本项目的安装脚本按它写；Debian 也基本能跑 |
| **可改入站端口** | 至少能开 22 / 80 / 443 | 证书签发 + 站点访问 |
| **快照 / 备份** | 必须有 | 订单是钱，机器坏了要能还原 |
| **计费周期** | 优先**按小时/月付** | 第一次别一次付三年：部署跑通了再说 |
| **IP 段干净** | 不要买被大量举报过的段 | LemonSqueezy / Coinbase 有 IP 风控，IP 被拉黑会直接收不了款 |

### 1.2 推荐配置（够用就行，别超配）

```
2 vCPU · 2GB RAM · 40GB SSD · 1TB 月流量
```

**为什么这么小就够**：后端只做两件事——转发 LLM 请求、读写一个 SQLite。
本地不跑模型（推理在 SiliconFlow 那边）。峰值是 SSE 长连接，几百并发也不吃 CPU。
2GB 是给「系统 + Python + 预留」留的余量。

### 1.3 地域

| 优先级 | 地区 | 说明 |
|---|---|---|
| ★★★ | **新加坡 / 日本** | 国内访问延迟 < 100ms，同时海外支付渠道握手正常 |
| ★★ | 美国西部 | 最便宜，但国内延迟 150–250ms |
| ★ | 亚洲其它 | 马来西亚、印尼等也可以 |
| ✗ | **香港** | 部分支付渠道对香港 IP 段敏感，慎选 |

### 1.4 候选服务商（自己比价）

| 服务商 | 大致价格 | 特点 |
|---|---|---|
| Vultr | $5–6/月 | 按小时计费、有快照、新加坡/东京机房 |
| DigitalOcean | $6/月 | 稳定、文档好、新加坡 |
| AWS Lightsail | $5–7/月 | 固定月费、有快照 |
| 阿里云 / 腾讯云 国际 | ¥40–80/月 | 便宜、支付方便，但国际版要实名 |
| Hetzner | €4–5/月 | 最便宜，但欧洲机房延迟高、注册要人工审核 |

### 1.5 别买这些

- ❌ **超售严重的年付特价机** —— 超售会导致 IP 被封、延迟飙升，随时跑路
- ❌ **竞价 / 抢占式实例** —— IP 会被回收，支付账户会突然掉线（订单回调全断）
- ❌ **一次付三年** —— 还没上线就锁死三年
- ❌ **镜像站扎堆 / 已被大量举报的 IP 段** —— 支付渠道风控直接拒付
- ❌ **超出上面配置的大内存机** —— 本项目跑不动 4GB 以上的活，纯浪费

### 1.6 成本预估

| 项 | 月成本 |
|---|---|
| VPS（2C2G） | ¥40–90 |
| 域名 `mysto.fun`（首年） | ¥70–110 |
| HTTPS 证书 | ¥0（Let's Encrypt） |
| 静态站 CDN | ¥0（Cloudflare 免费版） |
| LLM 推理 | 按量（SiliconFlow） |
| **固定成本** | **≈ ¥60–120 / 月** |

---

## 2. 一次性安装

服务器到手后，以 root 执行：

```bash
git clone https://github.com/tintosm911/mysto.git /opt/src-tianji
bash /opt/src-tianji/deploy/install.sh
```

脚本会做完这些事：

1. 装 `python3-venv` / `nginx` / `certbot` / `ufw`
2. 开防火墙：**只放行 22 / 80 / 443**
3. 建 `tianji` 系统账号（服务以非 root 跑）
4. 代码 → `/opt/tianji-bot`，虚拟环境 → `/opt/tianji-bot/.venv`
5. 密钥文件 → `/etc/tianji-bot/env`（`root:tianji` 0600，**不在代码目录**）
6. 装 systemd 服务 `tianji-bot.service`
7. 静态站 → `/var/www/tianji-ge`
8. 写好 nginx 同域反代配置（`/api/` → `127.0.0.1:7860`）

脚本是**幂等**的，重复跑安全，不会覆盖你已填的密钥。

---

## 3. 填密钥

```bash
nano /etc/tianji-bot/env
```

必填项：

```ini
DEPLOY_ENV=prod
PUBLIC_BASE_URL=https://mysto.fun
ALLOWED_ORIGINS=https://mysto.fun,https://www.mysto.fun

SILICONFLOW_API_KEY=<新密钥>          # ⚠ 旧的必须轮换过
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_STORE_ID=
LEMONSQUEEZY_WEBHOOK_SECRET=
LEMONSQUEEZY_VARIANT_SINGLE=
LEMONSQUEEZY_VARIANT_MONTHLY=
LEMONSQUEEZY_VARIANT_YEARLY=
COINBASE_API_KEY=
COINBASE_WEBHOOK_SECRET=
HUPIJIAO_APP_ID=
HUPIJIAO_APP_SECRET=
```

> **生产环境会「启动即失败」**：上面任何一项不对（少了 `PUBLIC_BASE_URL`、
> 用了 http、指向 localhost、CORS 写 `*`、CORS 不含本站 origin），
> 服务**直接拒绝启动并打印原因**。这是刻意的 —— 以前这里是静默回落
> `http://localhost:7860`，支付回调永远收不到且不报错，只在真实交易时炸。

```bash
systemctl restart tianji-bot
systemctl status tianji-bot
curl -s http://127.0.0.1:7860/api/health
```

---

## 4. DNS 与 HTTPS

### 4.1 DNS（在域名注册商那边配）

| 类型 | 主机 | 值 | 用途 |
|---|---|---|---|
| A | `@` | 服务器公网 IP | 主站 |
| A | `www` | 服务器公网 IP | 主站 |
| MX | `@` | 邮件服务商给的 | **收 support@mysto.fun 的退款/客服邮件** |
| TXT | `@` | 邮件服务商给的 | SPF（防伪造） |

> MX 记录**不是可选项**：退款条款已经写给用户「发邮件到 support@mysto.fun」，
> 没有 MX 用户这封信会直接进黑洞。

### 4.2 签发证书

DNS 生效后：

```bash
certbot --nginx -d mysto.fun -d www.mysto.fun \
  --agree-tos -m support@mysto.fun --redirect
```

certbot 会自动续期（systemd timer 已在 Debian/Ubuntu 默认装好）。

---

## 5. 前端接入

前端已按拍板并入 `mysto` 仓库的 `web/` 子目录，与后端**同一份仓库**——
`deploy.sh` 一次拉取，两边版本永远一致，不会出现「前端比后端新一版」。

前端 API 基址在 `web/assets/config.js` 与 `web/index.html` 的 inline 脚本里：

```js
window.TIANJI_API_BASE = '/api';   // 同域反代（正式上线用这个）
```

用 `/api` 而不是绝对地址，是为了满足 spec §3.3：**用户登记的出生资料不会被
POST 到第三方域名**，同时也不必为跨域放开 CORS。

---

## 6. 上线验收清单

逐条打勾，全绿才算上线。

### 6.1 服务层

```bash
systemctl is-active tianji-bot                 # active
curl -s http://127.0.0.1:7860/api/health       # status ok
curl -s https://mysto.fun/api/health           # 同上（走 nginx）
ss -tlnp | grep 7860                           # 只应看到 127.0.0.1:7860
nginx -t                                       # syntax is ok
certbot renew --dry-run                        # 续期演练
```

### 6.2 前端层（浏览器）

- [ ] 首页 hero 定位条三条锚点都在
- [ ] 八字排盘 → 出四柱 + 「计 算 依 据」逐条展开（**这一条能直接证明白屏已修**）
- [ ] 称骨 → 骨重与歌诀详解
- [ ] 紫微 → 命盘
- [ ] 右下角 🔮 按钮 → 小圆点变**绿色**（真后端，不是演示模式）
- [ ] 对话是**打字机效果**（不是一次性蹦出来 → 说明 SSE 没被 nginx 缓冲）
- [ ] 🔊 朗读能出中文音频
- [ ] 「保存图片」能真的存到磁盘（Electron 内置浏览器不持久化下载，必须用真实浏览器验）

### 6.3 支付（spec §6.6，依赖真实密钥）

每个渠道各做 **1 笔真实小额支付**，逐条确认：

- [ ] 下单页跳转正常（虎皮椒 / LemonSqueezy / Coinbase）
- [ ] 支付完成 → **webhook 收到**（`journalctl -u tianji-bot | grep webhook`）
- [ ] 订单变 `paid`（`GET /api/orders`）
- [ ] 解锁数 **+1**（会员或 single）
- [ ] 前端「详批」能正常取用（不再被 402 拦）
- [ ] **重复投递同一 webhook 不会重复发权益**（幂等）

### 6.4 邮件

- [ ] 往 `support@mysto.fun` 发一封信，确认能收到
- [ ] 从站点点「退款」入口，确认邮件地址是 `support@mysto.fun`

---

## 7. 日常运维

### 7.1 更新上线

```bash
bash /opt/tianji-bot/deploy/deploy.sh
```

流程：拉代码 → 装依赖 → 同步静态站 → 重启 → **健康检查 → 不健康自动回滚** → 自动备份数据库。

### 7.2 备份数据库

```bash
# 手动
bash /opt/tianji-bot/deploy/backup.sh

# 建议加个 cron（每天 3:17，错开整点）
17 3 * * * /opt/tianji-bot/deploy/backup.sh
```

> `backup.sh` 用 `sqlite3 .backup` 而不是 `cp` —— WAL 模式下直接拷可能拷到
> 不一致的快照（`-wal` 里还有没合并的事务）。机器上没装 `sqlite3` 命令行时
> 会自动退回「停服务 → 拷贝 → 起服务」。

> ⚠ 备份**必须同步到异地**（另一台机器 / 对象存储）。
> 同一台机器上的备份，机器挂了就一起没了。
> 异地同步请按你用的对象存储配置一个 `rclone` / `aws s3 sync`，
> 配好后加到同一条 cron 里。

### 7.3 看日志

```bash
journalctl -u tianji-bot -f              # 后端实时
journalctl -u tianji-bot --since "1h ago" | grep -i error
tail -f /var/log/nginx/error.log
```

### 7.4 改密钥

```bash
nano /etc/tianji-bot/env
systemctl restart tianji-bot
```

---

## 8. 故障排查速查

| 现象 | 大概率原因 | 查 |
|---|---|---|
| 服务起不来，日志说「生产环境配置校验失败」 | `PUBLIC_BASE_URL` / `ALLOWED_ORIGINS` 不对 | `journalctl -u tianji-bot -n 50` |
| 支付下单成功但订单一直 pending | webhook 没到服务器 | `journalctl -u tianji-bot \| grep -i webhook`；再看 `PUBLIC_BASE_URL` 是不是真域名 |
| 回调到了但验签失败 | `LEMONSQUEEZY_WEBHOOK_SECRET` / `COINBASE_WEBHOOK_SECRET` 填错 | 同一行 |
| 道长的回复一次性全出来 | nginx 缓冲了 SSE | 检查 `proxy_buffering off` |
| 对话没反应 / 小圆点是灰的 | 前端还是演示模式（`TIANJI_API_BASE` 是空串） | 看 `web/assets/config.js` 与 `index.html` inline |
| 前端接口 502 | 后端挂了 | `systemctl status tianji-bot` |
| 证书没签下来 | DNS 没生效 / 80 端口被占 | `dig mysto.fun`；`nginx -t` |
| 数据库空了 | 没挂卷 / 目录权限 | `ls -l /opt/tianji-bot/db` |
| `403` CORS | `ALLOWED_ORIGINS` 不含请求来源 | 看上面的校验信息 |

---

## 9. 部署配置门禁

部署相关的 59 项检查已进 CI：

```bash
python scripts/check_deploy.py
```

它会拦住这几类事故：

- `.dockerignore` 缺失或没排除 `.env` → **密钥进镜像层**
- Dockerfile 以 root 运行 / 没有 HEALTHCHECK
- compose 没给数据库挂卷 → **容器重建丢单**
- systemd 用 root / 没开 `ProtectSystem=strict` / 没限定可写目录
- nginx 缺 `proxy_buffering off` → **SSE 被缓冲**
- 生产配置缺失却不报错 → **回调打到 localhost 也不吭声**

---

## 10. 附：备选路线

| 路线 | 何时选 |
|---|---|
| **VPS + systemd**（本文） | 首选。数据库是一份普通文件，备份最简单，出问题最好查 |
| **VPS + Docker Compose** | 想环境隔离时用。数据卷记得挂 `/app/db` |
| Render / Railway | 临时演示可以；免费层会 sleep，且 SQLite 持久化在平台上有坑 |

生产请走第一条。
