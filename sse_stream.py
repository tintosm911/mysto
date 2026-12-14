"""天机道长 · SSE 流式输出（含心跳）

为什么必须有心跳
================

中间设备（Cloudflare / 负载均衡 / 公司代理 / 浏览器）都有
「连续多久没收到字节就断连」的限制。Cloudflare 免费 / Pro / Business 版的
代理读超时是 **100 秒**，而且 524 的触发条件**不是**「请求超过 100 秒」，
而是「**连续 100 秒没有任何字节到达**」。

LLM 思考 / 首字慢的那段静默期正好踩这个坑：一旦静默超过 100 秒，
Cloudflare 直接断连，用户看到「回复戛然而止」，
而**服务端其实已经生成完并且计费了**（某站实测 1184 次请求里有 63 次
这样白烧钱，占 5.3%；加心跳后降到 0）。

心跳间隔必须显著小于链路里最短的那个超时（经验值 ≤ 一半）：
100 秒的窗口 → 15 秒心跳，留足余量。

SSE 注释行
==========

SSE 规范里以 ``:`` 开头的行是**注释**，浏览器的 EventSource 会忽略它，
但对中间设备来说这就是「连接还活着」的证据 —— 字节到了，超时就重置了。
前端解析器必须能跳过它（本项目 `assets/chat.js` 里的判断是
``if (!line.startsWith('data:')) continue;``）。

实现取舍
========

用「队列 + 两个后台任务」，而不是给 ``__anext__`` 加超时：
超时等待有「事件恰好在超时瞬间到达被丢弃」的竞态，队列 + 定时心跳没有这个问题。
"""
from __future__ import annotations

import asyncio
import json
from typing import AsyncIterator, Any

#: 默认心跳间隔（秒）。可用环境变量 SSE_HEARTBEAT_SECONDS 覆盖（测试用）。
DEFAULT_HEARTBEAT_SECONDS = 15

#: SSE 注释行 —— 中间设备看到字节就重置超时，浏览器 EventSource 会忽略。
HEARTBEAT_COMMENT = ": ping\n\n"

#: 结束标记
DONE_MARKER = "data: [DONE]\n\n"


def _fmt_event(event: Any) -> str:
    return f"data: {json.dumps(event, ensure_ascii=False)}\n\n"


async def sse_events(
    source: AsyncIterator[Any],
    heartbeat_seconds: int | None = None,
) -> AsyncIterator[str]:
    """把一个异步事件流转成 SSE 文本片段，并在静默期插入心跳注释。

    :param source: 异步生成器，逐个产出事件 dict
    :param heartbeat_seconds: 心跳间隔（秒）；None 则读环境变量
    :yields: SSE 文本片段
    """
    if heartbeat_seconds is None:
        import os

        heartbeat_seconds = int(os.getenv("SSE_HEARTBEAT_SECONDS", str(DEFAULT_HEARTBEAT_SECONDS)))
    heartbeat_seconds = max(1, int(heartbeat_seconds))

    q: asyncio.Queue = asyncio.Queue()

    async def pump() -> None:
        try:
            async for event in source:
                await q.put(("data", event))
        except Exception as exc:  # noqa: BLE001 —— 错误也要送到前端，不能静默
            await q.put(("error", exc))
        finally:
            await q.put(("done", None))

    async def heartbeat() -> None:
        while True:
            await asyncio.sleep(heartbeat_seconds)
            await q.put(("ping", None))

    pump_task = asyncio.create_task(pump())
    hb_task = asyncio.create_task(heartbeat())
    try:
        while True:
            kind, payload = await q.get()
            if kind == "ping":
                yield HEARTBEAT_COMMENT
                continue
            if kind == "done":
                break
            if kind == "error":
                yield _fmt_event({"type": "error", "message": str(payload)})
                break
            yield _fmt_event(payload)
    finally:
        # 客户端断开时把上游的 LLM 调用取消掉 ——
        # 否则它会继续生成并计费，而这笔钱用户根本没看到。
        for t in (hb_task, pump_task):
            if not t.done():
                t.cancel()
    yield DONE_MARKER
