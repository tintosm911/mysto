"""吠陀星宿（Nakshatra）

逐行移植自 tianji-ge/assets/data/vedic.js（站内唯一真相源）。
站内「印度占星 · Nakshatra」模块的结果来自这份 JS，本模块与它逐字段一致，
由 scripts/check_engines.py + tools/engine_vectors.json 门禁守护。

对应 JS：calc(birth) + NAKSHATRAS / TITHIS / ZODIAC 三张表
"""
from typing import Dict, List, Optional

# [英文名, 中文意象, 主宰(星曜)]
NAKSHATRAS = [
    ["Ashwini", "马头", "计都(Ketu)"], ["Bharani", "承载", "金星"],
    ["Krittika", "剃刀", "太阳"], ["Rohini", "红之鹿", "月亮"],
    ["Mrigashira", "鹿头", "火星"], ["Ardra", "星泪", "罗睺(Rahu)"],
    ["Punarvasu", "复明弓", "木星"], ["Pushya", "莲花滋养", "土星"],
    ["Ashlesha", "卷蛇", "水星"], ["Magha", "王座", "计都(Ketu)"],
    ["Purva Phalguni", "前绯床", "金星"], ["Uttara Phalguni", "后绯床", "太阳"],
    ["Hasta", "巧手", "月亮"], ["Chitra", "宝珠", "火星"],
    ["Swati", "珊瑚轻风", "罗睺(Rahu)"], ["Vishakha", "双门", "木星"],
    ["Anuradha", "莲香", "土星"], ["Jyeshtha", "中伞", "水星"],
    ["Mula", "深根", "计都(Ketu)"], ["Purva Ashadha", "前祭象", "金星"],
    ["Uttara Ashadha", "后祭象", "太阳"], ["Shravana", "听闻之耳", "月亮"],
    ["Dhanishta", "天鼓", "火星"], ["Shatabhisha", "百医", "罗睺(Rahu)"],
    ["Purva Bhadrapada", "前焚双剑", "木星"], ["Uttara Bhadrapada", "后焚双人", "土星"],
    ["Revati", "丰鱼", "水星"],
]

TITHIS = [
    "Shukla Pratipada", "Shukla Dwitiya", "Shukla Tritiya", "Shukla Chaturthi",
    "Shukla Panchami", "Shukla Shashthi", "Shukla Saptami", "Shukla Ashtami",
    "Shukla Navami", "Shukla Dashami", "Shukla Ekadashi", "Shukla Dwadashi",
    "Shukla Trayodashi", "Shukla Chaturdashi", "Purnima", "Krishna Pratipada",
    "Krishna Dwitiya", "Krishna Tritiya", "Krishna Chaturthi", "Krishna Panchami",
    "Krishna Shashthi", "Krishna Saptami", "Krishna Ashtami", "Krishna Navami",
    "Krishna Dashami", "Krishna Ekadashi", "Krishna Dwadashi", "Krishna Trayodashi",
    "Krishna Chaturdashi", "Amavasya",
]

ZODIAC = ["白羊", "金牛", "双子", "巨蟹", "狮子", "处女", "天秤", "天蝎", "射手", "摩羯", "水瓶", "双鱼"]


def _to_int(part: str) -> Optional[int]:
    """把日期片段转成整数；非法返回 None（对应 JS Number() 得到 NaN 的情形）。"""
    text = (part or '').strip()
    if not text:
        return 0
    try:
        return int(text, 10)
    except ValueError:
        pass
    try:
        value = float(text)
    except ValueError:
        return None
    return int(value) if value.is_integer() else None


def calc(birth: str) -> Optional[Dict[str, object]]:
    """按出生日期定位星宿 / 太阴日宿 / 太阳星座。对应 JS `calc(birth)`。

    入参为 'YYYY-MM-DD' 形式的字符串（与站内日期选择框的取值格式一致）。
    日期非法时返回 None（对应 JS 返回 null）。
    """
    parts = str(birth or '').split('-')
    nums = [_to_int(p) for p in parts]
    if len(nums) < 3 or not nums[0] or not nums[1] or not nums[2]:
        return None
    year, month, day = nums[0], nums[1], nums[2]
    total_days = (year - 1900) * 365 + month * 30 + day
    nak_idx = total_days % 27
    tithi_idx = total_days % 30
    sun_idx = (((month - 1) * 31 + day) % 12 + 12) % 12
    return {
        'nak': NAKSHATRAS[nak_idx],
        'nak_idx': nak_idx + 1,
        'tithi': TITHIS[tithi_idx],
        'tithi_idx': tithi_idx + 1,
        'sun': ZODIAC[(sun_idx + 1) % 12],
    }


def vedic_nakshatra(year: int, month: int, day: int) -> Dict[str, object]:
    """吠陀星宿主入口（后端 chat 工具入口）。

    返回字段 = 站内 calc 全部字段 + 后端历史字段（向后兼容）。
    """
    birth = f'{year}-{month:02d}-{day:02d}'
    result = calc(birth)
    if result is None:
        return {'error': f'日期无效：{birth}', 'note': '请提供有效的公历出生日期。'}
    nak = result['nak']
    out: Dict[str, object] = dict(result)
    out['nakshatra'] = nak[0]
    out['ruler'] = nak[2]
    out['nakshatra_cn'] = nak[1]
    out['meaning'] = '吠陀星宿映射潜意识倾向与生命功课'
    out['note'] = ('月宿与太阴日按传统日程日数近似推算（27 日一宿 / 30 日一朔望日），'
                   '非真实恒星天文实测，仅供文化参考；结果与天机阁站内引擎完全一致。')
    return out
