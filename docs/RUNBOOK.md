# 天机阁 · 运行手册与恢复指引

日期：2026-12-14
用途：**换电脑 / 重装系统 / 接手项目时，照这份文件把全部上下文接回来。**
代码推到 GitHub 之后这份文件也跟着走 —— 换机器只要 clone 一个仓库就能接上。

---

## 0. 一分钟速览

| | 前端 | 后端 |
|---|---|---|
| 目录 | `projects/tianji-bot/web/` | `projects/tianji-bot/` |
| 仓库 | `github.com/tintosm911/mysto` 的 `web/` 子目录 | `github.com/tintosm911/mysto`（根） |
| 技术栈 | 纯静态 HTML/CSS/JS，0 npm 依赖、0 构建、0 CDN | FastAPI + SQLite，8 个 Python 依赖 |
| 本地跑 | `cd web && python -m http.server 8801` | `python server.py`（端口 7860） |
| 门禁 | `cd web && node --test tests/*.test.mjs`（158 项） | 6 个 `scripts/check_*.py` |

> **前后端已在同一份仓库**（前端 = `web/` 子目录，前端 28 个提交的历史完整保留）。
> 一次 clone、一次 push、一次 deploy —— 不会再出现「前端比后端新一版」。

**一句话架构**：静态站（前端）本地算出排盘结果 → 只有用户主动点「问道长」时，
已登记的出生资料才随对话发到后端 → 后端用 LLM 生成解读。
数据层（八字/紫微/农历）**永远由站内算法算，AI 只做叙事层**。

---

## 1. 换机器后怎么接上

```bash
# 1. 代码（一个仓库，前后端都在里面）
git clone https://github.com/tintosm911/mysto.git tianji-bot
#    前端在 tianji-bot/web/ 子目录

# 2. 后端依赖
cd tianji-bot
python -m venv .venv
./.venv/bin/pip install -r requirements.txt

# 3. 本地配置（从模板复制，.env 已在 .gitignore 里）
cp .env.example .env
#   至少填 SILICONFLOW_API_KEY；本地开发 DEPLOY_ENV 保持 dev

# 4. 前端（静态站无需构建，直接起个静态服务器）
cd web && python -m http.server 8801

# 5. 跑一遍门禁确认环境没问题
cd .. && python scripts/check_boot.py
python scripts/check_engines.py
cd web && node --test tests/*.test.mjs
```

### 记忆文件在哪

```
C:\Users\Administrator\.minimax\agents\mavis\memory\MEMORY.md
```

这个文件**不在任何 git 仓库里**（它属于 MiniMax Code 的 agent 运行时目录）。
重装系统会丢 —— 换机器前先拷出来：

```powershell
Copy-Item "C:\Users\Administrator\.minimax\agents\mavis\memory\MEMORY.md" "E:\备份\MEMORY.md"
```

新机器装好 MiniMax Code 后放回同一路径即可。
本仓库的 `docs/` 与 git 历史里已经沉淀了大部分决策，MEMORY.md 是补充。

---

## 2. 门禁清单（改任何东西之前先知道要跑哪些）

### 前端
```bash
cd web
node --test tests/*.test.mjs              # 158 项（算法 / 合规 / 死模块 / 自由标识符 / 文档引用）
node scripts/check-compliance.mjs         # 禁用词：A 类 0 命中、B 类 0 命中
node scripts/check-free-identifiers.mjs   # 跨文件私有符号引用（抓运行期 ReferenceError）
node scripts/check-inline-scripts.mjs     # HTML 内联脚本标签配平 + 逐段语法
node scripts/validate-assets.mjs .        # 素材清单（51 素材 / 27 角色 / 21 神兽签）
cd ..
```

### 后端
```bash
python scripts/check_boot.py       # 可选依赖缺失时整个 API 仍能起（24 项）
python scripts/check_access.py     # 付费墙 / 访问权 / webhook 幂等（29 项）
python scripts/check_claims.py     # 对外声明与实现一致（31 项）
python scripts/check_engines.py    # Python 移植与站内 JS 逐字段对拍（477 组 golden vectors）
python scripts/check_deploy.py     # 部署配置自洽（70 项）
python scripts/check_sse.py        # SSE 心跳（16 项）
node scripts/check-secrets.mjs     # 密钥泄漏扫描
```

### 改了 JS / CSS 必须 bump 版本号

静态站**没有缓存控制**。改了 `assets/*.js` 或 `assets/styles.css`，
必须把 `index.html` 里的 `?v=N` 往上加一格，否则用户拿到的是旧缓存。

---

## 3. 不可推翻的设计决策

| 决策 | 含义 |
|---|---|
| **数据层不交给 AI** | 八字/紫微/农历/卦象一律站内算法算，AI 只做叙事层。这同时是合规护城河 |
| **站内引擎是算法唯一真相源** | `assets/engines.js` 为准，后端 Python 做忠实移植，golden vectors 逐字段对拍 |
| **0 npm 依赖 / 0 构建 / 0 CDN** | 除 Google Fonts 外一切原生实现 |
| **A 类禁用词全站零容忍** | `包准` `必灵` `保灵` `百分百` `预测未来` `算准` 一律不得出现 |
| **B 类禁用词仅限营销面** | `算命` `改命` `消灾` 不得出现在用户可见文案（古籍学术层已豁免，逐条标注） |
| **演示模式绝不展示假数据** | 公网页面不得出现内部草稿 |
| **不在数据表覆盖范围外编造结果** | 一律返回 null + 明确提示（「不在覆盖范围」而非硬算） |
| **改 JS/CSS 必须 bump `?v=N`** | 静态站无缓存控制 |
| **付费生成前必须出计费通知并等确认** | 任何 H3 / 付费 API 调用都要先报账单 |

---

## 4. 算法正确性必须用「公开独立锚点」核对

**这是本项目抓出真 bug 的核心方法。** 不要用实现自证期望值。

| 锚点 | 内容 |
|---|---|
| 日干支 | `(JDN + 49) mod 60`；1949-10-01 = 甲子、2000-01-01 = 戊午、2026-01-01 = 乙亥、1990-05-20 = 乙酉、1990-08-15 = 壬子 |
| 五虎遁 | 甲己丙作首、乙庚戊为头、丙辛庚起、丁壬壬位、戊癸甲寅 |
| 五鼠遁 | 甲己还加甲、乙庚丙作首、丙辛戊子起、丁壬庚子居、戊癸壬子途 |
| 农历基准 | 1900-01-31 = 庚子年正月初一（JDN 2415051）；表末日 2101-01-28（JDN 2488462） |
| 闰月规则 | 闰月跟在**同名月之后**（2023 闰二月初一 = 03-22） |
| 称骨 | 甲子年正月初一子时 = 年12+月6+日5+时16 = 39 钱 = 三两九钱；年重表 60 项与《逸风阁》通书 **59/60 一致**（仅「癸亥」7 vs 6 版本分歧） |

---

## 5. 已知的口径（是选择，不是 bug，但必须对用户披露）

- **日柱**以公历当日为界，不区分早晚子时（23 时后仍归当日）
- **月柱**按公历月固定建月，**不按节气分界**（与节气排盘的月柱可能不同）
- **时辰**按所填时刻直接取用，**未做真太阳时校正**
- **一掌经**页面走简化算法（真实算法需外部农历库，站内未引入；公共 API 已兜底不崩）
- **每日黄历宜忌 / 玄空三元阴阳遁全盘**：无数据源，已如实标注「未收录 / 简化排法」

这三条八字口径已经写进八字的「计算依据」区块，页面可见。

---

## 6. 只有用户能做的事（技术解决不了）

1. **轮换 SiliconFlow 密钥** —— 曾公开在 public 仓库的 git 历史里，删文件不等于失效
2. **DNS 解析** —— `mysto.fun` 的 A 记录 + `support@mysto.fun` 的 **MX 记录**（退款邮件要能收到）
3. **买服务器** —— 清单见 `DEPLOY.md` §1
4. **补 10 个支付密钥** —— 虎皮椒 2 + LemonSqueezy 7 + Coinbase 2（`.env.example` 里有清单）
5. **提供 GitHub PAT** —— `gh` 未登录、无 credential helper；
   前后端已合并为一个仓库，给一个 PAT 就能一次推走全部本地提交

### 拿到 PAT 之后怎么推

本机已备好一键脚本（**在仓库外**，不进版本库）：

```powershell
cd C:\Users\Administrator\.minimax-agent-cn\projects
.\push-to-github.ps1 -Pat "ghp_你的token"
```

脚本会先跑一遍全部门禁（不过就不推），再推 `main`，最后核对远端 HEAD。
PAT 只存在于这一次进程的环境变量里：不进 URL、不进 `.git/config`、不进命令行、不落盘。

推完看 CI：<https://github.com/tintosm911/mysto/actions>

### 代码已经备份在哪（不依赖远端）

| 文件 | 内容 |
|---|---|
| `D:\天机阁-灾备\mysto-20261214.bundle` | 合并后的完整仓库（含前端 28 个提交的历史），`git clone` 可直接还原 |
| `D:\天机阁-灾备\tianji-ge-standalone.bundle` | 合并前的独立前端仓库（28 个提交） |
| `D:\天机阁-灾备\私密配置-20261214.bundle` | `.env` + 数据库 + 恢复指引 + AGENT 记忆（**仅本机，绝不进远端**） |
| `E:\天机阁-灾备\` | 上面三份的同款副本（另一块盘） |

恢复方式：`git clone D:\天机阁-灾备\mysto-20261214.bundle mysto`。


---

## 7. 上线部署

见 `DEPLOY.md`。三条命令：

```bash
git clone https://github.com/tintosm911/mysto.git /opt/src-tianji
bash /opt/src-tianji/deploy/install.sh
nano /etc/tianji-bot/env          # 填密钥
certbot --nginx -d mysto.fun -d www.mysto.fun --agree-tos -m support@mysto.fun --redirect
```

上线验收清单在 `DEPLOY.md` §6（含三渠道各 1 笔真实小额支付）。

---

## 8. 写代码前必读的纪律

1. **任何对外可见声明，在写入前必须先在代码里核实为真。**
2. **任何「文档/代码引用的文件」，必须先确认它真的存在**（本项目已因此踩坑两次）。
3. **子代理的结论必须逐条在代码里核实再动手**（本项目已因此躲过三次误判）。
4. **修引擎的正确性判据 = 公开独立锚点**，不用实现自证期望值。
5. **算法/数据正确性必须用独立于本仓库的公开锚点核对**；各家通书本有版本差异 →
   选版本要**逐条标注差异**，别假装唯一正确。
6. **门禁必须带检测器自检**（注入一个已知的坏引用，门禁必须报出来），
   否则会退化成永远全绿的空断言。
7. **可选依赖必须懒加载** —— 一个只服务单一端点的依赖装不上，不应拖垮整个 API。
8. **改 HTML 内联脚本后必须做标签配平 + 逐段语法检查。**
9. **新增门禁要同时做负向验证**（去掉守卫必须 FAIL）。
10. **失败时不要绕过权限或改用替代删除命令。**

---

## 9. 目录速查

```
tianji-bot/                        ← mysto 仓库根（后端）
├── server.py                      23 路由；/api/chat 是 SSE 流式
├── config.py                      配置 + 生产 fail-fast（DEPLOY_ENV=prod）
├── sse_stream.py                  SSE 心跳（中间设备静默 100s 会掐断）
├── agent.py / prompts/            道长人设与工具调用
├── pay/                           3 个支付渠道（虎皮椒 / LemonSqueezy / Coinbase）
├── db/                            SQLite（schema.sql + tianji.db，**必须持久化**）
├── tools/                         站内引擎的 Python 移植
├── scripts/                       6 个门禁脚本
├── deploy/                        systemd / nginx / install / deploy / backup
├── docs/                          本手册 + 规格
└── .github/workflows/ci.yml       门禁跑在云端，不依赖本地电脑

web/                               ← 前端（合并进同一仓库）
├── index.html                     51 个模块
├── assets/engines.js              ★ 站内算法唯一真相源
├── assets/script.js               ★ 51 模块处理器
├── assets/compliance.js           四条对外声明的单一真相源（D0/D1/D2/D3）
├── assets/data/                   古籍数据 / 签库 / 素材库
├── scripts/                       5 个前端门禁脚本
└── tests/                         158 项
```

> **真相源只有一份**：改前端就在 `web/` 里改，不要再去动别处的副本。
> 合并前那个独立的 `projects/tianji-ge/` 目录只作历史留档，**不再修改**。

