# 天机道长 · 上线部署指南（VPS 路线）

日期：2026-12-14
适用：自有 Ubuntu 22.04 / 24.04 服务器 + 域名 `mysto.fun`
相关：`web/docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md`（前端规格，已随前端一起并入本仓库）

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

### 1.0 独立站是什么架构，我们对标到哪一层

跨境独立站（WordPress+WooCommerce / Shopify / Headless）的标准骨架是：

```
全球用户
   ↓
CDN 边缘层（Cloudflare / CloudFront / Akamai，200+ 全球 PoP）
   ├─ 静态资源 → 边缘缓存（TTFB < 50ms）
   └─ 动态请求 → 优化骨干网回源
   ↓
源站（1 台 VPS，跑应用 + 数据库）
   ↓
对象存储（图片 / 视频）
```

行业通用指标：**TTFB < 200ms、LCP < 2.5s**；源站 2核4G 起步；
**「VPS + CDN 组合」才是完整方案**，只买服务器不做 CDN 是最常见的误配。

天机阁比独立站轻一个数量级（没有 SKU 高清图、没有购物车、SQLite 而非 MySQL），
但**骨架完全一致**：

| 层 | 独立站 | 天机阁 | 对标结论 |
|---|---|---|---|
| 静态站 | WordPress + CDN | 纯静态 HTML/JS + CDN | ✅ 一样，而且天生可爬（不需要 SSR/ISR） |
| 源站 | 2核4G（PHP+MySQL 吃内存） | **2核2G 足够**（纯 Python + SQLite） | 比独立站省一半 |
| 数据库 | MySQL | SQLite 单文件 | 数据量小时更简单；备份 = 拷一个文件 |
| 动态部分 | 购物车/结算 | 只有 chat SSE + 支付 webhook | ✅ 更少 |
| 图片 | SKU 图占 80% 流量 | 51 个素材，已 WebP | ✅ 不需要对象存储起步 |

> **我们天然规避了独立站最大的那个坑**：WooCommerce 之所以边缘缓存命中率极低，
> 是因为「加购后写 Cookie → 默认 Bypass Cache on Cookie → 之后每次页面访问都回源」
> （悉尼用户在纽约站上 TTFB 900–1800ms）。天机阁没有购物车，没有 Cookie 参与，
> 静态资源可以放心长缓存。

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

### 1.6 要不要接 Cloudflare（独立站的 CDN 层）

行业里「VPS + CDN 组合」才是完整方案。天机阁有三条路：

| | A. 直连（默认，已做好） | B. Cloudflare 橙色云（推荐） | C. Cloudflare Tunnel |
|---|---|---|---|
| 静态站加速 | 无（所有请求回源） | ✅ 全球 200+ PoP，TTFB < 50ms | ✅ 同 B |
| 源站 IP 隐藏 | ❌ 暴露（会被扫） | ✅ 隐藏（防火墙只放行 CF 的 IP 段） | ✅ 完全不暴露（源站 0 开放端口） |
| DDoS / WAF | ❌ | ✅ 免费版就有 | ✅ |
| 免费 TLS | ✅ Let's Encrypt | ✅ Cloudflare 自动签发 | ✅ 自动 |
| SSE 100 秒限制 | ❌ 无此限制 | ⚠️ 有（已用心跳解决，见下） | ⚠️ 有 |
| 多一层依赖 | 无 | ⚠️ CF 故障 = 全站不可用 | ⚠️ 同 |
| 额外成本 | ¥0 | ¥0 | ¥0 |

**我的建议：先按 A 上线，流量起来或开始被扫了再切 B。**
理由：现在最大的风险是「还没上线就没服务器」，不是「架构不够独立站」。
B 的切换成本很低（改 DNS 代理状态 + 换证书 + 防火墙加白名单），随时能切。

### 1.7 ⚠️ 接 Cloudflare 前必须知道的那条规则

Cloudflare 免费 / Pro / Business 版的代理读超时是 **100 秒**，且 524 的触发条件
**不是**「请求超过 100 秒」，而是「**连续 100 秒没有任何字节到达**」。

天机阁的 `/api/chat` 是 SSE 流式，LLM 思考 / 首字慢的那段静默期正好踩这个坑：
一旦静默超 100 秒，Cloudflare 断连，用户看到「回复戛然而止」，
而**服务端其实已经生成完并且计费了**（某站实测 1184 次请求里 63 次这样白烧钱，
占 5.3%；加心跳后降到 0）。

**已在本项目解决**：

- `sse_stream.py` —— 每 15 秒发一个 SSE 注释行 `: ping`（浏览器会忽略，
  但对中间设备来说这就是「连接还活着」的证据，超时会重置）
- nginx `proxy_read_timeout 300s`（nginx 默认 60s，比 Cloudflare 的 100s 还短）
- nginx `location /api/ { gzip off; }` —— 压缩会把事件攒在缓冲区
- 客户端断开时取消上游 LLM 调用 —— 不然会继续生成并计费

由 `scripts/check_sse.py`（16 项）锁死。

### 1.8 成本预估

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
8. **注入 API 基址** → 把三个页面的 `TIANJI_API_BASE` 从 `''`（演示模式）改成 `'/api'`，
   改完回读校验，校验不过直接中止安装
9. 写好 nginx 同域反代配置（`/api/` → `127.0.0.1:7860`）

> **为什么第 8 步是必须的**：静态站没有构建步骤，仓库里的 API 基址只能写死一份，
> 而安全默认是空串 = 演示模式（一个网络请求都不发）。不注入的话，
> 上线的就是一个「页面能开、按钮能点、但永远收不到数据」的站，**而且不报错**。
> `deploy.sh` 每次更新也会重新注入 —— 因为 `rsync --delete` 会把改写覆盖回仓库版本。

脚本是**幂等**的，重复跑安全，不会覆盖你已填的密钥。

### 2.1 代码还没推上远端时：从 bundle 部署（推荐用这条）

⚠️ **先看这一条**。如果 `github.com/tintosm911/mysto` 上的代码还落后于本机
（`git rev-list --count origin/main..HEAD` 不为 0），**直接照上面那两行 clone，
部署出来的会是旧版本** —— 静态站是旧的、门禁也是旧的，而且不报任何错。

bundle 是本机那份代码的完整快照，服务器直接用它，拿到什么就是什么：

```bash
# 1. 在本机把 bundle 传到服务器（D:\天机阁-灾备\mysto-<日期>.bundle）
scp "D:\天机阁-灾备\mysto-20261214.bundle" root@<服务器IP>:/root/

# 2. 在服务器上
git clone --branch main /root/mysto-20261214.bundle /tmp/tianji-src
cd /tmp/tianji-src
REPO_URL=/root/mysto-20261214.bundle bash deploy/install.sh
```

`install.sh` 认得 `.bundle` 结尾的源：会克隆整个快照（不是 shallow），
后续更新也走 `git fetch origin main` 而不是 `pull`。

> ⚠️ **bundle 是某一时刻的快照，不是活引用**。每次部署前都要重新生成，
> 否则传上去的是上一次的代码：
> ```bash
> git bundle create "D:\天机阁-灾备\mysto-<今天日期>.bundle" --all
> ```
> 生成后先自检一遍再传：
> ```bash
> git bundle verify "D:\天机阁-灾备\mysto-<今天日期>.bundle"   # 应显示 is okay
> git clone --branch main "D:\天机阁-灾备\mysto-<今天日期>.bundle" /tmp/t && git -C /tmp/t log --oneline -1
> ```

推上远端之后，就回到 §2 那两行常规命令。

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
