/* 天机阁 · 站内模块实现一致性测试
 *
 * 起因：吠陀星宿模块用 Object.keys(window.VEDIC) 当星宿表，
 * 实际取到的是模块对象的键名（calc / nakshatras / tithis）；
 * 命中 calc 时 JSON.stringify(函数) 返回 undefined，再 .substring() 直接抛
 * TypeError —— 用户点「查 吠 陀 月 宿」什么都出不来。
 *
 * 本文件把「宣称 vs 实现」里最容易复发、且能静态判定的那几类锁死。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const home = read('index.html');
const script = read('assets/script.js');
const chat = read('assets/chat.js');
const pay = read('assets/pay.js');
const vedicSrc = read('assets/data/vedic.js');

/* ============================================================
 * 一、吠陀星宿模块：必须真的调用 VEDIC.calc()
 * ============================================================ */

test('吠陀星宿模块调用 window.VEDIC.calc()，而不是拿模块对象的键名当星宿', () => {
  assert.ok(/window\.VEDIC\.calc\(/.test(script), 'script.js 未调用 window.VEDIC.calc()');
  assert.ok(!/Object\.keys\(\s*window\.VEDIC\s*\)/.test(script),
    'script.js 仍在用 Object.keys(window.VEDIC) —— 取到的是 calc/nakshatras/tithis 三个键名');
});

test('吠陀星宿不再对不可序列化值做 JSON.stringify(...).substring()', () => {
  // 该写法遇到函数时 JSON.stringify 返回 undefined，.substring() 抛 TypeError
  const bad = script.match(/JSON\.stringify\([^)]*\)\s*\.\s*(substring|slice|trim)\s*\(/g);
  assert.ok(!bad, 'script.js 仍存在 JSON.stringify(...).substring() 模式：' + (bad || []).join(' | '));
});

test('吠陀模块对 VEDIC 缺失 / 日期非法都有兜底，不会抛异常', () => {
  assert.ok(/typeof window\.VEDIC\.calc !== 'function'/.test(script), '缺少 VEDIC 未加载时的兜底');
  assert.ok(/!r\s*\|\|\s*!r\.nak/.test(script), '缺少 calc() 返回值非法的兜底');
});

test('VEDIC.calc 的输出契约稳定（nak / tithi / sun 三件套，索引在合法区间）', () => {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(vedicSrc, ctx);
  const VEDIC = ctx.window.VEDIC;
  assert.ok(VEDIC && typeof VEDIC.calc === 'function', 'window.VEDIC.calc 未暴露');

  const r = VEDIC.calc('1990-05-20');
  assert.ok(r, 'calc 对合法日期返回 null');
  assert.ok(Array.isArray(r.nak) && r.nak.length === 3, 'nak 必须是 [英文名, 中文意象, 主宰星曜] 三元组');
  assert.ok(r.nak_idx >= 1 && r.nak_idx <= 27, 'nak_idx 越界: ' + r.nak_idx);
  assert.ok(r.tithi_idx >= 1 && r.tithi_idx <= 30, 'tithi_idx 越界: ' + r.tithi_idx);
  assert.ok(typeof r.tithi === 'string' && r.tithi.length > 0, 'tithi 缺失');
  assert.ok(typeof r.sun === 'string' && r.sun.length > 0, 'sun 缺失');

  // 27 宿必须是真宿名，不能是模块键名
  assert.ok(!['calc', 'nakshatras', 'tithis'].includes(r.nak[0]),
    'nak[0] 竟是模块键名，说明仍在用 Object.keys 当星宿表');

  // 非法输入必须返回 null，而不是抛异常
  assert.equal(VEDIC.calc('not-a-date'), null, '非法日期应返回 null');
  assert.equal(VEDIC.calc(''), null, '空日期应返回 null');
});

/* ============================================================
 * 二、id 契约：脚本里取的每个 id 都必须真实存在
 * （存在「静态 HTML ∪ 运行时动态创建」两种来源）
 * ============================================================ */

function collectIds(src) {
  const ids = new Set();
  for (const m of src.matchAll(/\bid="([^"]+)"/g)) ids.add(m[1]);
  for (const m of src.matchAll(/\bid=\\?["']([^"'\\]+)\\?["']/g)) ids.add(m[1]);
  for (const m of src.matchAll(/\bid:\s*'([^']+)'/g)) ids.add(m[1]);
  for (const m of src.matchAll(/\.id\s*=\s*'([^']+)'/g)) ids.add(m[1]);
  return ids;
}

test('脚本中 getElementById 的每个 id 都真实存在（静态 HTML ∪ 动态创建）', () => {
  const known = collectIds(home);
  for (const f of ['assets/script.js', 'assets/chat.js', 'assets/pay.js', 'assets/shenshou-card.js', 'assets/asset-library.js']) {
    for (const m of collectIds(read(f))) known.add(m);
  }
  const missing = [];
  for (const f of ['assets/script.js', 'assets/chat.js', 'assets/pay.js', 'assets/shenshou-card.js', 'assets/asset-library.js']) {
    const src = read(f);
    for (const m of src.matchAll(/getElementById\(\s*'([^']+)'\s*\)/g)) {
      if (!known.has(m[1])) missing.push(f + ': ' + m[1]);
    }
  }
  assert.equal(missing.length, 0, '以下 id 取不到（拼写错误或元素不存在）：\n  ' + missing.join('\n  '));
});

/* ============================================================
 * 三、静态资源版本号：改过的资源必须带 ?v=N，否则部署后用户拿到旧缓存
 * ============================================================ */

test('主站的核心 CSS / JS 都带版本号（防止部署后用户拿到旧缓存）', () => {
  for (const f of ['assets/styles.css', 'assets/script.js', 'assets/engines.js']) {
    const re = new RegExp(f.replace(/[/.]/g, '\\$&') + '\\?v=\\d+');
    assert.ok(re.test(home), 'index.html 的 ' + f + ' 引用缺少版本号 ?v=N');
  }
});

/* ============================================================
 * 四、chat 演示模式与站内引擎的一致性
 * ============================================================ */

test('chat 演示模式的八字走站内引擎 TJMystic.bazi（不是另写一套算法）', () => {
  assert.ok(/window\.TJMystic\.bazi\.buildBazi\(/.test(chat), '演示模式未调用站内八字引擎');
});

test('chat 面板与支付模块不各自维护 API 基址（唯一真相源是 config.js）', () => {
  assert.ok(/TIANJI_API_BASE/.test(chat), 'chat.js 未使用 TIANJI_API_BASE');
  assert.ok(!/CHAT_API_BASE\s*=\s*['"][^'"]*https?:\/\//.test(chat), 'chat.js 里仍硬编码了 API 域名');
});
