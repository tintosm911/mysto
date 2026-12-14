"""天机道长 · FastAPI 服务"""
import os
import json
import asyncio
import logging
import uuid
from datetime import datetime
from typing import List, Dict, Optional

from fastapi import FastAPI, HTTPException, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse, JSONResponse
from starlette.background import BackgroundTask
from pydantic import BaseModel, Field

from config import config
from agent import chat
from db.database import init_db
from sse_stream import sse_events
import tts_store
from pay.auth import get_current_user, is_member, set_token_cookie
from pay import orders as order_mgr
from pay.products import PRODUCTS, get_product_list
from pay.hupijiao import get_hupijiao
from pay.coinbase import get_coinbase, map_charge_status
from pay.lemon_squeezy import get_lemon_squeezy, extract_order_id_from_meta
from pay import wishes as wish_mgr


# ============================================================
# 启动
# ============================================================
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("tianji")

# ============================================================
# 可选依赖：edge-tts（懒加载）
# ------------------------------------------------------------
# edge-tts 写在 requirements.txt 里，但它是**可选**能力：装不上 / 装坏一次，
# 若在模块顶层 import，FastAPI 进程会直接起不来 —— 排盘、支付、webhook
# 这些与语音毫无关系的接口会跟着一起挂。
# 改为首次调用 /api/tts 时才导入：缺失时只有语音接口返回 503，其余功能不受影响。
# （门禁 scripts/check_claims.py 会锁死「不得顶层 import edge_tts」）
# ============================================================
_edge_tts_mod = None
_edge_tts_import_error = None


def _load_edge_tts():
    """懒加载 edge-tts。成功返回模块对象；失败抛出原始导入异常（由调用方转 503）。"""
    global _edge_tts_mod, _edge_tts_import_error
    if _edge_tts_mod is not None:
        return _edge_tts_mod
    if _edge_tts_import_error is not None:
        raise _edge_tts_import_error
    try:
        import edge_tts as mod
    except Exception as exc:  # 记录一次，后续直接复用异常对象
        _edge_tts_import_error = exc
        raise
    _edge_tts_mod = mod
    return mod


app = FastAPI(title="天机道长 API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


TTS_TMP_DIR = tts_store.TTS_TMP_DIR
_remove_quietly = tts_store.remove_quietly
cleanup_tts_files = tts_store.cleanup_tts_files


@app.on_event("startup")
async def startup_event():
    init_db()
    logger.info("✅ DB initialized")
    n = cleanup_tts_files()
    if n:
        logger.info(f"🧹 清理 TTS 临时文件 {n} 个")

# ============================================================
# 数据模型
# ============================================================
class Message(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]
    user_profile: Optional[Dict] = None
    memory_summary: str = ""


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = None


class PayCreateRequest(BaseModel):
    product_key: str
    channel: str = "auto"  # hupijiao / lemonsqueezy / coinbase / auto
    currency_hint: str = "auto"  # cny / usd / crypto / auto
    return_url: Optional[str] = None


# ============================================================
# 基础路由
# ============================================================
@app.get("/")
async def root():
    return {
        "name": "天机道长 API",
        "version": "2.0.0",
        "provider": config.provider_label(),
        "model": config.llm_model(),
        "endpoints": [
            "/api/chat", "/api/tts", "/api/voices", "/api/health",
            "/api/products", "/api/pay/create", "/api/membership",
            "/api/orders", "/api/pay/notify/hupijiao",
            "/api/pay/webhook/coinbase", "/api/pay/webhook/lemonsqueezy",
        ],
    }


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "provider": config.provider_label(),
        "model": config.llm_model(),
        "api_key_configured": bool(config.llm_api_key()),
        "voice": config.EDGE_TTS_VOICE,
        "payments": {
            "hupijiao": bool(config.HUPIJIAO_APP_ID and config.HUPIJIAO_APP_SECRET),
            "lemonsqueezy": bool(config.LEMONSQUEEZY_API_KEY),
            "coinbase": bool(config.COINBASE_API_KEY),
        },
    }


# ============================================================
# 对话 + TTS
# ============================================================
def _payment_required_detail(status: dict) -> dict:
    """402 响应体：告诉前端还差什么、要买什么（spec §6.4 前端付费窗直接渲染它）"""
    purchasable = [p for k, p in PRODUCTS.items() if p["type"] in ("single", "monthly", "yearly")]
    return {
        "message": "今日免费详批已用完",
        "need_purchase": True,
        "daily_free_total": status.get("daily_free_total", 1),
        "daily_free_remaining": status.get("daily_free_remaining", 0),
        "quota_date": status.get("quota_date"),
        "quota_reset_note": "每日 0 点（UTC+8）重置",
        "products": [
            {
                "key": k,
                "name": p["name"],
                "description": p["description"],
                "cny_price": p["cny_cents"] / 100,
                "usd_price": p["usd_cents"] / 100,
                "duration_days": p["duration_days"],
                "icon": p["icon"],
            }
            for k, p in PRODUCTS.items()
            if p["type"] in ("single", "monthly", "yearly")
        ],
    }


@app.get("/api/access")
async def api_access(request: Request, user: dict = Depends(get_current_user)):
    """访问权状态（不消耗额度）—— 前端显示「今日免费详批 1/1」「详批剩余 N 次」"""
    response = JSONResponse(order_mgr.get_access_status(user))
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.post("/api/chat")
async def api_chat(req: ChatRequest, request: Request, user: dict = Depends(get_current_user)):
    """SSE 流式对话（鉴权 + 付费墙）"""
    # 访问权判定（spec §6.3）：会员 → single 解锁 → 当日免费额度
    status = order_mgr.get_access_status(user)
    # 限流只对有访问权的用户生效（免费层由日配额约束）。
    # 顺序很关键：先查限流再扣额度，否则 429 会白白吃掉一次免费详批。
    if status["allowed"] and not order_mgr.check_rate_limit(user["id"], "chat", 60, 30):
        raise HTTPException(429, "对话频率过高，请稍后再试")
    if not status["allowed"]:
        raise HTTPException(402, detail=_payment_required_detail(status))
    # 原子地取用一次访问权（并发下不会超发）
    access = order_mgr.acquire_access(user)
    if not access["allowed"]:
        raise HTTPException(402, detail=_payment_required_detail(access))

    messages = [m.model_dump() for m in req.messages]

    async def event_gen():
        """把 chat() 的事件流转成 SSE，并在静默期插入心跳注释。

        心跳为什么必须有，见 sse_stream.py 的模块文档：
        Cloudflare 等中间设备是「连续 100 秒没收到字节就断连」，
        LLM 思考期正好踩这个坑 —— 断连时服务端其实已经生成完并计费了。
        """
        async for chunk in sse_events(
            chat(
                messages=messages,
                user_profile=req.user_profile,
                memory_summary=req.memory_summary,
            )
        ):
            yield chunk

    response = StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            # nginx 专用：即使有人把 proxy_buffering 改回去了，这个头也能兜住
            "X-Accel-Buffering": "no",
        },
    )
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.post("/api/tts")
async def api_tts(req: TTSRequest, request: Request, user: dict = Depends(get_current_user)):
    """Edge TTS 文字转语音"""
    if not req.text or not req.text.strip():
        raise HTTPException(400, "text 不能为空")
    voice = req.voice or config.EDGE_TTS_VOICE
    try:
        etts = _load_edge_tts()
    except Exception as e:
        # 依赖缺失只影响语音接口，不应让整个 API 不可用
        logger.error("edge-tts 不可用，语音接口降级：%s", e)
        raise HTTPException(503, "语音服务未启用（缺少 edge-tts 依赖）")
    out_path = tts_store.new_tts_path()
    try:
        communicate = etts.Communicate(req.text, voice)
        await communicate.save(out_path)
    except Exception as e:
        tts_store.remove_quietly(out_path)
        raise HTTPException(500, f"TTS 失败: {e}")
    # 语音文件只用于本次响应：发出后立即删除，避免对话派生音频长期留在服务器磁盘上
    response = FileResponse(
        out_path,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
        background=BackgroundTask(tts_store.remove_quietly, out_path),
    )
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.get("/api/voices")
async def api_voices():
    return {
        "voices": [
            {"id": "zh-CN-XiaoxiaoNeural", "name": "晓晓（女·温柔）", "gender": "female"},
            {"id": "zh-CN-YunxiNeural", "name": "云希（男·阳光）", "gender": "male"},
            {"id": "zh-CN-YunjianNeural", "name": "云健（男·播音）", "gender": "male"},
            {"id": "zh-CN-XiaoyiNeural", "name": "晓伊（女·甜）", "gender": "female"},
            {"id": "zh-CN-YunyangNeural", "name": "云扬（男·专业）", "gender": "male"},
            {"id": "zh-CN-XiaomengNeural", "name": "晓梦（女·童声）", "gender": "female"},
            {"id": "zh-CN-liaoning-XiaobeiNeural", "name": "晓北（女·东北）", "gender": "female"},
            {"id": "zh-CN-shaanxi-XiaoniNeural", "name": "晓妮（女·陕西）", "gender": "female"},
        ]
    }


# ============================================================
# 支付 — 产品列表
# ============================================================
@app.get("/api/products")
async def api_products():
    """所有产品（前端展示用）"""
    return {"products": get_product_list()}


# ============================================================
# 支付 — 创建订单（核心）
# ============================================================
@app.post("/api/pay/create")
async def api_pay_create(
    req: PayCreateRequest,
    request: Request,
    user: dict = Depends(get_current_user),
):
    """创建支付订单（自动选渠道）"""
    # 限流：每用户每分钟 5 次创建订单
    if not order_mgr.check_rate_limit(user["id"], "pay_create", 60, 5):
        raise HTTPException(429, "下单频率过高，请稍后再试")
    try:
        product = PRODUCTS[req.product_key]
    except KeyError:
        raise HTTPException(404, "产品不存在")

    # 选渠道
    channel = req.channel
    if channel == "auto":
        # 根据客户端 IP 简单判断（生产建议用 GeoIP）
        client_ip = request.client.host if request.client else ""
        if client_ip.startswith(("127.", "10.", "192.168.", "172.")):
            # 局域网/本地访问，按货币选
            if req.currency_hint == "cny":
                channel = "hupijiao"
            elif req.currency_hint == "crypto":
                channel = "coinbase"
            else:
                channel = "hupijiao"
        else:
            # 公网访问：根据 user agent 头 Accept-Language
            accept_lang = request.headers.get("accept-language", "").lower()
            if "zh" in accept_lang:
                channel = "hupijiao"
            else:
                channel = req.currency_hint if req.currency_hint in ("crypto",) else "lemonsqueezy"
    currency = "CNY" if channel == "hupijiao" else "USD"

    # 创建本地订单（pending）
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent", "")[:500]
    order = order_mgr.create_order(
        user_id=user["id"],
        product_key=req.product_key,
        channel=channel,
        currency=currency,
        client_ip=client_ip,
        user_agent=user_agent,
    )

    # 调对应渠道的"创建支付"API
    try:
        if channel == "hupijiao":
            return await _create_hupijiao(order, req, user)
        elif channel == "lemonsqueezy":
            return await _create_lemonsqueezy(order, req, user)
        elif channel == "coinbase":
            return await _create_coinbase(order, req, user)
        else:
            raise HTTPException(400, f"未知渠道: {channel}")
    except HTTPException:
        raise
    except Exception as e:
        logger.exception(f"支付创建失败: {e}")
        raise HTTPException(500, f"创建支付失败: {e}")


async def _create_hupijiao(order, req, user):
    if not config.HUPIJIAO_APP_ID:
        raise HTTPException(500, "虎皮椒未配置（HUPIJIAO_APP_ID / SECRET）")
    hpj = get_hupijiao()
    notify_url = f"{config.PUBLIC_BASE_URL}/api/pay/notify/hupijiao"
    return_url = req.return_url or f"{config.PUBLIC_BASE_URL}/pay-success.html?up=1&order_id={order['id']}"
    product = PRODUCTS[order["product_type"] if order["product_type"] in PRODUCTS else "single"]
    # 找 product_key（反查）
    product_key = None
    for k, v in PRODUCTS.items():
        if v["name"] == order["name"]:
            product_key = k
            break
    product_key = product_key or "single"
    result = await hpj.create_payment(
        out_trade_no=order["id"],
        total_fee=f"{order['amount_cents'] / 100:.2f}",
        name=order["name"],
        notify_url=notify_url,
        return_url=return_url,
    )
    return {
        "order_id": order["id"],
        "channel": "hupijiao",
        "pay_url": result["pay_url"],
        "qr_code": result.get("qr_code"),
        "trade_no": result.get("trade_no"),
        "amount": order["amount_cents"] / 100,
        "currency": "CNY",
    }


async def _create_lemonsqueezy(order, req, user):
    """LemonSqueezy 直接跳转 checkout URL（不开 API 创建）"""
    variant_map = {
        "single": config.LEMONSQUEEZY_VARIANT_SINGLE,
        "monthly": config.LEMONSQUEEZY_VARIANT_MONTHLY,
        "yearly": config.LEMONSQUEEZY_VARIANT_YEARLY,
    }
    variant_id = variant_map.get(order["product_type"])
    if not variant_id:
        raise HTTPException(500, f"LemonSqueezy variant 未配置: {order['product_type']}")
    return_url = req.return_url or f"{config.PUBLIC_BASE_URL}/pay-success.html?up=1&order_id={order['id']}"
    # 用 checkout_data.custom 传订单号（webhook 会回传）
    checkout_url = f"https://store.lemonsqueezy.com/buy/{variant_id}?checkout[custom][order_id]={order['id']}&checkout[success_url]={return_url}"
    return {
        "order_id": order["id"],
        "channel": "lemonsqueezy",
        "checkout_url": checkout_url,
        "amount": order["amount_cents"] / 100,
        "currency": "USD",
    }


async def _create_coinbase(order, req, user):
    if not config.COINBASE_API_KEY:
        raise HTTPException(500, "Coinbase Commerce 未配置（COINBASE_API_KEY）")
    cb = get_coinbase()
    return_url = req.return_url or f"{config.PUBLIC_BASE_URL}/pay-success.html?up=1&order_id={order['id']}"
    product = PRODUCTS
    result = await cb.create_charge(
        name=order["name"],
        description=order["name"],
        amount=f"{order['amount_cents'] / 100:.2f}",
        currency="USD",
        order_id=order["id"],
        redirect_url=return_url,
        cancel_url=return_url,
    )
    return {
        "order_id": order["id"],
        "channel": "coinbase",
        "hosted_url": result["hosted_url"],
        "charge_id": result["charge_id"],
        "addresses": result["addresses"],
        "amount": order["amount_cents"] / 100,
        "currency": "USD",
    }


# ============================================================
# 支付 — 会员状态
# ============================================================
@app.get("/api/membership")
async def api_membership(request: Request, user: dict = Depends(get_current_user)):
    """查会员状态"""
    response = JSONResponse({
        "user_id": user["id"],
        "is_member": is_member(user),
        "membership_expire_at": user.get("membership_expire_at"),
        "total_paid_cents": user.get("total_paid_cents", 0),
    })
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


# ============================================================
# 支付 — 订单历史
# ============================================================
@app.get("/api/orders")
async def api_orders(request: Request, user: dict = Depends(get_current_user), limit: int = 20):
    """查用户订单历史"""
    response = JSONResponse({
        "orders": order_mgr.list_user_orders(user["id"], limit=limit),
    })
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


# ============================================================
# Webhook — 虎皮椒（GET + POST 都支持，参数同）
# ============================================================
@app.get("/api/pay/notify/hupijiao")
@app.post("/api/pay/notify/hupijiao")
async def webhook_hupijiao(request: Request):
    """虎皮椒异步通知（验签 → 更新订单）"""
    if request.method == "POST":
        # 虎皮椒通常用 form-encoded POST
        form = await request.form()
        params = dict(form)
    else:
        params = dict(request.query_params)
    logger.info(f"虎皮椒 webhook 收到: {dict((k, v if k not in ('sign',) else '***') for k, v in params.items())}")

    hpj = get_hupijiao()
    if not hpj.verify_notify(params):
        logger.warning(f"虎皮椒 webhook 签名验证失败: {params}")
        return {"code": 400, "msg": "签名错误"}

    # 业务参数
    out_trade_no = params.get("out_trade_no")
    trade_status = params.get("trade_status", params.get("status"))
    trade_no = params.get("trade_no")
    if not out_trade_no:
        return {"code": 400, "msg": "缺少 out_trade_no"}

    # trade_status == 'TRADE_SUCCESS' 表示支付成功
    if trade_status in ("TRADE_SUCCESS", "SUCCESS", "PAID"):
        paid = order_mgr.mark_order_paid(out_trade_no, channel_trade_no=trade_no)
        if paid:
            logger.info(f"✅ 虎皮椒订单 {out_trade_no} 已标记 paid")
    elif trade_status in ("TRADE_CLOSED", "REFUND"):
        order_mgr.mark_order_failed(out_trade_no)

    # 虎皮椒要求返回 success
    return {"code": 200, "msg": "success"}


# ============================================================
# Webhook — Coinbase Commerce
# ============================================================
@app.post("/api/pay/webhook/coinbase")
async def webhook_coinbase(request: Request):
    """Coinbase 加密支付回调（验签 → 更新订单）"""
    raw = await request.body()
    sig = request.headers.get("X-CC-Webhook-Signature", "")
    cb = get_coinbase()
    if not cb.verify_webhook(raw, sig):
        logger.warning(f"Coinbase webhook 签名验证失败")
        raise HTTPException(400, "Invalid signature")
    try:
        payload = json.loads(raw)
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    event = payload.get("event", {})
    event_type = event.get("type")
    data = event.get("data", {})
    order_id = data.get("metadata", {}).get("order_id")
    if not order_id:
        logger.warning(f"Coinbase webhook 缺 order_id: {event_type}")
        return {"received": True}

    if event_type in ("charge:confirmed", "charge:resolved"):
        if order_mgr.mark_order_paid(order_id, channel_trade_no=data.get("id")):
            logger.info(f"✅ Coinbase 订单 {order_id} 已标记 paid")
    elif event_type in ("charge:failed", "charge:expired"):
        order_mgr.mark_order_failed(order_id)
    return {"received": True}


# ============================================================
# Webhook — LemonSqueezy
# ============================================================
@app.post("/api/pay/webhook/lemonsqueezy")
async def webhook_lemonsqueezy(request: Request):
    """LemonSqueezy 回调（验签 → 更新订单）"""
    raw = await request.body()
    sig = request.headers.get("X-Signature", "")
    ls = get_lemon_squeezy()
    if not ls.verify_webhook(raw, sig):
        logger.warning(f"LemonSqueezy webhook 签名验证失败")
        raise HTTPException(400, "Invalid signature")
    try:
        payload = json.loads(raw)
    except Exception:
        raise HTTPException(400, "Invalid JSON")

    event_name = payload.get("meta", {}).get("event_name", "")
    data = payload.get("data", {})
    order_id = extract_order_id_from_meta(data)
    if not order_id:
        logger.warning(f"LemonSqueezy webhook 缺 order_id: {event_name}")
        return {"received": True}

    if event_name in ("order_created", "subscription_created", "subscription_updated", "subscription_payment_success"):
        if order_mgr.mark_order_paid(order_id, channel_trade_no=data.get("id")):
            logger.info(f"✅ LemonSqueezy 订单 {order_id} 已标记 paid")
    elif event_name in ("subscription_cancelled", "subscription_expired", "order_refunded"):
        order_mgr.mark_order_failed(order_id)
    return {"received": True}


# ============================================================
# 许愿池 API
# ============================================================
class WishCastRequest(BaseModel):
    product_key: str = Field(..., description="wish_6 / wish_18 / wish_66 / wish_128")
    category: str = "综合"
    text: str = Field(..., min_length=1, max_length=100)
    channel: str = "auto"
    currency_hint: str = "auto"
    return_url: Optional[str] = None


class FakePayReq:
    """为 _create_* 辅助函数兼容的最小对象"""
    def __init__(self, return_url=None):
        self.return_url = return_url


@app.post("/api/wish/cast")
async def api_wish_cast(
    req: WishCastRequest,
    request: Request,
    user: dict = Depends(get_current_user),
):
    """投币许愿（创建订单 + 返回支付链接）"""
    if not order_mgr.check_rate_limit(user["id"], "wish_cast", 60, 5):
        raise HTTPException(429, "许愿频率过高，请稍后再试")
    if req.product_key not in PRODUCTS or PRODUCTS[req.product_key]["type"] != "wish":
        raise HTTPException(404, "许愿产品不存在")
    if req.category not in wish_mgr.WISH_CATEGORIES:
        raise HTTPException(400, f"类别必须是 {wish_mgr.WISH_CATEGORIES} 之一")
    if not req.text.strip():
        raise HTTPException(400, "愿望内容不能为空")

    # 选渠道
    channel = req.channel
    if channel == "auto":
        client_ip = request.client.host if request.client else ""
        if client_ip.startswith(("127.", "10.", "192.168.", "172.")):
            channel = "hupijiao" if req.currency_hint != "crypto" else "coinbase"
        else:
            accept_lang = request.headers.get("accept-language", "").lower()
            if "zh" in accept_lang:
                channel = "hupijiao"
            else:
                channel = "coinbase" if req.currency_hint == "crypto" else "lemonsqueezy"
    currency = "CNY" if channel == "hupijiao" else "USD"

    # 创建订单
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent", "")[:500]
    order = order_mgr.create_order(
        user_id=user["id"],
        product_key=req.product_key,
        channel=channel,
        currency=currency,
        client_ip=client_ip,
        user_agent=user_agent,
    )

    # 写愿望（pending 状态，等支付完成后变 cast）
    try:
        wish = wish_mgr.create_wish(
            user_id=user["id"],
            order_id=order["id"],
            amount_cents=order["amount_cents"],
            category=req.category,
            text=req.text,
        )
    except ValueError as e:
        raise HTTPException(400, str(e))

    # 调支付渠道
    fake_req = FakePayReq(return_url=req.return_url)
    try:
        if channel == "hupijiao":
            pay_data = await _create_hupijiao(order, fake_req, user)
        elif channel == "lemonsqueezy":
            pay_data = await _create_lemonsqueezy(order, fake_req, user)
        elif channel == "coinbase":
            pay_data = await _create_coinbase(order, fake_req, user)
        else:
            raise HTTPException(400, f"未知渠道: {channel}")
    except Exception as e:
        logger.exception(f"许愿支付创建失败: {e}")
        raise HTTPException(500, f"创建支付失败: {e}")

    response = JSONResponse({
        "wish": wish,
        "pay": pay_data,
        "order_id": order["id"],
    })
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.get("/api/wishes")
async def api_wishes(
    request: Request,
    category: Optional[str] = None,
    limit: int = 20,
):
    """愿望墙（公开）"""
    if limit > 50:
        limit = 50
    response = JSONResponse({
        "wishes": wish_mgr.list_wishes_for_wall(limit=limit),
    })
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.post("/api/wish/{wish_id}/resonance")
async def api_wish_resonance(
    wish_id: int,
    request: Request,
    user: dict = Depends(get_current_user),
):
    """为愿望共鸣（点赞）"""
    if not order_mgr.check_rate_limit(user["id"], "resonance", 60, 20):
        raise HTTPException(429, "共鸣频率过高")
    count = wish_mgr.add_resonance(wish_id, user["id"])
    response = JSONResponse({"wish_id": wish_id, "resonance": count})
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.get("/api/wishes/leaderboard")
async def api_wishes_leaderboard(request: Request, week: bool = True, limit: int = 10):
    """愿望榜（按金额聚合）"""
    response = JSONResponse({
        "leaderboard": wish_mgr.leaderboard(week=week, limit=limit),
    })
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


@app.get("/api/wishes/pool-stats")
async def api_wishes_pool_stats(request: Request):
    """许愿池统计"""
    response = JSONResponse(wish_mgr.pool_stats())
    if hasattr(request.state, "new_token"):
        set_token_cookie(response, request.state.new_token)
    return response


# ============================================================
# 启动
# ============================================================
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=config.PORT, log_level="info")

