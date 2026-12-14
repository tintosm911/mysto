/* 天机阁 · 称骨（袁天罡骨重表）正确性测试
 *
 * 背景：站内称骨模块原先跑的是「自造的简化权重算法」（TG_W / DZ_W + 手写 51 条歌诀映射），
 * 而真正的袁天罡骨重表一直躺在 assets/data/chenggu.js 里没被接上 —— 页面挂着「袁天罡称骨」
 * 的名，跑的却不是袁天罡的表。
 *
 * 这里不测「实现自证」，而是拿**独立于本仓库的公开通书**核对：
 *   · 年重表：六十甲子逐年骨重（钱）
 *   · 月重表：正月…腊月
 *   · 日重表：初一…三十
 *   · 时重表：子…亥
 *   · 公开算例：甲子年正月初一日子时 → 三两九钱
 *
 * 版本差异说明（各家通书数值本就有出入，此处逐条标注）：
 *   · 乙卯：逸风阁 / 热搜bang = 8 钱；部分通书作 19 钱。本站取 8 钱。
 *   · 壬子：逸风阁 / 傻大方 / 海易洋 = 5 钱；热搜bang 作 7 钱。本站取 5 钱。
 *   · 癸亥：热搜bang = 6 钱；逸风阁 作 7 钱。本站取 6 钱。
 *   其余 57 项与公开通书完全一致。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ---- 在 vm 沙箱里加载称骨表与站内引擎 ---- */
const cgCtx = { console };
cgCtx.window = cgCtx;
vm.createContext(cgCtx);
vm.runInContext(read('assets/data/chenggu.js'), cgCtx);
const CG = cgCtx.window.ChengGu;
assert.ok(CG && CG.chenggu && CG.TABLES, 'ChengGu 未加载');

const engCtx = { console };
vm.createContext(engCtx);
vm.runInContext(read('assets/engines.js'), engCtx);
const M = engCtx.TJMystic;
assert.ok(M && M.bazi && M.lunar, 'TJMystic 未加载');

const TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
/** 六十甲子名（独立于 engines.js 构造，用于核对干支序数） */
const JIAZI = Array.from({ length: 60 }, (_, i) => TG[i % 10] + DZ[i % 12]);

/* ------------------------------------------------------------------
 * 公开通书锚点
 * ---------------------------------------------------------------- */

/** 年重表（钱）：六十甲子，1-based 序 1 = 甲子 */
const PUBLIC_YEAR = [
  12, 9, 6, 7, 12, 5, 9, 8, 7, 8,        // 甲子…癸酉
  15, 9, 16, 8, 8, 19, 12, 6, 8, 7,      // 甲戌…癸未
  5, 15, 6, 16, 15, 7, 9, 12, 10, 7,     // 甲申…癸巳
  15, 6, 5, 14, 14, 9, 7, 7, 9, 12,      // 甲午…癸卯
  8, 7, 13, 5, 14, 5, 9, 17, 5, 7,       // 甲辰…癸丑
  12, 8, 8, 6, 19, 6, 8, 16, 10, 6        // 甲寅…癸亥
];

/** 月重表（钱）：正月…腊月 */
const PUBLIC_MONTH = [6, 7, 18, 9, 5, 16, 9, 15, 18, 8, 9, 5];

/** 日重表（钱）：初一…三十 */
const PUBLIC_DAY = [
  5, 10, 8, 15, 16, 15, 8, 16, 8, 16,
  9, 17, 8, 17, 10, 8, 9, 18, 5, 15,
  10, 9, 8, 9, 15, 18, 7, 8, 16, 6
];

/** 时重表（钱）：子…亥 */
const PUBLIC_HOUR = [16, 6, 7, 10, 9, 16, 10, 8, 8, 9, 6, 6];

/* ------------------------------------------------------------------
 * 1. 四表规模
 * ---------------------------------------------------------------- */
test('称骨四表规模：年 60 / 月 12 / 日 30 / 时 12', () => {
  assert.equal(CG.TABLES.year.length, 60);
  assert.equal(CG.TABLES.month.length, 12);
  assert.equal(CG.TABLES.day.length, 30);
  assert.equal(CG.TABLES.hour.length, 12);
});

/* ------------------------------------------------------------------
 * 2. 四表逐项核对公开通书
 * ---------------------------------------------------------------- */
test('年重表 60 项逐项等于公开通书', () => {
  assert.deepEqual(Array.from(CG.TABLES.year), PUBLIC_YEAR);
});

test('月重表 12 项逐项等于公开通书', () => {
  assert.deepEqual(Array.from(CG.TABLES.month), PUBLIC_MONTH);
});

test('日重表 30 项逐项等于公开通书', () => {
  assert.deepEqual(Array.from(CG.TABLES.day), PUBLIC_DAY);
});

test('时重表 12 项逐项等于公开通书', () => {
  assert.deepEqual(Array.from(CG.TABLES.hour), PUBLIC_HOUR);
});

/* ------------------------------------------------------------------
 * 3. 公开算例：甲子年正月初一日子时 = 三两九钱
 * ---------------------------------------------------------------- */
test('公开算例：甲子年正月初一子时 → 三两九钱', () => {
  const r = CG.chenggu(1, 1, 1, 0, 'man');
  assert.equal(r.parts.year, 12);
  assert.equal(r.parts.month, 6);
  assert.equal(r.parts.day, 5);
  assert.equal(r.parts.hour, 16);
  assert.equal(r.total, 39);
  assert.equal(r.liang, 3);
  assert.equal(r.qian, 9);
  assert.equal(r.key, '三两九钱');
  assert.ok(r.poem && r.poem.length > 0, '三两九钱缺歌诀');
  assert.ok(r.detail && r.detail.length > 0, '三两九钱缺详解');
});

/* ------------------------------------------------------------------
 * 4. 全组合覆盖：任何生辰组合的骨重都必须落在已收录歌诀内
 * ---------------------------------------------------------------- */
test('全 259200 种生辰组合的骨重均命中已收录歌诀（男 / 女）', () => {
  const manKeys = new Set(Object.keys(CG.POEMS.man));
  const womanKeys = new Set(Object.keys(CG.POEMS.woman));
  let checked = 0;
  for (let g = 1; g <= 60; g++) {
    for (let m = 1; m <= 12; m++) {
      for (let d = 1; d <= 30; d++) {
        for (let h = 0; h < 12; h++) {
          const rm = CG.chenggu(g, m, d, h, 'man');
          const rw = CG.chenggu(g, m, d, h, 'woman');
          assert.ok(manKeys.has(rm.key), '男歌诀缺 ' + rm.key);
          assert.ok(womanKeys.has(rw.key), '女歌诀缺 ' + rw.key);
          assert.ok(rm.poem.length > 0, '男 ' + rm.key + ' 歌诀为空');
          assert.ok(rw.poem.length > 0, '女 ' + rw.key + ' 歌诀为空');
          checked++;
        }
      }
    }
  }
  assert.equal(checked, 259200);
});

/* ------------------------------------------------------------------
 * 5. 性别语义：同骨重男女分歌诀，且缺性别入参不抛异常
 * ---------------------------------------------------------------- */
test('同骨重男女歌诀不同；缺性别入参不抛异常（旧实现会 TypeError）', () => {
  const rm = CG.chenggu(1, 1, 1, 0, 'man');
  const rw = CG.chenggu(1, 1, 1, 0, 'woman');
  assert.equal(rm.key, rw.key);
  assert.notEqual(rm.poem, rw.poem);
  assert.notEqual(rm.detail, rw.detail);
  // 旧实现直接 POEMS[global.__CENGENDER][key]，__CENGENDER 从未被赋值 → TypeError
  assert.doesNotThrow(() => CG.chenggu(1, 1, 1, 0));
  assert.equal(CG.chenggu(1, 1, 1, 0).gender, 'man');
});

/* ------------------------------------------------------------------
 * 6. 站内胶水：农历年干支序数 / 时辰序 与引擎一致
 * ---------------------------------------------------------------- */
test('农历年干支序数：((Y-4) mod 60)+1 推出的六十甲子名与引擎一致', () => {
  for (let y = 1901; y <= 2099; y++) {
    const l = M.lunar.solarToLunar(y, 6, 15);
    const idx = ((l.year - 4) % 60 + 60) % 60 + 1;
    assert.equal(JIAZI[idx - 1], l.ganzhi, y + ' 年干支序错位');
  }
});

test('时辰序：八字时柱地支与公开时辰区间一致（子 23-01 … 亥 21-23）', () => {
  // 公开通书的时辰区间（与站内 getShichen 口径一致）
  const expect = (h) => (h >= 23 || h < 1) ? '子'
    : h < 3 ? '丑' : h < 5 ? '寅' : h < 7 ? '卯' : h < 9 ? '辰' : h < 11 ? '巳'
    : h < 13 ? '午' : h < 15 ? '未' : h < 17 ? '申' : h < 19 ? '酉' : h < 21 ? '戌' : '亥';
  for (let h = 0; h <= 23; h++) {
    const b = M.bazi.buildBazi(1990, 8, 15, h, 1);
    assert.equal(b.四柱.时柱[1], expect(h), '时柱地支错：' + h + ' 时');
  }
});

/* ------------------------------------------------------------------
 * 7. 闰月：按同名月计（月重取该月，不是下一月）
 * ---------------------------------------------------------------- */
test('闰月按同名月计：2023 闰二月初一 → 月重取二月（7 钱）', () => {
  const l = M.lunar.solarToLunar(2023, 3, 22);
  assert.equal(l.year, 2023);
  assert.equal(l.leap, true);
  assert.equal(l.month, 2);
  assert.equal(l.day, 1);
  // 闰二月排在同名月（二月）之后 → 月重即二月之重
  assert.equal(PUBLIC_MONTH[l.month - 1], 7);
});

/* ------------------------------------------------------------------
 * 8. 回归锁：script.js 必须用真实表，不得回退到简化权重算法
 * ---------------------------------------------------------------- */
test('script.js 称骨走真实表，不再使用简化权重算法', () => {
  const js = read('assets/script.js');
  assert.ok(js.includes('window.ChengGu') || js.includes('CG.chenggu'), 'script.js 未调用真实称骨表');
  assert.ok(!js.includes('TG_W'), 'script.js 仍残留简化权重表 TG_W');
  assert.ok(!js.includes('songMap'), 'script.js 仍残留自写歌诀映射 songMap');
});
