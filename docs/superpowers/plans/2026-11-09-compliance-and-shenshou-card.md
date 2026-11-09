# 天机阁 · 合规文案 + 卦象签卡 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付两件东西 —— 全站合规声明体系（阶段 1）与可保存可转发的 1080×1920 卦象签卡（阶段 2，方案 A：静态图 + chat 保留完整文字）。

**Architecture:** 合规文案集中到 `assets/compliance.js` 作单一真相源，各页面用静态 HTML 落位并由测试保证逐字一致；签卡渲染逻辑抽到 `assets/shenshou-card.js` 暴露 `window.TJCard`，签页与 chat 面板共用同一套 Canvas 绘制。全部纯前端、0 npm 依赖、0 CDN。

**Tech Stack:** 原生 HTML/CSS/JS + Canvas 2D；Node 内置测试运行器 `node --test`；Python 3.14（仅用于既有素材脚本）。

**规格来源：** `docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md`

---

## Global Constraints

以下为全局约束，每个任务的实现都隐含包含：

- **0 npm 依赖、0 CDN**（除 Google Fonts）—— 不得引入任何三方库或 CDN 资源
- **数据层不交给 AI** —— 排盘结果由本地算法计算，AI 只做叙事层
- **深紫金主色不变** —— 主站 `--gold-1: #d4af37` / `--purple-1: #6b46c1` / `--bg-0: #07021a`；签卡沿用签页冷蓝青分支 `#6bd0e8`
- **所有声明文本在写入前必须先在代码里核实为真** —— 违反此条即虚假宣传
- **A 类禁用词零容忍**：`包准` `必灵` `保灵` `百分百` `预测未来` `算准`
- **B 类禁用词仅限营销面可见文本**：`算命` `改命` `消灾` —— 术语、古籍、模块名、意图关键词允许
- **签卡画布固定 1080×1920**，版式坐标见规格 §5.3，不得改动
- **文件编码 UTF-8 无 BOM**，行尾 LF（仓库已配置 `core.autocrlf`，Windows 下检出为 CRLF 属正常）
- **改文件用 edit/write 工具**，禁用 PowerShell `Set-Content`（会写 BOM）
- **删文件用 `rm -- path`**，禁用 `Remove-Item`
- **工作目录**：`C:\Users\Administrator\.minimax-agent-cn\projects\tianji-ge`（下称 `$ROOT`）
- **git 提交信息用中文**，每次提交前先跑对应测试

---

## File Structure

| 文件 | 职责 | 状态 |
|---|---|---|
| `assets/compliance.js` | 合规文案单一真相源（D1/D2/D3/D1_SHORT 常量 + `html()`/`mount()`） | 新建 |
| `assets/shenshou-card.js` | 签卡 Canvas 渲染器，暴露 `window.TJCard` | 新建 |
| `assets/chat-card.css` | 签卡预览弹层样式（签页与 chat 共用） | 新建 |
| `terms.html` | 服务条款 + 退款政策 + 隐私说明 | 新建 |
| `scripts/check-compliance.mjs` | A/B 两轮禁用词扫描 | 新建 |
| `tests/compliance.test.mjs` | 合规文案与全站落位一致性测试 | 新建 |
| `tests/shenshou-card.test.mjs` | 签卡版式、映射、哈希一致性测试 | 新建 |
| `assets/styles.css` | 新增 `.tj-compliance` 样式 | 修改 |
| `index.html` | 页脚声明落位 + 引入 3 个新脚本 | 修改 |
| `shenshou.html` | 迁移到 `TJCard`、canvas 改 1080×1920、`artOf` 支持 `bgCard`、页脚声明 | 修改 |
| `pay-preview.html` | 支付弹窗 D1/D3 + terms 链接 | 修改 |
| `assets/chat.js` | 抽 `attachMeta()`、新增「🖼 签卡」按钮与预览弹层 | 修改 |
| `scripts/validate-assets.mjs` | 增加签卡相关校验 | 修改 |

---

## Task 1: 合规文案单一真相源

**Files:**
- Create: `assets/compliance.js`
- Test: `tests/compliance.test.mjs`

**Interfaces:**
- Consumes: 无（首个任务）
- Produces: 全局 `window.TJCompliance`，导出 `D1` `D2` `D3` `D1_SHORT` `get(id)` `html()` `mount(el)`
  - `D1: string` —— 娱乐性质声明
  - `D2: string` —— 数据处理声明（精确版）
  - `D3: string` —— 退款政策
  - `D1_SHORT: string` —— 签卡图内短版，≤ 40 字
  - `get(id: string): string` —— 未知 id 返回 `''`
  - `html(): string` —— 页脚声明块 HTML 字符串
  - `mount(el: Element): boolean` —— 幂等挂载，已挂载返回 `false`

- [ ] **Step 1: 写失败测试**

创建 `tests/compliance.test.mjs`：

```js
/* 天机阁 · 合规文案单元测试 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const C = require(path.join(ROOT, 'assets/compliance.js'));

const A_WORDS = ['包准', '必灵', '保灵', '百分百', '预测未来', '算准'];

test('D1 含娱乐性质、不构成、不保证三项要素', () => {
  assert.match(C.D1, /娱乐/);
  assert.match(C.D1, /不构成/);
  assert.match(C.D1, /不保证/);
});

test('D2 区分本地排盘与对话上传，不笼统宣称不上传', () => {
  assert.match(C.D2, /浏览器本地/);
  assert.match(C.D2, /AI 对话/);
  assert.match(C.D2, /发送至服务器/);
  // 「不上传」类表述只允许出现一次，且必须落在「排盘推算在浏览器本地完成」这一分句内；
  // 其余位置出现即视为笼统宣称数据/出生资料不上传服务器（spec §4：虚假宣传）
  const hits = C.D2.match(/不上传|不会上传|不离开|不出浏览器|不出设备/g) || [];
  assert.equal(hits.length, 1, 'D2 中「不上传」类表述应恰好出现 1 次，实际 ' + hits.length + ' 次');
  assert.ok(C.D2.indexOf(hits[0]) < C.D2.indexOf('；'),
    '「不上传」类表述必须落在排盘本地那一分句内，不能是笼统宣称');
});

test('三条声明与 spec §4.1 / §4.2 规范表述逐字一致（防口径漂移）', () => {
  assert.equal(C.D1, '排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。', 'D1 与 spec §4.1 规范表述不一致');
  assert.equal(C.D2, '排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。', 'D2 与 spec §4.2 规范表述不一致');
  assert.equal(C.D3, '付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。', 'D3 与 spec §4.2 规范表述不一致');
});

test('mount() 幂等：首次 true、重复 false、null false、非法元素 false，且只写一次', () => {
  const el = {
    html: '',
    querySelector() { return this.html.indexOf('data-tj-compliance') >= 0 ? {} : null; },
    insertAdjacentHTML(_pos, h) { this.html += h; },
  };
  assert.equal(C.mount(el), true, '首次挂载应返回 true');
  assert.equal(C.mount(el), false, '重复挂载应返回 false');
  assert.equal(C.mount(null), false, 'null 应返回 false');
  assert.equal(C.mount({}), false, '非元素对象应返回 false');
  assert.equal((el.html.match(/data-tj-compliance/g) || []).length, 1, '只应写入一次声明块');
});

test('D3 含退款时限与已消耗不退规则', () => {
  assert.match(C.D3, /退款/);
  assert.match(C.D3, /7\s*日/);
  assert.match(C.D3, /已消耗/);
});

test('全部声明均不含 A 类禁用词', () => {
  for (const t of [C.D1, C.D2, C.D3, C.D1_SHORT]) {
    for (const w of A_WORDS) {
      assert.ok(!t.includes(w), 'A 类禁用词命中 ' + w + '：' + t);
    }
  }
});

test('D1_SHORT 长度不超过 40 字（签卡 19px 字号可用）', () => {
  assert.ok(C.D1_SHORT.length <= 40, 'D1_SHORT 过长: ' + C.D1_SHORT.length);
});

test('html() 含三条声明、terms 链接与幂等标记', () => {
  const h = C.html();
  assert.ok(h.includes(C.D1));
  assert.ok(h.includes(C.D2));
  assert.ok(h.includes(C.D3));
  assert.ok(h.includes('terms.html'));
  assert.ok(h.includes('data-tj-compliance="1"'));
});

test('get() 按 id 返回，未知 id 返回空串', () => {
  assert.equal(C.get('D1'), C.D1);
  assert.equal(C.get('D2'), C.D2);
  assert.equal(C.get('D3'), C.D3);
  assert.equal(C.get('D1_SHORT'), C.D1_SHORT);
  assert.equal(C.get('NOPE'), '');
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/compliance.test.mjs`
Expected: FAIL —— `Cannot find module '.../assets/compliance.js'`

- [ ] **Step 3: 实现 compliance.js**

创建 `assets/compliance.js`：

```js
/* =============================================================================
 * 天机阁 · 合规文案（单一真相源）
 * -----------------------------------------------------------------------------
 * 三条声明集中定义，各页面与签卡统一引用，避免口径漂移。
 * 法律依据与落点清单见
 *   docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md §4
 *
 * ⚠ 任何声明文本在写入前必须先在代码里核实为真。
 *   2026-11-09 核实结论：排盘在浏览器本地计算（engines.js），
 *   但 chat 请求会携带 user_profile（含出生日期）发到后端并拼进 LLM 提示词
 *   （server.py:132 → agent.py:249 → prompts/system.py:54-57）。
 *   因此 D2 不得写成「数据不上传服务器」。
 * ========================================================================== */
(function (root) {
  'use strict';

  /** D1 娱乐性质声明（纽约 Penal Law §165.35 / FTC 要求） */
  var D1 = '排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。';

  /** D2 数据处理声明（精确表述：本地排盘 / 对话按需上传） */
  var D2 = '排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。';

  /** D3 退款政策（降拒付率；Stripe 要求商品描述与实际一致） */
  var D3 = '付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。';

  /** 签卡图内短版（19px 字号，字数需精简） */
  var D1_SHORT = '仅供娱乐与自我反思参考 · 不构成医疗/法律/心理/财务/投资建议';

  var API = {
    D1: D1,
    D2: D2,
    D3: D3,
    D1_SHORT: D1_SHORT,

    /** 按 id 取声明文本；未知 id 返回空串 */
    get: function (id) {
      if (id === 'D1') return D1;
      if (id === 'D2') return D2;
      if (id === 'D3') return D3;
      if (id === 'D1_SHORT') return D1_SHORT;
      return '';
    },

    /** 生成页脚声明块 HTML（纯字符串，可在 node 中断言） */
    html: function () {
      return '<div class="tj-compliance" data-tj-compliance="1">'
        + '<p class="tj-c-d1">' + D1 + '</p>'
        + '<p class="tj-c-d2">' + D2 + '</p>'
        + '<p class="tj-c-d3">' + D3
        + ' <a class="tj-c-link" href="terms.html">服务条款与退款政策</a></p>'
        + '</div>';
    },

    /** 挂载到目标元素（幂等，重复调用不重复插入） */
    mount: function (el) {
      if (!el || typeof el.insertAdjacentHTML !== 'function') return false;
      if (el.querySelector('[data-tj-compliance]')) return false;
      el.insertAdjacentHTML('beforeend', API.html());
      return true;
    }
  };

  if (typeof module === 'object' && module.exports) module.exports = API;
  if (root) root.TJCompliance = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/compliance.test.mjs`
Expected: PASS —— 9 tests, 0 fail

- [ ] **Step 5: 提交**

```powershell
git -C $ROOT add assets/compliance.js tests/compliance.test.mjs
git -C $ROOT commit -m "feat: 合规文案单一真相源 compliance.js（D1/D2/D3 + 9 项单测）"
```

---

## Task 2: 禁用词扫描脚本

**Files:**
- Create: `scripts/check-compliance.mjs`

**Interfaces:**
- Consumes: Task 1 的 `assets/compliance.js` 常量（用于校验声明文案自身合规）
- Produces: 命令行脚本，退出码 `0` = 通过 / `1` = 有违规。输出分 A 类与 B 类两段报告。

- [ ] **Step 1: 写脚本**

> ⚠ **2026-11-09 评审后重写**：本任务实现经 Task 2 任务评审后重写，补齐了 6 项缺口 ——
> ① 载入并校验 `assets/compliance.js` 的 D1/D2/D3/D1_SHORT ② HTML **属性值**
> （content/alt/placeholder/title/aria-label/value）进扫描面 ③ JS 写入形态补全
> （`+=` / 调用式 `insertAdjacentHTML()` / `setAttribute()` / 对象字面量 / 拼接）④ 行号指回**源文件**
> ⑤ A 类漏扫通道堵死（跳过判定锚定顶层路径、扩展名小写、`.css` 纳入）⑥ spec §4.4 **允许位白名单**
> （精确整串：「称骨算命」放行，「称骨算命大师」仍报）。
> **最终实现以 `scripts/check-compliance.mjs` 为准，下方代码块是初版快照，仅作需求参考，不要照抄。**

创建 `scripts/check-compliance.mjs`：

```javascript
/* =============================================================================
 * 天机阁 · 禁用词扫描
 * -----------------------------------------------------------------------------
 * 两轮规则：
 *   A 类（结果承诺型）—— 全站全文扫，含注释与字符串。任何出现即违规。
 *   B 类（描述型）—— 只扫「营销面可见文本」：
 *       HTML：<body> 内去 script/style/注释/标签后的文本节点
 *       JS  ：textContent= / innerHTML= / insertAdjacentHTML= / title: 的字符串字面量
 *     术语数据（assets/data/）、古籍断语、模块名、意图关键词不在此列。
 *
 * 用法：node scripts/check-compliance.mjs
 * 退出码：0 通过 / 1 有违规
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** A 类：结果承诺型 */
const A_WORDS = ['包准', '必灵', '保灵', '百分百', '预测未来', '算准'];

/** B 类：描述型，仅营销面可见文本禁 */
const B_WORDS = ['算命', '改命', '消灾'];

/** 整目录排除：内部文档、工具、原始素材 */
const SKIP_DIRS = new Set(['.git', 'node_modules', 'docs', 'scripts', 'tests', '_incoming', '.tmp']);

/** B 类豁免目录：古籍/学术数据层，B 类词属术数术语与出处标注，由人工判断 */
const B_EXEMPT_PREFIX = 'assets/data/';

const SCAN_EXT = new Set(['.html', '.js']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name)) continue;
      walk(path.join(dir, e.name), out);
    } else if (SCAN_EXT.has(path.extname(e.name))) {
      out.push(path.join(dir, e.name));
    }
  }
  return out;
}

/** 提取 HTML 可见文本：去注释、script、style、标签 */
function htmlVisibleText(src) {
  let s = src.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  s = s.replace(/<[^>]+>/g, ' ');
  return s;
}

/** 提取 JS 里赋给可见 UI 的字符串字面量 */
function jsVisibleText(src) {
  const out = [];
  let m;
  const re1 = /(?:textContent|innerHTML|insertAdjacentHTML|placeholder)\s*=\s*(['"`])([\s\S]*?)\1/g;
  while ((m = re1.exec(src))) out.push(m[2]);
  const re2 = /\btitle\s*:\s*(['"`])([\s\S]*?)\1/g;
  while ((m = re2.exec(src))) out.push(m[2]);
  return out.join('\n');
}

function countOf(hay, needle) {
  let n = 0, i = 0;
  while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; }
  return n;
}

const files = walk(ROOT);
const violations = [];
const exempt = [];

for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/');
  const src = fs.readFileSync(f, 'utf8');

  // A 类：全文扫（含注释与字符串）
  for (const w of A_WORDS) {
    const n = countOf(src, w);
    if (n > 0) {
      const line = src.slice(0, src.indexOf(w)).split('\n').length;
      violations.push({ level: 'A', word: w, file: rel, line, scope: '全文' });
    }
  }

  // B 类：只扫营销面可见文本
  if (rel.startsWith(B_EXEMPT_PREFIX)) {
    for (const w of B_WORDS) {
      const n = countOf(src, w);
      if (n > 0) exempt.push({ word: w, file: rel, n });
    }
    continue;
  }
  const visible = rel.endsWith('.html') ? htmlVisibleText(src) : jsVisibleText(src);
  for (const w of B_WORDS) {
    const n = countOf(visible, w);
    if (n > 0) {
      const line = visible.slice(0, visible.indexOf(w)).split('\n').length;
      violations.push({ level: 'B', word: w, file: rel, line, scope: '可见文本' });
    }
  }
}

console.log('=== 天机阁 · 禁用词扫描 ===');
console.log('扫描 ' + files.length + ' 个文件（已排除 ' + [...SKIP_DIRS].join('、') + '）\n');

const aHits = violations.filter(v => v.level === 'A');
const bHits = violations.filter(v => v.level === 'B');

console.log('A 类（结果承诺型 · 全站全文）');
if (aHits.length === 0) {
  console.log('  ✓ 0 命中');
} else {
  aHits.forEach(v => console.log('  ✗ [' + v.word + '] ' + v.file + ':' + v.line));
}

console.log('\nB 类（描述型 · 营销面可见文本）');
if (bHits.length === 0) {
  console.log('  ✓ 0 命中');
} else {
  bHits.forEach(v => console.log('  ✗ [' + v.word + '] ' + v.file + ':' + v.line + '（' + v.scope + '）'));
}

if (exempt.length) {
  console.log('\nℹ 已豁免（' + B_EXEMPT_PREFIX + ' 古籍学术层，人工确认）');
  exempt.forEach(e => console.log('  · ' + e.file + ' [' + e.word + '] ×' + e.n));
}

console.log('\n=== ' + (violations.length ? 'FAIL ' + violations.length : 'PASS') + ' ===\n');
process.exit(violations.length ? 1 : 0);
```

- [ ] **Step 2: 跑脚本确认当前通过**

Run: `node scripts/check-compliance.mjs`
Expected: PASS —— A 类 0 命中；B 类 0 命中；豁免区报告 `assets/data/` 下若干命中

- [ ] **Step 3: 验证脚本能抓到违规（用探针文件，不动真实页面）**

```powershell
$ROOT='C:\Users\Administrator\.minimax-agent-cn\projects\tianji-ge'
$probe = Join-Path $ROOT 'zz-scan-probe.html'
# ★ 探针文件用 write 工具创建（内容：<html><body><h1>包准灵验</h1><p>算命大师</p></body></html>）
#   禁用 Set-Content —— 会写 BOM，违反全局约束「文件编码 UTF-8 无 BOM」
node "$ROOT\scripts\check-compliance.mjs"
```
Expected: FAIL —— 报出 A 类 `[包准] zz-scan-probe.html:1` 与 B 类 `[算命] zz-scan-probe.html:1（可见文本）`

- [ ] **Step 4: 删除探针并复跑**

```powershell
rm -- "$ROOT\zz-scan-probe.html"
node "$ROOT\scripts\check-compliance.mjs"
```
Expected: PASS —— A 类 0 命中、B 类 0 命中、豁免区列出 `assets/data/` 命中若干

- [ ] **Step 5: 提交**

```powershell
git -C $ROOT add scripts/check-compliance.mjs
git -C $ROOT commit -m "feat: 禁用词扫描脚本（A 类全站 / B 类营销面可见文本两轮）"
```

---

## Task 3: terms.html 与全站声明落位

**Files:**
- Create: `terms.html`
- Modify: `index.html:1306-1319`（页脚）、`shenshou.html`（加页脚）、`pay-preview.html:935`（支付弹窗）、`assets/styles.css:736-755`（页脚样式区）
- Test: `tests/compliance.test.mjs`（追加落位一致性测试）

**Interfaces:**
- Consumes: Task 1 的 `compliance.js` 常量
- Produces: `terms.html` 可从页脚与支付弹窗链接到达；三个页面各自静态包含 D1/D2/D3 原文

- [ ] **Step 1: 追加落位一致性测试（先失败）**

在 `tests/compliance.test.mjs` 末尾追加：

```js
test('index.html / shenshou.html / pay-preview.html 静态包含 D1/D2/D3 原文', () => {
  const targets = ['index.html', 'shenshou.html', 'pay-preview.html'];
  for (const f of targets) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(src.includes(C.D1), f + ' 缺 D1 原文');
    assert.ok(src.includes(C.D2), f + ' 缺 D2 原文');
    assert.ok(src.includes(C.D3), f + ' 缺 D3 原文');
    assert.ok(src.includes('terms.html'), f + ' 缺 terms.html 链接');
  }
});

test('声明落地后 A 类禁用词仍为零', () => {
  for (const f of ['index.html', 'shenshou.html', 'pay-preview.html', 'terms.html']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    for (const w of A_WORDS) {
      assert.ok(!src.includes(w), f + ' 命中 A 类禁用词 ' + w);
    }
  }
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/compliance.test.mjs`
Expected: FAIL —— `index.html 缺 D2 原文`（当前页脚只有旧版免责文案）

- [ ] **Step 3: 创建 terms.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>服务条款与退款政策 · 天机阁</title>
<meta name="description" content="天机阁服务条款、退款政策与数据处理说明。"/>
<style>
  :root{--gold-1:#d4af37;--gold-2:#e8d48b;--purple-1:#6b46c1;--bg-0:#07021a;--bg-1:#10062b;
        --ink-1:#e8e4d8;--ink-2:#b8b0c8;--ink-3:#7a7390;--line:rgba(212,175,55,.18)}
  *{box-sizing:border-box;margin:0;padding:0}
  body{background:var(--bg-0);color:var(--ink-1);font-family:"PingFang SC","Microsoft YaHei",sans-serif;
       line-height:1.9;padding:48px 24px 80px}
  .wrap{max-width:760px;margin:0 auto}
  h1{font-size:28px;font-weight:600;letter-spacing:.08em;text-align:center;color:var(--gold-1);margin-bottom:8px}
  .sub{text-align:center;color:var(--ink-3);font-size:12px;letter-spacing:.2em;margin-bottom:40px}
  section{background:var(--bg-1);border:1px solid var(--line);border-radius:14px;padding:24px 26px;margin-bottom:18px}
  h2{font-size:16px;color:var(--gold-2);font-weight:600;margin-bottom:12px;letter-spacing:.04em}
  p{font-size:14px;color:var(--ink-2);margin-bottom:10px}
  p strong{color:var(--ink-1)}
  ul{margin:0 0 10px 20px}
  li{font-size:14px;color:var(--ink-2);margin-bottom:6px}
  .eff{font-size:12px;color:var(--ink-3);text-align:center;margin-top:32px}
  .back{display:block;text-align:center;margin-top:28px;font-size:13px;color:var(--gold-1);text-decoration:none}
  a{color:var(--gold-1)}
</style>
</head>
<body>
<div class="wrap">
  <h1>服 务 条 款 与 退 款 政 策</h1>
  <p class="sub">TIĀN JĪ GÉ · TERMS OF SERVICE</p>

  <section>
    <h2>一、服务性质</h2>
    <p>天机阁提供的是基于传统命理体系的<strong>文化娱乐与自我反思参考</strong>。所有解读内容由本地排盘算法计算得出，并交由 AI 以人格化叙事方式呈现。</p>
    <p><strong>排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。</strong></p>
    <p>命理反映的是倾向与可能性，而非既定事实。任何重大抉择，请以现实条件、专业意见与您本人的判断为准。</p>
  </section>

  <section>
    <h2>二、数据处理</h2>
    <p><strong>排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。</strong></p>
    <ul>
      <li>排盘类工具（八字、紫微、奇门、易经、塔罗、星座等）的推算过程在您的设备上完成，结果不离开浏览器。</li>
      <li>使用 AI 对话功能时，您输入的对话内容与已登记的出生资料会发送至服务器，用于生成解读与生成语音。</li>
      <li>登记资料存储于账号数据库，仅用于生成解读；您可随时要求删除。</li>
      <li>本站不使用第三方广告追踪；支付由第三方平台处理，本站不接触您的完整卡号信息。</li>
    </ul>
  </section>

  <section>
    <h2>三、交付与时效</h2>
    <ul>
      <li>单次详批：付款后即时生成，可反复查看与追问。</li>
      <li>月度会员：自购买起 30 天内不限次问命。</li>
      <li>年度会员：自购买起 365 天内不限次问命。</li>
      <li>卦象签卡：即时生成，可保存为图片。</li>
    </ul>
  </section>

  <section>
    <h2>四、退款政策</h2>
    <p><strong>付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。</strong></p>
    <ul>
      <li>未消耗的单次详批：在 7 日退款期内可申请全额退款。</li>
      <li>已消耗的详批（含已生成过一次解读的单次详批）：不予退款。</li>
      <li>会员类商品（月度 / 年度）：在会员期内已使用问命功能的，不予退款；未使用的可申请退款。</li>
      <li>打赏类商品：一经送出不支持退款。</li>
      <li>退款申请通过客服渠道提交，审核通过后按原支付渠道退回，到账时间依渠道而定。</li>
    </ul>
  </section>

  <section>
    <h2>五、支付与结算</h2>
    <p>支付由第三方平台处理，平台名称与费率随币种与地区有所不同。加密货币支付一经链上确认不可撤销。因第三方支付平台拒付、风控拦截或网络原因导致的支付失败，本站不承担订单履约责任。</p>
  </section>

  <section>
    <h2>六、使用规范</h2>
    <ul>
      <li>请勿利用本站从事任何违法活动。</li>
      <li>请勿将本站解读用于医疗诊断、法律判断或投资决策。</li>
      <li>涉及人身安全、健康或重大财务的事项，请咨询持牌专业人士。</li>
    </ul>
  </section>

  <section>
    <h2>七、条款变更</h2>
    <p>本条款可能随服务调整而更新，更新后的版本自本页公布之日起生效。继续使用即视为接受。</p>
  </section>

  <p class="eff">生效日期：2026 年 11 月 9 日</p>
  <a class="back" href="index.html">← 返回天机阁</a>
</div>
</body>
</html>
```

- [ ] **Step 4: index.html 页脚落位**

把 `index.html` 的 `<footer class="footer">` 整块替换为：

```html
  <!-- 页脚 -->
  <footer class="footer">
    <div class="footer-inner">
      <div class="footer-brand">
        <span class="brand-mark">✦</span>
        <span>天 机 阁</span>
      </div>
      <p class="footer-text">
        排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。<br/>
        排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。<br/>
        命理非宿命，吉凶在人。重要抉择，请以现实为准。
      </p>
      <p class="footer-meta">
        付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。
        <a class="footer-link" href="terms.html">服务条款与退款政策</a>
        · © 天机阁 · T I Ā N  J Ī  G É · 站主立心即诚，静候有缘。
      </p>
    </div>
  </footer>
```

并在 `<script src="assets/library/manifest.js" defer></script>` 之前加一行：

```html
  <script src="assets/compliance.js" defer></script>
```

- [ ] **Step 5: shenshou.html 页脚落位**

在 `shenshou.html` 的 `</div>`（主容器闭合）之后、`<script src="assets/library/manifest.js">` 之前插入：

```html
<footer class="tj-compliance-foot">
  <p class="footer-text">
    排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。<br/>
    排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。
  </p>
  <p class="footer-meta">
    付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。
    <a class="footer-link" href="terms.html">服务条款与退款政策</a>
  </p>
</footer>
```

- [ ] **Step 6: pay-preview.html 支付弹窗落位**

把 `pay-preview.html` 第 935 行的：

```html
      <div class="security-note">HTTPS 全程加密 · 资金由第三方平台托管</div>
```

替换为：

```html
      <div class="security-note">HTTPS 全程加密 · 资金由第三方平台托管</div>
      <div class="pay-legal">
        <p>排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。</p>
        <p>排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。</p>
        <p>付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。
           <a href="terms.html">服务条款与退款政策</a></p>
      </div>
```

- [ ] **Step 7: styles.css 新增样式**

> **实施期订正（2026-11-09 Task 3）**：`shenshou.html` 与 `pay-preview.html` **都是自带 `<style>` 块的独立页，不加载 `assets/styles.css`**（签页走冷蓝青变量 `--dim/--gold/--ice`，支付页走 `--ink-3/--gold-1`，与主站变量名也不同）。因此本步的 CSS **必须同时**就地写入这两页自己的 style 块，只写 `styles.css` 会让两页的声明块裸奔。主站 `index.html` 加载 `styles.css`，下面的规则对它生效。

在 `assets/styles.css` 的页脚样式区（`.footer-meta` 之后）追加：

```css
.footer-link {
  color: var(--gold-1);
  text-decoration: none;
  border-bottom: 1px solid rgba(212,175,55,.35);
  padding-bottom: 1px;
}
.footer-link:hover { border-bottom-color: var(--gold-1); }

/* 合规声明块（签页 / 主站共用） */
.tj-compliance,
.tj-compliance-foot {
  text-align: center;
  margin-top: 28px;
}
.tj-compliance p,
.tj-compliance-foot p {
  font-size: 12px;
  line-height: 1.9;
  color: var(--ink-3);
  margin-bottom: 6px;
}
.tj-c-link { color: var(--gold-1); text-decoration: none; }

/* 支付弹窗内的合规声明 */
.pay-legal {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: rgba(255,255,255,.02);
}
.pay-legal p {
  font-size: 11px;
  line-height: 1.8;
  color: var(--ink-3);
  margin-bottom: 4px;
}
.pay-legal a { color: var(--gold-1); text-decoration: none; }
```

- [ ] **Step 8: 跑测试确认通过**

Run: `node --test tests/compliance.test.mjs`
Expected: PASS —— 11 tests, 0 fail

Run: `node scripts/check-compliance.mjs`
Expected: PASS —— A 类 0 命中；B 类 0 命中

- [ ] **Step 9: 提交**

```powershell
git -C $ROOT add terms.html index.html shenshou.html pay-preview.html assets/styles.css assets/compliance.js tests/compliance.test.mjs
git -C $ROOT commit -m "feat: 合规声明全站落位 + terms.html 服务条款与退款政策页"
```

---

## Task 4: 签卡渲染器 TJCard

**Files:**
- Create: `assets/shenshou-card.js`
- Test: `tests/shenshou-card.test.mjs`

**Interfaces:**
- Consumes: `window.TJShenshou`（`codex()` / `stars(n)`）、`window.TJAssets`（取卡图）、`window.TJCompliance`（`D1_SHORT`）
- Produces: 全局 `window.TJCard`
  - `TJCard.render(sh, opts): Promise<HTMLCanvasElement>`
    - `opts.link?: string`（默认 `TJCard.defaultLink()`）
    - `opts.footer?: string`（默认 `'天机阁 · 命格图腾'`）
    - `opts.disclaimer?: boolean`（默认 `true`）
    - `opts.image?: string`（默认取 `TJAssets.get(sh.card).file`）
  - `TJCard.dataURL(sh, opts): Promise<string>`
  - `TJCard.download(sh, opts): Promise<void>` —— 文件名 `天机阁神兽签-<sh.id>.png`
  - `TJCard.layout(): Object` —— 1080 基准版式坐标表
  - `TJCard.pickFor(seedText, list?): Object|null` —— 按 seed 确定性映射神兽
  - `TJCard.defaultLink(): string`
  - `TJCard.hash(str): number` —— FNV-1a，必须与 `TJShenshou.hash` 逐位一致

- [ ] **Step 1: 写失败测试**

创建 `tests/shenshou-card.test.mjs`：

```js
/* 天机阁 · 签卡渲染器单元测试（纯逻辑，Canvas 绘制由浏览器验证） */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 在 vm 沙箱里加载浏览器全局脚本 */
function loadBrowserScripts(files) {
  const ctx = { globalThis: null, console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

const ctx = loadBrowserScripts([
  'assets/shenshou-data.js',
  'assets/shenshou-card.js'
]);
const C = ctx.TJCard;
const S = ctx.TJShenshou;

test('TJCard 已加载并暴露四类接口', () => {
  assert.ok(C, 'window.TJCard 未加载');
  for (const fn of ['render', 'dataURL', 'download', 'layout', 'pickFor', 'defaultLink', 'hash']) {
    assert.equal(typeof C[fn], 'function', '缺少接口 ' + fn);
  }
});

test('hash 与 shenshou-data.js 的 hash 逐位一致', () => {
  for (const s of ['', 'a', '1990-08-15我的八字', '天机阁', 'x'.repeat(200)]) {
    assert.equal(C.hash(s), S.hash(s), 'hash 不一致: ' + JSON.stringify(s));
  }
});

test('版式坐标表关键字段齐全且不越界', () => {
  const L = C.layout();
  assert.equal(L.canvas.width, 1080);
  assert.equal(L.canvas.height, 1920);
  for (const k of ['title', 'subtitle', 'image', 'name', 'en', 'motto', 'badge',
                   'verse', 'yi', 'stars', 'verdict', 'link', 'disc', 'foot']) {
    assert.ok(L[k], '版式缺少 ' + k);
  }
  // 所有文字基线必须在画布内，且严格递增（自上而下）
  const order = ['title', 'subtitle', 'name', 'en', 'motto', 'badge',
                 'verse', 'yi', 'stars', 'verdict', 'link', 'disc', 'foot'];
  let prev = -1;
  for (const k of order) {
    assert.ok(L[k].y > prev, '版式 y 非递增于 ' + k);
    assert.ok(L[k].y < 1920, '版式越界于 ' + k);
    prev = L[k].y;
  }
  assert.ok(L.badge.x + L.badge.w <= 1080, '徽章横向越界');
  assert.ok(L.image.x + L.image.w <= 1080, '主图横向越界');
});

test('pickFor 同 seed 稳定复现', () => {
  const pool = Array.from({ length: 21 }, (_, i) => ({ id: 'x' + i }));
  const a = C.pickFor('1990-08-15我的八字', pool);
  const b = C.pickFor('1990-08-15我的八字', pool);
  assert.equal(a.id, b.id);
});

test('pickFor 不同 seed 产出分散结果（不是恒定映射）', () => {
  const pool = Array.from({ length: 21 }, (_, i) => ({ id: 'x' + i }));
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(C.pickFor('问题编号' + i, pool).id);
  assert.ok(seen.size >= 8, '映射过于集中，命中仅 ' + seen.size + ' 种');
});

test('pickFor 空池返回 null', () => {
  assert.equal(C.pickFor('任意', []), null);
});

test('pickFor 默认使用签库的 21 只神兽', () => {
  const sh = C.pickFor('tianji1990-08-15我想算八字');
  assert.ok(sh, '未取到神兽');
  assert.equal(sh.card && typeof sh.card, 'string');
  assert.ok(S.byId(sh.id), '取到不存在的神兽 ' + sh.id);
});

test('defaultLink 为 https 绝对地址', () => {
  const l = C.defaultLink();
  assert.match(l, /^https:\/\//);
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/shenshou-card.test.mjs`
Expected: FAIL —— `window.TJCard 未加载`（文件不存在）

- [ ] **Step 3: 实现 shenshou-card.js**

创建 `assets/shenshou-card.js`：

```javascript
/* =============================================================================
 * 天机阁 · 卦象签卡渲染器（签页与 chat 面板共用）
 * -----------------------------------------------------------------------------
 * 输出 1080×1920 PNG。版式坐标见
 *   docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md §5.3
 *
 * 对外接口（全局 window.TJCard）：
 *   render(sh, opts)    -> Promise<HTMLCanvasElement>
 *   dataURL(sh, opts)   -> Promise<string>
 *   download(sh, opts)  -> Promise<void>
 *   layout()            -> Object   1080 基准版式坐标表
 *   pickFor(seed, list) -> Object|null
 *   defaultLink()       -> string
 *   hash(str)           -> number  FNV-1a，与 shenshou-data.js 保持一致
 * ========================================================================== */
(function (root) {
  'use strict';

  var W = 1080, H = 1920;
  var SANS = '"PingFang SC","Microsoft YaHei",sans-serif';
  var SERIF = '"Songti SC","SimSun",serif';
  var DEFAULT_LINK = 'https://mysto.fun/shenshou.html';

  /* ---------- 版式（1080×1920 基准，坐标写死勿改） ---------- */
  var L = {
    canvas: { width: W, height: H },
    title:    { y: 140,  size: 38, color: '#6bd0e8' },
    subtitle: { y: 186,  size: 24, color: 'rgba(127,147,166,.9)' },
    image:    { x: 300,  y: 270, w: 480, h: 780 },
    name:     { y: 1115, size: 64, weight: '600', color: '#eaf6ff' },
    en:       { y: 1163, size: 24, color: '#7f93a6' },
    motto:    { y: 1208, size: 26, color: '#6bd0e8' },
    badge:    { x: 475,  y: 1258, w: 130, h: 54, r: 10, size: 28,
                color: '#6bd0e8', textColor: '#08131f' },
    verse:    { y: 1372, gap: 62, size: 34, color: '#dfe8f0' },
    yi:       { y: 1512, size: 26, color: '#9fb3c4' },
    stars:    { y: 1592, size: 26, color: '#6bd0e8' },
    verdict:  { y: 1692, size: 28, color: '#ffe9a8' },
    link:     { y: 1772, size: 22, color: 'rgba(127,147,166,.85)' },
    disc:     { y: 1834, size: 19, color: 'rgba(127,147,166,.6)' },
    foot:     { y: 1880, size: 22, color: 'rgba(127,147,166,.75)' }
  };

  /* ---------- 工具 ---------- */

  /** FNV-1a 稳定哈希 —— 必须与 shenshou-data.js 的 hash() 逐位一致 */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function hexA(hex, a) {
    var h = String(hex || '#d4af37').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16);
    var g = parseInt(h.substr(2, 2), 16);
    var b = parseInt(h.substr(4, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /** 字号自适应：超出最大宽度则逐步缩小，最低 12px */
  function fitSize(ctx, text, maxWidth, baseSize, weight) {
    var size = baseSize;
    function set() { ctx.font = (weight ? weight + ' ' : '') + size + 'px ' + SANS; }
    set();
    while (ctx.measureText(text).width > maxWidth && size > 12) {
      size -= 2;
      set();
    }
    return size;
  }

  function starText(n) {
    var S = root.TJShenshou;
    if (S && typeof S.stars === 'function') return S.stars(n);
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= n ? '★' : '☆');
    return s;
  }

  /* ---------- 映射 ---------- */

  /** 按 seed 文本确定性映射一只神兽 */
  function pickFor(seedText, list) {
    var pool = list || (root.TJShenshou ? root.TJShenshou.codex() : []);
    if (!pool || !pool.length) return null;
    return pool[hash(String(seedText)) % pool.length];
  }

  /* ---------- 绘制 ---------- */

  /** 绘制文字层（图片已就绪后调用） */
  function drawTextLayer(ctx, sh, o) {
    var lay = L;
    ctx.textAlign = 'center';

    /* 卦名 */
    ctx.fillStyle = lay.name.color;
    fitSize(ctx, sh.name || '', W - 200, lay.name.size, lay.name.weight);
    ctx.fillText(sh.name || '', W / 2, lay.name.y);

    /* 英文名 */
    ctx.fillStyle = lay.en.color;
    ctx.font = lay.en.size + 'px ' + SANS;
    ctx.fillText(sh.en || '', W / 2, lay.en.y);

    /* 签题 */
    ctx.fillStyle = lay.motto.color;
    ctx.font = lay.motto.size + 'px ' + SANS;
    ctx.fillText(sh.title || '', W / 2, lay.motto.y);

    /* 签号徽章 */
    var bw = lay.badge.w, bh = lay.badge.h;
    var bx = (W - bw) / 2, by = lay.badge.y;
    ctx.fillStyle = lay.badge.color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, lay.badge.r);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.fillStyle = lay.badge.textColor;
    ctx.font = '700 ' + lay.badge.size + 'px ' + SANS;
    ctx.fillText((sh.rank || '') + '签', W / 2, by + Math.round(bh * 0.68));

    /* 签诗 */
    ctx.fillStyle = lay.verse.color;
    ctx.font = lay.verse.size + 'px ' + SERIF;
    var verse = sh.verse || [];
    for (var i = 0; i < verse.length; i++) {
      ctx.fillText(verse[i], W / 2, lay.verse.y + i * lay.verse.gap);
    }

    /* 宜忌 */
    ctx.fillStyle = lay.yi.color;
    ctx.font = lay.yi.size + 'px ' + SANS;
    fitSize(ctx, '宜 ' + (sh.good || '') + '　忌 ' + (sh.bad || ''), W - 140, lay.yi.size);
    ctx.fillText('宜 ' + (sh.good || '') + '　忌 ' + (sh.bad || ''), W / 2, lay.yi.y);

    /* 四维星级 */
    ctx.fillStyle = lay.stars.color;
    ctx.font = lay.stars.size + 'px ' + SANS;
    var st = sh.stars || {};
    var starLine = '事业 ' + starText(st.career) + '　财运 ' + starText(st.wealth)
                 + '　感情 ' + starText(st.love) + '　健康 ' + starText(st.health);
    fitSize(ctx, starLine, W - 120, lay.stars.size);
    ctx.fillText(starLine, W / 2, lay.stars.y);

    /* 批语 */
    ctx.fillStyle = lay.verdict.color;
    var verdict = '「' + (sh.verdict || '') + '」';
    fitSize(ctx, verdict, W - 160, lay.verdict.size);
    ctx.fillText(verdict, W / 2, lay.verdict.y);

    /* 分享链接 */
    ctx.fillStyle = lay.link.color;
    fitSize(ctx, o.link, W - 160, lay.link.size);
    ctx.fillText(o.link, W / 2, lay.link.y);

    /* 合规声明 */
    if (o.disc) {
      ctx.fillStyle = lay.disc.color;
      fitSize(ctx, o.disc, W - 120, lay.disc.size);
      ctx.fillText(o.disc, W / 2, lay.disc.y);
    }

    /* 落款 */
    ctx.fillStyle = lay.foot.color;
    ctx.font = lay.foot.size + 'px ' + SANS;
    ctx.fillText(o.foot, W / 2, lay.foot.y);
  }

  /** 渲染签卡，返回 Promise<HTMLCanvasElement> */
  function render(sh, opts) {
    opts = opts || {};
    var cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    var ctx = cv.getContext('2d');
    var color = sh.color || '#d4af37';
    var o = {
      link: opts.link || DEFAULT_LINK,
      foot: opts.footer || '天机阁 · 命格图腾',
      disc: opts.disclaimer === false ? '' : (
        root.TJCompliance ? root.TJCompliance.D1_SHORT
          : '仅供娱乐与自我反思参考 · 不构成医疗/法律/心理/财务/投资建议'
      )
    };

    /* 底色渐变 */
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#071320');
    g.addColorStop(0.55, '#0a1e2e');
    g.addColorStop(1, '#04080f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 神兽主色光晕 */
    var rg = ctx.createRadialGradient(W * 0.5, H * 0.40, 20, W * 0.5, H * 0.40, W * 0.72);
    rg.addColorStop(0, hexA(color, 0.42));
    rg.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    /* 双层描边 */
    ctx.strokeStyle = 'rgba(107,208,232,.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, W - 68, H - 68);
    ctx.strokeStyle = 'rgba(107,208,232,.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    /* 顶区 */
    ctx.textAlign = 'center';
    ctx.fillStyle = L.title.color;
    ctx.font = '300 ' + L.title.size + 'px ' + SANS;
    ctx.fillText('神 兽 签', W / 2, L.title.y);
    ctx.fillStyle = L.subtitle.color;
    ctx.font = L.subtitle.size + 'px ' + SANS;
    ctx.fillText('CELESTIAL BEAST DIVINATION', W / 2, L.subtitle.y);

    /* 主图 + 文字层 */
    var src = opts.image || '';
    if (!src && root.TJAssets && sh.card) {
      var a = root.TJAssets.get(sh.card);
      if (a) src = a.file;
    }

    return new Promise(function (resolve) {
      function done() {
        drawTextLayer(ctx, sh, o);
        resolve(cv);
      }
      if (!src) { done(); return; }
      var img = new Image();
      img.onload = function () {
        ctx.globalAlpha = 0.97;
        ctx.drawImage(img, L.image.x, L.image.y, L.image.w, L.image.h);
        ctx.globalAlpha = 1;
        done();
      };
      img.onerror = done;
      img.src = src;
    });
  }

  function dataURL(sh, opts) {
    return render(sh, opts).then(function (cv) { return cv.toDataURL('image/png'); });
  }

  function download(sh, opts) {
    return dataURL(sh, opts).then(function (url) {
      var a = document.createElement('a');
      a.download = '天机阁神兽签-' + (sh && sh.id ? sh.id : 'beast') + '.png';
      a.href = url;
      a.click();
    });
  }

  root.TJCard = {
    render: render,
    dataURL: dataURL,
    download: download,
    layout: function () { return L; },
    pickFor: pickFor,
    defaultLink: function () { return DEFAULT_LINK; },
    hash: hash
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/shenshou-card.test.mjs`
Expected: PASS —— 8 tests, 0 fail

- [ ] **Step 5: 提交**

```powershell
git -C $ROOT add assets/shenshou-card.js tests/shenshou-card.test.mjs
git -C $ROOT commit -m "feat: 签卡渲染器 TJCard（1080×1920 版式 + 确定性映射 + 8 项单测）"
```

---

## Task 5: 签页迁移到 TJCard + 主站引入签库

**Files:**
- Modify: `shenshou.html`（canvas 尺寸、`buildCard` 迁移、脚本引入、`artOf` 支持 `bgCard`）
- Modify: `index.html`（引入 `shenshou-data.js` 与 `shenshou-card.js`）

**Interfaces:**
- Consumes: Task 4 的 `window.TJCard`
- Produces: 签页与 chat 渲染同一张签卡；`artOf(sh)` 优先返回 `sh.bgCard` 对应素材

- [ ] **Step 1: 修改 shenshou.html 的 canvas 尺寸**

把 `<canvas id="cardCanvas" width="750" height="1334"></canvas>` 改为：

```html
  <canvas id="cardCanvas" width="1080" height="1920"></canvas>
```

- [ ] **Step 2: 引入新脚本**

把 `shenshou.html` 的脚本引入块改为：

```html
<script src="assets/library/manifest.js"></script>
<script src="assets/asset-library.js"></script>
<script src="assets/shenshou-data.js"></script>
<script src="assets/compliance.js"></script>
<script src="assets/shenshou-card.js"></script>
```

- [ ] **Step 3: artOf 支持 bgCard**

把 `shenshou.html` 的 `artOf` 函数替换为：

```javascript
  /* ---------- 素材地址 ---------- */
  function artOf(sh) {
    // ★ 专用背景图优先（H3 素材就绪后只需在此填 sh.bgCard）
    if (sh.bgCard) {
      var bg = A.get(sh.bgCard);
      if (bg) return bg.file;
    }
    var a = A.get(sh.card);
    return a ? a.file : '';
  }
```

- [ ] **Step 4: 用 TJCard 替换 buildCard**

把 `shenshou.html` 里整个 `buildCard(sh)` 函数（从 `function buildCard(sh) {` 到其结束的 `}`）删除，替换为：

```javascript
  /* ---------- 签文渲染 ---------- */
  function buildCard(sh) {
    var cv = $('cardCanvas');
    TJCard.render(sh, { link: TJCard.defaultLink() }).then(function (out) {
      var ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(out, 0, 0);
      $('sheet').classList.add('on');
    });
  }
```

- [ ] **Step 5: 修下载按钮**

把 `shenshou.html` 的下载按钮绑定替换为：

```javascript
  $('dlBtn').onclick = function () {
    if (current) TJCard.download(current, { link: TJCard.defaultLink() });
  };
```

并删除原 `hexA` 函数（已移入 `TJCard`，签页内已无其他调用）。

- [ ] **Step 6: index.html 引入签库与签卡**

在 `index.html` 的脚本块里，`assets/asset-library.js` 之后加两行：

```html
  <script src="assets/shenshou-data.js" defer></script>
  <script src="assets/shenshou-card.js" defer></script>
```

- [ ] **Step 7: 跑全部测试**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS —— 19 tests, 0 fail（compliance 11 + shenshou-card 8）

Run: `node scripts/validate-assets.mjs .`
Expected: PASS —— 素材 51 条 / 角色 27 位

- [ ] **Step 8: 提交**

```powershell
git -C $ROOT add shenshou.html index.html
git -C $ROOT commit -m "refactor: 签页迁移到 TJCard 渲染器 + 主站引入签库 + artOf 支持 bgCard"
```

---

## Task 6: chat 面板集成签卡按钮

**Files:**
- Create: `assets/chat-card.css`
- Modify: `assets/chat.js`（抽 `attachMeta()`、新增 `openCard()`、三处工具栏改造）
- Modify: `index.html`（引入 chat-card.css）

**Interfaces:**
- Consumes: Task 4 的 `window.TJCard`
- Produces: bot 消息工具栏新增「🖼 签卡」按钮；`#tj-chat-card` 弹层承载预览与保存

- [ ] **Step 1: 创建 chat-card.css**

```css
/* =============================================================================
 * 天机阁 · 签卡预览弹层（签页与 chat 共用）
 * ========================================================================== */
.tj-chat-card {
  position: fixed; inset: 0; z-index: 9995;
  background: rgba(2,6,12,.92); backdrop-filter: blur(6px);
  display: none; align-items: center; justify-content: center; padding: 24px;
}
.tj-chat-card.on { display: flex; }
.tj-chat-card-box {
  background: var(--bg-1, #10062b); border: 1px solid rgba(212,175,55,.22);
  border-radius: 14px; padding: 18px; max-width: 460px; width: 100%;
  max-height: 90vh; overflow: auto;
}
.tj-chat-card-canvas {
  width: 100%; height: auto; display: block; border-radius: 8px;
  background: #04080f;
}
.tj-chat-card-bar { display: flex; gap: 10px; margin-top: 14px; }
.tj-chat-card-btn {
  flex: 1; padding: 11px 14px; border-radius: 10px; border: 1px solid rgba(212,175,55,.3);
  background: transparent; color: #e8e4d8; font-size: 13px; cursor: pointer;
  font-family: inherit;
}
.tj-chat-card-btn.primary { background: linear-gradient(135deg,#ffd24a,#6b46c1); color: #1a0935; border: none; font-weight: 600; }
.tj-chat-card-btn:hover { border-color: #d4af37; }
.tj-chat-card-tip {
  margin-top: 12px; font-size: 11px; line-height: 1.8; color: rgba(127,147,166,.8);
}
.tj-chat-card-tip a { color: #6bd0e8; }
```

- [ ] **Step 2: index.html 引入样式**

在 `index.html` 的 `<head>` 内（`<script src="assets/styles.css">` 附近）加：

```html
  <link rel="stylesheet" href="assets/chat-card.css"/>
```

- [ ] **Step 3: chat.js 抽 attachMeta**

在 `assets/chat.js` 的 `setBotAvatar` 函数之后插入：

```javascript
  /**
   * 统一构建 bot 消息工具栏：朗读 / 复制 / 签卡 /（演示模式标签）
   * 三条消息路径（真后端 / 演示 / fallback 演示）统一走这里，避免按钮行为漂移。
   */
  function attachMeta(botMsg, content, opts) {
    opts = opts || {};
    const meta = el('div', { className: 'tj-msg-meta' });

    if (opts.speak) {
      const speakBtn = el('button');
      speakBtn.textContent = '🔊 朗读';
      speakBtn.addEventListener('click', () => {
        if (State.voiceEnabled) speakEdge(content, State.voiceName);
      });
      meta.appendChild(speakBtn);
    }

    const copyBtn = el('button');
    copyBtn.textContent = '📋 复制';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(content).then(() => {
        copyBtn.textContent = '✓ 已复制';
        setTimeout(() => copyBtn.textContent = '📋 复制', 1500);
      });
    });
    meta.appendChild(copyBtn);

    const cardBtn = el('button');
    cardBtn.textContent = '🖼 签卡';
    cardBtn.title = '生成这张卦象的签卡图片（免费）';
    cardBtn.addEventListener('click', () => openCard(content));
    meta.appendChild(cardBtn);

    if (opts.demo) {
      const demoTag = el('span', { style: 'color:#6b7280;font-size:10px;margin-left:auto;' });
      demoTag.textContent = '演示模式';
      meta.appendChild(demoTag);
    }

    botMsg.appendChild(meta);
    return meta;
  }
```

- [ ] **Step 4: chat.js 加 openCard**

紧跟在 `attachMeta` 之后插入：

```javascript
  /** 打开签卡预览弹层（免费，不消耗任何额度） */
  async function openCard(content) {
    if (!window.TJCard) return;
    const seed = 'tianji' + ((State.profile && State.profile.birth) || '')
                + String(content || '').slice(0, 20);
    const sh = window.TJCard.pickFor(seed);
    if (!sh) return;

    const host = document.getElementById('tj-chat-card');
    if (!host) return;

    const cv = await window.TJCard.render(sh, { link: window.TJCard.defaultLink() });
    host.innerHTML = '';
    const box = el('div', { className: 'tj-chat-card-box' });
    cv.className = 'tj-chat-card-canvas';
    box.appendChild(cv);

    const bar = el('div', { className: 'tj-chat-card-bar' });
    const save = el('button', { className: 'tj-chat-card-btn primary' });
    save.textContent = '保存图片';
    save.addEventListener('click', () => window.TJCard.download(sh, { link: window.TJCard.defaultLink() }));
    const close = el('button', { className: 'tj-chat-card-btn' });
    close.textContent = '关闭';
    close.addEventListener('click', () => host.classList.remove('on'));
    bar.appendChild(save);
    bar.appendChild(close);
    box.appendChild(bar);

    const tip = el('div', { className: 'tj-chat-card-tip' });
    tip.innerHTML = '签卡包含神兽图腾、签诗与宜忌，可直接保存分享 —— '
      + '转发它的人会打开签页抽自己的签。'
      + '（本站内容仅供文化娱乐与自我反思参考，详见 <a href="terms.html">服务条款</a>）';
    box.appendChild(tip);

    host.appendChild(box);
    host.classList.add('on');
  }
```

- [ ] **Step 5: chat.js 挂载弹层容器**

在 `ensureMounted()` 里创建面板之后、`document.body.appendChild` 附近加入：

```javascript
    const cardHost = el('div', { className: 'tj-chat-card', id: 'tj-chat-card' });
    cardHost.addEventListener('click', (e) => {
      if (e.target === cardHost) cardHost.classList.remove('on');
    });
    document.body.appendChild(cardHost);
```

- [ ] **Step 6: 三处工具栏统一改为 attachMeta**

把 `assets/chat.js` 中构建 `.tj-msg-meta` 的三处代码块全部替换。

**第一处**（真后端路径，原「🔊 朗读」+「📋 复制」）替换为：

```javascript
        attachMeta(botMsg, botContent, { speak: true });
```

**第二处**（演示模式路径，原「📋 复制」+ 演示模式标签）替换为：

```javascript
        attachMeta(botMsg, reply, { demo: true });
```

**第三处**（fallback 演示路径，原「📋 复制」+ 演示模式标签）替换为：

```javascript
        attachMeta(botMsg, reply, { demo: true });
```

替换后删除三处遗留的 `const meta = el('div', { className: 'tj-msg-meta' });` 及其后续按钮构建代码。

- [ ] **Step 7: 跑测试确认无回归**

Run: `node --test "tests/*.test.mjs"`
Expected: PASS —— 19 tests, 0 fail（compliance 11 + shenshou-card 8）

- [ ] **Step 8: 提交**

```powershell
git -C $ROOT add assets/chat.js assets/chat-card.css index.html
git -C $ROOT commit -m "feat: chat 面板集成签卡按钮（抽 attachMeta 统一三处工具栏）"
```

---

## Task 7: 端到端验证与守门脚本扩展

**Files:**
- Modify: `scripts/validate-assets.mjs`
- Test: 浏览器实渲染验证（人工/工具确认）

**Interfaces:**
- Consumes: Task 1–6 全部产物
- Produces: 扩展后的守门脚本 + 三页面的浏览器实渲染证据

- [ ] **Step 1: 扩展 validate-assets.mjs**

在 `scripts/validate-assets.mjs` 的「[5] 神兽签库 → 素材卡」小节之后，插入新的小节：

```javascript
/* ---- 5b. 签卡渲染契约 ---- */
console.log('\n[5b] 签卡渲染契约');
const cardJs = fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8');
if (!/TJCard/.test(cardJs)) bad('shenshou-card.js 未暴露 TJCard');
if (!/1080/.test(cardJs)) bad('shenshou-card.js 未见 1080 画布宽度');
if (!/1920/.test(cardJs)) bad('shenshou-card.js 未见 1920 画布高度');
if (!/bgCard/.test(cardJs) && !/bgCard/.test(fs.readFileSync(path.join(ROOT, 'shenshou.html'), 'utf8'))) {
  bad('artOf 未支持 bgCard 背景插拔');
}
ok('TJCard 接口与画布规格就位');

/* ---- 5c. 页面集成 ---- */
console.log('\n[5c] 页面集成');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const shenshouHtml = fs.readFileSync(path.join(ROOT, 'shenshou.html'), 'utf8');
for (const [name, src] of [['index.html', indexHtml], ['shenshou.html', shenshouHtml]]) {
  if (!/shenshou-data\.js/.test(src)) bad(name + ' 未引入 shenshou-data.js');
  if (!/shenshou-card\.js/.test(src)) bad(name + ' 未引入 shenshou-card.js');
}
if (!/chat-card\.css/.test(indexHtml)) bad('index.html 未引入 chat-card.css');
if (!/tj-chat-card/.test(fs.readFileSync(path.join(ROOT, 'assets/chat.js'), 'utf8'))) {
  bad('chat.js 未挂载签卡弹层容器');
}
ok('三个页面均已接入签库与签卡渲染器');
```

- [ ] **Step 2: 跑守门脚本**

Run: `node scripts/validate-assets.mjs .`
Expected: PASS —— 新增 [5b] 与 [5c] 两节均为 ✓

- [ ] **Step 3: 启动本地服务**

```powershell
$ROOT='C:\Users\Administrator\.minimax-agent-cn\projects\tianji-ge'
$p = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
if (-not $p) {
  Start-Process -WindowStyle Hidden -FilePath python -ArgumentList '-m','http.server','8801','--bind','127.0.0.1'
  Start-Sleep -Seconds 2
}
Invoke-WebRequest -Uri 'http://127.0.0.1:8801/shenshou.html' -UseBasicParsing | Select-Object StatusCode
```
Expected: 200

- [ ] **Step 4: 浏览器验证签页**

打开 `http://127.0.0.1:8801/shenshou.html`，依次确认：

1. 图鉴区仍按四族分组显示（四象图鉴 4 / 山海异兽 10 / 冷蓝神兽 5 / 民俗正神 2），21 张卡图全部加载
2. 点「摇 签」→ 结果区出现签号、卦名、签诗、解曰、宜忌、四维星级、批语
3. 点「生成分享卡」→ 弹层出现签卡预览，**尺寸比例 9:16**，从上到下依次可见：神兽图 → 卦名 → 英文名 → 签题 → 签号徽章 → 签诗两行 → 宜忌 → 四维星级 → 批语 → 分享链接 → 合规声明 → 落款
4. 点「保存图片」→ 浏览器下载 `天机阁神兽签-<id>.png`
5. 控制台无 error/warning（音色加载失败除外，那是后端未起时的预期降级）
6. Network 无 4xx/5xx

- [ ] **Step 5: 浏览器验证 chat 签卡**

打开 `http://127.0.0.1:8801/index.html`，确认：

1. 点右下角 🔮 悬浮按钮 → chat 面板展开，面板顶部「天机道长」头像正常显示
2. 演示模式下发一条消息（演示模式会自动回复）
3. bot 回复底部工具栏出现三个按钮：「🔊 朗读」「📋 复制」「🖼 签卡」
4. 点「🖼 签卡」→ 弹出签卡预览，内容与签页一致
5. 点「保存图片」→ 下载成功
6. 点「关闭」→ 弹层消失
7. 同一条消息再点一次签卡 → 神兽相同（seed 稳定）

- [ ] **Step 6: 验证合规文案落位**

在浏览器中确认：

1. `index.html` 页脚显示 D1 / D2 / D3 三段，且有「服务条款与退款政策」链接
2. 点链接 → `terms.html` 打开，五节内容完整，底部「生效日期：2026 年 11 月 9 日」
3. `shenshou.html` 页脚有声明
4. `pay-preview.html` 支付弹窗有 `.pay-legal` 三段声明与链接

- [ ] **Step 7: 停掉本地服务**

```powershell
$p = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
if ($p) { $p | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue } }
```

- [ ] **Step 8: 最终跑全部检查并提交**

```powershell
node --test "tests/*.test.mjs"
node scripts/check-compliance.mjs
node scripts/validate-assets.mjs .
git -C $ROOT add scripts/validate-assets.mjs
git -C $ROOT commit -m "test: 守门脚本增加签卡渲染契约与页面集成校验"
```

Expected: 三条命令全部通过。

---

## 收尾：推送与部署

本计划完成后，`tianji-ge/` 仍是**只有本地仓库、未推送**的状态。推送需要用户授权（外部可见动作）：

- **选项 1**：推成独立仓库 `tintosm911/tianji-ge`
- **选项 2**：把前端并入 `tintosm911/mysto` 作为 `web/` 子目录（前后端同仓，一次部署）

部署到生产还需要阶段 0 的域名解析与服务器就位（用户 2026-11-09 上午执行）。
