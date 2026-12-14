/* 天机阁 · 未定义自由标识符门禁（测试）
 *
 * 起因：`assets/script.js` 的神煞计算写 `TIANGAN.includes(tdTarget)`，
 * 而 `TIANGAN` 只定义在 `assets/engines.js` 的 IIFE 闭包内部 → ReferenceError
 * → 八字模块整页白屏（连「计算依据」都看不到）。
 *
 * 本测试跑真实门禁脚本，并做「检测器自检」：
 * 往源码里注入一个已知的跨文件私有引用，门禁必须能报出来；
 * 否则门禁会退化成永远全绿的空断言。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const mod = await import(pathToFileURL(path.join(ROOT, 'scripts/check-free-identifiers.mjs')).href);

/* ------------------------------------------------------------------ */
/* 1. 真实代码库必须干净                                                */
/* ------------------------------------------------------------------ */
test('全站不存在「引用了别的文件私有符号」的自由标识符', () => {
  const { hardErrors } = mod.report();
  assert.equal(hardErrors.length, 0,
    '以下引用了别的文件里不可见的私有符号（运行时会抛 ReferenceError）：\n  ' +
    hardErrors.map((e) => `${e.file}:${e.line} → ${e.name}（私有声明于 ${e.owners.join(', ')}）`).join('\n  '));
});

test('全站不存在「找不到任何定义」的自由标识符（排除浏览器全局白名单）', () => {
  const { softWarns } = mod.report();
  assert.equal(softWarns.length, 0,
    '以下标识符全站找不到定义：\n  ' +
    softWarns.map((e) => `${e.file}:${e.line} → ${e.name}`).join('\n  '));
});

/* ------------------------------------------------------------------ */
/* 2. 检测器自检（防止门禁退化成空断言）                                  */
/* ------------------------------------------------------------------ */
test('检测器自检：注入一个跨文件私有引用，门禁必须能抓到', () => {
  const src = read('assets/script.js');
  // TIANGAN 定义在 engines.js 的闭包里；把它塞进 script.js 应当被判定为「跨文件私有符号」
  const injected = src.replace(
    'const baziResult',
    'const __SELFCHECK__ = TIANGAN.length;\n  const baziResult',
  );
  assert.notEqual(injected, src, '注入锚点没找到，self-check 失效');

  const res = mod.analyze(injected, { isIife: true });
  assert.ok(res.refs.has('TIANGAN'), '检测器没能识别出注入的 TIANGAN 引用');
  assert.ok(!res.fileLocals.has('TIANGAN'), 'TIANGAN 不应被当作本文件的局部符号');
});

test('检测器自检：注入一个全站不存在的名字，应归为「找不到定义」', () => {
  const src = read('assets/script.js');
  const injected = src.replace(
    'const baziResult',
    'const __SELFCHECK2__ = __ZZZ_NOT_DEFINED_ANYWHERE__;\n  const baziResult',
  );
  assert.notEqual(injected, src, '注入锚点没找到，self-check 失效');

  const res = mod.analyze(injected, { isIife: true });
  assert.ok(res.refs.has('__ZZZ_NOT_DEFINED_ANYWHERE__'),
    '检测器没能识别出注入的不存在标识符');
});

/* ------------------------------------------------------------------ */
/* 3. 词法器自身的行为                                                 */
/* ------------------------------------------------------------------ */
test('词法器：模板字符串插值里的表达式要能被识别成代码', () => {
  const { tokens } = mod.tokenize('const x = `a${ foo(bar) }b`;');
  const words = tokens.filter((t) => t.type === 'word').map((t) => t.value);
  assert.ok(words.includes('foo'), '插值里的 foo 没被分词');
  assert.ok(words.includes('bar'), '插值里的 bar 没被分词');
  assert.ok(words.includes('x'), 'const x 没被分词');
});

test('词法器：行号必须单调递增（模板插值不能把行号算乱）', () => {
  const { tokens } = mod.tokenize(read('assets/script.js'));
  for (let i = 1; i < tokens.length; i++) {
    assert.ok(tokens[i].line >= tokens[i - 1].line,
      `行号倒退：token ${i} line=${tokens[i].line} < 前一个 line=${tokens[i - 1].line}`);
  }
});

test('词法器：注释与字符串里的内容不能被当成标识符', () => {
  const { tokens } = mod.tokenize('// fakeName\nconst s = "alsoFake"; /* blockFake */');
  const words = tokens.filter((t) => t.type === 'word').map((t) => t.value);
  assert.ok(!words.includes('fakeName'), '注释里的名字被误识别');
  assert.ok(!words.includes('alsoFake'), '字符串里的名字被误识别');
  assert.ok(!words.includes('blockFake'), '块注释里的名字被误识别');
  assert.ok(words.includes('s'), 'const s 没被识别');
});

/* ------------------------------------------------------------------ */
/* 4. 已知缺陷不得复现                                                  */
/* ------------------------------------------------------------------ */
test('已知缺陷 TIANGAN 裸引用不得复现', () => {
  const src = read('assets/script.js');
  assert.ok(!/(^|[^.\w])TIANGAN\s*\./.test(src),
    'script.js 又出现了裸的 TIANGAN 引用（该符号只在 engines.js 闭包内）');
  assert.ok(src.includes('window.TJMystic.bazi.TIANGAN'),
    'script.js 应通过 window.TJMystic.bazi.TIANGAN 取天干表');
});

test('引擎已导出天干地支表（script.js 依赖它）', () => {
  const src = read('assets/engines.js');
  assert.ok(/const bazi = \{[^}]*\bTIANGAN\b/.test(src),
    'engines.js 的 bazi 导出里没有 TIANGAN');
  assert.ok(/const bazi = \{[^}]*\bDIZHI\b/.test(src),
    'engines.js 的 bazi 导出里没有 DIZHI');
});

test('一掌经：缺农历库时不得抛 ReferenceError', () => {
  const src = read('assets/data/yizhangjing.js');
  assert.ok(/typeof window\.Solar/.test(src), 'yizhangjing.js 未对缺失的 Solar 做保护');
  // 去掉注释后再查裸引用（注释里提到 Solar.fromYmdHms 是说明文字，不算代码）
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
  assert.ok(!/(^|[^.\w$])Solar\s*\.\s*fromYmdHms/.test(code),
    'yizhangjing.js 仍在裸引用 Solar.fromYmdHms');
});
