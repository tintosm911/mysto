/* ==========================================================================
 * 天机阁 · 玄学引擎包
 * 来源：tintosm911/bking (src/lib/{lunar,bazi_engine,zwei_engine,qimen_engine}.ts)
 * 改造：去除 TypeScript 类型 → 浏览器可用的纯 JS IIFE
 * API：window.TJMystic = { lunar, bazi, zwei, qimen }
 * ========================================================================== */
(function (global) {
  'use strict';

  // ============== lunar.ts · 公历转农历 ==============
  const LUNAR_INFO = [
    0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2,
    0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977,
    0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970,
    0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950,
    0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557,
    0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5b0, 0x14573, 0x052b0, 0x0a9a8, 0x0e950, 0x06aa0,
    0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0,
    0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b5a0, 0x195a6,
    0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570,
    0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0,
    0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5,
    0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930,
    0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530,
    0x05aa0, 0x076a3, 0x096d0, 0x04afb, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45,
    0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0,
    0x14b63, 0x09370, 0x049f8, 0x04970, 0x064b0, 0x168a6, 0x0ea50, 0x06b20, 0x1a6c4, 0x0aae0,
    0x092e0, 0x0d2e3, 0x0c960, 0x0d557, 0x0d4a0, 0x0da50, 0x05d55, 0x056a0, 0x0a6d0, 0x055d4,
    0x052d0, 0x0a9b8, 0x0a950, 0x0b4a0, 0x0b6a6, 0x0ad50, 0x055a0, 0x0aba4, 0x0a5b0, 0x052b0,
    0x0b273, 0x06930, 0x07337, 0x06aa0, 0x0ad50, 0x14b55, 0x04b60, 0x0a570, 0x054e4, 0x0d160,
    0x0e968, 0x0d520, 0x0daa0, 0x16aa6, 0x056d0, 0x04ae0, 0x0a9d4, 0x0a2d0, 0x0d150, 0x0f252,
    0x0d520
  ];
  // 农历基准日：1900-01-31 = 庚子年正月初一（JDN 2415051，标准 calendar.js 约定）。
  // 原先误用 2415021（1900-01-01），导致全站农历（含紫微命宫/身宫）整体早 30 天。
  const BASE_JD = 2415051;
  const DIZHI_ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
  const TIANGAN_L = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const DIZHI_L = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

  function jdFromGregorian(year, month, day) {
    const a = Math.floor((14 - month) / 12);
    const y = year + 4800 - a;
    const m = month + 12 * a - 3;
    return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  }
  function lunarMonthDays(year, month) {
    const info = LUNAR_INFO[year - 1900];
    return ((info >> (16 - month)) & 1) ? 30 : 29;
  }
  function leapMonth(year) {
    return LUNAR_INFO[year - 1900] & 0xf;
  }
  function lunarYearDays(year) {
    let sum = 348;
    const info = LUNAR_INFO[year - 1900];
    if (leapMonth(year)) sum += leapDays(year);
    for (let i = 0x8000; i > 0x8; i >>= 1) sum += (info & i) ? 1 : 0;
    return sum;
  }
  function leapDays(year) {
    if (leapMonth(year) === 0) return 0;
    return (LUNAR_INFO[year - 1900] & 0x10000) ? 30 : 29;
  }
  function ganZhiOf(year) {
    const tg = TIANGAN_L[((year - 4) % 10 + 10) % 10];
    const dz = DIZHI_L[((year - 4) % 12 + 12) % 12];
    return tg + dz;
  }
  function jdToGregorian(jd) {
    const a = jd + 32044;
    const b = Math.floor((4 * a + 3) / 146097);
    const c = a - Math.floor((146097 * b) / 4);
    const d = Math.floor((4 * c + 3) / 1461);
    const e = c - Math.floor((1461 * d) / 4);
    const m = Math.floor((5 * e + 2) / 153);
    return {
      year: 100 * b + d - 4800 + Math.floor(m / 10),
      month: m + 3 - 12 * Math.floor(m / 10),
      day: e - Math.floor((153 * m + 2) / 5) + 1
    };
  }
  /** 站内农历表覆盖的最后一天（公历 JDN）：累加 1900–2100 各农历年的天数 */
  const LUNAR_TABLE_END_JD = (function () {
    let sum = 0;
    for (let y = 1900; y <= 1900 + LUNAR_INFO.length - 1; y++) sum += lunarYearDays(y);
    return BASE_JD + sum - 1;
  })();
  const LUNAR_RANGE = (function () {
    const s = jdToGregorian(BASE_JD);
    const e = jdToGregorian(LUNAR_TABLE_END_JD);
    const p = (v) => String(v).padStart(2, '0');
    return {
      起始公历: `${s.year}-${p(s.month)}-${p(s.day)}`,
      结束公历: `${e.year}-${p(e.month)}-${p(e.day)}`,
      起始JDN: BASE_JD,
      结束JDN: LUNAR_TABLE_END_JD
    };
  })();
  function solarToLunar(year, month, day) {
    const jd = jdFromGregorian(year, month, day);
    // 超出站内农历表覆盖范围时返回 null，不予编造：
    //   · 表头之前（如 1900-01-01）→ offset 为负，会算出「初一 −29 日」这种负日；
    //   · 表尾之后（如 2101-01-29 起）→ LUNAR_INFO 已无该年数据，会按「348 天年 +
    //     每月 29 天」凭空造出一套**不存在的农历**（实测 2101-02-01 被算成 2101 正月初四）。
    // 两者都会污染紫微命宫 / 称骨骨重 / 万年历，必须明说「不在覆盖范围」而不是硬算。
    if (jd < BASE_JD || jd > LUNAR_TABLE_END_JD) return null;
    let offset = jd - BASE_JD;
    let lYear = 1900;
    while (offset >= lunarYearDays(lYear)) { offset -= lunarYearDays(lYear); lYear++; }
    const leap = leapMonth(lYear);
    // 展开本农历年的月份序列：正月…十二月，同名月之后紧跟闰月
    // （例：2023 年为 正月、二月、闰二月、三月…；闰月必须排在同名月之后）
    const months = [];
    for (let m = 1; m <= 12; m++) {
      months.push({ m: m, isLeap: false, days: lunarMonthDays(lYear, m) });
      if (leap !== 0 && m === leap) {
        months.push({ m: m, isLeap: true, days: leapDays(lYear) });
      }
    }
    let lMonth = 1;
    let isLeap = false;
    for (let i = 0; i < months.length; i++) {
      if (offset < months[i].days) {
        lMonth = months[i].m;
        isLeap = months[i].isLeap;
        break;
      }
      offset -= months[i].days;
    }
    const lDay = offset + 1;
    const ganzhi = ganZhiOf(lYear);
    const zodiac = DIZHI_ZODIAC[((lYear - 4) % 12 + 12) % 12];
    return { year: lYear, month: lMonth, leap: isLeap, day: lDay, ganzhi, zodiac };
  }
  const lunar = { solarToLunar, 范围: LUNAR_RANGE };

  // ============== bazi_engine.ts · 八字排盘 ==============
  const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const TG_IDX = {}; TIANGAN.forEach((g, i) => { TG_IDX[g] = i; });
  const DZ_IDX = {}; DIZHI.forEach((z, i) => { DZ_IDX[z] = i; });
  const YIN_YANG = {
    '甲':'阳','乙':'阴','丙':'阳','丁':'阴','戊':'阳','己':'阴','庚':'阳','辛':'阴','壬':'阳','癸':'阴'
  };
  const WUHU = { '甲':'丙','乙':'戊','丙':'庚','丁':'壬','戊':'甲','己':'丙','庚':'戊','辛':'庚','壬':'壬','癸':'甲' };
  const WUSHU = { '甲':'甲','乙':'丙','丙':'戊','丁':'庚','戊':'壬','己':'甲','庚':'丙','辛':'戊','壬':'庚','癸':'壬' };
  const SHI_SHEN = {
    '比肩阳':'比肩','比肩阴':'劫财','劫财阳':'劫财','劫财阴':'比肩',
    '食神阳':'食神','食神阴':'伤官','伤官阳':'伤官','伤官阴':'食神',
    '正财阳':'正财','正财阴':'偏财','偏财阳':'偏财','偏财阴':'正财',
    '正官阳':'正官','正官阴':'七杀','七杀阳':'七杀','七杀阴':'正官',
    '正印阳':'正印','正印阴':'偏印','偏印阳':'偏印','偏印阴':'正印'
  };
  const WUXING = {
    '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水'
  };
  const WUXING_SHENG = { '木':'火','火':'土','土':'金','金':'水','水':'木' };
  const WUXING_KE = { '木':'土','土':'水','水':'火','火':'金','金':'木' };
  const DIZHI_CANG = {
    '子':['癸'],'丑':['己','癸','辛'],'寅':['甲','丙','戊'],'卯':['乙'],
    '辰':['戊','乙','癸'],'巳':['丙','庚','戊'],'午':['丁','己'],'未':['己','丁','乙'],
    '申':['庚','壬','戊'],'酉':['辛'],'戌':['戊','辛','丁'],'亥':['壬','甲']
  };

  function getGanzhiForDate(year, month, day) {
    const base = new Date(2026, 0, 1);
    const target = new Date(year, month - 1, day);
    const delta = Math.round((target.getTime() - base.getTime()) / 86400000);
    const tgIdx = ((1 + delta) % 10 + 10) % 10;
    // 日支基准：2026-01-01 的日干支为「乙亥」，即干序 1 / 支序 11。
    // 标准日干支 = (JDN + 49) mod 60（锚点：1949-10-01 甲子、2000-01-01 戊午）。
    // 原先误写 3（卯），导致日支恒偏 4 位（干正确、支错），全站日柱/十神/用神皆错。
    const dzIdx = ((11 + delta) % 12 + 12) % 12;
    return [TIANGAN[tgIdx], DIZHI[dzIdx], tgIdx, dzIdx];
  }
  function getMonthGan(tgYear) {
    const first = WUHU[tgYear];
    const firstIdx = TG_IDX[first];
    return Array.from({ length: 12 }, (_, i) => (firstIdx + i) % 10);
  }
  function getShiGan(dayTg, shichenIdx) {
    const first = WUSHU[dayTg];
    const firstIdx = TG_IDX[first];
    return TIANGAN[(firstIdx + shichenIdx) % 10];
  }
  function getShichen(hour) {
    if (hour >= 23 || hour < 1) return 0;
    if (hour >= 1 && hour < 3) return 1;
    if (hour >= 3 && hour < 5) return 2;
    if (hour >= 5 && hour < 7) return 3;
    if (hour >= 7 && hour < 9) return 4;
    if (hour >= 9 && hour < 11) return 5;
    if (hour >= 11 && hour < 13) return 6;
    if (hour >= 13 && hour < 15) return 7;
    if (hour >= 15 && hour < 17) return 8;
    if (hour >= 17 && hour < 19) return 9;
    if (hour >= 19 && hour < 21) return 10;
    return 11;
  }
  function getShiShen(dayTg, otherTg) {
    const dayWx = WUXING[dayTg];
    const otherWx = WUXING[otherTg];
    const dayYy = YIN_YANG[dayTg];
    const otherYy = YIN_YANG[otherTg];
    let relation;
    if (dayWx === otherWx) relation = '比肩';
    else if (WUXING_SHENG[dayWx] === otherWx) relation = '食神';
    else if (WUXING_SHENG[otherWx] === dayWx) relation = '正印';
    else if (WUXING_KE[dayWx] === otherWx) relation = '正财';
    else if (WUXING_KE[otherWx] === dayWx) relation = '正官';
    else relation = '比肩';
    return SHI_SHEN[`${relation}${otherYy}`] || relation;
  }
  function buildBazi(year, month, day, hour, gender) {
    if (gender === undefined) gender = 1;
    const yearTg = TIANGAN[((year - 4) % 10 + 10) % 10];
    const yearDz = DIZHI[((year - 4) % 12 + 12) % 12];
    const [dayTg, dayDz] = getGanzhiForDate(year, month, day);
    const monthGanList = getMonthGan(yearTg);
    const monthDzIdx = (month + 1) % 12;
    const monthlyGans = monthGanList.map(idx => TIANGAN[idx]);
    // monthGanList 下标 0 对应「寅月」（五虎遁起于寅），而 monthDzIdx 是地支序号（寅=2），
    // 两者差 2 位。原先直接取 monthlyGans[monthDzIdx] 会让 1–10 月的月干顺移 2 位
    // （例：甲年正月应得「丙寅」，误算成「戊寅」）。
    const monthTg = monthlyGans[(monthDzIdx + 10) % 12];
    const monthDz = DIZHI[monthDzIdx % 12];
    const shichenIdx = getShichen(hour);
    const shiTg = getShiGan(dayTg, shichenIdx);
    const shiDz = DIZHI[shichenIdx];

    const bazi = {
      '年柱': yearTg + yearDz,
      '月柱': monthTg + monthDz,
      '日柱': dayTg + dayDz,
      '时柱': shiTg + shiDz
    };
    const baziRaw = { '年':[yearTg,yearDz], '月':[monthTg,monthDz], '日':[dayTg,dayDz], '时':[shiTg,shiDz] };

    const shiShenResults = {};
    for (const [pos, [tg, dz]] of Object.entries(baziRaw)) {
      const tgSs = getShiShen(dayTg, tg);
      shiShenResults[`${pos}干`] = [tg, tgSs];
      const cangs = DIZHI_CANG[dz] || [];
      const cangInfo = cangs.map(c => `${c}${getShiShen(dayTg, c)}`);
      shiShenResults[`${pos}支`] = [dz, cangInfo];
    }

    const allGan = [yearTg, monthTg, dayTg, shiTg];
    const allZhiCang = [];
    for (const dz of [yearDz, monthDz, dayDz, shiDz]) {
      allZhiCang.push(...(DIZHI_CANG[dz] || []));
    }
    const wxCount = { '木':0,'火':0,'土':0,'金':0,'水':0 };
    for (const g of allGan) wxCount[WUXING[g]] += 1;
    for (const g of allZhiCang) wxCount[WUXING[g]] += 0.5;

    const dayWx = WUXING[dayTg];
    const sortedWx = Object.entries(wxCount).sort((a, b) => b[1] - a[1]);
    let rizhuCount = wxCount[dayWx] || 0;
    rizhuCount += 0.5 * allZhiCang.filter(g => WUXING[g] === dayWx).length;
    const isStrong = rizhuCount >= 3.5;

    let yongshen, xishen, jishen;
    if (isStrong) {
      yongshen = WUXING_KE[dayWx];
      xishen = WUXING_SHENG[dayWx];
      jishen = dayWx;
    } else {
      yongshen = WUXING_SHENG[dayWx];
      xishen = dayWx;
      jishen = WUXING_KE[dayWx];
    }

    const yearYinyang = YIN_YANG[yearTg];
    const isYang = yearYinyang === '阳';
    const isMan = gender === 1;
    const forward = (isYang && isMan) || (!isYang && !isMan);
    const startAge = 3;
    const dayun = [];
    for (let i = 0; i < 8; i++) {
      let yunTgIdx, yunDzIdx;
      if (forward) {
        yunTgIdx = (TG_IDX[monthTg] + i + 1) % 10;
        yunDzIdx = (DZ_IDX[monthDz] + i + 1) % 12;
      } else {
        yunTgIdx = ((TG_IDX[monthTg] - i - 1) % 10 + 10) % 10;
        yunDzIdx = ((DZ_IDX[monthDz] - i - 1) % 12 + 12) % 12;
      }
      const yunStart = startAge + i * 10;
      const yunEnd = yunStart + 9;
      dayun.push({ '大运': `${TIANGAN[yunTgIdx]}${DIZHI[yunDzIdx]}`, '年龄': `${yunStart}-${yunEnd}岁` });
    }

    const cy = new Date().getFullYear();
    const liunianTg = TIANGAN[((cy - 4) % 10 + 10) % 10];
    const liunianDz = DIZHI[((cy - 4) % 12 + 12) % 12];
    const liunian = liunianTg + liunianDz;

    let caiCount = 0;
    for (const [, [tg]] of Object.entries(baziRaw)) {
      if (['正财','偏财'].includes(getShiShen(dayTg, tg))) caiCount += 1;
    }
    caiCount += allZhiCang.filter(g => ['正财','偏财'].includes(getShiShen(dayTg, g))).length * 0.3;
    const hasCai = caiCount >= 1.5;
    let guanshaCount = 0;
    for (const [, [tg]] of Object.entries(baziRaw)) {
      if (['正官','七杀'].includes(getShiShen(dayTg, tg))) guanshaCount += 1;
    }
    const hasGuansha = guanshaCount >= 1;
    let shishangCount = 0;
    for (const [, [tg]] of Object.entries(baziRaw)) {
      if (['食神','伤官'].includes(getShiShen(dayTg, tg))) shishangCount += 1;
    }
    const hasShishang = shishangCount >= 1;

    let minggeLevel = '中等';
    if (hasCai && hasGuansha) minggeLevel = '上等（财官双美）';
    if (hasCai && hasShishang) minggeLevel = '上等（伤官生财）';
    if (!hasCai && !hasGuansha) minggeLevel = '下等（财官缺位）';

    return {
      四柱: bazi,
      日主: `${dayTg} ${dayDz}`,
      日主五行: dayWx,
      日主阴阳: YIN_YANG[dayTg],
      十神: shiShenResults,
      五行旺衰: Object.fromEntries(sortedWx),
      日主力量: isStrong ? '偏强' : '偏弱',
      用神: yongshen,
      喜神: xishen,
      忌神: jishen,
      是否身强: isStrong,
      大运: dayun,
      流年: liunian,
      交易解读: {
        命格: minggeLevel,
        财星: `${hasCai ? '旺' : '弱'} (${caiCount.toFixed(1)})`,
        官杀: `${hasGuansha ? '旺' : '弱'} (${guanshaCount.toFixed(0)})`,
        食伤: `${hasShishang ? '旺' : '弱'} (${shishangCount.toFixed(0)})`
      }
    };
  }
  // ============== 八字推导说明（可验证计算依据） ==============
  // 本段只把站内既有算法「摊开给人看」，不重新实现任何推算：
  //   · 四柱干支一律取自 buildBazi()（同一份算法，逐字一致）；
  //   · 中间量一律调用既有内部函数（getGanzhiForDate / getMonthGan / getShiGan / getShichen / jdFromGregorian）；
  //   · 文本里出现的每个数字都是当场算出来的，不写死期望值。
  // 五虎遁口诀（按「寅月起干」分组，起干取自上方 WUHU 同一张表）
  const WUHU_JUE = { '丙':'甲己丙作首', '戊':'乙庚戊为头', '庚':'丙辛庚起', '壬':'丁壬壬位', '甲':'戊癸甲寅' };
  // 五鼠遁口诀（按「子时起干」分组，起干取自上方 WUSHU 同一张表）
  const WUSHU_JUE = { '甲':'甲己还加甲', '丙':'乙庚丙作首', '戊':'丙辛戊子起', '庚':'丁壬庚子居', '壬':'戊癸壬子途' };
  // 十二时辰对应的公历小时区间（与 getShichen 的分界一一对应）
  const SHICHEN_HOURS = ['23–1','1–3','3–5','5–7','7–9','9–11','11–13','13–15','15–17','17–19','19–21','21–23'];
  const CN_DIGITS = ['零','一','二','三','四','五','六','七','八','九'];
  const DAY_ANCHOR = { year: 1949, month: 10, day: 1 };   // 公开锚点：1949-10-01 = 甲子

  function cnNumber(n) {
    if (!Number.isInteger(n) || n < 1 || n > 99) return String(n);
    if (n < 10) return CN_DIGITS[n];
    if (n === 10) return '十';
    if (n < 20) return '十' + CN_DIGITS[n - 10];
    const tens = Math.floor(n / 10), rest = n % 10;
    return (tens === 3 ? '三十' : CN_DIGITS[tens] + '十') + (rest ? CN_DIGITS[rest] : '');
  }
  function pad2(n) { return String(n).padStart(2, '0'); }

  function explainBazi(year, month, day, hour) {
    // 输入校验：非法输入返回 null，绝不抛异常（前端会直接调用）
    if (![year, month, day, hour].every(v => Number.isInteger(v))) return null;
    if (year < 1000 || year > 9999) return null;
    if (month < 1 || month > 12) return null;
    if (day < 1 || day > 31) return null;
    if (hour < 0 || hour > 23) return null;
    if (day > new Date(year, month, 0).getDate()) return null;   // 例如 2 月 30 日会被 Date 自动进位

    const bz = buildBazi(year, month, day, hour, 1)['四柱'];

    /* ---- 年柱：干支纪年 (year − 4) ---- */
    const yearGanIdx = ((year - 4) % 10 + 10) % 10;
    const yearZhiIdx = ((year - 4) % 12 + 12) % 12;
    const yearGan = TIANGAN[yearGanIdx];
    const yearZhi = DIZHI[yearZhiIdx];

    /* ---- 月柱：公历月固定建月（不按节气）+ 五虎遁 ---- */
    const monthZhiIdx = (month + 1) % 12;                 // 正月建寅
    const monthZhi = DIZHI[monthZhiIdx];
    const monthlyGans = getMonthGan(yearGan).map(i => TIANGAN[i]);   // 引擎原函数：寅月起 12 个月的月干
    const yinOrder = (monthZhiIdx + 10) % 12;            // 与 buildBazi 同式：月支序号 → 寅月起第几个月
    const monthGan = monthlyGans[yinOrder];
    const yinBranches = Array.from({ length: yinOrder + 1 }, (_, i) => DIZHI[(2 + i) % 12]);
    const yinGans = monthlyGans.slice(0, yinOrder + 1);

    /* ---- 日柱：儒略日 + 60 甲子 ---- */
    const [dayTg] = getGanzhiForDate(year, month, day);  // 引擎原函数
    const jdn = jdFromGregorian(year, month, day);
    const dayIdx = ((jdn + 49) % 60 + 60) % 60;
    const dayGanzhi = TIANGAN[dayIdx % 10] + DIZHI[dayIdx % 12];
    const anchorJdn = jdFromGregorian(DAY_ANCHOR.year, DAY_ANCHOR.month, DAY_ANCHOR.day);
    const anchorIdx = ((anchorJdn + 49) % 60 + 60) % 60;
    const anchorGanzhi = TIANGAN[anchorIdx % 10] + DIZHI[anchorIdx % 12];

    /* ---- 时柱：时辰 + 五鼠遁 ---- */
    const shichenIdx = getShichen(hour);                  // 引擎原函数
    const shiZhi = DIZHI[shichenIdx];
    const shiStartGan = WUSHU[dayTg];
    const shiGan = getShiGan(dayTg, shichenIdx);          // 引擎原函数
    const shiBranches = Array.from({ length: shichenIdx + 1 }, (_, i) => DIZHI[i]);
    const shiGans = Array.from({ length: shichenIdx + 1 }, (_, i) => TIANGAN[(TG_IDX[shiStartGan] + i) % 10]);

    /* ---- 农历（引擎原函数） ---- */
    const lunar = solarToLunar(year, month, day);
    // 农历表外：引擎返回 null → 无据可依，不予编造（与 solarToLunar 的守卫一致）
    if (!lunar) return null;
    const lunarInRange = lunar.year >= 1900 && lunar.year <= 2100
      && lunar.month >= 1 && lunar.month <= 12
      && lunar.day >= 1 && lunar.day <= 30;
    const lunarText = lunarInRange
      ? `${lunar.ganzhi}年 ${lunar.leap ? '闰' : ''}${cnNumber(lunar.month)} 月 ${cnNumber(lunar.day)}`
      : `${lunar.ganzhi}年 ${lunar.leap ? '闰' : ''}${lunar.month} 月 ${lunar.day}（超出站内农历表范围：表基准 1900-01-31）`;

    return {
      公历: {
        年: year, 月: month, 日: day, 时: hour,
        文本: `${year}-${pad2(month)}-${pad2(day)} ${hour} 时`
      },
      农历: {
        年: lunar.year, 月: lunar.month, 日: lunar.day, 闰: lunar.leap,
        干支: lunar.ganzhi, 生肖: lunar.zodiac, 文本: lunarText
      },
      年柱: {
        干支: bz['年柱'],
        天干推导: `(${year} − 4) mod 10 = ${yearGanIdx} → 第 ${yearGanIdx + 1} 位「${yearGan}」`,
        地支推导: `(${year} − 4) mod 12 = ${yearZhiIdx} → 第 ${yearZhiIdx + 1} 位「${yearZhi}」`
      },
      月柱: {
        干支: bz['月柱'],
        月支推导: `公历月 ${month} → 月支序号 (${month} + 1) mod 12 = ${monthZhiIdx} → 第 ${monthZhiIdx + 1} 位「${monthZhi}」（公历月固定建月，不按节气分界）`,
        月干推导: `五虎遁「${WUHU_JUE[WUHU[yearGan]]}」→ ${yinBranches.join('')}… 对应 ${yinGans.join('')}… → 取「${monthGan}」`
      },
      日柱: {
        干支: bz['日柱'],
        儒略日: jdn,
        序号推导: `(${jdn} + 49) mod 60 = ${dayIdx} → 第 ${dayIdx + 1} 位「${dayGanzhi}」`,
        锚点: `锚点：${DAY_ANCHOR.year}-${pad2(DAY_ANCHOR.month)}-${pad2(DAY_ANCHOR.day)} = ${anchorGanzhi}（(JDN ${anchorJdn} + 49) mod 60 = ${anchorIdx}）`
      },
      时柱: {
        干支: bz['时柱'],
        时支推导: `${hour} 时 → ${shiZhi}时（${SHICHEN_HOURS[shichenIdx]} 时）`,
        时干推导: `五鼠遁「${WUSHU_JUE[shiStartGan]}」→ ${shiBranches.join('')}… 对应 ${shiGans.join('')}… → 取「${shiGan}」`
      },
      口径: [
        '日柱以公历当日为界，不区分早晚子时（23 时后仍归当日）。',
        '月柱按公历月固定建月，不按节气分界，与节气排盘的月柱可能不同。',
        '时辰按所填时刻直接取用，未做真太阳时校正。'
      ]
    };
  }
  const bazi = { buildBazi, explain: explainBazi, TIANGAN, DIZHI };

  // ============== zwei_engine.ts · 紫微斗数 ==============
  const GONG_NAMES = ['命宫','兄弟宫','夫妻宫','子女宫','财帛宫','疾厄宫','迁移宫','交友宫','官禄宫','田宅宫','福德宫','父母宫'];
  const NAYIN = {
    0:'金',1:'金',2:'火',3:'火',4:'木',5:'木',6:'水',7:'水',8:'土',9:'土',10:'金',11:'金',
    12:'火',13:'火',14:'木',15:'木',16:'水',17:'水',18:'土',19:'土',20:'金',21:'金',22:'火',23:'火'
  };
  const WUXING_JU_NAMES = { 2:'水二局',3:'木三局',4:'金四局',5:'土五局',6:'火六局' };
  const SIHUA_YEAR = {
    '甲':{ '廉贞':'化禄','破军':'化权','武曲':'化科','太阳':'化忌' },
    '乙':{ '天机':'化禄','天梁':'化权','紫微':'化科','太阴':'化忌' },
    '丙':{ '天同':'化禄','天机':'化权','文昌':'化科','廉贞':'化忌' },
    '丁':{ '太阴':'化禄','天同':'化权','天机':'化科','巨门':'化忌' },
    '戊':{ '贪狼':'化禄','太阴':'化权','右弼':'化科','天机':'化忌' },
    '己':{ '武曲':'化禄','贪狼':'化权','天梁':'化科','文曲':'化忌' },
    '庚':{ '太阳':'化禄','武曲':'化权','天同':'化科','天相':'化忌' },
    '辛':{ '巨门':'化禄','太阳':'化权','文曲':'化科','文昌':'化忌' },
    '壬':{ '天梁':'化禄','紫微':'化权','左辅':'化科','武曲':'化忌' },
    '癸':{ '破军':'化禄','巨门':'化权','太阴':'化科','贪狼':'化忌' }
  };
  const WUHU_Z = { '甲':'丙','乙':'戊','丙':'庚','丁':'壬','戊':'甲','己':'丙','庚':'戊','辛':'庚','壬':'壬','癸':'甲' };
  const TIAN_KUI = { '甲':'丑','乙':'子','丙':'亥','丁':'酉','戊':'丑','己':'子','庚':'丑','辛':'午','壬':'卯','癸':'卯' };
  const TIAN_YUE = { '甲':'未','乙':'申','丙':'酉','丁':'亥','戊':'未','己':'申','庚':'未','辛':'巳','壬':'酉','癸':'酉' };
  const LUCUN = { '甲':'寅','乙':'卯','丙':'巳','丁':'午','戊':'巳','己':'午','庚':'申','辛':'酉','壬':'亥','癸':'子' };
  const HUOXING = { '甲':'卯','乙':'丑','丙':'寅','丁':'巳','戊':'巳','己':'未','庚':'酉','辛':'亥','壬':'子','癸':'亥' };
  const LINGXING = { '甲':'戌','乙':'亥','丙':'戌','丁':'亥','戊':'辰','己':'巳','庚':'未','辛':'申','壬':'巳','癸':'巳' };
  const TIANMA = { '子':'寅','丑':'亥','寅':'申','卯':'巳','辰':'寅','巳':'亥','午':'申','未':'巳','申':'寅','酉':'亥','戌':'申','亥':'巳' };
  const ZIWEI_OFFSETS = { '紫微':0,'天机':-1,'太阳':-3,'武曲':-4,'天同':-5,'廉贞':-9 };
  const TIANFU_OFFSETS = { '天府':0,'太阴':2,'贪狼':3,'巨门':4,'天相':5,'天梁':6,'七杀':7,'破军':10 };

  function gongToDz(gongIdx, mingPos) {
    return DIZHI[(gongIdx + mingPos + 2) % 12];
  }
  function buildChart(year, month, day, hour, gender) {
    if (gender === undefined) gender = 1;
    const l = solarToLunar(year, month, day);
    // 紫微命宫 / 身宫以「农历月 + 时支」推导，农历表外无据可依 → 返回 null，不予编造
    if (!l) return null;
    const lyr = l.year, lmo = l.month, lday = l.day;
    const shichenIdx = getShichen(hour);
    const yearTg = TIANGAN[((lyr - 4) % 10 + 10) % 10];
    const yearDz = DIZHI[((lyr - 4) % 12 + 12) % 12];
    const mingPos = (lmo - 1 + (12 - shichenIdx)) % 12;
    const mingDz = gongToDz(0, mingPos);
    const yinTg = WUHU_Z[yearTg];
    const yinTgIdx = TG_IDX[yinTg];
    const gongTg = {};
    for (let i = 0; i < 12; i++) {
      const dz = gongToDz(i, mingPos);
      const dzIdx = DZ_IDX[dz];
      let tgIdx;
      if (dzIdx >= 2) tgIdx = (yinTgIdx + dzIdx - 2) % 10;
      else tgIdx = (yinTgIdx + dzIdx + 10) % 10;
      gongTg[GONG_NAMES[i]] = TIANGAN[tgIdx];
    }
    const mingTg = gongTg['命宫'];
    const mingTgIdx = TG_IDX[mingTg];
    const mingDzIdx = DZ_IDX[mingDz];
    const nayinPair = (mingTgIdx * 6 + mingDzIdx) % 60;
    const wuxing = NAYIN[Math.floor(nayinPair / 2)] || '土';
    const juMap = { '金':4,'木':3,'水':2,'火':6,'土':5 };
    const juNum = juMap[wuxing] || 2;
    const wuxingJuName = WUXING_JU_NAMES[juNum];
    const ziweiGongBase = Math.ceil((lday + juNum - 1) / juNum);
    const ziweiPos = ((2 - (ziweiGongBase - 1)) % 12 + 12) % 12;
    const zwDzIdx = ziweiPos;
    const tianfuDz = (zwDzIdx + 6) % 12;
    const ziweiStars = {};
    for (const [star, offset] of Object.entries(ZIWEI_OFFSETS)) {
      const pos = ((zwDzIdx + offset) % 12 + 12) % 12;
      const gongIdx = ((pos - mingPos) % 12 + 12) % 12;
      ziweiStars[star] = GONG_NAMES[gongIdx];
    }
    const tianfuStars = {};
    for (const [star, offset] of Object.entries(TIANFU_OFFSETS)) {
      const pos = (tianfuDz + offset) % 12;
      const gongIdx = ((pos - mingPos) % 12 + 12) % 12;
      tianfuStars[star] = GONG_NAMES[gongIdx];
    }
    const wenchangDz = (4 + shichenIdx) % 12;
    const wenquDz = ((10 - shichenIdx) % 12 + 12) % 12;
    const zuofuDz = (4 + lmo - 1) % 12;
    const youbiDz = ((10 - lmo + 1) % 12 + 12) % 12;
    const fuStarMap = [
      ['文昌', GONG_NAMES[((DZ_IDX[DIZHI[wenchangDz]] - mingPos) % 12 + 12) % 12]],
      ['文曲', GONG_NAMES[((DZ_IDX[DIZHI[wenquDz]] - mingPos) % 12 + 12) % 12]],
      ['左辅', GONG_NAMES[((DZ_IDX[DIZHI[zuofuDz]] - mingPos) % 12 + 12) % 12]],
      ['右弼', GONG_NAMES[((DZ_IDX[DIZHI[youbiDz]] - mingPos) % 12 + 12) % 12]],
      ['天魁', GONG_NAMES[((DZ_IDX[TIAN_KUI[yearTg]] - mingPos) % 12 + 12) % 12]],
      ['天钺', GONG_NAMES[((DZ_IDX[TIAN_YUE[yearTg]] - mingPos) % 12 + 12) % 12]],
      ['禄存', GONG_NAMES[((DZ_IDX[LUCUN[yearTg]] - mingPos) % 12 + 12) % 12]],
      ['擎羊', GONG_NAMES[((DZ_IDX[DIZHI[(DZ_IDX[LUCUN[yearTg]] + 1) % 12]] - mingPos) % 12 + 12) % 12]],
      ['陀罗', GONG_NAMES[((DZ_IDX[DIZHI[((DZ_IDX[LUCUN[yearTg]] - 1) % 12 + 12) % 12]] - mingPos) % 12 + 12) % 12]],
      ['火星', GONG_NAMES[((DZ_IDX[HUOXING[yearTg]] - mingPos) % 12 + 12) % 12]],
      ['铃星', GONG_NAMES[((DZ_IDX[LINGXING[yearTg]] - mingPos) % 12 + 12) % 12]],
      ['地空', GONG_NAMES[((DZ_IDX[DIZHI[((4 - shichenIdx) % 12 + 12) % 12]] - mingPos) % 12 + 12) % 12]],
      ['地劫', GONG_NAMES[((DZ_IDX[DIZHI[((10 - shichenIdx) % 12 + 12) % 12]] - mingPos) % 12 + 12) % 12]],
      ['天马', GONG_NAMES[((DZ_IDX[TIANMA[yearDz]] - mingPos) % 12 + 12) % 12]]
    ];
    const gongStars = {};
    for (const name of GONG_NAMES) gongStars[name] = [];
    for (const [star, gongName] of Object.entries(ziweiStars)) gongStars[gongName].push(star);
    for (const [star, gongName] of Object.entries(tianfuStars)) gongStars[gongName].push(star);
    for (const [star, gongName] of fuStarMap) gongStars[gongName].push(star);
    const gongSihua = {};
    for (const name of GONG_NAMES) gongSihua[name] = [];
    const yearSihua = SIHUA_YEAR[yearTg] || {};
    for (const [star, huaType] of Object.entries(yearSihua)) {
      for (const gongName of GONG_NAMES) {
        if (gongStars[gongName].includes(star)) gongSihua[gongName].push(`${star}${huaType}`);
      }
    }
    const yinyangYear = ['甲','丙','戊','庚','壬'].includes(yearTg) ? '阳' : '阴';
    const forward = (yinyangYear === '阳' && gender === 1) || (yinyangYear === '阴' && gender === 0);
    const daiyanStartMap = { 2:2, 3:4, 4:6, 5:8, 6:10 };
    const daiyanStart = daiyanStartMap[juNum] || 2;
    const daiyan = [];
    for (let i = 0; i < 12; i++) {
      const pos = forward ? (mingPos + i) % 12 : ((mingPos - i) % 12 + 12) % 12;
      const startAge = daiyanStart + i * 10;
      daiyan.push({ 宫: GONG_NAMES[pos], 起始年龄: startAge, 结束年龄: startAge + 9 });
    }
    const patterns = [];
    const mingStars = gongStars['命宫'];
    if (mingStars.some(s => ['七杀','破军','贪狼'].includes(s))) patterns.push('杀破狼格 — 人生变动大，适合开拓型交易风格');
    if (mingStars.some(s => ['天机','太阴','天同','天梁'].includes(s))) patterns.push('机月同梁格 — 适合精密分析、波段交易');
    if (mingStars.some(s => ['紫微','天府','天相','廉贞','武曲'].includes(s))) patterns.push('紫府相廉武 — 财格，适合趋势跟踪、价值投资');
    if (mingStars.includes('太阳') && mingStars.includes('太阴')) patterns.push('日月并明格 — 阴阳协调，多市场通吃');
    if (mingStars.includes('天相') && (mingStars.includes('擎羊') || mingStars.includes('铃星'))) patterns.push('刑囚夹印 — 易有法律或规则纠纷');
    if (gongSihua['财帛宫'].some(h => h.includes('化禄'))) patterns.push('财帛化禄 — 正财运强，交易为生者的好配置');
    if (gongStars['迁移宫'].includes('天马')) patterns.push('天马入迁移 — 适合跨市场、跨周期交易');
    if (gongSihua['疾厄宫'].some(h => h.includes('化忌'))) patterns.push('疾厄化忌 — 注意交易压力导致的身心疲劳');

    const styleScores = { 纪律:50, 灵活:50, 心态:50, 韧性:50, 风控:50, 直觉:50, 深度:50, 执行力:50 };
    const styleModifiers = {
      '武曲':[['纪律',15],['风控',10]],'天府':[['纪律',15],['风控',10]],
      '贪狼':[['灵活',15],['直觉',10]],'破军':[['灵活',15],['直觉',10]],
      '太阳':[['执行力',10],['直觉',10]],'廉贞':[['执行力',10],['直觉',10]],
      '天机':[['深度',15],['灵活',5]],'太阴':[['深度',15],['灵活',5]],
      '天同':[['心态',20],['风控',10]],'天梁':[['心态',20],['风控',10]],
      '七杀':[['执行力',20],['韧性',15]],'天相':[['纪律',10],['风控',15]],
      '紫微':[['纪律',10],['风控',15]]
    };
    for (const gongName of GONG_NAMES) {
      for (const star of gongStars[gongName]) {
        const mods = styleModifiers[star];
        if (mods) for (const [k, v] of mods) styleScores[k] += v;
      }
    }
    for (const gongName of GONG_NAMES) {
      const gs = gongStars[gongName];
      if (gs.includes('文昌') || gs.includes('文曲')) styleScores['深度'] += 8;
      if (gs.includes('左辅') || gs.includes('右弼')) styleScores['灵活'] += 5;
      if (gs.includes('天魁') || gs.includes('天钺')) styleScores['直觉'] += 8;
      if (gs.includes('禄存')) styleScores['心态'] += 5;
      if (gs.some(s => ['擎羊','陀罗','火星','铃星'].includes(s))) {
        styleScores['执行力'] += 5;
        styleScores['风控'] -= 8;
      }
      if (gs.includes('地空') || gs.includes('地劫')) {
        styleScores['心态'] -= 5;
        styleScores['灵活'] += 5;
      }
    }
    for (const gongName of GONG_NAMES) {
      for (const hua of gongSihua[gongName]) {
        if (hua.includes('化权')) styleScores['执行力'] += 10;
        if (hua.includes('化忌')) {
          styleScores['心态'] -= 10;
          styleScores['风控'] -= 5;
        }
      }
    }
    for (const k of Object.keys(styleScores)) {
      styleScores[k] = Math.max(0, Math.min(100, styleScores[k]));
    }
    return {
      姓名: '',
      性别: gender === 1 ? '男' : '女',
      公历: `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')} ${hour}:00`,
      农历: `${yearTg}${yearDz}年 ${lmo}月 ${lday}日 ${DIZHI[shichenIdx]}时`,
      命宫: '命宫',
      命宫在地支盘位置: GONG_NAMES[mingPos],
      命宫天干: mingTg,
      命宫地支: mingDz,
      五行局: wuxingJuName,
      紫微星: DIZHI[ziweiPos],
      生年四化: yearSihua,
      大限: daiyan,
      星曜: gongStars,
      四化: gongSihua,
      格局: patterns,
      交易风格: styleScores,
      关键宫位: {
        '命宫': gongStars['命宫'],
        '财帛宫': gongStars['财帛宫'],
        '官禄宫': gongStars['官禄宫'],
        '福德宫': gongStars['福德宫'],
        '迁移宫': gongStars['迁移宫'],
        '夫妻宫': gongStars['夫妻宫'],
        '疾厄宫': gongStars['疾厄宫'],
        '田宅宫': gongStars['田宅宫']
      },
      命宫四化: gongSihua['命宫'],
      财帛四化: gongSihua['财帛宫'],
      官禄四化: gongSihua['官禄宫'],
      福德四化: gongSihua['福德宫']
    };
  }
  const zwei = { buildChart };

  // ============== qimen_engine.ts · 奇门遁甲 ==============
  const SHICHEN_Q = [
    ['子',23,1],['丑',1,3],['寅',3,5],['卯',5,7],['辰',7,9],['巳',9,11],
    ['午',11,13],['未',13,15],['申',15,17],['酉',17,19],['戌',19,21],['亥',21,23]
  ];
  const GONG_INFO_Q = {
    0:{gua:'坎',wuxing:'水',fangwei:'北'},1:{gua:'坤',wuxing:'土',fangwei:'西南'},
    2:{gua:'震',wuxing:'木',fangwei:'东'},3:{gua:'巽',wuxing:'木',fangwei:'东南'},
    4:{gua:'中',wuxing:'土',fangwei:'中'},5:{gua:'乾',wuxing:'金',fangwei:'西北'},
    6:{gua:'兑',wuxing:'金',fangwei:'西'},7:{gua:'艮',wuxing:'土',fangwei:'东北'},
    8:{gua:'离',wuxing:'火',fangwei:'南'}
  };
  const JIEQI_2026 = [
    ['小寒',1,5,11,24],['大寒',1,20,4,30],['立春',2,4,10,59],['雨水',2,19,6,46],
    ['惊蛰',3,6,5,7],['春分',3,21,5,59],['清明',4,5,9,47],['谷雨',4,20,16,38],
    ['立夏',5,6,2,51],['小满',5,21,15,56],['芒种',6,6,7,7],['夏至',6,21,23,23],
    ['小暑',7,7,16,59],['大暑',7,23,10,19],['立秋',8,7,20,40],['处暑',8,23,11,35],
    ['白露',9,7,22,55],['秋分',9,23,8,3],['寒露',10,8,14,29],['霜降',10,23,17,20],
    ['立冬',11,7,17,8],['小雪',11,22,14,38],['大雪',12,7,9,51],['冬至',12,22,3,49]
  ];
  const YANG_DUN = { '冬至':7,'小寒':8,'大寒':8,'立春':8,'雨水':7,'惊蛰':6,'春分':3,'清明':4,'谷雨':3,'立夏':4,'小满':5,'芒种':6 };
  const YIN_DUN = { '夏至':9,'小暑':8,'大暑':7,'立秋':2,'处暑':7,'白露':9,'秋分':7,'寒露':6,'霜降':5,'立冬':3,'小雪':2,'大雪':1 };
  const SANQI_LIUYI = ['戊','己','庚','辛','壬','癸','丁','丙','乙'];
  const BA_MEN_Q = ['休','生','伤','杜','景','死','惊','开'];
  const BA_MEN_YUAN_GONG = [0,7,2,3,8,1,6,5];
  const JIU_XING_Q = ['天蓬','天芮','天冲','天辅','天禽','天心','天柱','天任','天英'];
  const JIU_XING_YUAN_GONG = [0,1,2,3,4,5,6,7,8];
  const BA_SHEN_Q = ['值符','腾蛇','太阴','六合','白虎','玄武','九地','九天'];

  function getShichenIndexQ(hour) {
    for (let i = 0; i < SHICHEN_Q.length; i++) {
      const [, s, e] = SHICHEN_Q[i];
      if (s > e) { if (hour >= 23 || hour < 1) return i; }
      else if (hour >= s && hour < e) return i;
    }
    return 0;
  }
  function getJieqiForDate(dt) {
    for (let i = 0; i < JIEQI_2026.length; i++) {
      const [name, m, d, h, min] = JIEQI_2026[i];
      const jqDt = new Date(dt.getFullYear(), m - 1, d, h, min);
      if (dt < jqDt) {
        if (i === 0) {
          const prev = JIEQI_2026[JIEQI_2026.length - 1];
          return [prev[0], prev[1], prev[2], prev[3], prev[4]];
        }
        const prev = JIEQI_2026[i - 1];
        return [prev[0], prev[1], prev[2], prev[3], prev[4]];
      }
    }
    const last = JIEQI_2026[JIEQI_2026.length - 1];
    return [last[0], last[1], last[2], last[3], last[4]];
  }
  function getJuNumberQ(jieqiName) {
    if (YANG_DUN[jieqiName] !== undefined) return [YANG_DUN[jieqiName], '阳遁'];
    return [YIN_DUN[jieqiName] ?? 9, '阴遁'];
  }
  function isYangQ(jieqiName) { return YANG_DUN[jieqiName] !== undefined; }
  function getGanzhiForDateQ(year, month, day) {
    const base = new Date(2026, 0, 1);
    const target = new Date(year, month - 1, day);
    const delta = Math.round((target.getTime() - base.getTime()) / 86400000);
    const tgIdx = ((1 + delta) % 10 + 10) % 10;
    // 与 getGanzhiForDate 同基准（日支序 11），奇门时家日干支必须与八字一致
    const dzIdx = ((11 + delta) % 12 + 12) % 12;
    return [TIANGAN[tgIdx], DIZHI[dzIdx], tgIdx, dzIdx];
  }
  function getShiGanzhiQ(dayTgIdx, shichenIdx) {
    const WUSHU_MAP_Q = { 0:0, 1:2, 2:4, 3:6, 4:8, 5:0, 6:2, 7:4, 8:6, 9:8 };
    const baseTg = WUSHU_MAP_Q[((dayTgIdx % 10) + 10) % 10] ?? 0;
    const shiTgIdx = (baseTg + shichenIdx) % 10;
    const shiDzIdx = shichenIdx;
    return [TIANGAN[shiTgIdx], DIZHI[shiDzIdx], shiTgIdx, shiDzIdx];
  }
  function qimenMasterPan(dt) {
    dt = dt || new Date();
    const year = dt.getFullYear();
    const month = dt.getMonth() + 1;
    const day = dt.getDate();
    const hour = dt.getHours();
    const [jieqiName] = getJieqiForDate(dt);
    const yang = isYangQ(jieqiName);
    const [ju, directionText] = getJuNumberQ(jieqiName);
    const [dayTg, dayDz, dayTgIdx] = getGanzhiForDateQ(year, month, day);
    const shichenIdx = getShichenIndexQ(hour);
    const [shiTg, shiDz, shiTgIdx, shiDzIdx] = getShiGanzhiQ(dayTgIdx, shichenIdx);
    const shichenName = SHICHEN_Q[shiDzIdx][0];
    const diPan = {};
    if (yang) {
      const start = ju - 1;
      for (let i = 0; i < SANQI_LIUYI.length; i++) {
        const gong = (start + i) % 9;
        diPan[gong] = SANQI_LIUYI[i];
      }
    } else {
      const start = ju - 1;
      for (let i = 0; i < SANQI_LIUYI.length; i++) {
        const gong = ((start - i) % 9 + 9) % 9;
        diPan[gong] = SANQI_LIUYI[i];
      }
    }
    let shiganGong = null;
    for (const [g, gan] of Object.entries(diPan)) {
      if (gan === shiTg) { shiganGong = parseInt(g); break; }
    }
    if (shiganGong === null) shiganGong = 0;
    const zhifu = JIU_XING_Q[shiganGong];
    const zhishi = yang ? BA_MEN_Q[shiganGong % 8] : BA_MEN_Q[((8 - shiganGong) % 8 + 8) % 8];
    const tianPan = {};
    tianPan[shiganGong] = zhifu;
    for (let i = 0; i < 9; i++) {
      if (i === shiganGong) continue;
      if (yang) {
        const offset = ((i - shiganGong) % 9 + 9) % 9;
        const srcGong = (JIU_XING_YUAN_GONG[shiganGong] + offset) % 9;
        tianPan[i] = JIU_XING_Q[srcGong];
      } else {
        const offset = ((shiganGong - i) % 9 + 9) % 9;
        const srcGong = ((JIU_XING_YUAN_GONG[shiganGong] - offset) % 9 + 9) % 9;
        tianPan[i] = JIU_XING_Q[srcGong];
      }
    }
    const renPan = {};
    const zhishiYuanGong = BA_MEN_YUAN_GONG[BA_MEN_Q.indexOf(zhishi)];
    const gong8 = [0,1,2,3,5,6,7,8];
    for (const g of gong8) {
      if (yang) {
        const offset = ((g - zhishiYuanGong) % 8 + 8) % 8;
        const menIdx = (shiganGong + offset) % 8;
        renPan[g] = BA_MEN_Q[menIdx];
      } else {
        const offset = ((zhishiYuanGong - g) % 8 + 8) % 8;
        const menIdx = ((shiganGong - offset) % 8 + 8) % 8;
        renPan[g] = BA_MEN_Q[menIdx];
      }
    }
    const shenPan = {};
    const gong8Order = [0,1,2,3,5,6,7,8];
    const shenOrder = yang ? BA_SHEN_Q : [...BA_SHEN_Q].reverse();
    let zfIdxIn8 = gong8Order.indexOf(shiganGong);
    if (zfIdxIn8 === -1) zfIdxIn8 = 0;
    for (let i = 0; i < gong8Order.length; i++) {
      const g = gong8Order[i];
      shenPan[g] = shenOrder[(zfIdxIn8 + i) % 8];
    }
    const gongData = {};
    for (let g = 0; g < 9; g++) {
      if (g === 4) {
        gongData[g] = { ...GONG_INFO_Q[g], di: diPan[g] ?? '', tian: tianPan[g] ?? '', ren: '死', shen: shenPan[4] ?? '值符' };
      } else {
        gongData[g] = { ...GONG_INFO_Q[g], di: diPan[g] ?? '', tian: tianPan[g] ?? '', ren: renPan[g] ?? '杜', shen: shenPan[g] ?? '值符' };
      }
    }
    let riganGong = null;
    for (const [g, gan] of Object.entries(diPan)) {
      if (gan === dayTg) { riganGong = parseInt(g); break; }
    }
    if (riganGong === null) riganGong = 0;
    const patterns = [];
    for (let g = 0; g < 9; g++) {
      if (g === 4) continue;
      const gd = gongData[g];
      const d = gd.di;
      const t = gd.tian;
      const m = gd.ren;
      const s = gd.shen;
      if (d === '戊' && t.includes('丙')) patterns.push({ 宫: gd.gua, 格: '龙回首（青龙返首）', 吉凶: '吉' });
      if (d === '丙' && t.includes('戊')) patterns.push({ 宫: gd.gua, 格: '飞鸟跌穴（丙+戊）', 吉凶: '吉' });
      if (d === '丁' && t.includes('乙')) patterns.push({ 宫: gd.gua, 格: '玉女守门', 吉凶: '吉' });
      if (s === '白虎') patterns.push({ 宫: gd.gua, 格: `白虎+${d}+${m}`, 吉凶: '凶' });
      if (s === '玄武') patterns.push({ 宫: gd.gua, 格: `玄武+${d}+${m}`, 吉凶: '凶（防假信号）' });
      if (m === '死') patterns.push({ 宫: gd.gua, 格: `死门+${d}`, 吉凶: '凶' });
      if (m === '开' && (s === '值符' || s === '九天')) patterns.push({ 宫: gd.gua, 格: `开门+${s}`, 吉凶: '大吉' });
      if (m === '生' && s === '九天') patterns.push({ 宫: gd.gua, 格: '生门+九天', 吉凶: '大吉（暴涨）' });
      if (s === '九地' && (m === '死' || m === '惊')) patterns.push({ 宫: gd.gua, 格: `九地+${m}`, 吉凶: '凶（阴跌）' });
    }
    const zhifuGongInfo = gongData[shiganGong];
    const zhifuMen = zhifuGongInfo.ren;
    const zhifuShen = zhifuGongInfo.shen;
    const MEN_SCORE = { '开':80,'休':60,'生':90,'伤':30,'杜':40,'景':50,'死':5,'惊':20 };
    const SHEN_MOD = { '值符':15,'腾蛇':-15,'太阴':-5,'六合':5,'白虎':-20,'玄武':-25,'九地':-10,'九天':20 };
    const XING_MOD = { '天蓬':-10,'天芮':-5,'天冲':10,'天辅':5,'天禽':0,'天心':10,'天柱':-5,'天任':0,'天英':5 };
    let score = (MEN_SCORE[zhifuMen] ?? 40) + (SHEN_MOD[zhifuShen] ?? 0) + (XING_MOD[zhifu] ?? 0) + (yang ? 5 : -5);
    score = Math.max(0, Math.min(100, score));
    let tradeAdvice, direction;
    if (score >= 70) { tradeAdvice = '🟢 开仓信号强'; direction = '偏多'; }
    else if (score >= 50) { tradeAdvice = '🟡 谨慎参与，轻仓试单'; direction = score >= 55 ? '谨慎偏多' : '震荡偏空'; }
    else if (score >= 30) { tradeAdvice = '🟠 观望为宜，不宜重仓'; direction = '偏空'; }
    else { tradeAdvice = '🔴 不宜交易，休息等待'; direction = '大凶'; }
    const detailNotes = [];
    if (['死','惊'].includes(zhifuMen)) detailNotes.push(`值使${zhifuMen}门，主凶，不宜冲动操作`);
    if (['白虎','玄武'].includes(zhifuShen)) detailNotes.push(`${zhifuShen}临宫，注意假突破或暴跌风险`);
    if (zhifuShen === '九天') detailNotes.push('九天临宫，有大波动，注意加速行情');
    if (zhifuShen === '值符') detailNotes.push('值符临宫，趋势有支撑');
    if (zhifu === '天蓬') detailNotes.push('天蓬星主大波动，高风险高收益');
    if (['开','生'].includes(zhifuMen) && ['值符','九天','六合'].includes(zhifuShen)) {
      detailNotes.push('吉门吉神相会，利于操作');
    }
    const xunShouGan = '甲';
    const xunShouZhi = DIZHI[((shiDzIdx - shiTgIdx) % 12 + 12) % 12];
    const gongNames_Q = { 0:'坎',1:'坤',2:'震',3:'巽',4:'中',5:'乾',6:'兑',7:'艮',8:'离' };
    return {
      timestamp: `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')} ${String(dt.getHours()).padStart(2,'0')}:${String(dt.getMinutes()).padStart(2,'0')}`,
      节气: jieqiName,
      阴阳: directionText,
      局数: ju,
      日干支: dayTg + dayDz,
      日干: dayTg,
      时干支: shiTg + shiDz,
      时干: shiTg,
      时辰: shichenName,
      旬首: `${xunShouGan}${xunShouZhi}`,
      值符: zhifu,
      值符落宫: gongNames_Q[shiganGong],
      值使: zhishi,
      值使落宫: gongNames_Q[shiganGong],
      用神: {
        '时干宫': { 宫位: gongNames_Q[shiganGong], 八门: zhifuMen, 九星: zhifu, 八神: zhifuShen, 地盘干: diPan[shiganGong] ?? '' },
        '日干宫': { 宫位: gongNames_Q[riganGong], 八门: gongData[riganGong].ren, 九星: gongData[riganGong].tian, 八神: gongData[riganGong].shen, 地盘干: gongData[riganGong].di },
        '值符宫': { 宫位: gongNames_Q[shiganGong], 八门: zhifuMen, 九星: zhifu, 八神: zhifuShen, 地盘干: diPan[shiganGong] ?? '' }
      },
      格局: patterns.slice(0, 5),
      评分: score,
      方向: direction,
      建议: tradeAdvice,
      细节: detailNotes,
      九宫: Object.fromEntries(Array.from({ length: 9 }, (_, g) => [gongNames_Q[g], gongData[g]]))
    };
  }
  const qimen = { qimenMasterPan };

  // ============== 暴露到全局 ==============
  global.TJMystic = { lunar, bazi, zwei, qimen };
})(typeof window !== 'undefined' ? window : globalThis);
