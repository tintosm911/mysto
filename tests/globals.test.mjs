/* 天机阁 · 全局数据对象存在性门禁
 *
 * 起因：`script.js` 里多处用 `if (window.X)` 守卫，但 X 的名字与
 * `assets/data/*.js` 实际定义的全局名对不上（HEXAGRAMS→HEXA.HEXAGRAMS、
 * DREAM→DREAMS、HEIGE→HEIGE_DUANYU、QIMENJIBING→QIMEN_JIBING …），
 * 守卫恒为假 → 整块模块静默不渲染，用户看到的是一片空白。
 *
 * 这类缺陷脚本扫描不出来，只能靠「引用集 ∩ 定义集」来卡。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ---- 收集所有 assets 下的 js ---- */
function walk(dir, out = []) {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (e.name.startsWith('_') || e.name === 'node_modules') continue;
    const rel = dir + '/' + e.name;
    if (e.isDirectory()) walk(rel, out);
    else if (e.name.endsWith('.js')) out.push(rel);
  }
  return out;
}
const assetJs = walk('assets');

/* ---- 定义集：window.X = / global.X = / this.X = ---- */
const defined = new Set();
const isDataGlobal = (n) => /^[A-Z][A-Z0-9_]*$/.test(n);   // 数据全局一律全大写
for (const f of assetJs) {
  const src = read(f);
  for (const m of src.matchAll(/\b(?:window|global|globalThis|self)\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)) {
    if (isDataGlobal(m[1])) defined.add(m[1]);
  }
  for (const m of src.matchAll(/\bwindow\[['"]([A-Za-z_$][A-Za-z0-9_$]*)['"]\]\s*=/g)) {
    if (isDataGlobal(m[1])) defined.add(m[1]);
  }
}
// HTML 内联脚本里设置的运行时配置
for (const f of ['index.html', 'pay-preview.html', 'shenshou.html', 'pay-success.html', 'comic-preview.html']) {
  if (!fs.existsSync(path.join(ROOT, f))) continue;
  const src = read(f);
  for (const m of src.matchAll(/\b(?:window|global|globalThis)\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=/g)) {
    if (isDataGlobal(m[1])) defined.add(m[1]);
  }
}

/* ---- 引用集：脚本里读到的 window.XXX ---- */
const referenced = new Map();   // name -> Set(文件:行)
for (const f of ['assets/script.js', 'assets/chat.js', 'assets/pay.js', 'assets/shenshou-card.js']) {
  const src = read(f);
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    // 只取「读取」语义的引用：后面不是赋值；且只取全大写的数据全局
    for (const m of line.matchAll(/\b(?:window|global|globalThis)\.([A-Za-z_$][A-Za-z0-9_$]*)/g)) {
      const name = m[1];
      if (!isDataGlobal(name)) continue;
      const after = line.slice(m.index + m[0].length);
      if (/^\s*=[^=]/.test(after)) continue;                        // 赋值
      if (/^\s*(\+=|-=|\*=|\/=)/.test(after)) continue;              // 复合赋值
      if (!referenced.has(name)) referenced.set(name, new Set());
      referenced.get(name).add(f + ':' + (i + 1));
    }
  });
}

test('脚本引用的每个 window 全局对象都在别处真实定义（防模块静默失效）', () => {
  const missing = [];
  for (const [name, where] of referenced) {
    if (defined.has(name)) continue;
    missing.push(name + '  ← ' + [...where].slice(0, 3).join(', '));
  }
  assert.equal(missing.length, 0,
    '以下 window 全局对象没有定义处（模块会因守卫恒假而静默空白）：\n  ' + missing.join('\n  '));
});

test('全局对象定义集非空（防止门禁自身失效）', () => {
  assert.ok(defined.size >= 20, '定义集过小（' + defined.size + '），扫描规则可能失效');
  assert.ok(referenced.size >= 10, '引用集过小（' + referenced.size + '），扫描规则可能失效');
});

test('已知的名字错配已修正（HEXA.HEXAGRAMS / DREAMS / HEIGE_DUANYU / QIMEN_*）', () => {
  for (const n of ['HEXA', 'DREAMS', 'HEIGE_DUANYU', 'QIMEN_JIBING', 'QIMEN_KNOW', 'MBTI_QUESTIONS']) {
    assert.ok(defined.has(n), n + ' 未在任何文件里定义');
  }
  // 旧错名不得再出现（用词边界，避免 window.DREAM 误命中 window.DREAMS）
  const script = read('assets/script.js');
  for (const bad of ['HEXAGRAMS', 'DREAM', 'HEIGE', 'QIMENJIBING', 'QIMENKOWN']) {
    const re = new RegExp('\\bwindow\\.' + bad + '\\b');
    assert.ok(!re.test(script), 'script.js 仍在使用错误全局名：window.' + bad);
  }
});

test('页面加载了它所依赖的 data 脚本（data 文件存在但没被引入 = 模块空白）', () => {
  const home = read('index.html');
  const chat = read('assets/chat.js');
  // 签库 / 引擎 / 数据文件
  const required = [
    'assets/engines.js', 'assets/data/hexagrams.js', 'assets/data/dream.js',
    'assets/data/heige_duanyu.js', 'assets/data/qimenjibing.js', 'assets/data/qimenkown.js',
    'assets/data/mbti-questions.js', 'assets/data/vedic.js', 'assets/data/wuge.js',
  ];
  const missing = required.filter((f) => !home.includes(f));
  assert.equal(missing.length, 0, 'index.html 未引入：' + missing.join(', '));
  assert.ok(home.includes('assets/data/kangxi.js'), 'index.html 未引入 kangxi.js（chat 演示模式五格要用）');
});
