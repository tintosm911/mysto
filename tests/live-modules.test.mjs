/* 天机阁 · 「活模块」门禁：结果容器有人写、提交按钮有人绑
 *
 * 起因：本项目已经被「死模块」咬过三次 —— 吠陀模块拿模块键名当星宿表、
 * 一批模块的全局名错配、以及一批容器键当条目。每一次的共同形态都是
 * **页面看起来有模块，用户点下去什么都不出来**。
 *
 * 现有的 modules.test.mjs 只做单向检查：脚本里 getElementById 取到的 id
 * 必须真实存在。这抓不到反向的失效：
 *   - index.html 里有 id="xxxResult" 的结果容器，但没有任何代码往里写
 *   - index.html 里有 id="xxxSubmit" 的提交按钮，但没有任何代码给它绑事件
 * 这两种都会表现为「点了没反应」，且静态上完全看不出问题。
 *
 * 检测方式：做**变量别名分析**。代码常写成
 *     const box = document.getElementById('xxxResult');
 *     say = (html) => { box.innerHTML = html; }
 * 直接用正则找 `getElementById('id').innerHTML` 会漏掉这类写法，
 * 所以先把「别名 → id」建出来，再在别名的每个使用点上看后续方法名。
 *
 * 检测器必须能自证有效：最后一个用例用一个**不存在**的假 id 验证
 * 「无人写入 / 无人绑定」确实会被报出来，防止这套检查退化成永远全绿的空断言。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const home = read('index.html');
/* 被扫描的 JS：assets 根下的全部脚本（data/ 是数据层，不写 UI） */
const jsFiles = fs.readdirSync(path.join(ROOT, 'assets'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => 'assets/' + f);
const jsAll = jsFiles.map((f) => ({ f, src: read(f) }));
const lineOf = (src, idx) => src.slice(0, idx).split('\n').length;

/* ---- 收集 index.html 里的结果容器与提交按钮 ---- */
function collect(pattern) {
  const out = [];
  let m;
  const re = new RegExp(pattern, 'g');
  while ((m = re.exec(home))) {
    const at = m.index;
    if (!out.some((r) => r.id === m[1])) out.push({ id: m[1], at });
  }
  return out;
}
const resultBoxes = collect('<div[^>]*class="[^"]*pan-result[^"]*"[^>]*id="([^"]+)"')
  .concat(collect('<div[^>]*id="([^"]+)"[^>]*class="[^"]*pan-result[^"]*"'))
  .filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i);
const submitButtons = collect('<button[^>]*class="[^"]*pf-submit[^"]*"[^>]*id="([^"]+)"')
  .concat(collect('<button[^>]*id="([^"]+)"[^>]*class="[^"]*pf-submit[^"]*"'))
  .filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i);

/* ---- 别名表：id -> 该 id 的变量别名集合 ---- */
const idToAlias = new Map();
for (const { src } of jsAll) {
  const re = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*document\.(?:getElementById|querySelector)\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
  let m;
  while ((m = re.exec(src))) {
    const id = m[2].startsWith('#') ? m[2].slice(1) : m[2];
    if (!idToAlias.has(id)) idToAlias.set(id, new Set());
    idToAlias.get(id).add(m[1]);
  }
}

const WRITE_SET = new Set(['innerHTML', 'textContent', 'innerText', 'outerHTML']);
const WRITE_CALL = new Set(['append', 'prepend', 'replaceChildren', 'insertAdjacentHTML', 'replaceWith', 'after', 'before']);

/** 判断某个 id 有没有写入 / 事件绑定；返回证据位置列表 */
function analyze(id) {
  const written = new Set();
  const listened = new Set();
  for (const { f, src } of jsAll) {
    const consider = (pos) => {
      const seg = src.slice(pos, pos + 80);
      const mm = seg.match(/^\s*\.\s*([A-Za-z_$][\w$]*)/);
      if (!mm) return;
      const meth = mm[1];
      const rest = seg.slice(mm[0].length, mm[0].length + 4);
      const at = f + ':' + lineOf(src, pos);
      if (WRITE_SET.has(meth) && /^\s*=(?!=)/.test(rest)) written.add(at);
      else if (WRITE_CALL.has(meth) && /^\s*\(/.test(rest)) written.add(at);
      else if (meth === 'addEventListener' && /^\s*\(/.test(rest)) listened.add(at);
    };
    // 直接写法：document.getElementById('id').xxx / document.querySelector('#id').xxx
    const dre = new RegExp("(?:getElementById|querySelector)\\s*\\(\\s*['\"][^'\"]*\\b"
      + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "\\b[^'\"]*['\"]\\s*\\)", 'g');
    let m;
    while ((m = dre.exec(src))) consider(m.index + m[0].length);
    // 别名写法
    for (const alias of (idToAlias.get(id) || [])) {
      const are = new RegExp("(?<![\\w$.])" + alias.replace(/\$/g, '\\$') + "(?![\\w$])", 'g');
      while ((m = are.exec(src))) consider(m.index + alias.length);
    }
  }
  return { written: [...written], listened: [...listened] };
}

/* ============================================================
 * 一、每个结果容器都必须有人往里写
 * ============================================================ */
test('每个结果容器都有人写入（点了就有反应）', () => {
  const dead = resultBoxes
    .map((r) => ({ id: r.id, hits: analyze(r.id).written }))
    .filter((r) => r.hits.length === 0)
    .map((r) => r.id);
  assert.equal(dead.length, 0,
    '以下结果容器没有任何代码写入（模块点了不会出结果）：\n  ' + dead.join('\n  '));
});

/* ============================================================
 * 二、每个提交按钮都必须有人绑事件
 * ============================================================ */
test('每个提交按钮都绑定了事件（不是摆设）', () => {
  const dead = submitButtons
    .map((s) => ({ id: s.id, hits: analyze(s.id).listened }))
    .filter((s) => s.hits.length === 0)
    .map((s) => s.id);
  assert.equal(dead.length, 0,
    '以下提交按钮没有绑定任何事件（点了不会出结果）：\n  ' + dead.join('\n  '));
});

/* ============================================================
 * 三、扫描范围不得塌缩（HTML 结构变了要能发现）
 * ============================================================ */
test('扫描范围合理：结果容器 ≥ 40、提交按钮 ≥ 30', () => {
  assert.ok(resultBoxes.length >= 40, '结果容器只扫到 ' + resultBoxes.length + ' 个，扫描规则可能失效');
  assert.ok(submitButtons.length >= 30, '提交按钮只扫到 ' + submitButtons.length + ' 个，扫描规则可能失效');
  assert.ok(jsAll.length >= 5, '被扫描的 JS 只有 ' + jsAll.length + ' 个，扫描规则可能失效');
});

/* ============================================================
 * 四、检测器自检：假 id 必须被报成「无人写入 / 无人绑定」
 * （防止这套检查退化成永远全绿的空断言）
 * ============================================================ */
test('检测器自检：不存在的 id 会被判为无人写入 / 无人绑定', () => {
  const fake = 'ZZZNotARealElementId';
  assert.equal(idToAlias.has(fake), false, '假 id 不该出现在别名表里');
  const a = analyze(fake);
  assert.equal(a.written.length, 0, '检测器对假 id 误报「有人写入」，检测逻辑失效');
  assert.equal(a.listened.length, 0, '检测器对假 id 误报「有人绑定」，检测逻辑失效');
  // 反向：真 id 必须能扫到证据（证明扫描确实在读真实代码）
  const real = resultBoxes[0];
  assert.ok(analyze(real.id).written.length > 0, '真实结果容器 ' + real.id + ' 竟扫不到写入证据');
});
