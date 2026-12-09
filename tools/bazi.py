"""八字排盘

逐函数移植自 tianji-ge/assets/engines.js 的 `bazi` 模块（站内唯一真相源）。
站内 51 个模块的排盘结果都来自这份 JS，本模块与它逐字段一致，
由 scripts/check_engines.py + tools/engine_vectors.json 门禁守护。

对应 JS：getGanzhiForDate / getMonthGan / getShiGan / getShichen /
getShiShen / buildBazi

【排盘规则（与站内一致）】
- 年柱：公历年干支（不按立春分界）
- 月柱：公历月固定建月，正月建寅（不按节气分界）；月干取自年上起月五虎遁
- 日柱：以 2026-01-01 为基准按日偏移换算干支
- 时柱：五鼠遁起时干，时支按两小时一个时辰

【性别语义】
站内 buildBazi 的 `gender` 参数是 1=男 / 0=女（isMan = gender === 1），
而本模块对外入口 `bazi_chart(sex=...)` 沿用后端既有约定 0=男 / 1=女，
两者在入口处转换（sex → gender），详见 bazi_chart 的 docstring。
"""
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional

TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']
DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']
TG_IDX = {g: i for i, g in enumerate(TIANGAN)}
DZ_IDX = {z: i for i, z in enumerate(DIZHI)}

YIN_YANG = {
    '甲': '阳', '乙': '阴', '丙': '阳', '丁': '阴', '戊': '阳',
    '己': '阴', '庚': '阳', '辛': '阴', '壬': '阳', '癸': '阴',
}
# 年上起月（五虎遁）：甲己之年丙作首
WUHU = {
    '甲': '丙', '乙': '戊', '丙': '庚', '丁': '壬', '戊': '甲',
    '己': '丙', '庚': '戊', '辛': '庚', '壬': '壬', '癸': '甲',
}
# 日上起时（五鼠遁）：甲己还加甲
WUSHU = {
    '甲': '甲', '乙': '丙', '丙': '戊', '丁': '庚', '戊': '壬',
    '己': '甲', '庚': '丙', '辛': '戊', '壬': '庚', '癸': '壬',
}
SHI_SHEN = {
    '比肩阳': '比肩', '比肩阴': '劫财', '劫财阳': '劫财', '劫财阴': '比肩',
    '食神阳': '食神', '食神阴': '伤官', '伤官阳': '伤官', '伤官阴': '食神',
    '正财阳': '正财', '正财阴': '偏财', '偏财阳': '偏财', '偏财阴': '正财',
    '正官阳': '正官', '正官阴': '七杀', '七杀阳': '七杀', '七杀阴': '正官',
    '正印阳': '正印', '正印阴': '偏印', '偏印阳': '偏印', '偏印阴': '正印',
}
WUXING = {
    '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
    '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
}
WUXING_SHENG = {'木': '火', '火': '土', '土': '金', '金': '水', '水': '木'}
WUXING_KE = {'木': '土', '土': '水', '水': '火', '火': '金', '金': '木'}
DIZHI_CANG = {
    '子': ['癸'], '丑': ['己', '癸', '辛'], '寅': ['甲', '丙', '戊'], '卯': ['乙'],
    '辰': ['戊', '乙', '癸'], '巳': ['丙', '庚', '戊'], '午': ['丁', '己'], '未': ['己', '丁', '乙'],
    '申': ['庚', '壬', '戊'], '酉': ['辛'], '戌': ['戊', '辛', '丁'], '亥': ['壬', '甲'],
}


def _js_to_fixed(value: float, digits: int) -> str:
    """复刻 JS Number.prototype.toFixed（半值远离零取整），避免跨语言舍入差异。"""
    quant = Decimal(1).scaleb(-digits)
    dec = Decimal(value).quantize(quant, rounding=ROUND_HALF_UP)
    return f'{dec:.{digits}f}'


def get_ganzhi_for_date(year: int, month: int, day: int):
    """按日偏移换算日干支。对应 JS `getGanzhiForDate`（基准 2026-01-01 = 乙亥）。

    日干支标准式为 (JDN + 49) mod 60（锚点：1949-10-01 甲子、2000-01-01 戊午）。
    基准日支序取 11（亥）；原实现误取 3（卯），使日支恒偏 4 位。
    """
    delta = (date(year, month, day) - date(2026, 1, 1)).days
    tg_idx = (1 + delta) % 10
    dz_idx = (11 + delta) % 12
    return TIANGAN[tg_idx], DIZHI[dz_idx], tg_idx, dz_idx


def get_month_gan(tg_year: str) -> List[str]:
    """年上起月五虎遁，12 个月月干。对应 JS `getMonthGan`。"""
    first_idx = TG_IDX[WUHU[tg_year]]
    return [TIANGAN[(first_idx + i) % 10] for i in range(12)]


def get_shi_gan(day_tg: str, shichen_idx: int) -> str:
    """日上起时五鼠遁。对应 JS `getShiGan`。"""
    first_idx = TG_IDX[WUSHU[day_tg]]
    return TIANGAN[(first_idx + shichen_idx) % 10]


def get_shichen(hour: int) -> int:
    """时辰序号（0=子 … 11=亥），23 点归子时。对应 JS `getShichen`。"""
    if hour >= 23 or hour < 1:
        return 0
    if hour < 3:
        return 1
    if hour < 5:
        return 2
    if hour < 7:
        return 3
    if hour < 9:
        return 4
    if hour < 11:
        return 5
    if hour < 13:
        return 6
    if hour < 15:
        return 7
    if hour < 17:
        return 8
    if hour < 19:
        return 9
    if hour < 21:
        return 10
    return 11


def get_shi_shen(day_tg: str, other_tg: str) -> str:
    """以日干为基准取十神。对应 JS `getShiShen`。"""
    day_wx = WUXING[day_tg]
    other_wx = WUXING[other_tg]
    other_yy = YIN_YANG[other_tg]
    if day_wx == other_wx:
        relation = '比肩'
    elif WUXING_SHENG[day_wx] == other_wx:
        relation = '食神'
    elif WUXING_SHENG[other_wx] == day_wx:
        relation = '正印'
    elif WUXING_KE[day_wx] == other_wx:
        relation = '正财'
    elif WUXING_KE[other_wx] == day_wx:
        relation = '正官'
    else:
        relation = '比肩'
    return SHI_SHEN.get(f'{relation}{other_yy}', relation)


def build_bazi(year: int, month: int, day: int, hour: int, gender: int = 1,
               current_year: Optional[int] = None) -> Dict[str, object]:
    """站内 buildBazi 的 Python 移植，返回结构与 JS 完全一致。

    参数
    ----
    year, month, day, hour : 公历出生日期与小时
    gender : 站内语义，1=男 / 0=女（对应 JS `isMan = gender === 1`）
    current_year : 「流年」所取年份，默认取系统当前年（JS 用 new Date().getFullYear()）。
                   门禁比对时传入与 golden vectors 相同的年份以保证可复现。
    """
    gender = 1 if gender is None else gender
    year_tg = TIANGAN[((year - 4) % 10 + 10) % 10]
    year_dz = DIZHI[((year - 4) % 12 + 12) % 12]
    day_tg, day_dz, _, _ = get_ganzhi_for_date(year, month, day)
    monthly_gans = get_month_gan(year_tg)
    month_dz_idx = (month + 1) % 12
    # month_gans 下标 0 对应「寅月」（五虎遁起于寅），month_dz_idx 是地支序号（寅=2），
    # 相差 2 位；直接取 monthly_gans[month_dz_idx] 会让 1–10 月月干顺移 2 位。
    month_tg = monthly_gans[(month_dz_idx + 10) % 12]
    month_dz = DIZHI[month_dz_idx % 12]
    shichen_idx = get_shichen(hour)
    shi_tg = get_shi_gan(day_tg, shichen_idx)
    shi_dz = DIZHI[shichen_idx]

    bazi = {
        '年柱': year_tg + year_dz,
        '月柱': month_tg + month_dz,
        '日柱': day_tg + day_dz,
        '时柱': shi_tg + shi_dz,
    }
    bazi_raw = {
        '年': (year_tg, year_dz),
        '月': (month_tg, month_dz),
        '日': (day_tg, day_dz),
        '时': (shi_tg, shi_dz),
    }

    shi_shen_results = {}
    for pos, (tg, dz) in bazi_raw.items():
        shi_shen_results[f'{pos}干'] = [tg, get_shi_shen(day_tg, tg)]
        cangs = DIZHI_CANG.get(dz, [])
        shi_shen_results[f'{pos}支'] = [dz, [f'{c}{get_shi_shen(day_tg, c)}' for c in cangs]]

    all_gan = [year_tg, month_tg, day_tg, shi_tg]
    all_zhi_cang: List[str] = []
    for dz in (year_dz, month_dz, day_dz, shi_dz):
        all_zhi_cang.extend(DIZHI_CANG.get(dz, []))

    wx_count = {'木': 0.0, '火': 0.0, '土': 0.0, '金': 0.0, '水': 0.0}
    for g in all_gan:
        wx_count[WUXING[g]] += 1
    for g in all_zhi_cang:
        wx_count[WUXING[g]] += 0.5

    day_wx = WUXING[day_tg]
    sorted_wx = sorted(wx_count.items(), key=lambda kv: kv[1], reverse=True)
    rizhu_count = wx_count[day_wx] or 0
    rizhu_count += 0.5 * len([g for g in all_zhi_cang if WUXING[g] == day_wx])
    is_strong = rizhu_count >= 3.5

    if is_strong:
        yongshen = WUXING_KE[day_wx]
        xishen = WUXING_SHENG[day_wx]
        jishen = day_wx
    else:
        yongshen = WUXING_SHENG[day_wx]
        xishen = day_wx
        jishen = WUXING_KE[day_wx]

    year_yinyang = YIN_YANG[year_tg]
    is_yang = year_yinyang == '阳'
    is_man = gender == 1
    forward = (is_yang and is_man) or ((not is_yang) and (not is_man))
    start_age = 3
    dayun = []
    for i in range(8):
        if forward:
            yun_tg_idx = (TG_IDX[month_tg] + i + 1) % 10
            yun_dz_idx = (DZ_IDX[month_dz] + i + 1) % 12
        else:
            yun_tg_idx = ((TG_IDX[month_tg] - i - 1) % 10 + 10) % 10
            yun_dz_idx = ((DZ_IDX[month_dz] - i - 1) % 12 + 12) % 12
        yun_start = start_age + i * 10
        dayun.append({
            '大运': TIANGAN[yun_tg_idx] + DIZHI[yun_dz_idx],
            '年龄': f'{yun_start}-{yun_start + 9}岁',
        })

    if current_year is None:
        current_year = datetime.now().year
    liunian_tg = TIANGAN[((current_year - 4) % 10 + 10) % 10]
    liunian_dz = DIZHI[((current_year - 4) % 12 + 12) % 12]
    liunian = liunian_tg + liunian_dz

    cai_count = 0.0
    for tg, _ in bazi_raw.values():
        if get_shi_shen(day_tg, tg) in ('正财', '偏财'):
            cai_count += 1
    cai_count += len([g for g in all_zhi_cang
                      if get_shi_shen(day_tg, g) in ('正财', '偏财')]) * 0.3
    has_cai = cai_count >= 1.5

    guansha_count = 0
    for tg, _ in bazi_raw.values():
        if get_shi_shen(day_tg, tg) in ('正官', '七杀'):
            guansha_count += 1
    has_guansha = guansha_count >= 1

    shishang_count = 0
    for tg, _ in bazi_raw.values():
        if get_shi_shen(day_tg, tg) in ('食神', '伤官'):
            shishang_count += 1
    has_shishang = shishang_count >= 1

    mingge_level = '中等'
    if has_cai and has_guansha:
        mingge_level = '上等（财官双美）'
    if has_cai and has_shishang:
        mingge_level = '上等（伤官生财）'
    if (not has_cai) and (not has_guansha):
        mingge_level = '下等（财官缺位）'

    return {
        '四柱': bazi,
        '日主': f'{day_tg} {day_dz}',
        '日主五行': day_wx,
        '日主阴阳': YIN_YANG[day_tg],
        '十神': shi_shen_results,
        '五行旺衰': dict(sorted_wx),
        '日主力量': '偏强' if is_strong else '偏弱',
        '用神': yongshen,
        '喜神': xishen,
        '忌神': jishen,
        '是否身强': is_strong,
        '大运': dayun,
        '流年': liunian,
        '交易解读': {
            '命格': mingge_level,
            '财星': f'{"旺" if has_cai else "弱"} ({_js_to_fixed(cai_count, 1)})',
            '官杀': f'{"旺" if has_guansha else "弱"} ({_js_to_fixed(guansha_count, 0)})',
            '食伤': f'{"旺" if has_shishang else "弱"} ({_js_to_fixed(shishang_count, 0)})',
        },
    }


def bazi_chart(name: str, sex: int, year: int, month: int, day: int, hour: int,
               minute: int = 0, current_year: Optional[int] = None) -> Dict[str, object]:
    """八字排盘主入口（后端 chat 工具入口）。

    性别语义
    --------
    本函数沿用后端既有约定 **sex: 0=男 / 1=女**（agent.py 的工具定义如此声明）。
    站内 buildBazi 的 **gender: 1=男 / 0=女**（JS `isMan = gender === 1`）。
    两者相反，入口处按 sex → gender 转换后再调用引擎：
    ``gender = 1 if sex == 0 else 0``。

    返回字段 = 站内 buildBazi 全部字段 + 后端历史字段（向后兼容）。
    其中 ``四柱`` 为历史约定的字符串形式（"年 月 日 时"），
    站内 ``四柱`` 字典以 ``四柱明细`` 原样给出。
    """
    gender = 1 if sex == 0 else 0
    engine = build_bazi(year, month, day, hour, gender, current_year=current_year)
    pillars = engine['四柱']

    result: Dict[str, object] = {
        # —— 后端历史字段（保持向后兼容）——
        'name': name,
        'sex': '男' if sex == 0 else '女',
        'calendar': '公历',
        'birth': f'{year}年{month}月{day}日 {hour}时{minute}分',
        '四柱': f"{pillars['年柱']} {pillars['月柱']} {pillars['日柱']} {pillars['时柱']}",
        '年柱': pillars['年柱'],
        '月柱': pillars['月柱'],
        '日柱': pillars['日柱'],
        '时柱': pillars['时柱'],
        '日干': pillars['日柱'][0],
        # —— 站内引擎字段（与 tianji-ge 完全一致）——
        '四柱明细': pillars,
        '日主': engine['日主'],
        '日主五行': engine['日主五行'],
        '日主阴阳': engine['日主阴阳'],
        '十神': engine['十神'],
        '五行旺衰': engine['五行旺衰'],
        '日主力量': engine['日主力量'],
        '用神': engine['用神'],
        '喜神': engine['喜神'],
        '忌神': engine['忌神'],
        '是否身强': engine['是否身强'],
        '大运': engine['大运'],
        '流年': engine['流年'],
        '交易解读': engine['交易解读'],
        'note': ('排盘规则：年柱按公历年干支、月柱按公历月固定建月（正月建寅）、'
                 '日柱按儒略日基准换算干支、时柱按五鼠遁，四柱均未按节气分界；'
                 '结果与天机阁站内引擎完全一致。'),
    }
    return result
