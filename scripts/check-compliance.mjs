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
