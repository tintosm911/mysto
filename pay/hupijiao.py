"""天机道长 · 虎皮椒支付（国内，0.6% 费率，个人免签约）

API 文档：https://www.hupijiao.com/api/
"""
import hashlib
import logging
from typing import Dict, Optional

import httpx

from config import config

logger = logging.getLogger(__name__)

HUPIJIAO_API_BASE = "https://admin.xunhupay.com"
PAY_URL = "/api/v1/payment/create"
NOTIFY_VERIFY_URL = "/api/v1/payment/notify"


class Hupijiao:
    """虎皮椒支付客户端

    流程：
      1. create_order() → 调 API → 返回 pay_url（用户扫码页）
      2. 用户扫码付款
      3. 异步通知 notify_url（GET/POST）
      4. verify_notify() 验签 → 更新订单 → 解锁服务
    """

    def __init__(self, app_id: str = None, app_secret: str = None):
        self.app_id = app_id or getattr(config, "HUPIJIAO_APP_ID", "")
        self.app_secret = app_secret or getattr(config, "HUPIJIAO_APP_SECRET", "")
        if not self.app_id or not self.app_secret:
            logger.warning("⚠️ 虎皮椒配置缺失（HUPIJIAO_APP_ID / HUPIJIAO_APP_SECRET）")
        self.client = httpx.AsyncClient(
            base_url=HUPIJIAO_API_BASE,
            timeout=30,
        )

    def _sign(self, params: Dict) -> str:
        """虎皮椒签名：去除 sign/key/empty 值，按 key 排序，拼接 + secret，MD5"""
        items = []
        for k in sorted(params.keys()):
            v = params[k]
            if v in (None, "", "sign", "key"):
                continue
            items.append(f"{k}={v}")
        sign_str = "&".join(items) + self.app_secret
        return hashlib.md5(sign_str.encode("utf-8")).hexdigest()

    async def create_payment(
        self,
        out_trade_no: str,
        total_fee: str,           # 单位：元（字符串，如 "9.90"）
        name: str,
        notify_url: str,
        return_url: str = None,
    ) -> Dict:
        """创建虎皮椒支付订单

        Returns:
            {
              "pay_url": "https://...",
              "qr_code": "weixin://...",
              "trade_no": "...",
            }
        """
        params = {
            "appid": self.app_id,
            "out_trade_no": out_trade_no,
            "total_fee": total_fee,
            "name": name,
            "notify_url": notify_url,
        }
        if return_url:
            params["return_url"] = return_url
        params["sign"] = self._sign(params)

        try:
            resp = await self.client.post(PAY_URL, data=params)
            resp.raise_for_status()
            data = resp.json()
            if data.get("code") != 200:
                raise Exception(f"虎皮椒返回错误: {data.get('msg', data)}")
            return {
                "pay_url": data["data"].get("pay_url"),
                "qr_code": data["data"].get("qr_code"),
                "trade_no": data["data"].get("trade_no"),
            }
        except httpx.HTTPStatusError as e:
            logger.error(f"虎皮椒创建订单失败: {e.response.status_code} {e.response.text}")
            raise

    def verify_notify(self, params: Dict) -> bool:
        """验证虎皮椒异步通知签名"""
        if not self.app_secret:
            return False
        received_sign = params.get("sign", "")
        expected = self._sign(params)
        return received_sign == expected

    async def close(self):
        await self.client.aclose()


# 单例
_hupijiao: Optional[Hupijiao] = None


def get_hupijiao() -> Hupijiao:
    global _hupijiao
    if _hupijiao is None:
        _hupijiao = Hupijiao()
    return _hupijiao
