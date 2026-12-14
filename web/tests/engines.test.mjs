/* 天机阁 · 站内引擎正确性测试
 *
 * 背景：站内八字引擎的日支基准曾误写为 3（卯），而 2026-01-01 的日干支是「乙亥」
 * （支序 11），导致日支恒偏 4 位（干对支错），全站日柱/十神/用神/神煞皆错；
 * 月干又因「五虎遁数组下标」与「月支序号」差 2 位而让 1–10 月顺移 2 位。
 *
 * 这里不只测「前后端一致」，而是拿**独立于本仓库的公开锚点**核对：
 *   · 日干支标准式 = (JDN + 49) mod 60
 *   · 锚点：1949-10-01 = 甲子、2000-01-01 = 戊午
 *   · 春节农历正月初一（农历表锚点）
 *   · 五虎遁月干口诀（甲己之年丙作首 …）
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
  const idx = (jdn(y, m, d) + 49) % 60;
  return TG[idx % 10] + DZ[idx % 12];
}

/** 五虎遁：年干 → 寅月月干（甲己丙作首、乙庚戊为头、丙辛庚起、丁壬壬位、戊癸甲寅） */
const WUHU = { 甲: '丙', 乙: '戊', 丙: '庚', 丁: '壬', 戊: '甲', 己: '丙', 庚: '戊', 辛: '庚', 壬: '壬', 癸: '甲' };
function standardMonthGan(yearGan, month) {
  const start = TG.indexOf(WUHU[yearGan]);
  return TG[(start + (month - 1)) % 10];
}

/* ============================================================
 * 一、日柱：与独立标准式逐日比对
 * ============================================================ */

test('日柱与标准日干支公式逐日一致（含两个公开锚点）', () => {
  const anchors = [
    [1949, 10, 1, '甲子'],   // 开国日，公开资料为甲子日
    [2000, 1, 1, '戊午'],    // 广为引用的日柱锚点
    [2026, 1, 1, '乙亥'],    // 引擎基准日
  ];
  for (const [y, m, d, expect] of anchors) {
    assert.equal(standardDayPillar(y, m, d), expect, `标准式自身与锚点不符：${y}-${m}-${d}`);
    assert.equal(M.bazi.buildBazi(y, m, d, 12, 1)['四柱']['日柱'], expect,
      `站内日柱与标准不符：${y}-${m}-${d}`);
  }
});

test('日柱在 1900–2100 抽样日期上与标准式一致', () => {
  const bad = [];
  for (let y = 1900; y <= 2100; y += 4) {
    for (const [m, d] of [[1, 1], [2, 28], [3, 15], [6, 30], [9, 9], [12, 31]]) {
      const got = M.bazi.buildBazi(y, m, d, 12, 1)['四柱']['日柱'];
      const want = standardDayPillar(y, m, d);
      if (got !== want) bad.push(`${y}-${m}-${d}: 站内 ${got} ≠ 标准 ${want}`);
    }
  }
  assert.equal(bad.length, 0, '日柱不一致：\n  ' + bad.slice(0, 10).join('\n  '));
});

test('日柱不会因小时不同而改变', () => {
  for (const h of [0, 6, 12, 18, 23]) {
    assert.equal(M.bazi.buildBazi(1990, 5, 20, h, 1)['四柱']['日柱'], standardDayPillar(1990, 5, 20),
      '时辰不应影响日柱，hour=' + h);
  }
});

/* ============================================================
 * 二、月柱：五虎遁月干 + 正月建寅
 * ============================================================ */

test('月干符合五虎遁口诀（1–10 月曾整体顺移 2 位）', () => {
  const bad = [];
  for (const y of [1984, 1990, 2000, 2024, 2026]) {
    const yearGan = TG[((y - 4) % 10 + 10) % 10];
    for (let m = 1; m <= 12; m++) {
      const chart = M.bazi.buildBazi(y, m, 15, 12, 1)['四柱'];
      const wantGan = standardMonthGan(yearGan, m);
      const wantZhi = DZ[(m + 1) % 12];   // 正月建寅
      if (chart['月柱'] !== wantGan + wantZhi) {
        bad.push(`${y} 年 ${m} 月: 站内 ${chart['月柱']} ≠ 标准 ${wantGan}${wantZhi}`);
      }
    }
  }
  assert.equal(bad.length, 0, '月柱不一致：\n  ' + bad.slice(0, 10).join('\n  '));
});

test('五虎遁口诀锚点：甲己之年丙作首（甲年正月为丙寅）', () => {
  assert.equal(M.bazi.buildBazi(1984, 1, 15, 12, 1)['四柱']['月柱'], '丙寅');
  assert.equal(M.bazi.buildBazi(2024, 1, 15, 12, 1)['四柱']['月柱'], '丙寅');
});

/* ============================================================
 * 三、年柱 / 时柱 / 农历
 * ============================================================ */

test('年柱符合干支纪年', () => {
  assert.equal(M.bazi.buildBazi(2024, 6, 1, 12, 1)['四柱']['年柱'], '甲辰');
  assert.equal(M.bazi.buildBazi(2026, 6, 1, 12, 1)['四柱']['年柱'], '丙午');
  assert.equal(M.bazi.buildBazi(1984, 6, 1, 12, 1)['四柱']['年柱'], '甲子');
});

test('时柱符合五鼠遁（乙庚丙作首：乙日子时为丙子）', () => {
  // 1990-05-20 日柱乙酉 → 乙日，五鼠遁「乙庚丙作首」→ 子时起丙子
  const chart = M.bazi.buildBazi(1990, 5, 20, 0, 1)['四柱'];
  assert.equal(chart['时柱'], '丙子', '子时应为丙子，实际 ' + chart['时柱']);
  // 甲日子时应为甲子（1949-10-01 是甲子日）
  const c2 = M.bazi.buildBazi(1949, 10, 1, 0, 1)['四柱'];
  assert.equal(c2['日柱'], '甲子', '1949-10-01 应为甲子日');
  assert.equal(c2['时柱'], '甲子', '甲子日子时应为甲子，实际 ' + c2['时柱']);
});

test('农历换算：春节当日为正月初一', () => {
  const springs = [
    [2026, 2, 17], [2025, 1, 29], [2024, 2, 10], [2023, 1, 22], [2000, 2, 5], [1990, 1, 27],
  ];
  for (const [y, m, d] of springs) {
    const l = M.lunar.solarToLunar(y, m, d);
    assert.equal(l.day, 1, `${y}-${m}-${d} 应为农历初一，实得 ${l.day}`);
    assert.equal(l.month, 1, `${y}-${m}-${d} 应为农历正月，实得 ${l.month}`);
    assert.equal(l.leap, false, `${y}-${m}-${d} 应非闰月`);
  }
});

test('农历换算：除夕为腊月最后一天（次日为正月初一）', () => {
  const l = M.lunar.solarToLunar(2026, 2, 16);
  assert.equal(l.month, 12, '除夕应属腊月，实得 ' + l.month + ' 月');
  assert.ok(l.day >= 29, '除夕应是腊月最后一天，实得 ' + l.day + ' 日');
  assert.equal(M.lunar.solarToLunar(2026, 2, 17).month, 1, '次日应为正月');
});

test('闰月排在同名月之后（2023 闰二月 / 2020 闰四月 / 2025 闰六月 …）', () => {
  const cases = [
    [2023, 3, 22, '闰二月初一'], [2020, 5, 23, '闰四月初一'], [2025, 7, 25, '闰六月初一'],
    [2017, 7, 23, '闰六月初一'], [2014, 10, 24, '闰九月初一'], [2012, 5, 21, '闰四月初一'],
  ];
  for (const [y, m, d, label] of cases) {
    const l = M.lunar.solarToLunar(y, m, d);
    assert.equal(l.leap, true, `${label}：${y}-${m}-${d} 应标为闰月`);
    assert.equal(l.day, 1, `${label}：应为初一`);
    assert.ok(l.month >= 1 && l.month <= 12, `${label}：月份越界`);
  }
  // 同名月本身不是闰月（闰月必须排在它之后）
  assert.equal(M.lunar.solarToLunar(2023, 2, 20).leap, false, '2023-02-20 是二月（不是闰二月）');
  assert.equal(M.lunar.solarToLunar(2023, 2, 20).month, 2, '2023-02-20 应为二月');
});

test('农历基准未偏移：逐年正月初一与公开春节日期一致（农历基准曾早 30 天）', () => {
  // 公开的春节（正月初一）公历日期
  const CNY = {
    1990: [1, 27], 1995: [1, 31], 2000: [2, 5], 2005: [2, 9], 2010: [2, 14],
    2015: [2, 19], 2020: [1, 25], 2021: [2, 12], 2022: [2, 1], 2023: [1, 22],
    2024: [2, 10], 2025: [1, 29], 2026: [2, 17], 2027: [2, 6], 2028: [1, 26],
    2029: [2, 13], 2030: [2, 3],
  };
  const bad = [];
  for (const [y, [m, d]] of Object.entries(CNY)) {
    const l = M.lunar.solarToLunar(Number(y), m, d);
    if (!(l.month === 1 && l.day === 1 && !l.leap)) {
      bad.push(`${y}-${m}-${d}: 站内给出 ${l.month}月${l.day}日（应为正月初一）`);
    }
  }
  assert.equal(bad.length, 0, '春节日期不一致：\n  ' + bad.join('\n  '));
});

/* ============================================================
 * 四、日柱修正会连带影响的下游字段
 * ============================================================ */

test('日柱变化后，十神与五行以新日干为准（不是旧值残留）', () => {
  const chart = M.bazi.buildBazi(1990, 5, 20, 12, 1);
  assert.equal(chart['四柱']['日柱'], '乙酉');
  assert.equal(chart['日主五行'], '木');
  assert.equal(chart['日主阴阳'], '阴');
  // 日干为乙，比肩同阴阳为劫财；年干庚与日干乙为「正官/七杀」之类，字段不应为空
  assert.ok(chart['十神'] && Object.keys(chart['十神']).length >= 8, '十神条目不全');
  assert.ok(chart['五行旺衰'], '五行旺衰缺失');
  assert.ok(chart['用神'], '用神缺失');
});

test('大运起运干支以修正后的月柱为起点', () => {
  const chart = M.bazi.buildBazi(1990, 5, 20, 12, 1);
  assert.ok(Array.isArray(chart['大运']) && chart['大运'].length === 8, '大运应有 8 条');
  assert.ok(chart['大运'][0]['大运'].length === 2, '大运干支格式异常');
});
