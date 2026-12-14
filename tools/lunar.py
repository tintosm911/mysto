"""农历换算（公历 → 农历）

逐行移植自 tianji-ge/assets/engines.js 的 `lunar` 模块（唯一真相源）。
站内 51 个模块的农历结果都来自这份 JS，本模块与它保持逐字段一致，
由 scripts/check_engines.py + tools/engine_vectors.json 门禁守护。

对应 JS：jdFromGregorian / jdToGregorian / lunarMonthDays / leapMonth /
lunarYearDays / leapDays / ganZhiOf / solarToLunar / LUNAR_RANGE

【范围守卫】
站内农历表只覆盖 1900-01-31 ~ 2101-01-28（BASE_JD ~ LUNAR_TABLE_END_JD）。
超出覆盖范围的公历日期，`solar_to_lunar` 一律返回 None（对应 JS 返回 null），
不予编造：
  · 表头之前（如 1900-01-01）→ offset 为负，会算出「初一 −29 日」这种负日；
  · 表尾之后（如 2101-01-29 起）→ LUNAR_INFO 已无该年数据，会按「348 天年 +
    每月 29 天」凭空造出一套**不存在的农历**（实测 2101-02-01 被算成 2101 正月初四）。
两者都会污染紫微命宫 / 称骨骨重 / 万年历，必须明说「不在覆盖范围」而不是硬算。
"""
from typing import Dict, Optional

# 1900-2100 年农历数据表（bit16-4: 每月大小，bit4-0: 闰月月份，bit16: 闰月大小）
LUNAR_INFO = [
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
    0x0d520,
]

# 农历基准日：1900-01-31 = 庚子年正月初一（JDN 2415051，标准 calendar.js 约定）
BASE_JD = 2415051
DIZHI_ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪']
TIANGAN_L = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
DIZHI_L = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']


def jd_from_gregorian(year: int, month: int, day: int) -> int:
    """儒略日（JDN）。对应 JS `jdFromGregorian`（整数除法向下取整）。"""
    a = (14 - month) // 12
    y = year + 4800 - a
    m = month + 12 * a - 3
    return (day + (153 * m + 2) // 5 + 365 * y + y // 4 - y // 100 + y // 400 - 32045)


def jd_to_gregorian(jd: int) -> Dict[str, int]:
    """儒略日（JDN）→ 公历。对应 JS `jdToGregorian`（整数除法向下取整）。"""
    a = jd + 32044
    b = (4 * a + 3) // 146097
    c = a - (146097 * b) // 4
    d = (4 * c + 3) // 1461
    e = c - (1461 * d) // 4
    m = (5 * e + 2) // 153
    return {
        'year': 100 * b + d - 4800 + m // 10,
        'month': m + 3 - 12 * (m // 10),
        'day': e - (153 * m + 2) // 5 + 1,
    }


def _info(year: int) -> int:
    """取该年的农历数据位。

    站内表 LUNAR_INFO 只覆盖 1900-2100；越界时 JS 取到 undefined，
    位运算结果等价于 0（NaN & 1 = 0，undefined & 0xf = 0），
    此处按同样语义返回 0，保证与站内结果逐字段一致。
    """
    idx = year - 1900
    if 0 <= idx < len(LUNAR_INFO):
        return LUNAR_INFO[idx]
    return 0


def lunar_month_days(year: int, month: int) -> int:
    """农历某月天数（大月 30 / 小月 29）。对应 JS `lunarMonthDays`。"""
    info = _info(year)
    return 30 if (info >> (16 - month)) & 1 else 29


def leap_month(year: int) -> int:
    """该农历年的闰月月份（0 = 无闰月）。对应 JS `leapMonth`。"""
    return _info(year) & 0xF


def lunar_year_days(year: int) -> int:
    """该农历年的总天数。对应 JS `lunarYearDays`。"""
    total = 348
    info = _info(year)
    if leap_month(year):
        total += leap_days(year)
    i = 0x8000
    while i > 0x8:  # JS: for (i = 0x8000; i > 0x8; i >>= 1)
        total += 1 if (info & i) else 0
        i >>= 1
    return total


def leap_days(year: int) -> int:
    """闰月天数。对应 JS `leapDays`。"""
    if leap_month(year) == 0:
        return 0
    return 30 if (_info(year) & 0x10000) else 29


def gan_zhi_of(year: int) -> str:
    """农历年干支。对应 JS `ganZhiOf`。"""
    tg = TIANGAN_L[((year - 4) % 10 + 10) % 10]
    dz = DIZHI_L[((year - 4) % 12 + 12) % 12]
    return tg + dz


# 站内农历表覆盖的最后一天（JDN）：累加 1900–2100 各农历年的天数。
# 对应 JS `LUNAR_TABLE_END_JD`。
LUNAR_TABLE_END_JD = BASE_JD + sum(
    lunar_year_days(y) for y in range(1900, 1900 + len(LUNAR_INFO))
) - 1


def _format_gregorian(d: Dict[str, int]) -> str:
    """公历 → 'YYYY-MM-DD'。对应 JS `LUNAR_RANGE` 里的 `${y}-${p(m)}-${p(d)}`。"""
    return f"{d['year']:04d}-{d['month']:02d}-{d['day']:02d}"


# 农历表覆盖范围。对应 JS `LUNAR_RANGE`（站内以 `lunar.范围` 导出）。
LUNAR_RANGE: Dict[str, object] = {
    '起始公历': _format_gregorian(jd_to_gregorian(BASE_JD)),
    '结束公历': _format_gregorian(jd_to_gregorian(LUNAR_TABLE_END_JD)),
    '起始JDN': BASE_JD,
    '结束JDN': LUNAR_TABLE_END_JD,
}


def lunar_range() -> Dict[str, object]:
    """农历表覆盖范围（供上层提示用）。对应 JS `lunar.范围`。

    返回副本，避免调用方改坏模块常量。
    """
    return dict(LUNAR_RANGE)


def solar_to_lunar(year: int, month: int, day: int) -> Optional[Dict[str, object]]:
    """公历 → 农历。对应 JS `solarToLunar`。

    超出站内农历表覆盖范围（见 `LUNAR_RANGE`）时返回 None（对应 JS 返回 null），
    不予编造：表头之前会算出负日，表尾之后会凭空造出一套不存在的农历。

    返回：{'year': 农历年, 'month': 农历月, 'leap': 是否闰月,
           'day': 农历日, 'ganzhi': 农历年干支, 'zodiac': 生肖}
    """
    jd = jd_from_gregorian(year, month, day)
    if jd < BASE_JD or jd > LUNAR_TABLE_END_JD:
        return None
    offset = jd - BASE_JD
    l_year = 1900
    while offset >= lunar_year_days(l_year):
        offset -= lunar_year_days(l_year)
        l_year += 1
    leap = leap_month(l_year)
    # 展开本农历年的月份序列：正月…十二月，同名月之后紧跟闰月
    # （例：2023 年为 正月、二月、闰二月、三月…；闰月必须排在同名月之后）
    months = []
    for m in range(1, 13):
        months.append((m, False, lunar_month_days(l_year, m)))
        if leap != 0 and m == leap:
            months.append((m, True, leap_days(l_year)))
    l_month = 1
    is_leap = False
    for mm, ml, mdays in months:
        if offset < mdays:
            l_month = mm
            is_leap = ml
            break
        offset -= mdays
    l_day = offset + 1
    ganzhi = gan_zhi_of(l_year)
    zodiac = DIZHI_ZODIAC[((l_year - 4) % 12 + 12) % 12]
    return {
        'year': l_year,
        'month': l_month,
        'leap': is_leap,
        'day': l_day,
        'ganzhi': ganzhi,
        'zodiac': zodiac,
    }
