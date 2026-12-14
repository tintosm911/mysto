#!/usr/bin/env python3
"""天机道长 · SSE 心跳门禁

为什么需要这个门禁
==================

中间设备（Cloudflare / 负载均衡 / 公司代理）都是「连续多久没收到字节就断连」。
Cloudflare 免费 / Pro / Business 版的代理读超时是 **100 秒**，且 524 的触发条件
**不是**「请求超过 100 秒」，而是「**连续 100 秒没有任何字节到达**」。

LLM 思考 / 首字慢的那段静默期正好踩这个坑：一旦静默超 100 秒，Cloudflare 断连，
用户看到「回复戛然而止」，而**服务端其实已经生成完并且计费了**
（某站实测 1184 次请求里 63 次这样白烧钱，占 5.3%；加心跳后降到 0）。

所以必须锁死：
  1. 静默期内必须有 SSE 注释心跳
  2. 心跳间隔必须显著小于链路里最短的超时
  3. 客户端断开时上游 LLM 调用必须被取消（否则继续生成并计费）
  4. 前端解析器必须能跳过注释行（不然心跳反而会把前端打崩）

用法：python scripts/check_sse.py
"""
from __future__ import annotations

import asyncio
import os
import re
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from sse_stream import DEFAULT_HEARTBEAT_SECONDS, HEARTBEAT_COMMENT, sse_events  # noqa: E402

failures: list[str] = []
checks = 0


def check(cond: bool, msg: str, detail: str = "") -> None:
    global checks
    checks += 1
    if cond:
        print(f"  \033[32m✓\033[0m {msg}")
    else:
        failures.append(msg + (f" —— {detail}" if detail else ""))
        print(f"  \033[31m✗\033[0m {msg}" + (f" —— {detail}" if detail else ""))


async def _source_with_gap(gap: float):
    """产出两个事件，中间静默 gap 秒（模拟 LLM 思考期）。"""
    yield {"type": "delta", "text": "hi"}
    await asyncio.sleep(gap)
    yield {"type": "delta", "text": "bye"}


async def _collect(gen) -> str:
    out = []
    async for chunk in gen:
        out.append(chunk)
    return "".join(out)


def main() -> None:
    print("\033[1m[SSE 心跳]\033[0m")

    # ---------- 1. 静默期内必须有心跳 ----------
    async def case_heartbeat():
        return await _collect(sse_events(_source_with_gap(2.5), heartbeat_seconds=1))

    out = asyncio.run(case_heartbeat())
    check(HEARTBEAT_COMMENT in out, "静默期内插入了 SSE 注释心跳",
          f"输出里没有 {HEARTBEAT_COMMENT!r}")
    check("hi" in out and "bye" in out, "两个业务事件都完整送达")
    check(out.rstrip().endswith("data: [DONE]"), "流以 [DONE] 正常收尾")
    check(out.count(HEARTBEAT_COMMENT) >= 1, "心跳至少出现一次",
          f"实际 {out.count(HEARTBEAT_COMMENT)} 次")
    # 心跳必须落在两个事件之间
    if HEARTBEAT_COMMENT in out:
        check(out.index(HEARTBEAT_COMMENT) > out.index("hi")
              and out.index(HEARTBEAT_COMMENT) < out.index("bye"),
              "心跳出现在静默期内（事件一之后、事件二之前）")

    # ---------- 2. 心跳行必须是注释，不能冒充业务事件 ----------
    check(all(line.startswith(":") for line in HEARTBEAT_COMMENT.strip().splitlines()),
          "心跳是 SSE 注释行（以 ':' 开头），浏览器 EventSource 会忽略")

    # ---------- 3. 上游异常必须变成 error 事件而不是断流 ----------
    async def bad_source():
        yield {"type": "delta", "text": "x"}
        raise RuntimeError("上游炸了")

    async def case_error():
        return await _collect(sse_events(bad_source(), heartbeat_seconds=1))

    err_out = asyncio.run(case_error())
    check('"type": "error"' in err_out, "上游异常被转成 error 事件（不是静默断流）")
    check("上游炸了" in err_out, "error 事件带上了错误信息")
    check(err_out.rstrip().endswith("data: [DONE]"), "异常后仍正常收尾")

    # ---------- 4. 客户端断开时上游必须被取消（否则继续生成并计费） ----------
    cancelled = {"v": False}

    async def slow_source():
        try:
            yield {"type": "delta", "text": "a"}
            await asyncio.sleep(30)   # 假装 LLM 还在生成
            yield {"type": "delta", "text": "b"}
        except asyncio.CancelledError:
            cancelled["v"] = True
            raise

    async def case_cancel():
        gen = sse_events(slow_source(), heartbeat_seconds=1)
        async for _ in gen:
            break            # 模拟客户端断开
        await gen.aclose()

    asyncio.run(case_cancel())
    time.sleep(0.2)
    check(cancelled["v"], "客户端断开后上游 LLM 调用被取消（不会继续生成并计费）")

    # ---------- 5. 心跳间隔必须远小于 Cloudflare 的 100 秒窗口 ----------
    check(DEFAULT_HEARTBEAT_SECONDS * 2 <= 100,
          f"默认心跳间隔 {DEFAULT_HEARTBEAT_SECONDS}s ≤ 100s 超时窗口的一半",
          "中间设备会先掐断")
    check(DEFAULT_HEARTBEAT_SECONDS <= 30,
          f"默认心跳间隔 {DEFAULT_HEARTBEAT_SECONDS}s 不超过 30s")

    # ---------- 6. 前端解析器必须能跳过注释行 ----------
    fe = os.path.join(os.path.dirname(ROOT), "tianji-ge", "assets", "chat.js")
    if os.path.exists(fe):
        src = open(fe, encoding="utf-8").read()
        check("startsWith('data:')" in src,
              "前端解析器跳过非 data: 行（心跳不会把前端打崩）")
    else:
        print("  \033[33m·\033[0m 未找到前端 chat.js，跳过前端解析器检查")

    # ---------- 7. nginx 不得压缩 event-stream（压缩会把事件攒在缓冲区里） ----------
    nginx = os.path.join(ROOT, "deploy", "nginx.conf")
    if os.path.exists(nginx):
        nsrc = open(nginx, encoding="utf-8").read()
        gzip_types = re.search(r"gzip_types([^;]*);", nsrc, re.S)
        types = gzip_types.group(1) if gzip_types else ""
        check("text/event-stream" not in types,
              "nginx 的 gzip_types 不含 text/event-stream（否则事件会被攒在缓冲区）")

    # ---------- 8. server.py 必须真的用了心跳实现 ----------
    srv = open(os.path.join(ROOT, "server.py"), encoding="utf-8").read()
    check("sse_events" in srv, "server.py 走 sse_events（而不是自己裸写流）")
    check("X-Accel-Buffering" in srv, "server.py 带 X-Accel-Buffering 头（禁 nginx 缓冲）")

    print(f"\n检查项：{checks}")
    if failures:
        print("\033[31m=== FAIL ===\033[0m")
        for f in failures:
            print(f"  · {f}")
        sys.exit(1)
    print("\033[32m=== PASS ===\033[0m  长回复不会在中间设备上被静默掐断。")


if __name__ == "__main__":
    main()
