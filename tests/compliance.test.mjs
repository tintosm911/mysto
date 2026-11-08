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
  assert.equal(C.D1, '排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、财务或投资建议，也不保证任何结果。', 'D1 与 spec §4.1 规范表述不一致');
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
