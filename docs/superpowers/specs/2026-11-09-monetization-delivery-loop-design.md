# 天机阁 · 变现与交付闭环设计规格

日期：2026-11-09
状态：待审阅
范围：域名与部署 · 合规文案 · 签卡 · 支付接线 · 全球化推广
相关报告：`docs/ASTRODIR_SUBMISSION_PLAN.md`、`docs/KOREA_SAJU_GROWTH_PLAYBOOK.md`

---

## 0. 目标与不变量

### 0.1 目标

把天机阁从「一个算得准的工具站」变成「一个能自己带来流量、能自己收款、能留住人的内容电商产品」。三条主线：

1. **交付物升级** —— 客户拿到的不是一段文字或一份 PDF，而是**一张可保存、可转发的卦象卡**，配一段讲解语音。
2. **传播与变现接上** —— 免费签卡负责传播（带链接转发出去），付费深度解读负责变现。传播链和付费墙由**同一个动作**完成。
3. **全球可收款** —— 域名、部署、合规、支付渠道全部按海外合规要求落地，而不是先跑通再补。

### 0.2 不变量（既有决策，不得推翻）

| 不变量 | 出处 | 含义 |
|---|---|---|
| 数据层不交给 AI | 2026-11-08 架构决策 | 八字/十神/五行/紫微/卦象一律由本地算法算，AI 只做叙事层与解读。**这同时是合规护城河**（见 §4.1） |
| AI 视频做素材层不做交付层 | 同上 | H3 生成的任何内容都是离线预生产素材，不进在线交付链路 |
| 0 npm 依赖、0 CDN（除 Google Fonts） | 项目基线 | 所有前端能力用原生实现 |
| 深紫金主色 | 主站设计 | 神兽签页是冷蓝青分支，不改主站 |
| 付费生成前必须出计费通知并等用户明确确认 | 2026-11-08 | 任何 H3 / 付费 API 调用都要先报账单 |

---

## 1. 事实基线（2026-11-09 审计快照）

以下为设计所依据的实测状态，实施前需复核。

### 1.1 后端 `tianji-bot`

| 项 | 状态 |
|---|---|
| 端点 | 18 个：`/api/chat`（SSE）、`/api/tts`、`/api/voices`、`/api/products`、`/api/pay/create`、`/api/membership`、`/api/orders`、3 个支付 webhook、4 个许愿池端点、`/api/health` |
| 3 个支付渠道客户端 | ✅ 手写 httpx + 验签，代码完整（虎皮椒 MD5 / Coinbase HMAC-SHA256 / LemonSqueezy HMAC-SHA256） |
| 订单生命周期 | ✅ `pay/orders.py` 含 `has_unlock()` / `consume_unlock()` |
| **付费墙接线** | ❌ `has_unlock` / `consume_unlock` **零调用点**。`/api/chat` 只做登录鉴权 + 每分钟 30 次限流 → **当前登录后无限免费问** |
| **支付密钥** | ❌ `.env` 仅 5 个键（`DEEPSEEK_API_KEY` / `DEEPSEEK_BASE_URL` / `DEEPSEEK_MODEL` / `PORT` / `ALLOWED_ORIGINS`）。8 个支付键全空 |
| `PUBLIC_BASE_URL` | ❌ 未配置，默认 `http://localhost:7860` → **webhook 回调地址指向 localhost** |
| TTS | ✅ Edge TTS，`/api/tts` 返回 mp3，8 个中文音色（晓晓/云希/云健/晓伊/云扬/晓梦/晓北/晓妮） |
| 依赖 | 8 个包，无任何支付 SDK（三渠道均为手写 HTTP） |
| 部署 | `render.yaml`（Render free，强制绑卡）/ `railway.json` / `Dockerfile` / `Procfile` 均在；`ALLOWED_ORIGINS` 写死为 mcode 临时域名 |

### 1.2 前端 `tianji-ge`

| 项 | 状态 |
|---|---|
| 主站 | `index.html`，51 个 section，底部加载 `manifest.js` + `asset-library.js` + `chat.js?v=3` |
| **`shenshou-data.js` 是否被主站引用** | ❌ **没有**。主站拿不到 21 只签库 |
| chat 交付形态 | 纯文字。`chat.js` 内**无任何**分享/导出/存图代码 |
| chat 消息工具栏 | 已有「🔊 朗读」「📋 复制」「演示模式」标签 → **新增「🖼 签卡」是同位置同写法** |
| 签卡渲染器 | ✅ `shenshou.html` 的 `buildCard()` 已在画 750×1334 Canvas 签卡（底色渐变 + 神兽色光晕 + 双层描边 + 神兽图 430×700 + 名称 + 英文名 + 签号徽章 + 签诗两行 + 批语 + 落款「天机阁 · 命格图腾」），下载走 `toDataURL('image/png')` + `a.download` |
| 素材库 | 51 条 / 13.8MB / 27 位角色人格表，签库 21 只分 4 族（codex 4 / myth 10 / cold 5 / folk 2） |

### 1.3 外部事实（支付平台玄学类目政策，2026-11-09 检索）

| 事实 | 影响 |
|---|---|
| Stripe 全球禁止/受限清单**不含** psychic services，仅在日本、墨西哥、泰国辖区出现（泰国为 P=禁止）。2021-11 Stripe 更新政策、找到新金融伙伴后，**允许美国境内 psychic/occult/spiritual 业务** | Stripe 技术上可用，但需海外主体 + 类目审核 |
| 美国州法：纽约 Penal Law § 165.35（付费占卜为 B 级轻罪，**除非"纯为娱乐或消遣"**）；宾州 18 Pa.C.S. § 7104（三级轻罪）；麻州 MGL c.140 § 185I（需本地牌照 + 12 个月居住） | **"娱乐性质"标注是法律要求，不是可选项** |
| FTC 要求所有声称有预测能力的服务标注 "for entertainment purposes only"；加州 `Lopez v. Mystic Horizons`（2022）判未标注的收费占卜构成欺诈 | 必须标注，且要贯穿到商品描述与签卡 |
| Visa 2023 年美国消费者发起争议约 110 亿美元；占卜属"结果导向的 intangible 服务"，交付后极易拒付。Stripe 要求商品描述与提交信息一致 | **拒付率是账户生死线**，退款政策 + 交付物明确范围是降拒付率最有效手段 |
| PayPal：占卜服务被投诉为"欺骗性交易"可致账户冻结或资金拒付 | PayPal 不作主渠道 |
| 微信/支付宝**禁止用于封建迷信交易** | 国内只能走虎皮椒 |
| Google Ads / Meta Ads **禁止推广"命运预测"类服务** | 付费投放此路不通，只能走 SEO / Pinterest / TikTok / 目录站 |
| LINE MINI App 政策禁止"可能误导用户的迷信内容" | LINE 作分享渠道有政策风险，Web 为主阵地 |
| TecTony（泰国 AI 占卜团队）做法："calculate first, then explain"，排盘用代码算、AI 只解释计算结果，全程标 "entertainment and self-reflection, not prediction or advice" | **与天机阁「数据层不交给 AI」架构完全一致**，合规叙事现成，零架构改动 |

### 1.4 韩国模式的可迁移结论（见 KOREA_SAJU_GROWTH_PLAYBOOK.md）

免费小测产物是**图**；图需要**第二个人参与**才完整 → 裂变；变现在图**后面**；复购靠「每天有新东西」+「关系是活的」+「低单价分层」。

---

## 2. 阶段总览与依赖

| 阶段 | 内容 | 依赖 | 可并行 |
|---|---|---|---|
| **0** | 域名解析 + 服务器 + 生产部署 | 无（用户执行，2026-11-09 上午） | 与 1、2 并行 |
| **1** | 合规文案（三条声明 + 禁用词 + 退款政策页） | 无（纯前端） | 与 0、2 并行，**必须先于 3** |
| **2** | 签卡（免费图 / 收费解读） | 无（纯前端） | 与 0、1 并行 |
| **3** | 支付接线（渠道 + 付费墙 + webhook） | 阶段 0（域名/公网 HTTPS）+ 8 个密钥 + 阶段 1（合规是审核前提） | — |
| **4** | 全球化推广（落地页 + AstroDir + SEO） | 阶段 0 + 阶段 3 | — |

**关键路径：0 → 3 → 4。** 阶段 1、2 是零依赖的纯前端工作，可与阶段 0 并行推进。

---

## 3. 阶段 0 · 域名与部署

### 3.1 选型结论

| 项 | 结论 | 理由 |
|---|---|---|
| 域名 | `mysto.fun`（+ `www` 别名） | 已在注册流程中 |
| DNS | Cloudflare（免费版） | 免费提供 DNS + CDN + 自动 HTTPS + DDoS 防护 |
| 服务器 | **海外 VPS**（不是国内、不是 Render/Railway） | ① 国内服务器对外域名需 **ICP 备案**，流程 1–3 周，会直接卡住支付 webhook；② Coinbase Commerce / LemonSqueezy 对大陆 IP 的服务端敏感；③ 海外用户访问延迟低 |
| 反代与 TLS | VPS 上 Caddy 或 Nginx + Let's Encrypt 自动续签 | 零手工证书维护 |
| 静态站 | 与后端同域：静态在 `/`，API 反代到 `/api` | 消除 CORS |

**具体厂商不作硬性指定**（各家免费层/低价层政策变动频繁，实施时按"能绑公网 IP、能装 Docker、无 ICP 备案要求、离主要海外用户近"四条标准自行选择）。注意：主流云厂商的免费实例申请通过率不稳定，准备付费兜底。

### 3.2 DNS 记录

| 类型 | 名称 | 目标 | 代理 |
|---|---|---|---|
| A | `@` | 服务器公网 IP | Cloudflare 橙云 |
| CNAME | `www` | `@` | 橙云 |

解析后必须在 Cloudflare 开启 "Always Use HTTPS"，并确认 SSL 模式为 **Full (strict)**。

### 3.3 服务器初始化

```
1. 安全组只放行 22 / 80 / 443（不暴露 7860）
2. 新建非 root 用户 + SSH 密钥登录，禁用密码登录
3. 安装 Docker + docker-compose（或直接 systemd）
4. Caddy 配置：
   mysto.fun {
     root  /srv/tianji/www
     handle /api/* { reverse_proxy 127.0.0.1:7860 }
     handle /api/health { reverse_proxy 127.0.0.1:7860 }
     file_server
   }
   → Caddy 自动申请并续签 Let's Encrypt 证书
```

### 3.4 部署后端

- 代码 → `/srv/tianji/bot`，`pip install -r requirements.txt`，`uvicorn server:app --host 127.0.0.1 --port 7860`
- 进程守护用 systemd（`Restart=always`），比 Render/Railway 更可控
- `/api/health` 作为探活端点
- 静态站 → `/srv/tianji/www`（`index.html` / `shenshou.html` / `assets/` / `docs/`）

### 3.5 环境变量（`.env` 完整目标清单）

```dotenv
# LLM（现有，保持）
LLM_PROVIDER=siliconflow
SILICONFLOW_API_KEY=
SILICONFLOW_BASE_URL=https://api.siliconflow.cn/v1
SILICONFLOW_MODEL=deepseek-ai/DeepSeek-V4-Flash

# TTS（现有）
EDGE_TTS_VOICE=zh-CN-XiaoxiaoNeural

# 服务
PORT=7860
# ★ 生产环境从 * 收紧为实际域名
ALLOWED_ORIGINS=https://mysto.fun,https://www.mysto.fun
# ★ 公网基础 URL —— 支付 notify_url / return_url / webhook 的构造依据
PUBLIC_BASE_URL=https://mysto.fun

# 支付 — 虎皮椒（国内，个人免签约，0.6%）
HUPIJIAO_APP_ID=
HUPIJIAO_APP_SECRET=

# 支付 — LemonSqueezy（海外 MoR，0% 平台费 + 5% + $0.50）
LEMONSQUEEZY_API_KEY=
LEMONSQUEEZY_STORE_ID=
LEMONSQUEEZY_WEBHOOK_SECRET=
LEMONSQUEEZY_VARIANT_SINGLE=
LEMONSQUEEZY_VARIANT_MONTHLY=
LEMONSQUEEZY_VARIANT_YEARLY=

# 支付 — Coinbase Commerce（加密，1.0%，无传统拒付）
COINBASE_API_KEY=
COINBASE_WEBHOOK_SECRET=
```

### 3.6 阶段 0 验收标准

- `curl -I https://mysto.fun` 返回 200，证书有效且为 Full (strict)
- `https://mysto.fun/api/health` 返回 200 JSON
- 浏览器访问 `https://mysto.fun` 正常加载，Network 面板无 mixed content
- `PUBLIC_BASE_URL` 已设为 `https://mysto.fun`，且 `/api/pay/create` 生成的 `notify_url` 是公网 HTTPS 地址（可用一个 dry-run 或读代码确认拼接结果）
- **`DNS 生效后方可注册支付渠道** —— 渠道注册时要填 HTTPS webhook URL，域名不通会过不了审核

---

## 4. 阶段 1 · 合规文案

**必须先于阶段 3。** 支付渠道的类目审核会看站点内容；拒付率是账户生死线；纽约州法与 FTC 要求标注是法律义务，不是可选项。全部为纯前端工作，零成本、零依赖。

### 4.1 统一叙事口径

全站统一为：

> **排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。**

这段话同时满足三件事：呼应「数据层不交给 AI」的架构（可验证）、满足娱乐性质标注（法律）、对冲拒付理由（无保证 → 退款合理）。

> **2026-11-09 实施期修订**：原稿写「排盘由**本地**算法计算」，核实后删除「本地」—— chat 路径的排盘由服务端 `tianji-bot/tools/bazi.py` / `tools/zwei.py` 计算（`agent.py:137-154` 以 tool-call 方式调用），并非在用户浏览器本地完成；在 chat 面板 / 支付弹窗语境下写「本地」不成立。「浏览器本地」这一限定由 D2 精确承担，不在 D1 里重复。

> **2026-11-09 Task 3 落位期修订（第二次）**：D1 补入「心理」与「不替代专业心理咨询与危机干预支持」两项。依据 = MysticX.AI 已过审的 App Store 条款结构（medical / legal / financial / psychological / therapeutic / crisis support 六项并列）。本站定位是「东方智慧空间 / 自我反思」，**不做**疗愈宣称，但主动声明「不替代专业心理支持」可降低被平台审核误判为「AI 心理疗愈」与被持卡人据此发起拒付的连带风险 —— 属于只降风险、不抬预期的一侧改动。同步影响 `D1_SHORT`（签卡 19px 短版）：`仅供娱乐与自我反思参考 · 不构成医疗/法律/心理/财务/投资建议`（32 字，仍在 40 字上限内）。两条文案均由单测钉死逐字一致，`D1_SHORT` 的免责清单还与 D1 做了归一化比对，防口径漂移。

配套的 D2（数据处理）见 §4.2 —— **必须精确到「排盘本地 / 对话按需上传」，不得笼统宣称数据不出浏览器。**

### 4.2 三条必声明（落点见 §4.3）

| 编号 | 声明 | 用途 |
|---|---|---|
| **D1** | 娱乐性质声明（§4.1 全文） | 纽约州法 / FTC / Stripe 审核 / 拒付抗辩 |
| **D2** | 数据处理声明（§4.1 全文，**必须精确**） | GDPR/PDPA 友好 + AstroDir 编辑口味（"local computation"） + 差异化卖点 |
| **D3** | 退款政策：「付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。」 | 降拒付率、Stripe 要求商品描述与实际一致 |

**★ D2 必须精确表述，不能笼统说「数据不出浏览器」**（2026-11-09 代码核实）：

- **本地计算是真的** —— `assets/engines.js` 的八字/紫微/奇门/卦象推算全部在浏览器跑，排盘结果不上传。
- **但 AI 对话会上传** —— `chat.js` 的请求体携带 `user_profile`（含出生日期），`server.py:132` 透传给 `agent.py:249`，最终由 `prompts/system.py:54-57` 拼进 LLM 的「来客档案」段落。

因此 D2 写：**「排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。」**

写「出生资料不上传服务器」是**虚假声明**，风险高于不做合规 —— 属于虚假宣传，且用户一旦发现会直接摧毁信任。**任何声明在写入前必须先在代码里核实为真。**

顺带产出一条产品机会（不在本轮实施）：FateKit 的 AstroDir 收录语是「prepare structured context for an external AI **without uploading a profile by default**」—— 那个 "by default" 正是关键。天机阁可以把「**纯本地模式**」做成显式开关：本地排盘 → 导出结构化命盘 → 用户喂给自己的 AI，全程零上传。这是最贴合 AstroDir 编辑口味、也最能差异化的一条路线。

### 4.3 落点清单

| 位置 | D1 | D2 | D3 |
|---|---|---|---|
| 主站页脚 | ✅ | ✅ | 链接 |
| 签页 `shenshou.html` 页脚 | ✅ | | |
| **签卡图内底部小字** | ✅ | | |
| chat 面板底部（首次展开时一行） | ✅ | | |
| 支付页 / 付费弹窗 | ✅ | ✅ | ✅ 全文 |
| 新增 `/terms.html`（服务条款 + 退款政策页） | ✅ | ✅ | ✅ 全文 |

### 4.4 禁用词表（全局文案审校）

**适用范围**：站点可见文案 —— 页面标题、正文、按钮、签卡文字、商品描述、支付页、分享文案。
**不适用于**：内部文档、代码注释、提交信息、本规格文件本身（这里的"算命""预测"等词是分析用语，不构成对外表述）。

#### A 类 · 绝对禁用（结果承诺型）

无论出现在哪里，只要在站点文案中就删除。

| 禁用 | 替换 | 原因 |
|---|---|---|
| 包准 / 必灵 / 保灵 | 有助参考 / 供参考 | 承诺准确率，虚伪宣传 |
| 百分百 / 100% 灵验 | 供参考 | 同上 |
| 预测未来 | 供参考 | Google Ads / Meta Ads 政策 + 拒付抗辩 |
| 算准 / 算准了 | 有参考价值 | 同上 |
| 消灾 / 改命 / 转运（作为**承诺**） | 提示 / 建议 | 医疗与功效宣称 |

#### B 类 · 语境受限（描述型，允许出现在学术语境）

这三个词在**传统术数语境**中是术语与模块名，不构成结果承诺。合规真正关心的是"承诺结果"，不是"描述传统"。**误禁会破坏产品学术性。**

| 词 | 允许位置 | 禁止位置 |
|---|---|---|
| 算命 | 术数方法名（如「称骨算命」模块标题）、古籍数据、来源标注、用户意图识别关键词 | `<title>` / meta description / SEO 标题 / 按钮 / 商品描述 / 付费弹窗 / 分享文案 / 签卡文字 |
| 改命 | 周易卦辞原文、古籍断语数据 | 同上 |
| 消灾 | 六爻 / 神煞 / 刑冲害术语释义 | 同上 |

#### 现状核查（2026-11-09 实测）

A 类零命中。B 类的现有命中全部落在允许位置：

| 位置 | 内容 | 判定 |
|---|---|---|
| `index.html:565` / `script.js:1639` | `<!-- 15. 称骨算命 -->` 模块名注释 | 允许 |
| `assets/chat.js:503` | `DEMO_KEYWORDS.bazi = ['八字','命','排盘','算命',…]` 意图识别关键词 | 允许 |
| `assets/data/chenggu.js` | 称骨算命古籍断语数据 | 允许 |
| `assets/data/heige_duanyu.js:1` | 来源标注「黑哥算命 references/…」 | 允许 |
| `assets/data/hexagrams.js` | 周易卦辞原文含「改命」 | 允许 |
| `assets/data/liuyao_info.js` / `shensha.js` / `x6ren_info.js` | 六爻神煞术语含「消灾」 | 允许 |

**扫描脚本据此分两轮**（见阶段 1 Task 2）：A 类全站全文扫；B 类只扫"营销面可见文本"—— HTML 的 `<body>` 文本节点（去 script/style/注释/标签）+ JS 的 `textContent=` / `innerHTML=` 字符串字面量，天然排除注释、数组字面量与数据文件。

### 4.5 实施方式

- 新增 `assets/compliance.js`，暴露 `TJCompliance.get(id)` 取声明文本、`TJCompliance.html()` 取页脚声明块 HTML、`TJCompliance.mount(el)` 幂等注入页脚
- `index.html` / `shenshou.html` / chat 面板 / 付费弹窗 各自挂载
- 签卡渲染器在底部固定位置绘制 D1 短版（**字号 19px、颜色降透明度，不抢主体** —— 与 §5.3 版式表「声明」行一致）
- 新增 `terms.html`（服务条款 + 退款政策 + 隐私说明），从支付页与页脚可达

> **2026-11-09 Task 3 实施期修订 · 落位方式**：`index.html` / `shenshou.html` / `pay-preview.html` 三页的页脚与支付弹窗声明采用**静态硬编码**，不调用 `TJCompliance.mount()`（避免运行时注入与静态文案双源漂移）；三条声明由 `tests/compliance.test.mjs` 逐字比对，防漂移。三页各带 `data-tj-compliance="1"` 标记防重复注入，单测断言该标记**恰好出现 1 次**（`=== 1`，既防重复也防缺失）。
>
> **2026-11-10 独立评审修订**：原断言写作「至多 1 次」（`<= 1`），标记整个缺失时门禁照样全绿 —— 护栏形同虚设。已改为 `=== 1`，并给三页补上标记（`index.html` 的 `<footer class="footer">`、`shenshou.html` 的 `<footer class="tj-compliance-foot">`、`pay-preview.html` 的 `<div class="pay-legal">`）。
>
> **另一处与原计划不同的实现事实**：`shenshou.html`（冷蓝青分支）与 `pay-preview.html` **都是自带 `<style>` 块的独立页，不加载 `assets/styles.css`**。因此 `.tj-compliance-foot` / `.pay-legal` 的样式必须**分别就地写入两页自身的 style 块**（且两页的 CSS 变量命名与主站不同：签页是 `--dim/--gold/--ice`，支付页是 `--ink-3/--gold-1`），只写 `styles.css` 会让这两页的声明块完全裸奔（无字号、无色、无间距）。主站 `index.html` 加载 `styles.css`，其 `.footer-link` / `.tj-compliance` / `.pay-legal` 规则仍统一放在 `styles.css` 里备用。

### 4.6 验收标准

- D1 在上表所有位置均可见
- A 类禁用词全站**零命中**（`包准|必灵|保灵|预测未来|算准|百分百`）；B 类（`算命|改命|消灾`）在**营销面可见文本**零命中（术语 / 古籍 / 模块名 / 意图关键词允许，见 §4.4）
- `terms.html` 可访问，含退款政策全文与生效日期
- 签卡导出 PNG 底部可见 D1 短版

---

## 5. 阶段 2 · 签卡（免费图 / 收费解读）

### 5.1 内容边界表（设计的核心）

| 签卡上的内容 | 免费 | 收费 |
|---|---|---|
| 神兽图 · 签号 · 卦名 · 英文名 | ✅ | |
| 签诗（两句） | ✅ | |
| 宜忌 | ✅ | |
| 四维星级（事业 / 财运 / 感情 / 健康） | ✅ | |
| 批语（一句） | ✅ | |
| 分享链接 | ✅ | |
| 娱乐性质声明 D1 | ✅ | |
| **AI 针对这人的深度解读**（八字十神 / 紫微宫位 / 解梦意象 / 起卦应事 + 可追问） | | ✅ ¥9.9 单次 · ¥29 月 · ¥299 年 |

免费层全部取自 `shenshou-data.js` 的**固定签文字段**（本就是全站公开内容，无版权或保密问题）；收费层是**因人而异的 AI 解读**。分界线天然清楚，无需新增鉴权。

### 5.2 渲染器接口

新增 `assets/shenshou-card.js`，全局 `window.TJCard`：

```js
/**
 * 渲染一张卦象签卡
 * @param {Object} sh        神兽对象（shenshou-data.js 的元素）
 * @param {Object} [opts]
 * @param {string} [opts.link]     分享链接文本（缺省用 TJCard.DEFAULT_LINK）
 * @param {string} [opts.footer]   落款（缺省「天机阁 · 命格图腾」）
 * @param {boolean} [opts.disclaimer=true] 是否绘制 D1 短版
 * @param {string} [opts.image]    主图地址（缺省走 TJCard.artOf(sh)）
 * @param {string} [opts.disclaimerText] 声明短版（缺省用 TJCompliance.D1_SHORT）
 * @returns {Promise<HTMLCanvasElement>}
 */
TJCard.render(sh, opts)   -> Promise<HTMLCanvasElement>
TJCard.dataURL(sh, opts)  -> Promise<string>        // 'image/png'
TJCard.download(sh, opts) -> Promise<void>          // 触发 <a download>
TJCard.layout()           -> Object                 // 1080 基准版式坐标表（深拷贝）
TJCard.pickFor(seed, list)-> Object|null            // 确定性映射神兽
TJCard.artOf(sh)          -> string                 // 素材地址（bgCard 优先，见 §5.7）
TJCard.defaultLink()      -> string
TJCard.hash(str)          -> number                 // 标准 FNV-1a 32 位（Math.imul），与 shenshou-data.js 一致
TJCard.DEFAULT_LINK       -> string
TJCard.D1_SHORT           -> string                 // 签卡内声明短版
```

**约束**：渲染器**不依赖 DOM 结构**，不读应用全局状态（`State.*`），不主动发起网络请求（图片通过 `Image` 加载后 `onload` 内绘制，源由调用方给定或由 `artOf` 解析）。素材与声明文本**优先取调用方 `opts`**，缺失时才回落到 `TJAssets` / `TJCompliance` —— 两者均为**可选依赖**，缺失时降级而不报错。

> **2026-11-09 Task 4 实施期修订**：原 §5.2 把 `render / dataURL / download` 写成**同步**返回。实际必须异步 —— 主图经 `Image` 加载后才能绘制，`onload` 之前画布只有底色。故三者的返回类型统一改为 `Promise`。另补两个可选项：`opts.image`（调用方直接给主图地址）与 `opts.disclaimerText`（调用方直接给声明文本），使渲染器在**不挂载 TJAssets / TJCompliance** 的场景下也能独立出图。`layout()` 返回**深拷贝**，防止调用方改写基准坐标表（单测已钉死）。`artOf()` 从签页内联函数上移到本模块，保证签页与 chat **像素级一致**（§5.8）。

### 5.3 版式规格

**画布：1080 × 1920**（9:16，手机相册 / 小红书 / Instagram 标准尺寸；现有 750×1334 分辨率偏低，转发会糊）。

坐标系用比例缩放因子 `K = W / 1080`，所有尺寸以 1080 宽为基准书写，绘制时乘 `K`。

| 区 | 基准 y | 内容 | 字号 | 颜色 |
|---|---|---|---|---|
| 顶区 | 0–240 | 「神 兽 签」+ `CELESTIAL BEAST DIVINATION` | 38 / 24 | `#6bd0e8` / `rgba(127,147,166,.9)` |
| 主图 | 270–1050 | 神兽图区 宽 480 × 高 780，水平居中（x=300）；图在区内按 **contain** 摆放（保原图比例，不拉伸） | — | — |
| 卦名 | 1115 | 神兽中文名 | 64 粗 | `#eaf6ff` |
| 英文名 | 1163 | `en` | 24 | `#7f93a6` |
| 签题 | 1208 | `title`（如「格局之变」） | 26 | `#6bd0e8` |
| 签号 | 1258–1312 | 签级徽章，130×54，圆角 10 | 28 粗 | 底 `#6bd0e8` / 字 `#08131f` |
| 签诗 | 1372 / 1434 | 两句 | 34 宋体 | `#dfe8f0` |
| 宜忌 | 1512 | 「宜 ···　忌 ···」 | 26 | `#9fb3c4` |
| 星级 | 1592 | 事业/财运/感情/健康 四组 | 26 | `#6bd0e8` |
| 批语 | 1692 | 「…」 | 28 | `#ffe9a8` |
| 链接 | 1772 | 分享链接文本 | 22 | `rgba(127,147,166,.85)` |
| 声明 | 1834 | D1 短版 | 19 | `rgba(127,147,166,.6)` |
| 落款 | 1880 | 「天机阁 · 命格图腾」 | 22 | `rgba(127,147,166,.75)` |

画布总高 1920，落款基线 1880 + 行高约 24 → 1904，底边距 16px。

> **2026-11-09 Task 7 修订 · 主图按 contain 摆放**：原表「神兽图，宽 480，高 780」写的是**版式区**的尺寸，但 21 张素材的原比例各不相同 —— `720×1600`（ar 0.45）、`899×1600`（ar 0.562）、`1080×1440`（ar 0.75）、`1080×1449`（ar 0.745）—— 与版式盒的 ar 0.615 **偏差 8.7% ~ 27.9%，无一匹配**。若按 `drawImage(img, 300, 270, 480, 780)` 绘制，每一张都会被硬拉伸（横向最多压窄 28%、纵向最多拉高 22%）。
> 裁决：480×780 是**区**，图在区内按 **contain** 缩放并居中（`TJCard.containRect(iw, ih, box)`），比例与落位都不变。单测用**清单里的真实尺寸**逐张校验「比例保住 + 不越界」，退化输入回退整盒。

背景：保留现有配方（深蓝径向渐变底 + 神兽主色光晕 + 双层描边），主色取 `sh.color`。

**二维码：第一版不做。** 手写 QR 编码器约 250 行且违背 0 依赖精简原则；短链文字已足够承载传播。列为后续可选项。

### 5.4 共享与复用

- `shenshou.html` 的 `buildCard()` **搬入** `assets/shenshou-card.js`，签页改为调用 `TJCard.render()`
- 签页现有 `cardCanvas` 尺寸改为 1080×1920，下载按钮改调 `TJCard.download()`
- **必须同步改** `shenshou.html` 的 `<canvas>` 宽高与预览样式（预览区需 `max-width:100%; height:auto`）

### 5.5 chat 集成

在 `chat.js` 的 bot 消息工具栏（现「🔊 朗读」「📋 复制」旁）加一个「🖼 签卡」按钮：

1. 点击 → 从当前会话上下文取神兽（见 §5.6 映射规则）
2. → `TJCard.render()` → 弹层预览（复用签页 `.sheet` 遮罩样式，抽成 `assets/chat-card.css` 共用）
3. → 「保存图片」调 `TJCard.download()`

**演示模式兼容**：`window.TIANJI_CHAT_API` **为空串**时，chat 返回固定文案 —— 签卡仍可生成（签卡内容全部来自签库，不依赖后端），保证演示态功能完整。

> **2026-11-10 独立评审修订 · 三种取值的语义必须区分**：
> | `window.TIANJI_CHAT_API` | 语义 | 网络行为 |
> |---|---|---|
> | `undefined` / `null`（未设置） | 回退默认域名 | 尝试连默认后端 |
> | `''`（空串） | **演示模式** | **一个请求都不发** |
> | `'/api'` 或绝对地址 | 真后端 | 正常请求 |
>
> 原文只写了「为空时」，实现曾写成「取值 \|\| 默认值」—— 空串是 falsy，会被回退成默认域名，于是「留空 = 演示模式 = 不联网」实际不成立，chat 仍会先打 `/api/health`，并可能在真后端分支把出生资料 POST 到**第三方域名**（违反 §3.3 的同域反代要求）。已改为显式判断 `undefined` / `null`，并由 `tests/review-fixes.test.mjs` 在沙箱里对四种取值逐一求值锁定行为。

### 5.6 神兽映射规则

chat 的解读来自八字/紫微/解梦/起卦，与签库的 21 只神兽没有天然对应。采用**确定性哈希映射**，与 `dailyFortune` 复用同一套 `hash()` 逻辑。

**seed 构成**（全部可从前端已有状态取得，无需用户额外填写）：

| 分量 | 来源 | 说明 |
|---|---|---|
| 生日 | `State.profile.birth` | chat.js 已实现：用户消息中出现 `YYYY年M月D日` 形态时自动提取，存于 localStorage `tianji_profile`（格式 `YYYY-MM-DD`）。**首次提问前生日为空 → seed 退化为只用关键词** |
| 提问关键词 | 用户当前消息前 20 字 | 去除空白与标点 |
| 常量 | `"tianji"` | 固定盐值 |

```
seed   = "tianji" + (State.profile.birth || "") + normalize(msg.slice(0, 20))
sh     = SHENSHOU[hash(seed) % 21]
```

- 同一用户同一问题 → 同一只神兽（可复现）
- 不同问题 → 可能不同神兽（制造新鲜感）
- 生日未知时，同一用户不同问题仍会得到不同神兽；填了生日后，同一问题稳定复现
- 映射结果在 chat 消息里以「本次卦象 · 玄鳞龙君 · 格局之变」一行提示

### 5.7 背景来源可插拔（H3 预留）

现状：`artOf(sh)` = `TJAssets.get(sh.card).file`。

改造为：

```js
function artOf(sh) {
  if (sh.bgCard) {                      // ★ 新增：优先取专用背景图
    var b = A.get(sh.bgCard);
    if (b) return b.file;
  }
  var a = A.get(sh.card);
  return a ? a.file : '';
}
```

- `shenshou-data.js` 的每个神兽加可选字段 `bgCard`
- **不填即保持现状**（现有 21 张海报作背景，零成本、立刻可用）
- H3 素材就绪后：生成图存为 `assets/library/cards/shenshou_<id>_bg.jpg`，在签库填 `bgCard`，**签页与 chat 同时生效，零额外改动**

### 5.8 阶段 2 验收标准

- `shenshou.html` 与 chat 两处签卡**像素级一致**（同 `sh` 同输出）
- 导出的 PNG 尺寸 1080×1920，含全部 13 个版式区（顶区 → 落款，对应 §5.3 版式表的 13 行）
- 签卡内可见 D1 短版
- chat 演示模式下也能生成签卡
- `scripts/validate-assets.mjs` 仍全绿（新增 `bgCard` 为可选字段，不影响校验）
- 移动端与桌面端预览均不错位

---

## 6. 阶段 3 · 支付接线

### 6.1 渠道优先级

| 优先级 | 渠道 | 定位 | 费率 | 状态 |
|---|---|---|---|---|
| 1 | **LemonSqueezy** | 海外主渠道。Merchant of Record 代理模式，全球 150+ 国家可卖，个人可注册无需海外公司 | 0% 平台费 + 5% + $0.50 | 代码已有，**需注册并确认占卜/娱乐类目是否放行** |
| 2 | **Paddle** | LemonSqueezy 的同级替代，同为 MoR。两者"哪个先过审用哪个"，双通道摊掉单点审核风险 | 约 5% + $0.50（**以官方定价页为准**） | 未实现，作为备选 |
| 3 | **Coinbase Commerce** | 加密通道。链上结算**无传统拒付**，对玄学高拒付品类是结构性优势 | 1.0% | 代码已有 |
| 4 | **虎皮椒** | 国内。个人免签约 | 0.6% | 代码已有。**微信/支付宝禁止用于封建迷信交易，国内只能走它** |
| — | Stripe | **本轮不做** | 2.9% + $0.30 | 需海外主体 + 玄学类目审核；大陆个人主体基本开不了。等有海外公司与转化数据后再评估 |
| — | PayPal | **不做** | — | 占卜被投诉为"欺骗性交易"可致账户冻结 |

### 6.2 密钥获取顺序

1. 域名生效（阶段 0）→ 拿到 `https://mysto.fun`
2. 注册 LemonSqueezy → 填 store URL、webhook URL（`https://mysto.fun/api/pay/webhook/lemonsqueezy`）→ 拿 API key / store id / webhook secret / 3 个 variant id
3. 注册 Coinbase Commerce → 填 webhook URL（`https://mysto.fun/api/pay/webhook/coinbase`）→ 拿 API key / webhook secret
4. 注册虎皮椒 → 填 notify_url（`https://mysto.fun/api/pay/notify/hupijiao`）→ 拿 app id / secret
5. **每次注册前先确认站点已有 D1/D3 合规文案**（阶段 1），否则审核会问

### 6.3 付费墙设计

**这是「签卡免费、解读收费」真正落地的地方，也是当前完全缺失的一环。**

#### 免费额度

| 规则 | 值 | 依据 |
|---|---|---|
| 每日免费详批 | **1 次**（每日 0 点按用户时区重置） | 对标 사주아이「每天可以免费聊一次」 |
| 超出后 | 消耗一个 `single` 解锁（¥9.9） | 现有 `consume_unlock()` 已实现 |
| 月度会员 | 解锁不限次 | 现有 `monthly` 产品 |
| 年度会员 | 解锁不限次 | 现有 `yearly` 产品 |

#### 后端改动

1. `pay/orders.py` 新增：
   - `resolve_access(user_id)` —— 返回 `{mode, remaining, need_purchase}`
   - `consume_quota(user_id)` —— 扣减一次免费额度
   - `get_daily_free_remaining(user_id)` —— 读当日已用免费次数
2. `server.py` `/api/chat` 插入鉴权：登录 → `resolve_access()` → 无权则 `402 Payment Required` + 返回所需产品
3. **限流保留**：现有每分钟 30 次限制改为在有访问权时才生效（避免免费额度被脚本刷）

**访问权判定顺序**（自上而下，命中即止）：

| 顺序 | 条件 | mode | 消耗 |
|---|---|---|---|
| 1 | `users.membership_expire_at > now`（月度/年度会员） | `member` | 不限次 |
| 2 | 存在未使用的 `single` 解锁（`unlocks.used_at IS NULL`） | `single` | 调用 `consume_unlock()` 扣 1 个 |
| 3 | 当日免费额度未用完 | `free` | 调用 `consume_quota()` 记 1 次 |
| 4 | 以上皆否 | — | 返回 402，前端弹付费窗 |

#### 数据库

**新增专用表**（不复用 `auth_log` —— 那张表的语义是鉴权日志，混入配额计数会让审计变脏）：

```sql
CREATE TABLE IF NOT EXISTS daily_quota (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  quota_date TEXT NOT NULL,        -- 'YYYY-MM-DD'
  used INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, quota_date)
);
```

**日界定义**：`users` 表无时区字段，为避免引入跨时区歧义，**统一按 UTC+8 固定日界**计算（服务器时区设为 `Asia/Shanghai`）。前端文案明示「每日 1 次（UTC+8 00:00 重置）」。

对全球化用户的实际影响是：UTC+8 之外的用户可能在当地上午就看到额度重置。这是刻意的取舍——引入用户时区需要在 `users` 表加字段、要求用户设置时区、增加一条注册摩擦，收益不匹配。

### 6.4 前端付费窗

- chat 面板底部显示「今日免费详批 1/1」或「详批剩余 N 次」
- 额度耗尽 → 弹出付费窗：¥9.9 单次 / ¥29 月度 / ¥299 年度，三档并排
- 付费窗内嵌 D1 + D3 + 链接到 `terms.html`
- 支付成功 → 回跳 `?up=1` → 前端刷新 `/api/membership` → 立即恢复详批

### 6.5 webhook 与幂等

- 现有三端点验签逻辑保留；**新增幂等键**：以渠道订单号为主键，重复回调直接返回 200 且不重复发解锁
- webhook 必须能被渠道从公网 POST 到 → 依赖阶段 0 的公网 HTTPS
- 回调失败可重试 → 订单表需记录 `paid_at` / `unlock_granted_at`，二者不一致说明解锁未发放，需有对账脚本

### 6.6 验收标准

- 演示模式（无 API）下前端仍可浏览全部功能，仅付费动作被拦
- 三渠道各自完成 **1 笔真实小额支付**（单次 ¥9.9 或等值），webhook 收到、订单变 `paid`、解锁数 +1、前端详批恢复
- 重复投递同一 webhook 不产生二次解锁
- 支付页与付费窗显示 D1 / D3，链接可达 `terms.html`
- 登录用户每日免费详批计数正确，跨天重置

---

## 7. 阶段 4 · 全球化推广

### 7.1 出海优先级

| 顺序 | 市场 | 理由 |
|---|---|---|
| 1 | **繁体中文（台湾）** | Tight Saju 9 月进台湾、10/14 台灣生活類畅销榜第 29，已验证。繁中只需术语与排盘口径对齐，不需重写 |
| 2 | **英文** | AstroDir 目录里已有多个英文中国玄学工具（ILJU、Minxi 命析），品类被接受 |
| 3 | **韩语** | **最后做**。本土已有 682 人级真人咨询背书的运营者与「990원 원조」价格锚点，此时进入是以全劣势打先发 |

### 7.2 分享落地页

需要**专用小测落地页**，不是 51 模块主首页：

| 要求 | 规格 |
|---|---|
| 首屏 | 就是那个测试本身，不做导航、不做模块列表 |
| 打开速度 | 无登录、秒开、纯静态 |
| 参数协议 | `?s=<分享码>&from=<渠道>`，落地页据此复现分享者的卦象并高亮「你的签」 |
| 分享码生成 | 阶段 4 实现。**后端表 `share_codes(code PK, sh_id, owner_id, created_at)`** —— 分享码 = 神兽 id + 6 位短码，落库后可统计哪只神兽带来的分享最多 |
| 追踪 | UTM + `from` 双写，便于分辨 KakaoTalk / X / 微信 哪个渠道带来的注册 |

**阶段 2 的签卡链接先用静态地址** `https://mysto.fun/shenshou.html`（指向签页），**分享码机制属阶段 4**。理由：阶段 2 只需要一个能点的链接把朋友引到抽签入口，静态地址已足够；分享码要落库、要统计，等阶段 4 有真实分享数据时再做才有意义。

### 7.3 目录站收录

见 `docs/ASTRODIR_SUBMISSION_PLAN.md`。执行要点：

- 免费提交（$0）→ 收录后放徽章 → 免费开通认证 → dofollow 权益到手
- 升级 $29.9 认证以取得**介绍自主编辑权**（免费档介绍由 AstroDir 代写）
- **前置条件：自有域名 + 中英双入口落地页**，临时域名不投
- 另可邮件 `support@astrodir.com` 谈站内八字排盘页**按年联合署名**（FAQ 明示，零成本）

### 7.4 投放策略

| 渠道 | 可用性 | 说明 |
|---|---|---|
| SEO（自然流量） | ✅ 主力 | 走 "daily horoscope" "tarot reading for fun" "bazi chart calculator" 等低风险词 |
| Pinterest / TikTok | ✅ | 相对宽松，内容框架用"自我探索 / 心理放松" |
| AstroDir 等目录站 | ✅ | 见 §7.3 |
| Google Ads | ❌ | 政策禁止"命运预测"类服务 |
| Meta Ads | ❌ | 同上 |
| LINE MINI App | ❌ | 政策禁止可能误导的迷信内容；LINE 仅作分享渠道且需先查当期政策 |
| KakaoTalk / X / 微信 | ✅ 分享为主 | 韩国模式的主战场；中国网信办规定禁止宣扬封建迷信 → 国内投放避开 |

---

## 8. 风险登记

| # | 风险 | 触发条件 | 影响 | 缓解 |
|---|---|---|---|---|
| R1 | 支付渠道类目审核不通过 | 站点缺 D1/D3，或描述用了禁用词 | 全球收款通道全断 | 阶段 1 先做完再注册渠道；备选 Paddle；国内还有虎皮椒 |
| R2 | 拒付率超线 | 无退款政策、无娱乐性质标注、描述与交付不一致 | 账户冻结、资金暂扣 | D1+D3；商品描述写清"交付什么、多久交付" |
| R3 | 域名备案/解析失败 | 服务器选在国内、DNS 未生效 | webhook 无法公网可达 | 服务器选海外；DNS 生效后再注册渠道 |
| R4 | ICP 备案遗漏 | 国内服务器 + 对外域名 | 网站不可访问 | 服务器选海外，直接规避 |
| R5 | 付费墙漏接导致白嫖 | 只做了 UI 未接后端 | 免费无限用，收入为零 | §6.3 后端改动列入验收标准；`/api/chat` 必须返回 402 |
| R6 | 签卡内容泄露付费内容 | 误把 AI 解读塞进免费签卡 | 付费价值归零 | §5.1 边界表为准；签卡只读签库固定字段 |
| R7 | H3 素材层阻塞交付 | 把 H3 生成放进同步链路 | 客户等 15–30 分钟 | §5.7 背景可插拔，`bgCard` 留空即用现有海报 |
| R8 | 双人机制未做导致复购不足 | 只做签卡不做合兽图 | 有传播无复购 | 列为阶段 5，不与本轮混淆；先用每日签连续性补 |
| R9 | 品牌重名导致目录收录错主体 | AstroDir 检索到另外两个"天机阁" | 收录信息混乱 | 描述中标注主体与主域名 |

---

## 9. 不在本轮范围

- 双人合兽图（阶段 5 候选，需独立规格）
- 21 只神兽的 H3 动态背景生成（阶段 2 预留 `bgCard` 位，生成时另出计费通知）
- App Store / iOS 应用与 IAP（Tight Saju 已验证该路径，但需要 macOS + 开发者账号 + 30% 抽成，单独评估）
- Stripe / PayPal 接入（见 §6.1）
- 韩语本地化与 KakaoTalk 生态
- 真实后端部署（当前阶段 0 只装配置，不接线）
- 后端单元测试与 CI（`tianji-bot` 目前无测试框架）

---

## 10. 变更记录

| 日期 | 变更 |
|---|---|
| 2026-11-09 | 初版。确立四阶段顺序：0 域名部署 → 1 合规文案 → 2 签卡 → 3 支付接线 → 4 全球化推广；确认签卡方案 A（静态图）、免费签卡 / 收费解读、渠道优先级 LemonSqueezy + Paddle + Coinbase + 虎皮椒 |
| 2026-11-09 | 实施期修订（依代码核实 + Task 1 评审）：§4.1 D1 删「本地」（chat 排盘走服务端工具算法，非浏览器本地）；§4.5 签卡声明字号对齐 §5.3 的 19px、合规 API 名改 `get/html/mount`；§4.6 禁用词验收改 A/B 分级；§5.8 版式区计数改 13 |
| 2026-11-09 | Task 3 落位期修订：① §4.1 D1 补入「心理」与「不替代专业心理咨询与危机干预支持」（对齐 MysticX.AI 已过审条款的六项结构），`D1_SHORT` 同步补「心理」；② §4.5 补记「三页静态硬编码、不调用 mount()」的落位方式；③ §4.5 补记 `shenshou.html` / `pay-preview.html` 不加载 `styles.css`、样式须就地写入两页自有 style 块这一实现事实 |
| 2026-11-09 | Task 4 落位期修订：① §5.2 的 `render / dataURL / download` 由同步改为 **Promise**（主图须等 `Image.onload`）；② §5.2 补 `opts.image` / `opts.disclaimerText` 两个可选项与 `layout / pickFor / artOf / hash / D1_SHORT` 接口；③ §5.2 补记「渲染器不依赖 DOM 结构与全局应用状态，TJAssets / TJCompliance 为可选依赖」；④ `artOf()` 由签页内联上移至渲染器，保证 §5.8 的签页 / chat 像素级一致；⑤ §5.6 的 `SHENSHOU[hash(seed) % 21]` 落实为 `TJShenshou.SHENSHOU` **原序**（不是 `codex()` 的品级排序，否则同一 seed 会落到另一只），单测已钉死 |
| 2026-11-09 | Task 7 修订：① §5.3 主图区改为 **contain 摆放**（21 张素材原比例与 480×780 版式盒偏差 8.7%~27.9%，硬拉伸会让每张都变形；区坐标不变，比例保住，单测用清单真实尺寸逐张校验）；② §5.6 的 seed 公式落实为「用户提问前 20 字 → 先截断再去标点」（`normalize(msg.slice(0, 20))`），显式传本轮用户输入而非 bot 回复；③ §5.5 补记 chat 工具栏含「本次卦象 · 神兽名 · 签题」提示行 |
| 2026-11-10 | **独立评审修复轮（5 Major + 2 Minor，Blocker=0）**：① §5.5 演示模式语义三态化（空串 ≠ 未设置），修掉「留空仍连默认域名、出生资料可能外发第三方域」；② §5.2 的 `hash` 改为**标准 FNV-1a 32 位**（`Math.imul`，原 float64 乘法超 2^53 丢精度，实测 "foobar" 差 2964925840，与标准 FNV-1a 不符），`shenshou-card.js` 与 `shenshou-data.js` 同步改，单测改用**独立黄金向量**替代自证断言；③ §5.3 版式新增**独立常量表**（14 子区的 y / 字号 / 颜色逐项比对），不再只断言 y 递增；④ §4.5 的 `data-tj-compliance` 断言由 `<= 1` 改 `=== 1` 并给三页补标记；⑤ 新增 `privacy.html`（八节）与 `tests/privacy.test.mjs`（声明 ↔ 前端代码 + 后端 schema/config 交叉核对）；⑥ terms.html 退款条款由空头「客服渠道」改为真实邮箱 `support@mysto.fun`，并从账号数据清单删除从未写入的「昵称」；⑦ 后端 `/api/tts` 语音文件改为响应后即删除（`BackgroundTask` + `tts_store.py`），不再长期滞留服务器磁盘 |
| 2026-11-10 | **后端仓库加固**：`tianji-bot/.env.example` 与 `DEPLOY.md` 中误提交的真实 SiliconFlow 密钥已移除（仓库为 public，密钥曾公开 → 需在控制台轮换）；新增 `scripts/check-secrets.mjs` 密钥扫描与 `scripts/check_claims.py` 声明核对门禁；修正 `LLM_PROVIDER` 缺失（`.env`/`render.yaml` 把 SiliconFlow 密钥存在 `DEEPSEEK_*` 下，而 provider 默认走 siliconflow 分支取空值 → `/api/health` 报 `api_key_configured=false`，AI 对话上线即不可用），统一改用 `SILICONFLOW_*` 变量组 |
