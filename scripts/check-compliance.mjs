/* =============================================================================
 * 天机阁 · 禁用词扫描
 * -----------------------------------------------------------------------------
 * 两轮规则（依据 spec §4.4 / §4.6）：
 *   A 类（结果承诺型）—— 全站全文扫，含注释与字符串。任何出现即违规。
 *   B 类（描述型）—— 只扫「营销面可见文本」：
 *       HTML：全文档逐行剥标签后的文本节点 + 标签属性值
 *             （content= / alt= / placeholder= / title= / aria-label= / value=）
 *       JS  ：写入可见 UI 的字符串字面量
 *             （赋值式 textContent= / innerHTML= / innerText= / outerHTML=
 *                    title= / placeholder= / value= / ariaLabel=
 *               调用式 insertAdjacentHTML() / insertAdjacentText() / setAttribute()
 *               对象字面量 { innerHTML: '…' } / { title: '…' } / { value: '…' }
 *               拼接式 'pre' + '算命'）
 *       CSS ：content: 属性的值
 *       合规声明：assets/compliance.js 的 D1 / D2 / D3 / D1_SHORT 四条对外文案
 *     术语数据（assets/data/）、古籍断语、模块名、意图关键词不在此列。
 *
 * 【取舍：A 类为什么连注释一起扫】
 *   spec §4.4「适用范围」写「不适用于代码注释」，
 *   而实施计划与 §4.6 要求 A 类「全站全文扫，含注释与字符串」。
 *   本实现遵计划（更严的一侧）：A 类连注释一起扫。
 *   理由：注释里的结果承诺话术常被原样复制进页面文案，
 *   在源头拦住比事后追更安全、也更容易向监管方解释。
 *   这不是 bug，是有意为之；要放宽必须先评审。
 *
 * 【允许位白名单】
 *   spec §4.4 明确允许 B 类词作为术数方法名 / 模块标题（如「称骨算命」），
 *   并警告「误禁会破坏产品学术性」。
 *   白名单 = spec §4.4 允许位置，增删需评审。
 *   判定按命中处的上下文整串：命中词所在的整串 token 必须恰好等于白名单词条。
 *   「称骨算命」放行；「算命大师」「称骨算命大师」仍判违规。
 *
 * 用法：node scripts/check-compliance.mjs
 * 退出码：0 通过 / 1 有违规
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** A 类：结果承诺型 */
const A_WORDS = ['包准', '必灵', '保灵', '百分百', '预测未来', '算准'];

/** B 类：描述型，仅营销面可见文本禁 */
const B_WORDS = ['算命', '改命', '消灾'];

/**
 * spec §4.4 允许位白名单：B 类词允许出现的形态（术数方法名 / 模块标题）。
 * 白名单 = spec §4.4 允许位置，增删需评审。
 */
const B_ALLOWED_TERMS = ['称骨算命'];

/**
 * 整目录排除 —— 锚定「相对 ROOT 的顶层路径」，不按目录名全局跳。
 * 否则任意深度下叫 docs / scripts / tests 的目录会整棵被跳过，
 * A 类零容忍不允许存在这种漏扫通道。
 */
const TOP_SKIP_DIRS = new Set(['docs', 'scripts', 'tests', 'node_modules', '.git']);

/** 额外排除（相对 ROOT 的路径前缀）：原始素材暂存区 */
const SKIP_PATH_PREFIXES = ['assets/_incoming'];

/** B 类豁免目录：古籍/学术数据层，B 类词属术数术语与出处标注，由人工判断 */
const B_EXEMPT_PREFIX = 'assets/data/';

/** 扫描的扩展名（统一转小写后判断） */
const SCAN_EXT = new Set(['.html', '.js', '.css']);

/** 合规声明来源（Task 1 单一真相源）：运行时载入，四条对外声明单独过 A/B 两轮 */
const COMPLIANCE_REL = 'assets/compliance.js';
const COMPLIANCE_IDS = ['D0', 'D1', 'D2', 'D3', 'D1_SHORT'];

/** HTML 标签属性值：这些属性承载用户可见文案（meta description / alt / 按钮 / 占位符…） */
const HTML_ATTR_RE = /\b(?:content|alt|placeholder|title|aria-label|value)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;

/** CSS content: 属性的值（伪元素可见文案；排除 justify-content / align-content 等） */
const CSS_CONTENT_RE = /(?:^|[^-\w])content\s*:\s*(?:"([^"]*)"|'([^']*)')/gd;

/**
 * JS 里「写入可见 UI」的形态，捕获其右侧表达式。
 * 右侧表达式内的所有字符串字面量都会被取出（覆盖拼接式）。
 */
const JS_WRITE_PATTERNS = [
  // 赋值式：el.textContent = '…' / el.textContent += '…' / el.innerHTML = '…'
  //         el.title = '…' / el.placeholder = '…' / el.value = '…'
  /\b(?:textContent|innerHTML|innerText|outerHTML|placeholder|title|value|ariaLabel)\s*\+?=\s*([^;\n]+)/gd,
  // 调用式：insertAdjacentHTML('beforeend', '…') / setAttribute('title', '…')
  //         setAttribute('aria-label', '…')
  /\b(?:insertAdjacentHTML|insertAdjacentText|setAttribute)\s*\(\s*['"`][^'"`]*['"`]\s*,\s*([^)\n]+)/gd,
  // 对象字面量：{ innerHTML: '…' } / { title: '…' } / { value: '…' }
  /\b(?:innerHTML|innerText|textContent|outerHTML|placeholder|title|ariaLabel|value)\s*:\s*([^,}\n]+)/gd
];

/** JS 字符串字面量（单引号 / 双引号 / 模板串），带 d 标志以便取到精确偏移 */
const JS_STRING_RE = /(['"`])((?:\\[\s\S]|[^\\])*?)\1/gd;

/** token 字符：CJK 汉字 + ASCII 字母数字（用于「上下文整串」判定） */
const TOKEN_CHAR_RE = /[A-Za-z0-9\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;

function walk(dir, relDir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = relDir ? relDir + '/' + e.name : e.name;
    if (e.isDirectory()) {
      if (relDir === '' && TOP_SKIP_DIRS.has(e.name)) continue;
      if (SKIP_PATH_PREFIXES.some(p => rel === p || rel.startsWith(p + '/'))) continue;
      walk(path.join(dir, e.name), rel, out);
    } else if (SCAN_EXT.has(path.extname(e.name).toLowerCase())) {
      out.push({ abs: path.join(dir, e.name), rel });
    }
  }
  return out;
}

/** 源串行首偏移表（用于偏移 → 行号） */
function makeLineStarts(src) {
  const starts = [0];
  for (let i = 0; i < src.length; i++) if (src.charCodeAt(i) === 10) starts.push(i + 1);
  return starts;
}

function lineOf(lineStarts, index) {
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid] <= index) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** 把注释 / script / style 块替换成等长空白：保留换行，行号不错位 */
function blankBlocks(src) {
  const blank = m => m.replace(/[^\n]/g, ' ');
  return src
    .replace(/<!--[\s\S]*?-->/g, blank)
    .replace(/<script\b[\s\S]*?<\/script>/gi, blank)
    .replace(/<style\b[\s\S]*?<\/style>/gi, blank);
}

/**
 * spec §4.4 允许位判定：命中词所在的整串 token 必须恰好等于某个白名单词条。
 * 「称骨算命」→ token 为「称骨算命」→ 放行；
 * 「算命大师」/「称骨算命大师」→ token 不等于白名单词条 → 仍判违规。
 */
function isAllowedPosition(text, idx, wordLen) {
  if (!B_ALLOWED_TERMS.length) return false;
  let start = idx;
  while (start > 0 && TOKEN_CHAR_RE.test(text[start - 1])) start--;
  let end = idx + wordLen;
  while (end < text.length && TOKEN_CHAR_RE.test(text[end])) end++;
  return B_ALLOWED_TERMS.indexOf(text.slice(start, end)) !== -1;
}

/* ---------------------------------------------------------------------------
 * 违规收集
 * ------------------------------------------------------------------------- */
const violations = new Map();
const exempt = [];

function addViolation(level, word, file, line, scope, key) {
  const k = level + '|' + word + '|' + file + '|' + key;
  const prev = violations.get(k);
  if (prev) {
    if (!prev.scopes.includes(scope)) prev.scopes.push(scope);
    return;
  }
  violations.set(k, { level, word, file, line, scopes: [scope] });
}

/** 全文（含注释与字符串）里的 A 类词 */
function scanA(text, file, scope, lineStarts, absStart) {
  for (const w of A_WORDS) {
    let i = 0;
    while ((i = text.indexOf(w, i)) !== -1) {
      const abs = absStart + i;
      addViolation('A', w, file, lineOf(lineStarts, abs), scope, 'S' + abs);
      i += w.length;
    }
  }
}

/** 已知行号的一段文本里的 B 类词（HTML 逐行文本 / 属性值） */
function scanBLine(text, file, scope, lineNo, keyBase) {
  for (const w of B_WORDS) {
    let i = 0;
    while ((i = text.indexOf(w, i)) !== -1) {
      if (!isAllowedPosition(text, i, w.length)) {
        addViolation('B', w, file, lineNo, scope, keyBase + '#' + i);
      }
      i += w.length;
    }
  }
}

/** 已知源文件绝对偏移的一段文本里的 B 类词（JS 字面量 / CSS content / 合规声明） */
function scanBAt(text, file, scope, absStart, lineStarts) {
  for (const w of B_WORDS) {
    let i = 0;
    while ((i = text.indexOf(w, i)) !== -1) {
      if (!isAllowedPosition(text, i, w.length)) {
        const abs = absStart + i;
        addViolation('B', w, file, lineOf(lineStarts, abs), scope, 'S' + abs);
      }
      i += w.length;
    }
  }
}

/* ---------------------------------------------------------------------------
 * 各语言的可见文本提取
 * ------------------------------------------------------------------------- */
function scanHtml(rel, src) {
  const lines = blankBlocks(src).split('\n');
  for (let ln = 0; ln < lines.length; ln++) {
    const raw = lines[ln];
    const lineNo = ln + 1;

    // 标签属性值（剥标签之前抽出来 —— spec §4.4 把 meta description、
    // SEO 标题、按钮文案、分享文案都列为禁止位置）
    HTML_ATTR_RE.lastIndex = 0;
    let am;
    while ((am = HTML_ATTR_RE.exec(raw))) {
      const val = am[1] !== undefined ? am[1] : (am[2] !== undefined ? am[2] : am[3]);
      if (val) scanBLine(val, rel, 'HTML 属性', lineNo, 'L' + lineNo + '#attr' + am.index);
    }

    // 可见文本节点（逐行剥标签，行号即源文件行号）
    scanBLine(raw.replace(/<[^>]+>/g, ' '), rel, '可见文本', lineNo, 'L' + lineNo + '#txt');
  }
}

function scanJs(rel, src, lineStarts) {
  for (const re of JS_WRITE_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src))) {
      const rhsStart = m.indices[1][0];
      const rhsEnd = m.indices[1][1];
      const rhs = src.slice(rhsStart, rhsEnd);
      JS_STRING_RE.lastIndex = 0;
      let lit;
      while ((lit = JS_STRING_RE.exec(rhs))) {
        scanBAt(lit[2], rel, 'JS 写入', rhsStart + lit.indices[2][0], lineStarts);
      }
    }
  }
}

function scanCss(rel, src, lineStarts) {
  CSS_CONTENT_RE.lastIndex = 0;
  let m;
  while ((m = CSS_CONTENT_RE.exec(src))) {
    const gi = m.indices[1] ? 1 : 2;
    if (!m[gi]) continue;
    scanBAt(m[gi], rel, 'CSS content', m.indices[gi][0], lineStarts);
  }
}

/* ---------------------------------------------------------------------------
 * 载入合规声明（Task 1 单一真相源），四条对外声明单独过 A / B 两轮
 * ------------------------------------------------------------------------- */
function scanCompliance() {
  const require = createRequire(import.meta.url);
  let C;
  try {
    C = require(path.join(ROOT, COMPLIANCE_REL));
  } catch (err) {
    console.error('✗ 无法载入 ' + COMPLIANCE_REL + '：' + err.message);
    console.error('  合规声明无法校验，视为不通过。');
    process.exit(1);
  }

  const complianceSrc = fs.readFileSync(path.join(ROOT, COMPLIANCE_REL), 'utf8');
  const lineStarts = makeLineStarts(complianceSrc);

  for (const id of COMPLIANCE_IDS) {
    const text = C.get(id);
    if (!text) continue;

    // 定位源码里的声明字面量，把运行时文案映射回源文件行号
    const declRe = new RegExp('\\bvar\\s+' + id + '\\s*=\\s*([' + '`"\'])([\\s\\S]*?)\\1');
    const dm = declRe.exec(complianceSrc);
    const absStart = dm ? dm.index + dm[0].length - dm[2].length - 1 : 0;

    scanA(text, COMPLIANCE_REL, '合规声明 ' + id, lineStarts, absStart);
    scanBAt(text, COMPLIANCE_REL, '合规声明 ' + id, absStart, lineStarts);
  }
}
/* ---------------------------------------------------------------------------
 * 主流程
 * ------------------------------------------------------------------------- */
const files = walk(ROOT, '');

for (const file of files) {
  const src = fs.readFileSync(file.abs, 'utf8');
  const lineStarts = makeLineStarts(src);

  // A 类：全文扫（含注释与字符串）
  scanA(src, file.rel, '全文', lineStarts, 0);

  // B 类：只扫营销面可见文本；assets/data/ 是古籍学术层，计入豁免区由人工确认
  if (file.rel.startsWith(B_EXEMPT_PREFIX)) {
    for (const w of B_WORDS) {
      const hits = [];
      let i = 0;
      while ((i = src.indexOf(w, i)) !== -1) {
        hits.push(lineOf(lineStarts, i));
        i += w.length;
      }
      if (hits.length) exempt.push({ word: w, file: file.rel, n: hits.length, lines: hits });
    }
    continue;
  }

  const ext = path.extname(file.rel).toLowerCase();
  if (ext === '.html') scanHtml(file.rel, src);
  else if (ext === '.js') scanJs(file.rel, src, lineStarts);
  else if (ext === '.css') scanCss(file.rel, src, lineStarts);
}

// 合规声明本身必须过 A / B 两轮（brief Interfaces 明确要求）
scanCompliance();

/* ---------------------------------------------------------------------------
 * 报告
 * ------------------------------------------------------------------------- */
console.log('=== 天机阁 · 禁用词扫描 ===');
console.log('扫描 ' + files.length + ' 个文件（已排除顶层 ' + [...TOP_SKIP_DIRS].join('、')
  + ' 及 ' + SKIP_PATH_PREFIXES.join('、') + '）\n');

const all = [...violations.values()];
const aHits = all.filter(v => v.level === 'A');
const bHits = all.filter(v => v.level === 'B');

function report(hits, withScope) {
  if (hits.length === 0) {
    console.log('  ✓ 0 命中');
    return;
  }
  const groups = new Map();
  for (const v of hits) {
    const k = v.word + '|' + v.file;
    if (!groups.has(k)) groups.set(k, { word: v.word, file: v.file, lines: new Map() });
    const g = groups.get(k);
    let e = g.lines.get(v.line);
    if (!e) { e = { n: 0, scopes: [] }; g.lines.set(v.line, e); }
    e.n++;
    for (const s of v.scopes) if (!e.scopes.includes(s)) e.scopes.push(s);
  }
  const ordered = [...groups.values()].sort((a, b) =>
    a.file === b.file ? (a.word < b.word ? -1 : 1) : (a.file < b.file ? -1 : 1));
  for (const g of ordered) {
    const n = [...g.lines.values()].reduce((s, e) => s + e.n, 0);
    console.log('  ✗ [' + g.word + '] ' + g.file + '（' + n + ' 处）');
    for (const ln of [...g.lines.keys()].sort((x, y) => x - y)) {
      const e = g.lines.get(ln);
      const scopeTxt = withScope && e.scopes.length ? '（' + e.scopes.join('+') + '）' : '';
      console.log('      · ' + g.file + ':' + ln + scopeTxt + (e.n > 1 ? '（' + e.n + ' 处）' : ''));
    }
  }
}

console.log('A 类（结果承诺型 · 全站全文）');
report(aHits, false);

console.log('\nB 类（描述型 · 营销面可见文本）');
report(bHits, true);

if (exempt.length) {
  console.log('\nℹ 已豁免（' + B_EXEMPT_PREFIX + ' 古籍学术层，人工确认）');
  for (const e of exempt) {
    console.log('  · ' + e.file + ' [' + e.word + '] ×' + e.n
      + '（行 ' + [...new Set(e.lines)].sort((a, b) => a - b).join('、') + '）');
  }
}

console.log('\n=== ' + (violations.size ? 'FAIL ' + violations.size : 'PASS') + ' ===\n');
process.exit(violations.size ? 1 : 0);
