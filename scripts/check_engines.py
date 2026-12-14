#!/usr/bin/env python3
"""天机道长 · 玄学引擎一致性门禁

用 tools/engine_vectors.json（由 scripts/gen_engine_vectors.mjs 在站内 JS 引擎上
生成）逐字段比对 Python 移植与站内 JS 的排盘结果：
八字 / 紫微 / 农历 / 吠陀，并额外校验后端 chat 入口的兼容层字段。

农历表范围守卫：站内 `solarToLunar` 对覆盖范围（1900-01-31 ~ 2101-01-28）之外的
公历日期返回 null，本移植必须返回 None，且紫微排盘必须「无结果」——前后端一致，
谁都不许编造农历。

用法：python scripts/check_engines.py [--vectors tools/engine_vectors.json]
退出码：0 = 全部一致；1 = 存在差异（打印具体输入 / 期望值 / 实际值）。
"""
import json
import os
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT not in sys.path:
    sys.path.insert(0, ROOT)

from tools import bazi as bazi_tool      # noqa: E402
from tools import lunar as lunar_tool    # noqa: E402
from tools import vedic as vedic_tool    # noqa: E402
from tools import zwei as zwei_tool      # noqa: E402

TOLERANCE = 1e-9
MIN_CASES = 400

# 站内农历表覆盖范围（必须与 JS `lunar.范围` 一致，越界一律「无结果」）
EXPECTED_LUNAR_RANGE = {
    '起始公历': '1900-01-31',
    '结束公历': '2101-01-28',
    '起始JDN': 2415051,
    '结束JDN': 2488462,
}

# 越界守卫必须锁住的样本：表头之前 + 表尾之后
REQUIRED_OUT_OF_RANGE_DATES = [
    (1900, 1, 1), (1900, 1, 30), (2101, 1, 29), (2101, 2, 1), (2200, 1, 1),
]

# 农历表内首末日：守卫不得误伤（仍须算出农历与命盘）
REQUIRED_BOUNDARY_DATES = [
    (1900, 1, 31), (2101, 1, 28),
]


def compare(expected, actual, path, diffs):
    """递归逐字段比对；数值按 TOLERANCE 容差比较。"""
    if isinstance(expected, bool) or isinstance(actual, bool):
        if expected is not actual:
            diffs.append((path, expected, actual))
        return
    if isinstance(expected, (int, float)) and isinstance(actual, (int, float)):
        if abs(float(expected) - float(actual)) > TOLERANCE:
            diffs.append((path, expected, actual))
        return
    if isinstance(expected, dict):
        if not isinstance(actual, dict):
            diffs.append((path, expected, actual))
            return
        for key in expected:
            if key not in actual:
                diffs.append((f'{path}.{key}', expected[key], '<缺失>'))
            else:
                compare(expected[key], actual[key], f'{path}.{key}', diffs)
        for key in actual:
            if key not in expected:
                diffs.append((f'{path}.{key}', '<无此字段>', actual[key]))
        return
    if isinstance(expected, list):
        if not isinstance(actual, list):
            diffs.append((path, expected, actual))
            return
        if len(expected) != len(actual):
            diffs.append((f'{path}（长度）', len(expected), len(actual)))
            return
        for i, (exp, act) in enumerate(zip(expected, actual)):
            compare(exp, act, f'{path}[{i}]', diffs)
        return
    if expected != actual:
        diffs.append((path, expected, actual))


def is_out_of_range(case):
    """该样本是否落在站内农历表覆盖范围之外（前端 lunar 为 null 即越界）。"""
    return bool(case.get('out_of_range', case.get('lunar') is None))


def check_lunar_range(meta):
    """核对后端农历表覆盖范围常量：既要对上站内 JS `lunar.范围`，也要对上基准值。"""
    problems = []
    backend = lunar_tool.lunar_range()
    if backend != dict(lunar_tool.LUNAR_RANGE):
        problems.append(f'lunar_range() 与 LUNAR_RANGE 常量不一致：{backend} vs {lunar_tool.LUNAR_RANGE}')
    for key, expected in EXPECTED_LUNAR_RANGE.items():
        if backend.get(key) != expected:
            problems.append(f'农历表范围 {key} = {backend.get(key)!r}，期望 {expected!r}')
    frontend = meta.get('lunar_range')
    if frontend is None:
        problems.append('vectors meta 缺少 lunar_range，无法核对站内覆盖范围')
    elif dict(frontend) != backend:
        problems.append(f'后端农历表范围与站内不一致：{backend} vs {frontend}')
    return problems


def check_out_of_range(case, year, month, day, hour, sex):
    """越界样本：前后端必须一致地「无结果」（前端 null / 后端 None），一律不许编造。"""
    diffs = []
    # 1) 前端 vectors 侧：农历与紫微都应是「无结果」
    if case.get('lunar') is not None:
        diffs.append(('lunar（越界应为 null）', None, case.get('lunar')))
    if case.get('zwei') is not None:
        diffs.append(('zwei（越界应为 null）', None, case.get('zwei')))
    # 2) 后端农历：必须返回 None（不得返回负日或凭空造出的农历年）
    actual_lunar = lunar_tool.solar_to_lunar(year, month, day)
    if actual_lunar is not None:
        diffs.append(('lunar（越界应为 None）', None, actual_lunar))
    # 3) 后端紫微引擎层：必须抛领域异常，不得编造命盘
    gender = 1 if sex == 0 else 0
    try:
        zwei_tool.build_chart(year, month, day, hour, gender)
        diffs.append(('zwei（越界应抛 LunarOutOfRangeError）', 'LunarOutOfRangeError', '返回了命盘'))
    except zwei_tool.LunarOutOfRangeError:
        pass
    except Exception as exc:
        diffs.append(('zwei（越界应抛 LunarOutOfRangeError）', 'LunarOutOfRangeError',
                      f'{type(exc).__name__}: {exc}'))
    # 4) 后端 chat 入口：必须返回明确错误结构，不得崩
    try:
        zchart = zwei_tool.zwei_chart(year, month, day, hour, sex)
    except Exception as exc:
        diffs.append(('zwei_chart（越界应返回 error 结构）', 'error',
                      f'{type(exc).__name__}: {exc}'))
        return diffs
    if not isinstance(zchart, dict) or 'error' not in zchart:
        diffs.append(('zwei_chart（越界应返回 error 结构）', 'error',
                      zchart if not isinstance(zchart, dict) else sorted(zchart.keys())))
    return diffs


def check_coverage(cases):
    """样本覆盖度自检，避免「用极少样本也能通过门禁」。"""
    problems = []
    if len(cases) < MIN_CASES:
        problems.append(f'样本数 {len(cases)} < {MIN_CASES}')
    years = [c['input']['year'] for c in cases]
    hours = {c['input']['hour'] for c in cases}
    sexes = {c['input']['sex'] for c in cases}
    if min(years) > 1901:
        problems.append(f'样本未覆盖 1900 年代（最小年 {min(years)}）')
    if max(years) < 2099:
        problems.append(f'样本未覆盖 2090 年代（最大年 {max(years)}）')
    missing_hours = sorted(set(range(24)) - hours)
    if missing_hours:
        problems.append(f'时辰未全覆盖，缺 {missing_hours}')
    if sexes != {0, 1}:
        problems.append(f'性别未覆盖两种：{sorted(sexes)}')
    if not any(c['input']['month'] == 2 and c['input']['day'] == 29 for c in cases):
        problems.append('样本未覆盖闰日 2/29')
    if not any(c['input']['month'] == 12 and c['input']['day'] == 31 for c in cases):
        problems.append('样本未覆盖 12/31（跨年）')
    if not any(c['input']['month'] == 1 and c['input']['day'] == 1 for c in cases):
        problems.append('样本未覆盖 1/1（跨年）')
    if not any(c['input']['month'] == 2 and c['input']['day'] in (3, 4, 5) for c in cases):
        problems.append('样本未覆盖立春前后（2/3-2/5）')
    # 农历表范围守卫覆盖度：越界样本必须齐全，表内首末日必须齐全（守卫不得误伤）
    dates = {(c['input']['year'], c['input']['month'], c['input']['day']) for c in cases}
    out_dates = {(c['input']['year'], c['input']['month'], c['input']['day'])
                 for c in cases if is_out_of_range(c)}
    for d in REQUIRED_OUT_OF_RANGE_DATES:
        if d not in out_dates:
            problems.append(f'越界样本缺失：{d[0]}-{d[1]:02d}-{d[2]:02d}')
    for d in REQUIRED_BOUNDARY_DATES:
        if d not in dates:
            problems.append(f'农历表边界样本缺失：{d[0]}-{d[1]:02d}-{d[2]:02d}')
    return problems


def main():
    vectors_path = os.path.join(ROOT, 'tools', 'engine_vectors.json')
    args = sys.argv[1:]
    if '--vectors' in args:
        vectors_path = args[args.index('--vectors') + 1]

    if not os.path.exists(vectors_path):
        print(f'=== FAIL ===  找不到 golden vectors：{vectors_path}')
        print('请先运行：node scripts/gen_engine_vectors.mjs --engine <engines.js> '
              '--vedic <vedic.js> --out tools\\engine_vectors.json')
        return 1

    with open(vectors_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    meta = data.get('meta', {})
    cases = data.get('cases', [])
    current_year = meta.get('current_year')

    problems = check_coverage(cases)
    problems += check_lunar_range(meta)
    if problems:
        print('=== FAIL ===  样本覆盖度 / 农历表范围常量自检未通过：')
        for p in problems:
            print('  · ' + p)
        return 1

    total_diffs = []
    per_engine = Counter()
    out_of_range_count = 0
    for case in cases:
        inp = case['input']
        year, month, day = inp['year'], inp['month'], inp['day']
        hour, minute, sex = inp['hour'], inp.get('minute', 0), inp['sex']
        gender = 1 if sex == 0 else 0

        diffs = []
        out_of_range = is_out_of_range(case)
        if out_of_range:
            out_of_range_count += 1

        # 1) 农历（越界样本：前后端必须一致地「无结果」）
        if out_of_range:
            diffs.extend(check_out_of_range(case, year, month, day, hour, sex))
        else:
            compare(case['lunar'], lunar_tool.solar_to_lunar(year, month, day), 'lunar', diffs)

        # 2) 八字（引擎层）
        bazi_engine = bazi_tool.build_bazi(year, month, day, hour, gender,
                                            current_year=current_year)
        compare(case['bazi'], bazi_engine, 'bazi', diffs)

        # 3) 八字（chat 入口兼容层）
        chart = bazi_tool.bazi_chart('测试', sex, year, month, day, hour, minute,
                                     current_year=current_year)
        pillars = case['bazi']['四柱']
        compare({
            '四柱': f"{pillars['年柱']} {pillars['月柱']} {pillars['日柱']} {pillars['时柱']}",
            '年柱': pillars['年柱'],
            '月柱': pillars['月柱'],
            '日柱': pillars['日柱'],
            '时柱': pillars['时柱'],
            '日干': pillars['日柱'][0],
            '四柱明细': pillars,
            '日主': case['bazi']['日主'],
            '日主五行': case['bazi']['日主五行'],
            '日主阴阳': case['bazi']['日主阴阳'],
            '十神': case['bazi']['十神'],
            '五行旺衰': case['bazi']['五行旺衰'],
            '日主力量': case['bazi']['日主力量'],
            '用神': case['bazi']['用神'],
            '喜神': case['bazi']['喜神'],
            '忌神': case['bazi']['忌神'],
            '是否身强': case['bazi']['是否身强'],
            '大运': case['bazi']['大运'],
            '流年': case['bazi']['流年'],
            '交易解读': case['bazi']['交易解读'],
        }, {k: chart[k] for k in (
            '四柱', '年柱', '月柱', '日柱', '时柱', '日干', '四柱明细', '日主',
            '日主五行', '日主阴阳', '十神', '五行旺衰', '日主力量', '用神', '喜神',
            '忌神', '是否身强', '大运', '流年', '交易解读')}, 'bazi_chart', diffs)

        # 4) 紫微（越界样本已在上方断言「无结果」，此处不比对盘面）
        if not out_of_range:
            zwei_engine = zwei_tool.build_chart(year, month, day, hour, gender)
            compare(case['zwei'], zwei_engine, 'zwei', diffs)

            # 5) 紫微（chat 入口兼容层）
            zchart = zwei_tool.zwei_chart(year, month, day, hour, sex)
            # chat 层把站内固定字符串 '命宫' 换成命宫地支，单独校验
            compare({k: v for k, v in case['zwei'].items() if k != '命宫'},
                    {k: zchart[k] for k in case['zwei'].keys() if k != '命宫'},
                    'zwei_chart', diffs)
            compare(case['zwei']['命宫地支'], zchart['命宫'], 'zwei_chart.命宫', diffs)
            compare(case['zwei']['星曜']['命宫'], zchart['主星'], 'zwei_chart.主星', diffs)

        # 6) 吠陀
        birth = f'{year}-{month:02d}-{day:02d}'
        compare(case['vedic'], vedic_tool.calc(birth), 'vedic', diffs)
        vchart = vedic_tool.vedic_nakshatra(year, month, day)
        compare(case['vedic'], {k: vchart[k] for k in case['vedic'].keys()}, 'vedic_nakshatra', diffs)
        compare(case['vedic']['nak'][0], vchart['nakshatra'], 'vedic_nakshatra.nakshatra', diffs)
        compare(case['vedic']['nak'][2], vchart['ruler'], 'vedic_nakshatra.ruler', diffs)

        if diffs:
            total_diffs.append((case, diffs))
        for path, _exp, _act in diffs:
            per_engine[path.split('.')[0]] += 1

    print(f'样本组数：{len(cases)}（golden vectors：{os.path.relpath(vectors_path, ROOT)}）')
    print(f'其中越界样本：{out_of_range_count} 组（前后端须一致地「无结果」）')
    print(f'比对范围：lunar / bazi（引擎层 + chat 兼容层）/ zwei（引擎层 + chat 兼容层）/ vedic（引擎层 + chat 兼容层）')
    print(f'浮点容差：{TOLERANCE}')

    if not total_diffs:
        print('=== PASS ===  Python 移植与站内 JS 引擎逐字段完全一致。')
        return 0

    print(f'\n=== FAIL ===  {len(total_diffs)} 组样本存在差异，共 {sum(len(d) for _, d in total_diffs)} 处：\n')
    for case, diffs in total_diffs[:10]:
        inp = case['input']
        print(f"  #{case['id']} [{case['tag']}] 输入：{inp['year']}-{inp['month']:02d}-{inp['day']:02d} "
              f"{inp['hour']:02d}时 sex={inp['sex']}")
        for path, exp, act in diffs[:12]:
            print(f'      {path}\n        期望: {exp!r}\n        实际: {act!r}')
        if len(diffs) > 12:
            print(f'      …另有 {len(diffs) - 12} 处差异')
        print()
    if len(total_diffs) > 10:
        print(f'  …另有 {len(total_diffs) - 10} 组样本存在差异')
    print('差异分布：' + ', '.join(f'{k}={v}' for k, v in per_engine.most_common()))
    return 1


if __name__ == '__main__':
    sys.exit(main())
