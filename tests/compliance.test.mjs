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
  // 「不上传服务器」只允许作为「排盘推算在浏览器本地完成」这一局部限定出现；
  // 其余位置出现即视为笼统宣称数据/出生资料不上传服务器（spec §4：虚假宣传）
  const blanket = C.D2.replace('排盘推算在您的浏览器本地完成，不上传服务器', '');
  assert.ok(!/不上传服务器/.test(blanket), 'D2 不得笼统宣称不上传服务器');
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
