"""天机道长 · 许愿池管理"""
import hashlib
import logging
from datetime import datetime, timedelta
from typing import List, Optional, Dict

from db.database import get_cursor
from pay.auth import record_payment

logger = logging.getLogger(__name__)

# 愿望类别
WISH_CATEGORIES = ["综合", "事业", "财运", "爱情", "健康", "学业"]

# 道长批语模板（按类别）
DAZHANG_REPLIES = {
    "综合": [
        "一念善，万物皆善。心安即是归处。",
        "诸事顺遂，平安喜乐。",
        "心诚则灵，静待佳音。",
    ],
    "事业": [
        "事业之途，贵在恒心。顺势而为，勿躁进。",
        "业精于勤，荒于嬉。",
        "功名非一日之功，厚积方能薄发。",
    ],
    "财运": [
        "财从德来，布施者自得。",
        "广结善缘，财运自至。",
        "君子爱财，取之有道。",
    ],
    "爱情": [
        "缘起缘灭，皆有定数。守真心，自有归途。",
        "情深不寿，强极则辱。",
        "两情若是久长时，又岂在朝朝暮暮。",
    ],
    "健康": [
        "养生在静，节饮食、调起居。",
        "正气存内，邪不可干。",
        "心安则身安，身安则家安。",
    ],
    "学业": [
        "业精于勤，行百里者半九十。",
        "学而不思则罔，思而不学则殆。",
        "天道酬勤，金榜题名。",
    ],
}

# 脱敏（隐藏订单号后 6 位 + 替换部分文字）
def mask_text(text: str) -> str:
    """脱敏愿望文字（部分字符 → ▓）"""
    if not text:
        return ""
    if len(text) <= 4:
        return text[0] + "▓" * (len(text) - 1) if len(text) > 1 else text
    return text[0] + "▓" * (len(text) - 2) + text[-1] if len(text) > 4 else text[:2] + "▓" * 2


def create_wish(
    user_id: int,
    order_id: str,
    amount_cents: int,
    category: str,
    text: str,
) -> dict:
    """创建愿望（订单已支付后调用）"""
    if category not in WISH_CATEGORIES:
        category = "综合"
    text = (text or "").strip()[:100]
    if not text:
        raise ValueError("愿望内容不能为空")
    with get_cursor() as cur:
        cur.execute(
            """
            INSERT INTO wishes (user_id, order_id, amount_cents, category, text)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, order_id, amount_cents, category, text),
        )
        wish_id = cur.lastrowid
    return {
        "id": wish_id,
        "user_id": user_id,
        "order_id": order_id,
        "amount_cents": amount_cents,
        "category": category,
        "text": text,
        "resonance": 0,
    }


def list_wishes(
    limit: int = 30,
    category: str = None,
    min_amount: int = None,
) -> List[dict]:
    """愿望墙（公开列表，按时间倒序）"""
    sql = "SELECT * FROM wishes WHERE status = 'cast'"
    params = []
    if category and category in WISH_CATEGORIES:
        sql += " AND category = ?"
        params.append(category)
    if min_amount is not None:
        sql += " AND amount_cents >= ?"
        params.append(min_amount)
    sql += " ORDER BY created_at DESC LIMIT ?"
    params.append(limit)
    with get_cursor() as cur:
        cur.execute(sql, params)
        rows = [dict(r) for r in cur.fetchall()]
    return rows


def get_dazhang_reply(category: str, wish_id: int) -> str:
    """根据类别返回道长批语（用 wish_id 做 hash 选稳定的一条）"""
    replies = DAZHANG_REPLIES.get(category, DAZHANG_REPLIES["综合"])
    h = int(hashlib.md5(str(wish_id).encode()).hexdigest(), 16)
    return replies[h % len(replies)]


def list_wishes_for_wall(limit: int = 20) -> List[dict]:
    """愿望墙（带道长批 + 脱敏）"""
    wishes = list_wishes(limit=limit)
    result = []
    for w in wishes:
        # 计算相对时间
        try:
            dt = datetime.fromisoformat(w["created_at"])
        except Exception:
            dt = datetime.utcnow()
        delta = datetime.utcnow() - dt
        if delta.days > 0:
            time_str = f"{delta.days} 天前"
        elif delta.seconds > 3600:
            time_str = f"{delta.seconds // 3600} 小时前"
        elif delta.seconds > 60:
            time_str = f"{delta.seconds // 60} 分钟前"
        else:
            time_str = "刚刚"

        result.append({
            "id": w["id"],
            "category": w["category"],
            "category_emoji": {"综合": "🙏", "事业": "💼", "财运": "💰", "爱情": "💕", "健康": "🍀", "学业": "📚"}.get(w["category"], "🙏"),
            "amount_cents": w["amount_cents"],
            "text": w["text"],  # 不脱敏：用户写的就是公开的
            "resonance": w["resonance"],
            "time_str": time_str,
            "dazhang_reply": get_dazhang_reply(w["category"], w["id"]),
        })
    return result


def leaderboard(week: bool = True, limit: int = 10) -> List[dict]:
    """愿望榜（按周/全部，按总金额聚合相同文字）"""
    sql = """
      SELECT text, category, SUM(amount_cents) as total_cents, COUNT(*) as cnt
      FROM wishes
      WHERE status = 'cast'
    """
    params = []
    if week:
        sql += " AND created_at > ?"
        since = (datetime.utcnow() - timedelta(days=7)).isoformat()
        params.append(since)
    sql += " GROUP BY text ORDER BY total_cents DESC LIMIT ?"
    params.append(limit)
    with get_cursor() as cur:
        cur.execute(sql, params)
        return [dict(r) for r in cur.fetchall()]


def pool_stats() -> dict:
    """许愿池统计（总金额 + 总心愿数）"""
    with get_cursor() as cur:
        cur.execute("SELECT COUNT(*) as cnt, COALESCE(SUM(amount_cents), 0) as total FROM wishes WHERE status = 'cast'")
        row = cur.fetchone()
        return {
            "wish_count": row["cnt"] or 0,
            "total_cents": row["total"] or 0,
            "total_yuan": (row["total"] or 0) / 100,
        }


def add_resonance(wish_id: int, user_id: int) -> int:
    """为愿望添加共鸣（幂等：同一用户只能共鸣一次）"""
    with get_cursor() as cur:
        try:
            cur.execute(
                "INSERT INTO wish_resonance (wish_id, user_id) VALUES (?, ?)",
                (wish_id, user_id),
            )
            cur.execute(
                "UPDATE wishes SET resonance = resonance + 1 WHERE id = ?",
                (wish_id,),
            )
            cur.execute("SELECT resonance FROM wishes WHERE id = ?", (wish_id,))
            row = cur.fetchone()
            return row["resonance"] if row else 0
        except Exception:
            # 已存在
            cur.execute("SELECT resonance FROM wishes WHERE id = ?", (wish_id,))
            row = cur.fetchone()
            return row["resonance"] if row else 0
