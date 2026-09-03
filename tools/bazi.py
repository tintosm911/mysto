"""八字排盘工具（简化版，用 Pillow + 自写算法；完整算法可用 tianji-ge 的 JS 版）"""
from datetime import datetime

# 60 甲子纳音表（简化）
HEAVENLY_STEMS = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸']
EARTHLY_BRANCHES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥']

# 时辰映射
HOUR_TO_BRANCH = {
    23: '子', 0: '子',
    1: '丑', 2: '丑',
    3: '寅', 4: '寅',
    5: '卯', 6: '卯',
    7: '辰', 8: '辰',
    9: '巳', 10: '巳',
    11: '午', 12: '午',
    13: '未', 14: '未',
    15: '申', 16: '申',
    17: '酉', 18: '酉',
    19: '戌', 20: '戌',
    21: '亥', 22: '亥',
}


def stem_branch(year: int, month: int, day: int, hour: int) -> dict:
    """简化八字：仅取年柱+日柱（精确日柱需查万年历）"""
    # 年柱
    year_offset = (year - 4) % 60
    year_pillar = HEAVENLY_STEMS[year_offset % 10] + EARTHLY_BRANCHES[year_offset % 12]

    # 日柱：粗略算法（仅作 demo，不精确）
    import math
    day_offset = (year * 365 + month * 30 + day) % 60
    day_pillar = HEAVENLY_STEMS[day_offset % 10] + EARTHLY_BRANCHES[day_offset % 12]

    # 月柱：粗略
    month_pillar = HEAVENLY_STEMS[(year_offset * 2 + month) % 10] + EARTHLY_BRANCHES[(month + 1) % 12]

    # 时柱
    hour_branch = HOUR_TO_BRANCH.get(hour, '子')
    hour_pillar = HEAVENLY_STEMS[(day_offset * 2 + EARTHLY_BRANCHES.index(hour_branch)) % 10] + hour_branch

    return {
        "year": year_pillar,
        "month": month_pillar,
        "day": day_pillar,
        "hour": hour_pillar,
    }


def bazi_chart(name: str, sex: int, year: int, month: int, day: int, hour: int, minute: int = 0) -> dict:
    """八字排盘主入口"""
    pillars = stem_branch(year, month, day, hour)
    sex_str = "男" if sex == 0 else "女"
    calendar_str = "公历"
    return {
        "name": name,
        "sex": sex_str,
        "calendar": calendar_str,
        "birth": f"{year}年{month}月{day}日 {hour}时{minute}分",
        "四柱": f"{pillars['year']} {pillars['month']} {pillars['day']} {pillars['hour']}",
        "年柱": pillars['year'],
        "月柱": pillars['month'],
        "日柱": pillars['day'],
        "时柱": pillars['hour'],
        "日主": pillars['day'][0],  # 日干
        "note": "MVP 简化版（仅年柱+日柱+月柱+时柱），精确日柱需调用完整万年历算法",
    }
