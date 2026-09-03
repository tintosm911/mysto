"""天机道长 · 产品定价（4 类产品 × 3 渠道）"""
from typing import Dict, List

# 产品定义：type / 名称 / 描述 / 各渠道价格
PRODUCTS: Dict[str, Dict] = {
    "single": {
        "type": "single",
        "name": "单次详批",
        "name_en": "Single Reading",
        "description": "1 次完整八字 / 紫微 / 解梦 / 起卦详批",
        "description_en": "1 complete Bazi / ZWDS / Dream / Hexagram reading",
        "cny_cents": 990,        # ¥9.9
        "usd_cents": 150,        # $1.50
        "duration_days": None,   # 一次性
        "unlock_count": 1,
        "icon": "🔮",
    },
    "monthly": {
        "type": "monthly",
        "name": "月度会员",
        "name_en": "Monthly Pass",
        "description": "30 天无限次问命 + 真后端 DeepSeek",
        "description_en": "30-day unlimited + DeepSeek real backend",
        "cny_cents": 2900,       # ¥29
        "usd_cents": 400,        # $4
        "duration_days": 30,
        "unlock_count": None,    # 不限次
        "icon": "📅",
    },
    "yearly": {
        "type": "yearly",
        "name": "年度会员",
        "name_en": "Yearly Pass",
        "description": "365 天无限次问命 + 真后端（省 ¥49 / $9）",
        "description_en": "365-day unlimited + DeepSeek (save 16%)",
        "cny_cents": 29900,      # ¥299
        "usd_cents": 3900,       # $39
        "duration_days": 365,
        "unlock_count": None,
        "icon": "🎁",
    },
    "tip_6": {
        "type": "tip",
        "name": "打赏 ¥6",
        "name_en": "Tip ¥6 / $1",
        "description": "支持道长继续修行（不打赏也可用基础功能）",
        "description_en": "Support the Daoist (base features always free)",
        "cny_cents": 600,        # ¥6
        "usd_cents": 100,        # $1
        "duration_days": None,
        "unlock_count": None,
        "icon": "🙏",
    },
    "tip_18": {
        "type": "tip",
        "name": "打赏 ¥18",
        "name_en": "Tip ¥18 / $3",
        "description": "感谢道长指点之恩",
        "description_en": "Thanks for guidance",
        "cny_cents": 1800,
        "usd_cents": 300,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🙏",
    },
    "tip_66": {
        "type": "tip",
        "name": "打赏 ¥66",
        "name_en": "Tip ¥66 / $9",
        "description": "大善缘！愿道长福寿绵长",
        "description_en": "Great virtue! May the Daoist be blessed",
        "cny_cents": 6600,
        "usd_cents": 900,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🙏",
    },
    "tip_128": {
        "type": "tip",
        "name": "打赏 ¥128",
        "name_en": "Tip ¥128 / $18",
        "description": "道业之赞，天机道长铭记在心",
        "description_en": "Karma noted, the Daoist remembers",
        "cny_cents": 12800,
        "usd_cents": 1800,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🙏",
    },
    "wish_6": {
        "type": "wish",
        "name": "许愿 ¥6",
        "name_en": "Wish ¥6 / $1",
        "description": "投币入池 · 写下心愿",
        "description_en": "Cast a wish into the pool",
        "cny_cents": 600,
        "usd_cents": 100,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🪙",
    },
    "wish_18": {
        "type": "wish",
        "name": "许愿 ¥18",
        "name_en": "Wish ¥18 / $3",
        "description": "投币入池 · 写下心愿",
        "description_en": "Cast a wish into the pool",
        "cny_cents": 1800,
        "usd_cents": 300,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🪙",
    },
    "wish_66": {
        "type": "wish",
        "name": "许愿 ¥66",
        "name_en": "Wish ¥66 / $9",
        "description": "投币入池 · 写下心愿",
        "description_en": "Cast a wish into the pool",
        "cny_cents": 6600,
        "usd_cents": 900,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🪙",
    },
    "wish_128": {
        "type": "wish",
        "name": "许愿 ¥128",
        "name_en": "Wish ¥128 / $18",
        "description": "投币入池 · 写下心愿",
        "description_en": "Cast a wish into the pool",
        "cny_cents": 12800,
        "usd_cents": 1800,
        "duration_days": None,
        "unlock_count": None,
        "icon": "🪙",
    },
}


# 渠道选择路由
def pick_channel(user_currency_hint: str = "auto", user_country: str = "CN") -> str:
    """根据用户位置/货币选最合适的渠道

    Returns: 'hupijiao' / 'lemonsqueezy' / 'coinbase'
    """
    if user_country in ("CN", "HK", "MO", "TW"):
        return "hupijiao"
    # 加密友好地区 + 海外
    if user_currency_hint == "crypto":
        return "coinbase"
    return "lemonsqueezy"


def get_product_list(channel: str = None) -> List[Dict]:
    """获取产品列表（前端展示用）"""
    result = []
    for key, p in PRODUCTS.items():
        item = {
            "key": key,
            "type": p["type"],
            "name": p["name"],
            "description": p["description"],
            "cny_price": p["cny_cents"] / 100,
            "usd_price": p["usd_cents"] / 100,
            "duration_days": p["duration_days"],
            "icon": p["icon"],
        }
        if channel:
            item["channel"] = channel
        result.append(item)
    return result
