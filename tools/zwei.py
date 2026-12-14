"""紫微斗数排盘

逐函数移植自 tianji-ge/assets/engines.js 的 `zwei` 模块（站内唯一真相源）。
站内 51 个模块的紫微盘都来自这份 JS，本模块与它逐字段一致，
由 scripts/check_engines.py + tools/engine_vectors.json 门禁守护。

对应 JS：gongToDz / buildChart（依赖 lunar.solarToLunar 与 bazi.getShichen）

【性别语义】
站内 buildChart 的 `gender` 参数是 1=男 / 0=女（gender === 1 ? '男' : '女'），
本模块对外入口 `zwei_chart(sex=...)` 沿用后端既有约定 0=男 / 1=女，
两者在入口处转换（sex → gender），详见 zwei_chart 的 docstring。
"""
import math
from typing import Dict, List, Optional

try:  # 兼容 `from tools import zwei` 与把 tools/ 当目录直接 import 两种用法
    from .bazi import DIZHI, TG_IDX, DZ_IDX, TIANGAN, get_shichen
    from .lunar import LUNAR_RANGE, solar_to_lunar
except ImportError:  # pragma: no cover
    from bazi import DIZHI, TG_IDX, DZ_IDX, TIANGAN, get_shichen
    from lunar import LUNAR_RANGE, solar_to_lunar


class LunarOutOfRangeError(ValueError):
    """公历日期超出站内农历表覆盖范围（1900-01-31 ~ 2101-01-28）。

    站内 JS `buildChart` 在 `solarToLunar` 返回 null 时会直接解引用 null 抛 TypeError；
    本移植改成语义清晰的领域异常，既不崩，也不凭空造农历污染命宫。
    """

GONG_NAMES = ['命宫', '兄弟宫', '夫妻宫', '子女宫', '财帛宫', '疾厄宫',
              '迁移宫', '交友宫', '官禄宫', '田宅宫', '福德宫', '父母宫']

NAYIN = {
    0: '金', 1: '金', 2: '火', 3: '火', 4: '木', 5: '木', 6: '水', 7: '水',
    8: '土', 9: '土', 10: '金', 11: '金', 12: '火', 13: '火', 14: '木', 15: '木',
    16: '水', 17: '水', 18: '土', 19: '土', 20: '金', 21: '金', 22: '火', 23: '火',
}
WUXING_JU_NAMES = {2: '水二局', 3: '木三局', 4: '金四局', 5: '土五局', 6: '火六局'}
SIHUA_YEAR = {
    '甲': {'廉贞': '化禄', '破军': '化权', '武曲': '化科', '太阳': '化忌'},
    '乙': {'天机': '化禄', '天梁': '化权', '紫微': '化科', '太阴': '化忌'},
    '丙': {'天同': '化禄', '天机': '化权', '文昌': '化科', '廉贞': '化忌'},
    '丁': {'太阴': '化禄', '天同': '化权', '天机': '化科', '巨门': '化忌'},
    '戊': {'贪狼': '化禄', '太阴': '化权', '右弼': '化科', '天机': '化忌'},
    '己': {'武曲': '化禄', '贪狼': '化权', '天梁': '化科', '文曲': '化忌'},
    '庚': {'太阳': '化禄', '武曲': '化权', '天同': '化科', '天相': '化忌'},
    '辛': {'巨门': '化禄', '太阳': '化权', '文曲': '化科', '文昌': '化忌'},
    '壬': {'天梁': '化禄', '紫微': '化权', '左辅': '化科', '武曲': '化忌'},
    '癸': {'破军': '化禄', '巨门': '化权', '太阴': '化科', '贪狼': '化忌'},
}
WUHU_Z = {
    '甲': '丙', '乙': '戊', '丙': '庚', '丁': '壬', '戊': '甲',
    '己': '丙', '庚': '戊', '辛': '庚', '壬': '壬', '癸': '甲',
}
TIAN_KUI = {
    '甲': '丑', '乙': '子', '丙': '亥', '丁': '酉', '戊': '丑',
    '己': '子', '庚': '丑', '辛': '午', '壬': '卯', '癸': '卯',
}
TIAN_YUE = {
    '甲': '未', '乙': '申', '丙': '酉', '丁': '亥', '戊': '未',
    '己': '申', '庚': '未', '辛': '巳', '壬': '酉', '癸': '酉',
}
LUCUN = {
    '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
    '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
}
HUOXING = {
    '甲': '卯', '乙': '丑', '丙': '寅', '丁': '巳', '戊': '巳',
    '己': '未', '庚': '酉', '辛': '亥', '壬': '子', '癸': '亥',
}
LINGXING = {
    '甲': '戌', '乙': '亥', '丙': '戌', '丁': '亥', '戊': '辰',
    '己': '巳', '庚': '未', '辛': '申', '壬': '巳', '癸': '巳',
}
TIANMA = {
    '子': '寅', '丑': '亥', '寅': '申', '卯': '巳', '辰': '寅', '巳': '亥',
    '午': '申', '未': '巳', '申': '寅', '酉': '亥', '戌': '申', '亥': '巳',
}
ZIWEI_OFFSETS = {'紫微': 0, '天机': -1, '太阳': -3, '武曲': -4, '天同': -5, '廉贞': -9}
TIANFU_OFFSETS = {'天府': 0, '太阴': 2, '贪狼': 3, '巨门': 4,
                  '天相': 5, '天梁': 6, '七杀': 7, '破军': 10}


def gong_to_dz(gong_idx: int, ming_pos: int) -> str:
    """宫位序号 → 地支。对应 JS `gongToDz`。"""
    return DIZHI[(gong_idx + ming_pos + 2) % 12]


def build_chart(year: int, month: int, day: int, hour: int, gender: int = 1) -> Dict[str, object]:
    """站内 buildChart 的 Python 移植，返回结构与 JS 完全一致。

    参数
    ----
    year, month, day, hour : 公历出生日期与小时
    gender : 站内语义，1=男 / 0=女

    越界
    ----
    公历日期超出站内农历表覆盖范围（`lunar.LUNAR_RANGE`）时抛
    `LunarOutOfRangeError`：农历年无从谈起，宁可明说「无结果」也不编造命宫。
    """
    gender = 1 if gender is None else gender
    lunar = solar_to_lunar(year, month, day)
    if lunar is None:
        raise LunarOutOfRangeError(
            f'日期 {year}-{month:02d}-{day:02d} 超出站内农历表覆盖范围'
            f'（{LUNAR_RANGE["起始公历"]} ~ {LUNAR_RANGE["结束公历"]}）'
        )
    lyr, lmo, lday = lunar['year'], lunar['month'], lunar['day']
    shichen_idx = get_shichen(hour)
    year_tg = TIANGAN[((lyr - 4) % 10 + 10) % 10]
    year_dz = DIZHI[((lyr - 4) % 12 + 12) % 12]
    ming_pos = (lmo - 1 + (12 - shichen_idx)) % 12
    ming_dz = gong_to_dz(0, ming_pos)
    yin_tg = WUHU_Z[year_tg]
    yin_tg_idx = TG_IDX[yin_tg]
    gong_tg = {}
    for i in range(12):
        dz = gong_to_dz(i, ming_pos)
        dz_idx = DZ_IDX[dz]
        if dz_idx >= 2:
            tg_idx = (yin_tg_idx + dz_idx - 2) % 10
        else:
            tg_idx = (yin_tg_idx + dz_idx + 10) % 10
        gong_tg[GONG_NAMES[i]] = TIANGAN[tg_idx]
    ming_tg = gong_tg['命宫']
    ming_tg_idx = TG_IDX[ming_tg]
    ming_dz_idx = DZ_IDX[ming_dz]
    nayin_pair = (ming_tg_idx * 6 + ming_dz_idx) % 60
    wuxing = NAYIN.get(math.floor(nayin_pair / 2), '土')
    ju_map = {'金': 4, '木': 3, '水': 2, '火': 6, '土': 5}
    ju_num = ju_map.get(wuxing, 2)
    wuxing_ju_name = WUXING_JU_NAMES[ju_num]
    ziwei_gong_base = math.ceil((lday + ju_num - 1) / ju_num)
    ziwei_pos = ((2 - (ziwei_gong_base - 1)) % 12 + 12) % 12
    zw_dz_idx = ziwei_pos
    tianfu_dz = (zw_dz_idx + 6) % 12
    ziwei_stars = {}
    for star, offset in ZIWEI_OFFSETS.items():
        pos = ((zw_dz_idx + offset) % 12 + 12) % 12
        gong_idx = ((pos - ming_pos) % 12 + 12) % 12
        ziwei_stars[star] = GONG_NAMES[gong_idx]
    tianfu_stars = {}
    for star, offset in TIANFU_OFFSETS.items():
        pos = (tianfu_dz + offset) % 12
        gong_idx = ((pos - ming_pos) % 12 + 12) % 12
        tianfu_stars[star] = GONG_NAMES[gong_idx]
    wenchang_dz = (4 + shichen_idx) % 12
    wenqu_dz = ((10 - shichen_idx) % 12 + 12) % 12
    zuofu_dz = (4 + lmo - 1) % 12
    youbi_dz = ((10 - lmo + 1) % 12 + 12) % 12
    fu_star_map = [
        ['文昌', GONG_NAMES[((DZ_IDX[DIZHI[wenchang_dz]] - ming_pos) % 12 + 12) % 12]],
        ['文曲', GONG_NAMES[((DZ_IDX[DIZHI[wenqu_dz]] - ming_pos) % 12 + 12) % 12]],
        ['左辅', GONG_NAMES[((DZ_IDX[DIZHI[zuofu_dz]] - ming_pos) % 12 + 12) % 12]],
        ['右弼', GONG_NAMES[((DZ_IDX[DIZHI[youbi_dz]] - ming_pos) % 12 + 12) % 12]],
        ['天魁', GONG_NAMES[((DZ_IDX[TIAN_KUI[year_tg]] - ming_pos) % 12 + 12) % 12]],
        ['天钺', GONG_NAMES[((DZ_IDX[TIAN_YUE[year_tg]] - ming_pos) % 12 + 12) % 12]],
        ['禄存', GONG_NAMES[((DZ_IDX[LUCUN[year_tg]] - ming_pos) % 12 + 12) % 12]],
        ['擎羊', GONG_NAMES[((DZ_IDX[DIZHI[(DZ_IDX[LUCUN[year_tg]] + 1) % 12]] - ming_pos) % 12 + 12) % 12]],
        ['陀罗', GONG_NAMES[((DZ_IDX[DIZHI[((DZ_IDX[LUCUN[year_tg]] - 1) % 12 + 12) % 12]] - ming_pos) % 12 + 12) % 12]],
        ['火星', GONG_NAMES[((DZ_IDX[HUOXING[year_tg]] - ming_pos) % 12 + 12) % 12]],
        ['铃星', GONG_NAMES[((DZ_IDX[LINGXING[year_tg]] - ming_pos) % 12 + 12) % 12]],
        ['地空', GONG_NAMES[((DZ_IDX[DIZHI[((4 - shichen_idx) % 12 + 12) % 12]] - ming_pos) % 12 + 12) % 12]],
        ['地劫', GONG_NAMES[((DZ_IDX[DIZHI[((10 - shichen_idx) % 12 + 12) % 12]] - ming_pos) % 12 + 12) % 12]],
        ['天马', GONG_NAMES[((DZ_IDX[TIANMA[year_dz]] - ming_pos) % 12 + 12) % 12]],
    ]
    gong_stars: Dict[str, List[str]] = {name: [] for name in GONG_NAMES}
    for star, gong_name in ziwei_stars.items():
        gong_stars[gong_name].append(star)
    for star, gong_name in tianfu_stars.items():
        gong_stars[gong_name].append(star)
    for star, gong_name in fu_star_map:
        gong_stars[gong_name].append(star)
    gong_sihua: Dict[str, List[str]] = {name: [] for name in GONG_NAMES}
    year_sihua = SIHUA_YEAR.get(year_tg, {})
    for star, hua_type in year_sihua.items():
        for gong_name in GONG_NAMES:
            if star in gong_stars[gong_name]:
                gong_sihua[gong_name].append(f'{star}{hua_type}')
    yinyang_year = '阳' if year_tg in ('甲', '丙', '戊', '庚', '壬') else '阴'
    forward = (yinyang_year == '阳' and gender == 1) or (yinyang_year == '阴' and gender == 0)
    daiyan_start_map = {2: 2, 3: 4, 4: 6, 5: 8, 6: 10}
    daiyan_start = daiyan_start_map.get(ju_num, 2)
    daiyan = []
    for i in range(12):
        pos = (ming_pos + i) % 12 if forward else ((ming_pos - i) % 12 + 12) % 12
        start_age = daiyan_start + i * 10
        daiyan.append({'宫': GONG_NAMES[pos], '起始年龄': start_age, '结束年龄': start_age + 9})
    patterns: List[str] = []
    ming_stars = gong_stars['命宫']
    if any(s in ('七杀', '破军', '贪狼') for s in ming_stars):
        patterns.append('杀破狼格 — 人生变动大，适合开拓型交易风格')
    if any(s in ('天机', '太阴', '天同', '天梁') for s in ming_stars):
        patterns.append('机月同梁格 — 适合精密分析、波段交易')
    if any(s in ('紫微', '天府', '天相', '廉贞', '武曲') for s in ming_stars):
        patterns.append('紫府相廉武 — 财格，适合趋势跟踪、价值投资')
    if '太阳' in ming_stars and '太阴' in ming_stars:
        patterns.append('日月并明格 — 阴阳协调，多市场通吃')
    if '天相' in ming_stars and ('擎羊' in ming_stars or '铃星' in ming_stars):
        patterns.append('刑囚夹印 — 易有法律或规则纠纷')
    if any(h.endswith('化禄') for h in gong_sihua['财帛宫']):
        patterns.append('财帛化禄 — 正财运强，交易为生者的好配置')
    if '天马' in gong_stars['迁移宫']:
        patterns.append('天马入迁移 — 适合跨市场、跨周期交易')
    if any(h.endswith('化忌') for h in gong_sihua['疾厄宫']):
        patterns.append('疾厄化忌 — 注意交易压力导致的身心疲劳')

    style_scores = {'纪律': 50, '灵活': 50, '心态': 50, '韧性': 50,
                    '风控': 50, '直觉': 50, '深度': 50, '执行力': 50}
    style_modifiers = {
        '武曲': [('纪律', 15), ('风控', 10)], '天府': [('纪律', 15), ('风控', 10)],
        '贪狼': [('灵活', 15), ('直觉', 10)], '破军': [('灵活', 15), ('直觉', 10)],
        '太阳': [('执行力', 10), ('直觉', 10)], '廉贞': [('执行力', 10), ('直觉', 10)],
        '天机': [('深度', 15), ('灵活', 5)], '太阴': [('深度', 15), ('灵活', 5)],
        '天同': [('心态', 20), ('风控', 10)], '天梁': [('心态', 20), ('风控', 10)],
        '七杀': [('执行力', 20), ('韧性', 15)], '天相': [('纪律', 10), ('风控', 15)],
        '紫微': [('纪律', 10), ('风控', 15)],
    }
    for gong_name in GONG_NAMES:
        for star in gong_stars[gong_name]:
            mods = style_modifiers.get(star)
            if mods:
                for k, v in mods:
                    style_scores[k] += v
    for gong_name in GONG_NAMES:
        gs = gong_stars[gong_name]
        if '文昌' in gs or '文曲' in gs:
            style_scores['深度'] += 8
        if '左辅' in gs or '右弼' in gs:
            style_scores['灵活'] += 5
        if '天魁' in gs or '天钺' in gs:
            style_scores['直觉'] += 8
        if '禄存' in gs:
            style_scores['心态'] += 5
        if any(s in ('擎羊', '陀罗', '火星', '铃星') for s in gs):
            style_scores['执行力'] += 5
            style_scores['风控'] -= 8
        if '地空' in gs or '地劫' in gs:
            style_scores['心态'] -= 5
            style_scores['灵活'] += 5
    for gong_name in GONG_NAMES:
        for hua in gong_sihua[gong_name]:
            if '化权' in hua:
                style_scores['执行力'] += 10
            if '化忌' in hua:
                style_scores['心态'] -= 10
                style_scores['风控'] -= 5
    for k in style_scores:
        style_scores[k] = max(0, min(100, style_scores[k]))

    return {
        '姓名': '',
        '性别': '男' if gender == 1 else '女',
        '公历': f'{year}-{month:02d}-{day:02d} {hour}:00',
        '农历': f'{year_tg}{year_dz}年 {lmo}月 {lday}日 {DIZHI[shichen_idx]}时',
        '命宫': '命宫',
        '命宫在地支盘位置': GONG_NAMES[ming_pos],
        '命宫天干': ming_tg,
        '命宫地支': ming_dz,
        '五行局': wuxing_ju_name,
        '紫微星': DIZHI[ziwei_pos],
        '生年四化': year_sihua,
        '大限': daiyan,
        '星曜': gong_stars,
        '四化': gong_sihua,
        '格局': patterns,
        '交易风格': style_scores,
        '关键宫位': {
            '命宫': gong_stars['命宫'],
            '财帛宫': gong_stars['财帛宫'],
            '官禄宫': gong_stars['官禄宫'],
            '福德宫': gong_stars['福德宫'],
            '迁移宫': gong_stars['迁移宫'],
            '夫妻宫': gong_stars['夫妻宫'],
            '疾厄宫': gong_stars['疾厄宫'],
            '田宅宫': gong_stars['田宅宫'],
        },
        '命宫四化': gong_sihua['命宫'],
        '财帛四化': gong_sihua['财帛宫'],
        '官禄四化': gong_sihua['官禄宫'],
        '福德四化': gong_sihua['福德宫'],
    }


def zwei_chart(year: int, month: int, day: int, hour: int, sex: int) -> Dict[str, object]:
    """紫微排盘主入口（后端 chat 工具入口）。

    性别语义
    --------
    本函数沿用后端既有约定 **sex: 0=男 / 1=女**（agent.py 的工具定义如此声明）。
    站内 buildChart 的 **gender: 1=男 / 0=女**。
    两者相反，入口处按 sex → gender 转换后再调用引擎：
    ``gender = 1 if sex == 0 else 0``。

    返回字段 = 站内 buildChart 全部字段 + 后端历史字段（向后兼容）。
    其中 ``命宫`` 取命宫地支（站内 buildChart 的同名字段是固定字符串 '命宫'，
    站内渲染实际用的是 命宫天干/命宫地支）。

    越界
    ----
    公历日期超出站内农历表覆盖范围时**不抛异常**，而是返回
    ``{'error': ..., 'note': ...}``（与 tools/vedic.py 的 vedic_nakshatra 同款），
    保证 chat 工具层不会崩，也不会凭空编造一张命盘。
    """
    gender = 1 if sex == 0 else 0
    try:
        chart = build_chart(year, month, day, hour, gender)
    except LunarOutOfRangeError as exc:
        return {
            'error': str(exc),
            'note': (f'站内农历表仅覆盖 {LUNAR_RANGE["起始公历"]} ~ {LUNAR_RANGE["结束公历"]}；'
                     '超出范围不予编造紫微盘，请核对出生日期。'),
        }
    result: Dict[str, object] = dict(chart)
    result['命宫'] = chart['命宫地支']
    result['主星'] = chart['星曜']['命宫']
    result['生年四化列表'] = [f'{star}{hua}' for star, hua in chart['生年四化'].items()]
    result['12宫主题'] = list(GONG_NAMES)
    result['note'] = ('紫微斗数排盘：命宫与十二宫星曜、四化、大限、交易风格评分，'
                       '与天机阁站内引擎完全一致（年柱取农历年干支）。')
    return result
