"""天机道长 · LemonSqueezy 海外支付（订阅 / 一次性，0% 平台费 + 5% + $0.50 商户费）

API 文档：https://docs.lemonsqueezy.com/api/
Webhook 签名：HMAC-SHA256(X-Signature, raw_body, secret)
"""
import hashlib
import hmac
import json
import logging
from typing import Dict, Optional

import httpx

from config import config

logger = logging.getLogger(__name__)

LS_API_BASE = "https://api.lemonsqueezy.com/v1"


class LemonSqueezy:
    """LemonSqueezy 客户端

    流程：
      1. 用户在 LS Checkout 页面付款（hosted checkout）
      2. LS 调我们的 webhook（webhook_url）
      3. verify_webhook() 验签
      4. 解析事件 → 更新订单 → 解锁
    """

    def __init__(self, api_key: str = None, webhook_secret: str = None, store_id: str = None):
        self.api_key = api_key or getattr(config, "LEMONSQUEEZY_API_KEY", "")
        self.webhook_secret = webhook_secret or getattr(config, "LEMONSQUEEZY_WEBHOOK_SECRET", "")
        self.store_id = store_id or getattr(config, "LEMONSQUEEZY_STORE_ID", "")
        if not self.api_key:
            logger.warning("⚠️ LEMONSQUEEZY_API_KEY 未配置")
        self.client = httpx.AsyncClient(
            base_url=LS_API_BASE,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Accept": "application/vnd.api+json",
                "Content-Type": "application/vnd.api+json",
            },
            timeout=30,
        )

    def verify_webhook(self, raw_body: bytes, signature: str) -> bool:
        """验证 LemonSqueezy webhook 签名

        LS 在 X-Signature header 发送 hex(HMAC-SHA256(secret, raw_body))
        """
        if not self.webhook_secret:
            logger.error("⚠️ LEMONSQUEEZY_WEBHOOK_SECRET 未配置")
            return False
        expected = hmac.new(
            self.webhook_secret.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    async def get_checkout_url(self, variant_id: str, checkout_data: Dict = None) -> str:
        """生成 checkout URL（前端跳转）

        通常做法是前端拿 variant_id 直接拼：
          https://store.lemonsqueezy.com/buy/{variant_id}?checkout[custom]=...
        """
        # 简化：返回模板 URL，前端拼接
        return f"https://store.lemonsqueezy.com/buy/{variant_id}"

    async def get_subscription(self, subscription_id: str) -> Optional[Dict]:
        """查订阅状态（webhook 失败时手动补偿）"""
        try:
            resp = await self.client.get(f"/subscriptions/{subscription_id}")
            resp.raise_for_status()
            return resp.json().get("data", {})
        except Exception as e:
            logger.error(f"LemonSqueezy get_subscription 失败: {e}")
            return None

    async def close(self):
        await self.client.aclose()


# 事件类型常量
LS_EVENT_ORDER_CREATED = "order_created"
LS_EVENT_ORDER_REFUNDED = "order_refunded"
LS_EVENT_SUB_CREATED = "subscription_created"
LS_EVENT_SUB_UPDATED = "subscription_updated"
LS_EVENT_SUB_CANCELED = "subscription_cancelled"
LS_EVENT_SUB_EXPIRED = "subscription_expired"
LS_EVENT_SUB_PAYMENT = "subscription_payment_success"


def extract_order_id_from_meta(data: Dict) -> Optional[str]:
    """从 LS webhook 事件 data 中提取我方订单号

    LS 允许在 checkout 时通过 checkout_data 传 custom 字段，
    事件触发时会回传到 webhook payload 的 meta.custom 或 attributes.custom。
    """
    # 尝试多个位置
    custom = (
        data.get("meta", {}).get("custom", {}).get("order_id")
        or data.get("attributes", {}).get("custom", {}).get("order_id")
        or data.get("attributes", {}).get("order_id")
    )
    if isinstance(custom, dict):
        return custom.get("order_id")
    return custom


# 单例
_ls: Optional[LemonSqueezy] = None


def get_lemon_squeezy() -> LemonSqueezy:
    global _ls
    if _ls is None:
        _ls = LemonSqueezy()
    return _ls
