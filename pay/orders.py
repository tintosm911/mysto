"""天机道长 · 订单管理（统一接口）"""
import logging
import secrets
from datetime import datetime, timedelta
from typing import List, Optional, Tuple

from db.database import get_cursor
from pay.auth import extend_membership, record_payment, is_member
from pay.products import PRODUCTS

logger = logging.getLogger(__name__)


def generate_order_id() -> str:
    """生成 32 字符订单号（时间戳 + 随机数）"""
    ts = datetime.utcnow().strftime("%Y%m%d%H%M%S")
    rand = secrets.token_hex(4).upper()
    return f"TJ{ts}{rand}"


def get_product_or_404(product_key: str) -> dict:
    """获取产品（找不到抛 404）"""
    if product_key not in PRODUCTS:
        raise ValueError(f"产品不存在: {product_key}")
    return PRODUCTS[product_key]


def create_order(
    user_id: int,
    product_key: str,
    channel: str,
    currency: str = "CNY",
    client_ip: str = None,
    user_agent: str = None,
) -> dict:
    """创建订单（pending 状态）

    Returns:
        {
          "id": "TJ...",
          "user_id": ...,
          "type": "single",
          "amount_cents": 990,
          "currency": "CNY",
          "channel": "hupijiao",
          "status": "pending",
          "created_at": "...",
        }
    """
    product = get_product_or_404(product_key)
    order_id = generate_order_id()
    amount_cents = product["cny_cents"] if currency == "CNY" else product["usd_cents"]

    with get_cursor() as cur:
        cur.execute(
            """
            INSERT INTO orders (id, user_id, product_type, product_name, amount_cents,
                                currency, channel, status, client_ip, user_agent)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)
            """,
            (
                order_id,
                user_id,
                product["type"],
                product["name"],
                amount_cents,
                currency,
                channel,
                client_ip,
                user_agent,
            ),
        )
    return {
        "id": order_id,
        "user_id": user_id,
        "type": product["type"],
        "name": product["name"],
        "amount_cents": amount_cents,
        "currency": currency,
        "channel": channel,
        "status": "pending",
    }


def get_order(order_id: str) -> Optional[dict]:
    """查订单"""
    with get_cursor() as cur:
        cur.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
        row = cur.fetchone()
        return dict(row) if row else None


def mark_order_paid(
    order_id: str,
    channel_trade_no: str = None,
    paid_at: datetime = None,
) -> bool:
    """标记订单为已支付（幂等）

    Returns: True 如果状态变化了，False 如果已是 paid
    """
    paid_at = paid_at or datetime.utcnow()
    with get_cursor() as cur:
        cur.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
        order = cur.fetchone()
        if not order:
            logger.warning(f"订单不存在: {order_id}")
            return False
        if order["status"] == "paid":
            return False  # 幂等：已是 paid
        # 更新订单
        cur.execute(
            """
            UPDATE orders
            SET status = 'paid', paid_at = ?, channel_trade_no = ?, updated_at = ?
            WHERE id = ?
            """,
            (paid_at.isoformat(), channel_trade_no, datetime.utcnow().isoformat(), order_id),
        )

    # 触发业务逻辑（解锁 / 延会员 / 累加支付）
    apply_order_effects(order_id)
    return True


def mark_order_failed(order_id: str, reason: str = None) -> bool:
    """标记订单失败"""
    with get_cursor() as cur:
        cur.execute(
            "UPDATE orders SET status = 'failed', updated_at = ? WHERE id = ? AND status = 'pending'",
            (datetime.utcnow().isoformat(), order_id),
        )
    return True


def apply_order_effects(order_id: str) -> bool:
    """订单支付成功后应用业务效果（解锁 / 延会员 / 累加）

    **幂等**（spec §6.5）：以 orders.unlock_granted_at 为闸门。
    渠道重复投递同一 webhook 时，闸门已被占用 → 直接返回 False，不重复发权益。
    注意 extend_membership() 是「累加天数」，没有闸门的话重复回调会让会员期翻倍。
    若 paid_at 有值而 unlock_granted_at 为空，说明权益未发放，需对账脚本补发。
    """
    with get_cursor() as cur:
        cur.execute("SELECT * FROM orders WHERE id = ?", (order_id,))
        row = cur.fetchone()
        if not row or row["status"] != "paid":
            return False
        if row["unlock_granted_at"]:
            return False  # 已发放过（重复回调）
        # 抢占闸门：条件更新保证并发下只有一个请求能拿到发放权
        cur.execute(
            "UPDATE orders SET unlock_granted_at = ?, updated_at = ? "
            "WHERE id = ? AND unlock_granted_at IS NULL",
            (datetime.utcnow().isoformat(), datetime.utcnow().isoformat(), order_id),
        )
        if cur.rowcount == 0:
            return False  # 并发下已被别的请求抢走
        order = dict(row)

    user_id = order["user_id"]
    amount = order["amount_cents"]
    product = get_product_or_404_by_type(order["product_type"])

    if product["type"] == "single":
        # 单次详批：插入 unlocks（7 天过期）
        with get_cursor() as cur:
            cur.execute(
                "INSERT OR IGNORE INTO unlocks (order_id, user_id) VALUES (?, ?)",
                (order_id, user_id),
            )
    elif product["type"] == "monthly" and product.get("duration_days"):
        extend_membership(user_id, product["duration_days"])
    elif product["type"] == "yearly" and product.get("duration_days"):
        extend_membership(user_id, product["duration_days"])
    elif product["type"] == "wish":
        # 许愿：激活关联的 wish（已为 cast，这里是兜底）
        with get_cursor() as cur:
            cur.execute(
                "UPDATE wishes SET status = 'cast' WHERE order_id = ? AND status = 'pending'",
                (order_id,),
            )
    # tip 类型不产生解锁，仅累加支付
    record_payment(user_id, amount)
    return True


def get_product_or_404_by_type(product_type: str) -> dict:
    """按 type 取产品（取第一个匹配的）"""
    for p in PRODUCTS.values():
        if p["type"] == product_type:
            return p
    raise ValueError(f"产品类型不存在: {product_type}")


def has_unlock(user_id: int, product_type: str = "single") -> bool:
    """用户是否有未用的单次详批解锁"""
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT 1 FROM unlocks u
            JOIN orders o ON o.id = u.order_id
            WHERE u.user_id = ? AND o.product_type = ? AND o.status = 'paid' AND u.used_at IS NULL
            """,
            (user_id, product_type),
        )
        return cur.fetchone() is not None


def consume_unlock(user_id: int, product_type: str = "single") -> bool:
    """使用一个解锁（标记 used_at）"""
    with get_cursor() as cur:
        cur.execute(
            """
            UPDATE unlocks SET used_at = ?
            WHERE user_id = ? AND used_at IS NULL
              AND order_id IN (SELECT id FROM orders WHERE product_type = ? AND status = 'paid')
              AND id = (
                SELECT id FROM unlocks
                WHERE user_id = ? AND used_at IS NULL
                  AND order_id IN (SELECT id FROM orders WHERE product_type = ? AND status = 'paid')
                ORDER BY created_at ASC LIMIT 1
              )
            """,
            (datetime.utcnow().isoformat(), user_id, product_type, user_id, product_type),
        )
        return cur.rowcount > 0


# ============================================================
# 访问权与每日免费额度（spec §6.3）
# ============================================================

# 每日免费详批次数
DAILY_FREE_QUOTA = 1
# 日界固定按 UTC+8 计算：users 表无时区字段，引入用户时区需要加字段 + 注册摩擦，收益不匹配
QUOTA_TZ_OFFSET_HOURS = 8


def quota_date() -> str:
    """当前 UTC+8 日期（'YYYY-MM-DD'）"""
    return (datetime.utcnow() + timedelta(hours=QUOTA_TZ_OFFSET_HOURS)).strftime("%Y-%m-%d")


def count_unlocks(user_id: int, product_type: str = "single") -> int:
    """未使用的解锁数量"""
    with get_cursor() as cur:
        cur.execute(
            """
            SELECT COUNT(*) AS n FROM unlocks u
            JOIN orders o ON o.id = u.order_id
            WHERE u.user_id = ? AND o.product_type = ? AND o.status = 'paid' AND u.used_at IS NULL
            """,
            (user_id, product_type),
        )
        return int(cur.fetchone()["n"])


def get_daily_free_remaining(user_id: int) -> int:
    """当日免费额度剩余（UTC+8 日界）"""
    with get_cursor() as cur:
        cur.execute(
            "SELECT used FROM daily_quota WHERE user_id = ? AND quota_date = ?",
            (user_id, quota_date()),
        )
        row = cur.fetchone()
    used = int(row["used"]) if row else 0
    return max(0, DAILY_FREE_QUOTA - used)


def consume_quota(user_id: int) -> bool:
    """原子地记一次免费额度消耗；额度已用尽返回 False"""
    d = quota_date()
    with get_cursor() as cur:
        cur.execute(
            "INSERT OR IGNORE INTO daily_quota (user_id, quota_date, used) VALUES (?, ?, 0)",
            (user_id, d),
        )
        cur.execute(
            "UPDATE daily_quota SET used = used + 1 "
            "WHERE user_id = ? AND quota_date = ? AND used < ?",
            (user_id, d, DAILY_FREE_QUOTA),
        )
        return cur.rowcount > 0


def get_access_status(user: dict) -> dict:
    """访问权判定（**不消耗**任何额度）

    spec §6.3 的判定顺序，自上而下命中即止：
      1. 有效会员        → mode=member  不限次
      2. 未使用的 single 解锁 → mode=single  消耗 1 个
      3. 当日免费额度未用完   → mode=free    记 1 次
      4. 皆否            → mode=none     返回 402，前端弹付费窗
    """
    user_id = user["id"]
    member = is_member(user)
    unlocks = 0 if member else count_unlocks(user_id)
    free_left = 0 if member else get_daily_free_remaining(user_id)

    if member:
        mode = "member"
    elif unlocks > 0:
        mode = "single"
    elif free_left > 0:
        mode = "free"
    else:
        mode = "none"

    allowed = mode != "none"
    return {
        "allowed": allowed,
        "mode": mode,
        "is_member": member,
        "membership_expire_at": user.get("membership_expire_at"),
        "unlocks_remaining": unlocks,
        "daily_free_remaining": free_left,
        "daily_free_total": DAILY_FREE_QUOTA,
        "quota_date": quota_date(),
        "need_purchase": not allowed,
        # 单次详批总剩余（会员为 None = 不限次）
        "remaining": (None if member else unlocks + free_left),
    }


def acquire_access(user: dict) -> dict:
    """取用一次访问权（**消耗**一次额度）

    判定顺序同 get_access_status。消耗用带条件的 UPDATE / rowcount 完成，
    并发请求不会把同一份额度用超。
    """
    status = get_access_status(user)
    if not status["allowed"] or status["mode"] == "member":
        return status

    user_id = user["id"]

    if status["mode"] == "single" and consume_unlock(user_id, "single"):
        status["unlocks_remaining"] = count_unlocks(user_id)
        status["daily_free_remaining"] = get_daily_free_remaining(user_id)
        status["remaining"] = status["unlocks_remaining"] + status["daily_free_remaining"]
        return status

    # 解锁可能已被并发请求抢走 → 退回免费额度
    if consume_quota(user_id):
        status["mode"] = "free"
        status["daily_free_remaining"] = get_daily_free_remaining(user_id)
        status["unlocks_remaining"] = count_unlocks(user_id)
        status["remaining"] = status["unlocks_remaining"] + status["daily_free_remaining"]
        return status

    # 额度在并发中被抢完 → 重新判定
    status = get_access_status(user)
    status["allowed"] = False
    status["need_purchase"] = True
    status["mode"] = "none"
    status["remaining"] = 0
    return status


def list_user_orders(user_id: int, limit: int = 20) -> List[dict]:
    """用户订单历史"""
    with get_cursor() as cur:
        cur.execute(
            "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
            (user_id, limit),
        )
        return [dict(r) for r in cur.fetchall()]


def check_rate_limit(user_id: int, action: str = "create_order", window_seconds: int = 60, max_count: int = 5) -> bool:
    """限流检查（返回 True 表示允许，False 表示超限）"""
    with get_cursor() as cur:
        since = (datetime.utcnow() - timedelta(seconds=window_seconds)).isoformat()
        cur.execute(
            "SELECT COUNT(*) as cnt FROM rate_limit WHERE user_id = ? AND action = ? AND created_at > ?",
            (user_id, action, since),
        )
        row = cur.fetchone()
        if row["cnt"] >= max_count:
            return False
        cur.execute(
            "INSERT INTO rate_limit (user_id, action) VALUES (?, ?)",
            (user_id, action),
        )
        return True
