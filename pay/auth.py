"""天机道长 · 鉴权模块（UUID token + cookie + 30 天过期）"""
import hashlib
import secrets
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Cookie, Depends, HTTPException, Request
from db.database import get_cursor

TOKEN_COOKIE_NAME = "tianji_token"
TOKEN_TTL_DAYS = 30


def generate_token() -> str:
    """生成 32 字节随机 token（256 位熵）"""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """对 token 加盐哈希后存库（不存明文）"""
    salt = "tianji-daozhang-2026"
    return hashlib.sha256((salt + token).encode()).hexdigest()


def create_user(token: str) -> int:
    """创建用户（首次访问时）"""
    token_hash = hash_token(token)
    with get_cursor() as cur:
        cur.execute(
            "INSERT OR IGNORE INTO users (token) VALUES (?)",
            (token_hash,),
        )
        cur.execute("SELECT id FROM users WHERE token = ?", (token_hash,))
        row = cur.fetchone()
        return row["id"]


def get_user_by_token(token: str) -> Optional[dict]:
    """通过 token 查 user"""
    if not token:
        return None
    token_hash = hash_token(token)
    with get_cursor() as cur:
        cur.execute("SELECT * FROM users WHERE token = ?", (token_hash,))
        row = cur.fetchone()
        return dict(row) if row else None


def is_member(user: dict) -> bool:
    """是否有效会员"""
    if not user or not user.get("membership_expire_at"):
        return False
    expire = user["membership_expire_at"]
    if isinstance(expire, str):
        try:
            expire = datetime.fromisoformat(expire)
        except Exception:
            return False
    return expire > datetime.utcnow()


def get_or_create_user(token: str) -> dict:
    """获取或创建用户（自动注册）"""
    user = get_user_by_token(token)
    if user:
        return user
    create_user(token)
    return get_user_by_token(token)


def extend_membership(user_id: int, days: int):
    """延长会员"""
    with get_cursor() as cur:
        cur.execute("SELECT membership_expire_at FROM users WHERE id = ?", (user_id,))
        row = cur.fetchone()
        current = None
        if row and row["membership_expire_at"]:
            try:
                current = datetime.fromisoformat(row["membership_expire_at"])
            except Exception:
                current = None
        base = current if current and current > datetime.utcnow() else datetime.utcnow()
        new_expire = base + timedelta(days=days)
        cur.execute(
            "UPDATE users SET membership_expire_at = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (new_expire.isoformat(), user_id),
        )


def record_payment(user_id: int, amount_cents: int):
    """累加用户支付金额"""
    with get_cursor() as cur:
        cur.execute(
            "UPDATE users SET total_paid_cents = total_paid_cents + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            (amount_cents, user_id),
        )


# FastAPI 依赖
async def get_current_user(
    request: Request,
    tianji_token: Optional[str] = Cookie(None, alias=TOKEN_COOKIE_NAME),
    authorization: Optional[str] = None,
) -> dict:
    """FastAPI 依赖：提取用户（从 cookie 或 Authorization header）"""
    # 1. 优先 Authorization header（前端 fetch）
    token = None
    if authorization and authorization.startswith("Bearer "):
        token = authorization[7:].strip()
    # 2. cookie（浏览器）
    if not token and tianji_token:
        token = tianji_token
    # 3. query param（webhook 等）
    if not token:
        token = request.query_params.get("token")

    if not token:
        # 自动创建匿名用户（演示模式 + 配额制）
        token = generate_token()
        user = get_or_create_user(token)
        # 把新 token 写回 cookie
        request.state.new_token = token
        return user

    user = get_user_by_token(token)
    if not user:
        # token 无效 → 重新创建
        user = get_or_create_user(token)
        request.state.new_token = token
    return user


def set_token_cookie(response, token: str, days: int = TOKEN_TTL_DAYS):
    """设置 HttpOnly cookie（防 XSS）"""
    response.set_cookie(
        key=TOKEN_COOKIE_NAME,
        value=token,
        max_age=days * 24 * 3600,
        httponly=True,        # 关键：防 XSS 盗取
        samesite="Lax",       # 关键：防 CSRF
        secure=False,         # TODO: 上线后 True（HTTPS only）
        path="/",
    )
