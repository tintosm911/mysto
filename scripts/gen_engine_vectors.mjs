#!/usr/bin/env node
/**
 * 天机阁 · 玄学引擎 golden vectors 生成器
 *
 * 用站内 JS 引擎（tianji-ge/assets/engines.js + assets/data/vedic.js）跑一批
 * 样本生辰，把结果写成 golden vectors，供 scripts/check_engines.py 门禁逐字段比对。
 *
 * 用法：
 *   node scripts/gen_engine_vectors.mjs \
 *     --engine <绝对路径 tianji-ge/assets/engines.js> \
 *     --vedic  <绝对路径 tianji-ge/assets/data/vedic.js> \
 *     --out    <输出 json 路径>
 *
 * 说明：
 * - engines.js 是 IIFE，挂到 globalThis.TJMystic；vedic.js 写 window.VEDIC，
 *   所以 node 里先垫一层 global.window = global。
 * - 样本覆盖 1900-2100、闰日 2/29、跨年、立春前后、0-23 全部时辰、两种性别。
 * - 额外覆盖农历表范围守卫的越界样本（表头之前 / 表尾之后）：这些日期前端
 *   solarToLunar 返回 null、buildChart 解引用 null 抛错，vectors 里一律记为
 *   null（无结果），由 scripts/check_engines.py 断言前后端一致地无结果。
 * - 样本生成用固定种子（LCG），结果可复现。
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const out = { engine: null, vedic: null, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--engine') out.engine = argv[++i];
    else if (arg === '--vedic') out.vedic = argv[++i];
    else if (arg === '--out') out.out = argv[++i];
    else if (arg.startsWith('--engine=')) out.engine = arg.slice(9);
    else if (arg.startsWith('--vedic=')) out.vedic = arg.slice(8);
    else if (arg.startsWith('--out=')) out.out = arg.slice(6);
  }
  return out;
}

/** 固定种子 LCG，保证样本可复现 */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysInMonth(y, m) {
  return m === 2 && isLeap(y) ? 29 : DAYS_IN_MONTH[m - 1];
}

/** 样本池：边界日期（闰日 / 跨年 / 立春前后 / 农历闰月 / 表首表尾） */
const EDGE_DATES = [
  [1900, 1, 1], [1900, 2, 28], [1900, 3, 1], [1900, 12, 31],   // 1900 非闰年，表首
  [1904, 2, 29], [1908, 2, 29], [1996, 2, 29],                  // 闰日
  [2000, 2, 29], [2024, 2, 29], [2096, 2, 29],                  // 闰日（含 2000 闰世纪）
  [2100, 2, 28], [2100, 3, 1], [2100, 12, 31],                  // 2100 非闰年，表尾
  [1999, 12, 31], [2000, 1, 1], [2025, 12, 31], [2026, 1, 1],   // 跨年
  [1987, 2, 3], [1987, 2, 4], [1987, 2, 5],                    // 立春前后
  [2001, 2, 3], [2001, 2, 4], [2001, 2, 5],
  [2024, 2, 3], [2024, 2, 4], [2024, 2, 5],
  [2099, 2, 3], [2099, 2, 4], [2099, 2, 5],
  [2020, 5, 23], [2023, 3, 22], [2025, 7, 25],                  // 农历闰月附近
  [1949, 10, 1], [1997, 7, 1], [2011, 11, 11],                  // 随机但固定的整日
];

/** 24 时辰全覆盖用的日期 */
const HOUR_SWEEP_DATES = [
  [1990, 5, 20], [2005, 11, 8], [1978, 2, 14], [2033, 9, 30], [2019, 4, 4], [2088, 12, 22],
];

/**
 * 越界样本：站内农历表覆盖范围之外（1900-01-31 ~ 2101-01-28）。
 * 这些日期前端 `solarToLunar` 返回 null、`buildChart` 解引用 null 抛错，
 * 门禁必须锁住「前后端一致地无结果」，不许任何一侧编造农历。
 */
const OUT_OF_RANGE_DATES = [
  [1900, 1, 1], [1900, 1, 30], [2101, 1, 29], [2101, 2, 1], [2200, 1, 1],
];

/**
 * 边界样本：农历表首日与末日，仍在覆盖范围内，必须照常算出农历与命盘
 * （守卫不得误伤边界）。
 */
const BOUNDARY_DATES = [
  [1900, 1, 31], [2101, 1, 28],
];

function buildCases() {
  const cases = [];
  const push = (y, m, d, h, sex, tag) => cases.push({ y, m, d, h, sex, tag });

  // A. 边界日期 × 2 个时辰 × 2 种性别
  for (const [y, m, d] of EDGE_DATES) {
    for (const h of [1, 13]) {
      for (const sex of [0, 1]) push(y, m, d, h, sex, 'edge');
    }
  }

  // B. 0-23 全部时辰全覆盖
  for (const [y, m, d] of HOUR_SWEEP_DATES) {
    for (let h = 0; h < 24; h += 1) {
      for (const sex of [0, 1]) push(y, m, d, h, sex, 'hours');
    }
  }

  // C. 随机铺满 1900-2100
  const rng = makeRng(20260809);
  const target = 470;
  while (cases.length < target) {
    const y = 1900 + Math.floor(rng() * 201);
    const m = 1 + Math.floor(rng() * 12);
    const d = 1 + Math.floor(rng() * daysInMonth(y, m));
    const h = Math.floor(rng() * 24);
    const sex = rng() < 0.5 ? 0 : 1;
    push(y, m, d, h, sex, 'random');
  }

  // D. 越界样本（农历表范围守卫）：农历结果与紫微盘都应是「无结果」
  for (const [y, m, d] of OUT_OF_RANGE_DATES) {
    push(y, m, d, 1, 0, 'out-of-range');
  }

  // E. 边界样本：表首、表末日，仍在覆盖范围内（守卫不得误伤）
  for (const [y, m, d] of BOUNDARY_DATES) {
    push(y, m, d, 1, 0, 'boundary');
  }
  return cases;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.engine || !args.vedic || !args.out) {
    console.error('用法: node scripts/gen_engine_vectors.mjs --engine <engines.js> --vedic <vedic.js> --out <out.json>');
    process.exit(2);
  }

  const enginePath = resolve(args.engine);
  const vedicPath = resolve(args.vedic);
  const outPath = resolve(args.out);

  // node 垫片：engines.js 挂 globalThis，vedic.js 写 window.VEDIC
  globalThis.window = globalThis;
  vm.runInThisContext(readFileSync(enginePath, 'utf8'), { filename: enginePath });
  vm.runInThisContext(readFileSync(vedicPath, 'utf8'), { filename: vedicPath });

  const TJMystic = globalThis.TJMystic;
  const VEDIC = globalThis.VEDIC;
  if (!TJMystic || !TJMystic.lunar || !TJMystic.bazi || !TJMystic.zwei) {
    console.error(`未能从 ${enginePath} 加载 TJMystic`);
    process.exit(1);
  }
  if (!VEDIC || typeof VEDIC.calc !== 'function') {
    console.error(`未能从 ${vedicPath} 加载 VEDIC`);
    process.exit(1);
  }

  const currentYear = new Date().getFullYear();
  const rawCases = buildCases();
  const cases = rawCases.map((c, i) => {
    // 站内语义：gender 1=男 / 0=女；后端 sex 0=男 / 1=女
    const gender = c.sex === 0 ? 1 : 0;
    const birthStr = `${c.y}-${String(c.m).padStart(2, '0')}-${String(c.d).padStart(2, '0')}`;
    const vedic = VEDIC.calc(birthStr);
    if (!vedic) throw new Error(`VEDIC.calc 失败: ${birthStr}`);
    // 农历表范围守卫：越界日期前端返回 null（无结果），不是异常
    const lunar = TJMystic.lunar.solarToLunar(c.y, c.m, c.d);
    const outOfRange = lunar === null;
    // 紫微依赖农历年：越界时站内 buildChart 会解引用 null 抛错 → 记为 null（无结果）。
    // 非越界原因导致的异常必须原样抛出，不能被静默吞掉。
    let zwei = null;
    try {
      zwei = TJMystic.zwei.buildChart(c.y, c.m, c.d, c.h, gender);
    } catch (err) {
      if (!outOfRange) throw err;
      zwei = null;
    }
    return {
      id: i + 1,
      tag: c.tag,
      out_of_range: outOfRange,
      input: { year: c.y, month: c.m, day: c.d, hour: c.h, minute: 0, sex: c.sex },
      lunar,
      bazi: TJMystic.bazi.buildBazi(c.y, c.m, c.d, c.h, gender),
      zwei,
      vedic,
    };
  });

  const payload = {
    meta: {
      generator: 'scripts/gen_engine_vectors.mjs',
      source_engine: relative(process.cwd(), enginePath) || enginePath,
      source_vedic: relative(process.cwd(), vedicPath) || vedicPath,
      case_count: cases.length,
      current_year: currentYear,
      gender_semantics: '站内 gender: 1=男 / 0=女；后端 sex: 0=男 / 1=女（入口处转换）',
      float_tolerance: 1e-9,
      // 站内农历表覆盖范围（对应 JS `lunar.范围`）：门禁据此校验后端常量与守卫
      lunar_range: TJMystic.lunar.范围 || null,
      out_of_range_case_count: cases.filter((c) => c.out_of_range).length,
    },
    cases,
  };

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  console.log(`已生成 ${cases.length} 组 golden vectors → ${outPath}`);
  console.log(`  current_year = ${currentYear}（流年字段依赖）`);
  console.log(`  字节数 = ${Buffer.byteLength(JSON.stringify(payload), 'utf8')}`);
}

main();
