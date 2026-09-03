"""吠陀星宿 - 27 宿 + 月亮星位"""
NAKSHATRAS = [
    'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
    'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Phalguni', 'Hasta',
    'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha', 'Mula',
    'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanistha', 'Shatabhisha',
    'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
]


def vedic_nakshatra(year: int, month: int, day: int) -> dict:
    """简化：按日期查 27 宿"""
    idx = (year + month * 31 + day) % 27
    return {
        "nakshatra": NAKSHATRAS[idx],
        "ruler": ["Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu",
                  "Jupiter", "Saturn", "Mercury", "Ketu", "Venus", "Sun",
                  "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury",
                  "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu",
                  "Jupiter", "Saturn", "Mercury"][idx],
        "meaning": "吠陀星宿映射潜意识倾向与生命功课",
        "note": "MVP 简化版（按日期算 27 宿索引，非真实天体力学）",
    }
