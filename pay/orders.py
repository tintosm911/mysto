"""天机道长 · 订单管理（统一接口）"""
import logging
import secrets
from datetime import datetime, timedelta
from typing import List, Optional, Tuple

from db.database import get_cursor
from pay.auth import extend_membership, record_payment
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


def apply_order_effects(order_id: str):
    """订单支付成功后应用业务效果（解锁 / 延会员 / 累加）"""
    order = get_order(order_id)
    if not order or order["status"] != "paid":
        return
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
