/* 天机阁 · 八字「计算依据」推导测试
 *
 * 背景：站内八字引擎只给结果（四柱/十神/旺衰），用户看不到「这四柱怎么算出来的」。
 * 新增 TJMystic.bazi.explain(year, month, day, hour) 输出逐步可读的推导过程，
 * 品牌口径是「可验证、可复算、可质疑」，所以这里对 explain() 的每一步都做独立复核：
 *
 *   · explain() 的四柱必须与站内 buildBazi() 逐字一致（同一份算法）；
 *   · 日柱用测试内**独立写一份**的儒略日 + 标准式 (JDN + 49) mod 60 复核，
 *     不许拿 engines.js 的结果当期望值；
 *   · 月干 / 时干分别按五虎遁、五鼠遁口诀在测试内独立算一遍；
 *   · 推导文本里出现的数字，必须与 explain() 自己给出的实际值一致（文本不能自说自话）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const TG = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DZ = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/* ---- 在 vm 沙箱里加载站内引擎 ---- */
const ctx = { console };
vm.createContext(ctx);
vm.runInContext(read('assets/engines.js'), ctx);
const M = ctx.TJMystic;
assert.ok(M && M.bazi && M.lunar, 'TJMystic 未加载');
assert.equal(typeof M.bazi.explain, 'function', 'TJMystic.bazi.explain 未暴露');

/* ============================================================
 * 以下全部是**独立于 engines.js** 的标准实现，用作期望值
 * ============================================================ */

/** 儒略日数（整数，对应当日 0 时） */
function jdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
    - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/** 标准日干支：(JDN + 49) mod 60，锚点 1949-10-01 = 甲子 */
function standardDayPillar(y, m, d) {
  const idx = ((jdn(y, m, d) + 49) % 60 + 60) % 60;
  return TG[idx % 10] + DZ[idx % 12];
}

/** 标准年干支（干支纪年：(year − 4) mod 10 / mod 12） */
function standardYearPillar(y) {
  return TG[((y - 4) % 10 + 10) % 10] + DZ[((y - 4) % 12 + 12) % 12];
}

/** 标准月支：公历月固定建月，正月建寅 */
function standardMonthZhi(month) {
  return DZ[(month + 1) % 12];
}

/** 五虎遁口诀（独立于引擎）：甲己丙作首、乙庚戊为头、丙辛庚起、丁壬壬位、戊癸甲寅 */
const WUHU_QUOTE = [
  { 句: '甲己丙作首', 年干: ['甲', '己'], 起干: '丙' },
  { 句: '乙庚戊为头', 年干: ['乙', '庚'], 起干: '戊' },
  { 句: '丙辛庚起', 年干: ['丙', '辛'], 起干: '庚' },
  { 句: '丁壬壬位', 年干: ['丁', '壬'], 起干: '壬' },
  { 句: '戊癸甲寅', 年干: ['戊', '癸'], 起干: '甲' },
];
function wuhuQuote(yearGan) {
  const row = WUHU_QUOTE.find((r) => r.年干.includes(yearGan));
  assert.ok(row, '五虎遁口诀覆盖不到年干 ' + yearGan);
  return row;
}
/** 五虎遁算月干：寅月起干，顺推至目标月 */
function standardMonthGan(yearGan, month) {
  const start = TG.indexOf(wuhuQuote(yearGan).起干);
  return TG[(start + (month - 1)) % 10];
}

/** 五鼠遁口诀（独立于引擎）：甲己还加甲、乙庚丙作首、丙辛戊子起、丁壬庚子居、戊癸壬子途 */
const WUSHU_QUOTE = [
  { 句: '甲己还加甲', 日干: ['甲', '己'], 起干: '甲' },
  { 句: '乙庚丙作首', 日干: ['乙', '庚'], 起干: '丙' },
  { 句: '丙辛戊子起', 日干: ['丙', '辛'], 起干: '戊' },
  { 句: '丁壬庚子居', 日干: ['丁', '壬'], 起干: '庚' },
  { 句: '戊癸壬子途', 日干: ['戊', '癸'], 起干: '壬' },
];
function wushuQuote(dayGan) {
  const row = WUSHU_QUOTE.find((r) => r.日干.includes(dayGan));
  assert.ok(row, '五鼠遁口诀覆盖不到日干 ' + dayGan);
  return row;
}
/** 标准时辰序号：子 23–1、丑 1–3 …… 亥 21–23 */
function standardShichenIdx(hour) {
  if (hour === 23 || hour === 0) return 0;
  return Math.floor((hour + 1) / 2);
}
/** 五鼠遁算时干：子时起干，顺推至目标时辰 */
function standardShiGan(dayGan, shichenIdx) {
  const start = TG.indexOf(wushuQuote(dayGan).起干);
  return TG[(start + shichenIdx) % 10];
}

/* ============================================================
 * 一、样本集（含要求的全部边界）
 * ============================================================ */
const REQUIRED = [
  [1990, 5, 20, 12], [1990, 8, 15, 14], [2023, 3, 22, 12], [2024, 2, 10, 12],
  [2000, 1, 1, 0], [1900, 1, 31, 0], [2101, 1, 28, 12], [1990, 8, 15, 23],
  [1990, 8, 15, 0], [1990, 1, 1, 12], [1990, 12, 31, 12],
];
/**
 * 站内农历表覆盖范围外（1900-01-31 ~ 2101-01-28 之外）的样本。
 * 这些日期**没有农历表示**：表头之前会算出负日、表尾之后会凭空造出 348 天的假农历，
 * 因此引擎一律返回 null，不予编造。
 */
const OUT_OF_RANGE = [
  [1900, 1, 1, 0], [1900, 1, 30, 12], [2101, 1, 29, 12], [2101, 2, 1, 12], [2200, 1, 1, 12],
];
const EXTRA_DATES = [
  [1949, 10, 1], [1970, 1, 1], [1984, 2, 2], [2000, 2, 29], [2012, 2, 29],
  [2020, 5, 23], [2023, 6, 21], [2024, 2, 29], [2026, 1, 1], [2026, 2, 17],
  [2033, 12, 22], [2050, 6, 15],
];
const HOURS = [0, 1, 7, 12, 14, 23];
const SAMPLES = [
  ...REQUIRED,
  ...EXTRA_DATES.flatMap(([y, m, d]) => HOURS.map((h) => [y, m, d, h])),
];

/* ============================================================
 * 二、explain() 与站内引擎自洽
 * ============================================================ */

test('explain() 的四柱与站内 buildBazi() 逐字一致（含全部边界样本）', () => {
  assert.ok(SAMPLES.length >= 30, '样本量不足 30 组：' + SAMPLES.length);
  for (const [y, m, d, h] of SAMPLES) {
    const want = M.bazi.buildBazi(y, m, d, h, 1)['四柱'];
    const got = M.bazi.explain(y, m, d, h);
    assert.ok(got, 'explain() 对合法输入不应返回 null：' + [y, m, d, h].join('-'));
    for (const k of ['年柱', '月柱', '日柱', '时柱']) {
      assert.equal(got[k]['干支'], want[k],
        `${y}-${m}-${d} ${h} 时 ${k}：explain=${got[k]['干支']} ≠ buildBazi=${want[k]}`);
    }
  }
});

test('explain() 返回结构字段齐全', () => {
  const e = M.bazi.explain(1990, 8, 15, 14);
  for (const k of ['公历', '农历', '年柱', '月柱', '日柱', '时柱', '口径']) {
    assert.ok(e[k] !== undefined, '缺少顶层字段 ' + k);
  }
  for (const k of ['年', '月', '日', '时', '文本']) assert.ok(e['公历'][k] !== undefined, '公历缺 ' + k);
  for (const k of ['年', '月', '日', '闰', '干支', '生肖', '文本']) assert.ok(e['农历'][k] !== undefined, '农历缺 ' + k);
  for (const k of ['干支', '天干推导', '地支推导']) assert.ok(e['年柱'][k] !== undefined, '年柱缺 ' + k);
  for (const k of ['干支', '月支推导', '月干推导']) assert.ok(e['月柱'][k] !== undefined, '月柱缺 ' + k);
  for (const k of ['干支', '儒略日', '序号推导', '锚点']) assert.ok(e['日柱'][k] !== undefined, '日柱缺 ' + k);
  for (const k of ['干支', '时支推导', '时干推导']) assert.ok(e['时柱'][k] !== undefined, '时柱缺 ' + k);
  assert.equal(typeof e['日柱']['儒略日'], 'number', '儒略日应为整数');
  assert.ok(Number.isInteger(e['日柱']['儒略日']), '儒略日应为整数');
});

test('公历 / 农历文本格式正确（补零、闰月）', () => {
  const e = M.bazi.explain(1990, 8, 15, 14);
  assert.equal(e['公历']['文本'], '1990-08-15 14 时');
  assert.equal(e['农历']['文本'], '庚午年 六 月 二十五');
  assert.equal(e['农历']['干支'], '庚午');
  assert.equal(e['农历']['生肖'], '马');
  assert.equal(e['农历']['闰'], false);
  // 闰月写法：2023-03-22 = 闰二月初一
  const leap = M.bazi.explain(2023, 3, 22, 12);
  assert.equal(leap['农历']['闰'], true);
  assert.equal(leap['农历']['文本'], '癸卯年 闰二 月 一');
  // 补零：1 月 / 2 日
  const pad = M.bazi.explain(2000, 1, 2, 5);
  assert.equal(pad['公历']['文本'], '2000-01-02 5 时');
});

/* ============================================================
 * 三、日柱：测试内独立公式复核
 * ============================================================ */

test('日柱用测试内独立 jdn() 与标准式 (JDN + 49) mod 60 复核', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const want = standardDayPillar(y, m, d);
    assert.equal(e['日柱']['干支'], want,
      `${y}-${m}-${d}：explain=${e['日柱']['干支']} ≠ 标准式=${want}`);
    assert.equal(e['日柱']['儒略日'], jdn(y, m, d),
      `${y}-${m}-${d}：儒略日与独立 jdn() 不符`);
  }
});

test('日柱锚点：1949-10-01 = 甲子，(JDN + 49) mod 60 = 0', () => {
  const e = M.bazi.explain(1990, 8, 15, 14);
  assert.match(e['日柱']['锚点'], /^锚点：1949-10-01 = 甲子（\(JDN \d+ \+ 49\) mod 60 = 0）$/);
  assert.equal(jdn(1949, 10, 1), 2433191, '锚点儒略日应为 2433191');
  assert.equal((jdn(1949, 10, 1) + 49) % 60, 0, '锚点应落在 60 甲子第 1 位');
  assert.equal(standardDayPillar(1949, 10, 1), '甲子');
});

/* ============================================================
 * 四、月干 / 时干：口诀独立复核
 * ============================================================ */

test('月干按五虎遁口诀独立复核，且推导文本引用了对应那一句', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const yearGan = standardYearPillar(y)[0];
    const wantGan = standardMonthGan(yearGan, m);
    const wantZhi = standardMonthZhi(m);
    assert.equal(e['月柱']['干支'], wantGan + wantZhi,
      `${y}-${m}-${d}：月柱 ${e['月柱']['干支']} ≠ 五虎遁 ${wantGan}${wantZhi}`);
    const quote = wuhuQuote(yearGan);
    assert.ok(e['月柱']['月干推导'].includes('五虎遁「' + quote.句 + '」'),
      `${y} 年月干推导未引用口诀「${quote.句}」：${e['月柱']['月干推导']}`);
    assert.ok(e['月柱']['月干推导'].includes('取「' + wantGan + '」'),
      `月干推导未取到「${wantGan}」：${e['月柱']['月干推导']}`);
  }
});

test('月支推导写明「公历月固定建月、不按节气」', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const t = e['月柱']['月支推导'];
    assert.ok(t.includes('公历月 ' + m), '月支推导未引用公历月：' + t);
    assert.ok(t.includes('不按节气'), '月支推导未写明不按节气：' + t);
    assert.ok(t.includes('「' + standardMonthZhi(m) + '」'), '月支推导取错月支：' + t);
  }
});

test('时干按五鼠遁口诀独立复核，且推导文本引用了对应那一句', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const dayGan = standardDayPillar(y, m, d)[0];
    const wantGan = standardShiGan(dayGan, standardShichenIdx(h));
    const wantZhi = DZ[standardShichenIdx(h)];
    assert.equal(e['时柱']['干支'], wantGan + wantZhi,
      `${y}-${m}-${d} ${h} 时：时柱 ${e['时柱']['干支']} ≠ 五鼠遁 ${wantGan}${wantZhi}`);
    const quote = wushuQuote(dayGan);
    assert.ok(e['时柱']['时干推导'].includes('五鼠遁「' + quote.句 + '」'),
      `时干推导未引用口诀「${quote.句}」：${e['时柱']['时干推导']}`);
    assert.ok(e['时柱']['时干推导'].includes('取「' + wantGan + '」'),
      `时干推导未取到「${wantGan}」：${e['时柱']['时干推导']}`);
  }
});

test('时支推导列出该时对应的公历小时区间', () => {
  const e = M.bazi.explain(1990, 8, 15, 14);
  assert.equal(e['时柱']['时支推导'], '14 时 → 未时（13–15 时）');
  assert.equal(M.bazi.explain(1990, 8, 15, 0)['时柱']['时支推导'], '0 时 → 子时（23–1 时）');
  assert.equal(M.bazi.explain(1990, 8, 15, 23)['时柱']['时支推导'], '23 时 → 子时（23–1 时）');
  assert.equal(M.bazi.explain(1990, 8, 15, 13)['时柱']['时支推导'], '13 时 → 未时（13–15 时）');
});

/* ============================================================
 * 五、推导文本里的数字必须与实际值一致
 * ============================================================ */

test('日柱.序号推导里的 JDN 与余数 === explain().日柱.儒略日', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const mm = e['日柱']['序号推导'].match(/\((\d+) \+ 49\) mod 60 = (\d+) → 第 (\d+) 位「(.+?)」/);
    assert.ok(mm, '序号推导格式不符：' + e['日柱']['序号推导']);
    const jd = Number(mm[1]), rem = Number(mm[2]), pos = Number(mm[3]);
    assert.equal(jd, e['日柱']['儒略日'], `${y}-${m}-${d}：文本里的 JDN 与儒略日不符`);
    assert.equal(jd, jdn(y, m, d), `${y}-${m}-${d}：文本里的 JDN 与独立 jdn() 不符`);
    assert.equal(rem, (jd + 49) % 60, '文本里的余数算错');
    assert.equal(pos, rem + 1, '「第 N 位」应为余数 + 1');
    assert.equal(mm[4], TG[rem % 10] + DZ[rem % 12], '文本里的干支名与 60 甲子序不符');
    assert.equal(mm[4], e['日柱']['干支'], '文本里的干支名与日柱不符');
  }
});

test('年柱推导里的余数推出的干支 === explain().年柱.干支', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const g = e['年柱']['天干推导'].match(/\((\d+) [−-] 4\) mod 10 = (\d+) → 第 (\d+) 位「(.+?)」/);
    const z = e['年柱']['地支推导'].match(/\((\d+) [−-] 4\) mod 12 = (\d+) → 第 (\d+) 位「(.+?)」/);
    assert.ok(g && z, '年柱推导格式不符：' + e['年柱']['天干推导'] + ' / ' + e['年柱']['地支推导']);
    assert.equal(Number(g[1]), y, '年干推导引用的年份不对');
    assert.equal(Number(g[2]), ((y - 4) % 10 + 10) % 10, '年干余数算错');
    assert.equal(g[4], TG[Number(g[2])], '年干余数推出的干不对');
    assert.equal(g[4], e['年柱']['干支'][0], '年干推导与年柱不一致');
    assert.equal(Number(g[3]), Number(g[2]) + 1, '「第 N 位」应为余数 + 1');
    assert.equal(Number(z[1]), y, '年支推导引用的年份不对');
    assert.equal(Number(z[2]), ((y - 4) % 12 + 12) % 12, '年支余数算错');
    assert.equal(z[4], DZ[Number(z[2])], '年支余数推出的支不对');
    assert.equal(z[4], e['年柱']['干支'][1], '年支推导与年柱不一致');
    assert.equal(Number(z[3]), Number(z[2]) + 1, '「第 N 位」应为余数 + 1');
  }
});

test('月支推导里的月支序号推出的支 === explain().月柱.干支', () => {
  for (const [y, m, d, h] of SAMPLES) {
    const e = M.bazi.explain(y, m, d, h);
    const mm = e['月柱']['月支推导'].match(/公历月 (\d+) → 月支序号 \((\d+) \+ 1\) mod 12 = (\d+) → 第 (\d+) 位「(.+?)」/);
    assert.ok(mm, '月支推导格式不符：' + e['月柱']['月支推导']);
    assert.equal(Number(mm[1]), m, '月支推导引用的公历月不对');
    assert.equal(Number(mm[2]), m, '月支推导的算式里月份不对');
    assert.equal(Number(mm[3]), (m + 1) % 12, '月支序号算错');
    assert.equal(mm[5], DZ[Number(mm[3])], '月支序号推出的支不对');
    assert.equal(mm[5], e['月柱']['干支'][1], '月支推导与月柱不一致');
    assert.equal(Number(mm[4]), Number(mm[3]) + 1, '「第 N 位」应为余数 + 1');
  }
});

/* ============================================================
 * 六、口径三条齐全
 * ============================================================ */

test('口径恰好 3 条，如实写明早晚子时 / 节气 / 真太阳时', () => {
  for (const [y, m, d, h] of REQUIRED) {
    const e = M.bazi.explain(y, m, d, h);
    assert.ok(e, '表内日期 ' + [y, m, d, h] + ' 不该返回 null');
    assert.ok(Array.isArray(e['口径']), '口径应为数组');
    assert.equal(e['口径'].length, 3, '口径应恰好 3 条');
    for (const s of e['口径']) assert.equal(typeof s, 'string', '口径每条应为字符串');
    const all = e['口径'].join(' | ');
    assert.ok(all.includes('节气'), '口径未提「节气」：' + all);
    assert.ok(all.includes('真太阳时'), '口径未提「真太阳时」：' + all);
    assert.ok(all.includes('子时'), '口径未提「子时」：' + all);
  }
});

/* ============================================================
 * 七、非法输入不抛异常
 * ============================================================ */

test('非法输入不抛异常，返回 null 或带说明的结构', () => {
  const bads = [
    [NaN, 13, 45, 99], [undefined, 1, 1, 0], [null, 1, 1, 0],
    [2023, 13, 1, 0], [2023, 0, 1, 0], [2023, 2, 30, 12], [2023, 1, 1, 99],
    [2023, 1, 1, -1], [2023, 1, 1, 12.5], ['1990', 8, 15, 14], [2023, 1, 0, 12],
    [1e9, 1, 1, 0],
  ];
  for (const args of bads) {
    let got = undefined, threw = null;
    try { got = M.bazi.explain(...args); } catch (err) { threw = err; }
    assert.equal(threw, null, 'explain(' + JSON.stringify(args) + ') 抛异常：' + threw);
    const okNull = got === null;
    const okStruct = got && typeof got === 'object' && Array.isArray(got['口径']);
    assert.ok(okNull || okStruct,
      'explain(' + JSON.stringify(args) + ') 应返回 null 或带说明的结构，实得 ' + JSON.stringify(got));
  }
});

/* ============================================================
 * 八、农历表覆盖范围外：必须返回 null，不予编造
 * ============================================================ */

test('农历表覆盖范围外的日期返回 null（表头前不造负日、表尾后不造假农历）', () => {
  for (const args of OUT_OF_RANGE) {
    let got = undefined, threw = null;
    try { got = M.bazi.explain(...args); } catch (err) { threw = err; }
    assert.equal(threw, null, 'explain(' + JSON.stringify(args) + ') 抛异常：' + threw);
    assert.equal(got, null, 'explain(' + JSON.stringify(args) + ') 应返回 null');
  }
});

test('农历表边界（首日 / 末日）不得被守卫误伤', () => {
  assert.ok(M.bazi.explain(1900, 1, 31, 0), '表内首日 1900-01-31 不该被拒');
  assert.ok(M.bazi.explain(2101, 1, 28, 12), '表内末日 2101-01-28 不该被拒');
  const r = M.lunar.范围;
  assert.equal(r.起始公历, '1900-01-31');
  assert.equal(r.结束公历, '2101-01-28');
});
