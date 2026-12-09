#!/usr/bin/env python3
"""天机道长 · 付费墙 / 访问权 / 幂等 门禁

在临时数据库上真实跑一遍 spec §6.3 的判定顺序与 spec §6.5 的 webhook 幂等，
不依赖任何外部服务。

用法：python scripts/check_access.py
退出码：0 = 全部通过；1 = 有断言失败。
"""
import os
import sys
import tempfile
from datetime import datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# ---- 用临时库，不碰真实数据 ----
import db.database as database

_tmp_db = os.path.join(tempfile.gettempdir(), "tianji-access-check.db")
if os.path.exists(_tmp_db):
    os.remove(_tmp_db)
database.DB_PATH = _tmp_db

from db.database import init_db, get_cursor  # noqa: E402
from pay import orders as order_mgr  # noqa: E402
from pay.auth import create_user, generate_token, extend_membership  # noqa: E402

failures = []
checks = 0


def check(cond, msg):
    global checks
    checks += 1
    if not cond:
        failures.append(msg)
        print("  ✗ " + msg)


def ok(msg):
    print("  ✓ " + msg)


def new_user():
    token = generate_token()
    uid = create_user(token)
    with get_cursor() as cur:
        cur.execute("SELECT * FROM users WHERE id = ?", (uid,))
        return dict(cur.fetchone())


def make_paid_order(user_id, product_key, amount_cents=990, product_type="single"):
    """造一笔已支付订单（模拟 webhook 已跑过 mark_order_paid 之前的状态）"""
    order = order_mgr.create_order(
        user_id=user_id, product_key=product_key, channel="lemonsqueezy",
        currency="USD", client_ip="1.2.3.4", user_agent="check",
    )
    with get_cursor() as cur:
        cur.execute(
            "UPDATE orders SET status='paid', paid_at=? WHERE id=?",
            (datetime.utcnow().isoformat(), order["id"]),
        )
    return order["id"]


def main():
    init_db()
    print("付费墙门禁 · 临时库:", _tmp_db)

    # ---------- 1. 每日免费额度 ----------
    print("\n[1] 每日免费详批（spec §6.3）")
    u = new_user()
    st = order_mgr.get_access_status(u)
    check(st["allowed"] and st["mode"] == "free", "新用户应有一份免费额度")
    check(st["daily_free_remaining"] == 1 and st["daily_free_total"] == 1,
          f"免费额度应为 1，实际 {st['daily_free_remaining']}/{st['daily_free_total']}")
    ok("新用户：mode=free，额度 1/1")

    acc = order_mgr.acquire_access(u)
    check(acc["allowed"] and acc["mode"] == "free", "第一次取用应消耗免费额度")
    check(order_mgr.get_daily_free_remaining(u["id"]) == 0, "免费额度用完后应为 0")
    ok("消耗 1 次后剩余 0")

    acc2 = order_mgr.acquire_access(u)
    check(not acc2["allowed"] and acc2["need_purchase"], "额度用尽后应无权")
    check(acc2["mode"] == "none", "额度用尽后 mode 应为 none")
    ok("第 2 次：无权（need_purchase=True）")

    # ---------- 2. single 解锁优先于免费额度（spec §6.3 判定顺序） ----------
    print("\n[2] single 解锁优先于免费额度")
    u2 = new_user()
    oid = make_paid_order(u2["id"], "single")
    order_mgr.apply_order_effects(oid)
    st2 = order_mgr.get_access_status(u2)
    check(st2["mode"] == "single", f"有解锁时应为 single，实际 {st2['mode']}")
    check(st2["unlocks_remaining"] == 1, "解锁数应为 1")
    check(st2["daily_free_remaining"] == 1, "免费额度不应被解锁影响")
    ok("有解锁 → mode=single，免费额度仍为 1")

    acc3 = order_mgr.acquire_access(u2)
    check(acc3["mode"] == "single", "应消耗 single 解锁")
    check(order_mgr.count_unlocks(u2["id"]) == 0, "解锁应被消耗")
    check(order_mgr.get_daily_free_remaining(u2["id"]) == 1, "消耗解锁不应动免费额度")
    ok("消耗解锁后：解锁 0、免费额度仍 1")

    acc4 = order_mgr.acquire_access(u2)
    check(acc4["mode"] == "free", "解锁用完后应回落到免费额度")
    ok("解锁用完 → 回落到 free")

    # ---------- 3. 会员不限次 ----------
    print("\n[3] 会员不限次")
    u3 = new_user()
    extend_membership(u3["id"], 30)
    with get_cursor() as cur:
        cur.execute("SELECT * FROM users WHERE id = ?", (u3["id"],))
        u3 = dict(cur.fetchone())
    st3 = order_mgr.get_access_status(u3)
    check(st3["mode"] == "member" and st3["is_member"], "会员应判定为 member")
    check(st3["remaining"] is None, "会员的 remaining 应为 None（不限次）")
    for i in range(5):
        a = order_mgr.acquire_access(u3)
        check(a["allowed"], f"会员第 {i+1} 次取用应放行")
    check(order_mgr.get_daily_free_remaining(u3["id"]) == 1, "会员不应消耗免费额度")
    ok("会员连续 5 次取用全部放行，且不消耗免费额度")

    # ---------- 4. webhook 幂等（spec §6.5） ----------
    print("\n[4] webhook 幂等：重复回调不重复发权益")
    u4 = new_user()
    oid4 = make_paid_order(u4["id"], "monthly", amount_cents=400, product_type="monthly")
    with get_cursor() as cur:
        cur.execute(
            "UPDATE orders SET product_type='monthly', product_name='月度会员' WHERE id=?", (oid4,)
        )

    first = order_mgr.apply_order_effects(oid4)
    check(first is True, "首次回调应发放权益")
    with get_cursor() as cur:
        cur.execute("SELECT membership_expire_at FROM users WHERE id=?", (u4["id"],))
        exp1 = cur.fetchone()["membership_expire_at"]

    second = order_mgr.apply_order_effects(oid4)
    check(second is False, "重复回调应被闸门拦下（返回 False）")
    with get_cursor() as cur:
        cur.execute("SELECT membership_expire_at FROM users WHERE id=?", (u4["id"],))
        exp2 = cur.fetchone()["membership_expire_at"]
    check(exp1 == exp2, "重复回调导致会员期被重复延长（幂等失效）")
    ok("重复回调：闸门拦下，会员期未变长")

    # single 解锁也必须只发一次
    u5 = new_user()
    oid5 = make_paid_order(u5["id"], "single")
    order_mgr.apply_order_effects(oid5)
    order_mgr.apply_order_effects(oid5)
    check(order_mgr.count_unlocks(u5["id"]) == 1,
          f"重复回调产生了 {order_mgr.count_unlocks(u5['id'])} 个解锁，应为 1")
    ok("single 解锁重复回调：仍只有 1 个")

    # ---------- 5. 日界按 UTC+8 ----------
    print("\n[5] 日界按 UTC+8（spec §6.3）")
    d = order_mgr.quota_date()
    expect = (datetime.utcnow() + timedelta(hours=8)).strftime("%Y-%m-%d")
    check(d == expect, f"quota_date 应为 UTC+8 日期 {expect}，实际 {d}")
    check(len(d) == 10 and d[4] == "-" and d[7] == "-", "quota_date 格式应为 YYYY-MM-DD")
    ok(f"quota_date = {d}（UTC+8）")

    # ---------- 6. 未支付订单不发权益 ----------
    print("\n[6] 未支付订单不发权益")
    u6 = new_user()
    pending = order_mgr.create_order(
        user_id=u6["id"], product_key="single", channel="lemonsqueezy",
        currency="USD", client_ip="1.2.3.4", user_agent="check",
    )
    r = order_mgr.apply_order_effects(pending["id"])
    check(r is False, "pending 订单不应发放权益")
    check(order_mgr.count_unlocks(u6["id"]) == 0, "pending 订单不应产生解锁")
    ok("pending 订单：不发权益")

    # ---------- 清理 ----------
    try:
        os.remove(_tmp_db)
    except OSError:
        pass

    # ---------- 输出 ----------
    print(f"\n检查项：{checks}")
    if failures:
        print(f"=== FAIL ===  {len(failures)} 项未通过")
        return 1
    print("=== PASS ===  付费墙 / 访问权 / 幂等 全部符合 spec")
    return 0


if __name__ == "__main__":
    sys.exit(main())
