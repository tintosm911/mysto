"""天机道长 · Coinbase Commerce 加密支付（BTC/ETH/USDC 等）

API 文档：https://docs.cloud.coinbase.com/commerce/reference
Webhook 签名：HMAC-SHA256(X-CC-Webhook-Signature) 校验
"""
import hashlib
import hmac
import json
import logging
from typing import Dict, Optional

import httpx

from config import config

logger = logging.getLogger(__name__)

COINBASE_API_BASE = "https://api.commerce.coinbase.com"
COINBASE_API_VERSION = "2018-03-22"


class CoinbaseCommerce:
    """Coinbase Commerce 加密支付客户端

    流程：
      1. create_charge() → 后端调 API 创建 charge → 返回 hosted_url（用户付款页）
      2. 用户扫码 / 转账到 charge.addresses 中的某条链
      3. 链上确认后，Coinback 回调我们的 webhook
      4. verify_webhook() 验签 → 更新订单状态 → 解锁服务
    """

    def __init__(self, api_key: str = None, webhook_secret: str = None):
        self.api_key = api_key or getattr(config, "COINBASE_API_KEY", "")
        self.webhook_secret = webhook_secret or getattr(config, "COINBASE_WEBHOOK_SECRET", "")
        if not self.api_key:
            logger.warning("⚠️ COINBASE_API_KEY 未配置，加密支付不可用")
        self.client = httpx.AsyncClient(
            base_url=COINBASE_API_BASE,
            headers={
                "X-CC-Api-Key": self.api_key,
                "X-CC-Version": COINBASE_API_VERSION,
                "Content-Type": "application/json",
            },
            timeout=30,
        )

    async def create_charge(
        self,
        name: str,
        description: str,
        amount: str,
        currency: str,
        order_id: str,
        metadata: Dict = None,
        redirect_url: str = None,
        cancel_url: str = None,
    ) -> Dict:
        """创建加密支付 charge

        Args:
            name: 商品名
            description: 描述
            amount: 金额（字符串，如 "1.50"）
            currency: 货币（USD / CNY / EUR）
            order_id: 我方订单号（用于 webhook 关联）
            metadata: 自定义元数据
            redirect_url: 付款成功跳转
            cancel_url: 取消跳转
        Returns:
            {
              "data": {
                "id": "charge-uuid",
                "code": "ABCDEFGH",
                "hosted_url": "https://commerce.coinbase.com/charges/...",
                "addresses": { "ethereum": "0x...", "bitcoin": "bc1..." },
                "pricing": { "local": { "amount": "1.50", "currency": "USD" } }
              }
            }
        """
        payload = {
            "name": name,
            "description": description,
            "pricing_type": "fixed_price",
            "local_price": {
                "amount": amount,
                "currency": currency,
            },
            "metadata": {
                "order_id": order_id,
                **(metadata or {}),
            },
        }
        if redirect_url:
            payload["redirect_url"] = redirect_url
        if cancel_url:
            payload["cancel_url"] = cancel_url

        try:
            resp = await self.client.post("/charges", json=payload)
            resp.raise_for_status()
            data = resp.json()
            charge = data.get("data", {})
            return {
                "charge_id": charge.get("id"),
                "code": charge.get("code"),
                "hosted_url": charge.get("hosted_url"),
                "addresses": charge.get("addresses", {}),
                "expires_at": charge.get("expires_at"),
                "pricing": charge.get("pricing"),
            }
        except httpx.HTTPStatusError as e:
            logger.error(f"Coinbase create_charge 失败: {e.response.status_code} {e.response.text}")
            raise

    def verify_webhook(self, raw_body: bytes, signature: str) -> bool:
        """验证 Coinbase webhook 签名

        Coinbase 在 header X-CC-Webhook-Signature 中发送 HMAC-SHA256 签名。
        签名 = HMAC-SHA256(WEBHOOK_SECRET, raw_body)
        """
        if not self.webhook_secret:
            logger.error("⚠️ COINBASE_WEBHOOK_SECRET 未配置")
            return False
        expected = hmac.new(
            self.webhook_secret.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)

    async def get_charge(self, charge_id: str) -> Optional[Dict]:
        """查询 charge 状态（webhook 失败时手动补偿）"""
        try:
            resp = await self.client.get(f"/charges/{charge_id}")
            resp.raise_for_status()
            return resp.json().get("data", {})
        except Exception as e:
            logger.error(f"Coinbase get_charge 失败: {e}")
            return None

    async def close(self):
        await self.client.aclose()


# 事件类型常量
EVENT_CHARGE_CREATED = "charge:created"
EVENT_CHARGE_CONFIRMED = "charge:confirmed"   # 链上确认
EVENT_CHARGE_FAILED = "charge:failed"          # 付款过期/失败
EVENT_CHARGE_PENDING = "charge:pending"        # 检测到但未确认
EVENT_CHARGE_RESOLVED = "charge:resolved"      # 已完成


# 订单状态映射
CHARGE_STATUS_TO_ORDER = {
    "NEW": "pending",
    "PENDING": "pending",
    "COMPLETED": "paid",
    "EXPIRED": "failed",
    "UNRESOLVED": "failed",
    "RESOLVED": "paid",
    "CANCELED": "cancelled",
}


def map_charge_status(charge_status: str) -> str:
    """Coinbase charge 状态 → 我方订单状态"""
    return CHARGE_STATUS_TO_ORDER.get(charge_status, "pending")


# 单例
_coinbase: Optional[CoinbaseCommerce] = None


def get_coinbase() -> CoinbaseCommerce:
    global _coinbase
    if _coinbase is None:
        _coinbase = CoinbaseCommerce()
    return _coinbase
