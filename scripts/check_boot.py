#!/usr/bin/env python3
"""天机道长 · 服务可启动性门禁

核心断言：**可选依赖缺失时，整个 API 仍必须能导入并注册全部路由。**

背景：edge-tts 是**可选**能力（仅 /api/tts 用）。若它在 server.py 顶层被 import，
部署机上装不上 / 装坏一次，FastAPI 进程会直接起不来 —— 排盘、支付、webhook
这些与语音毫无关系的接口会跟着一起挂。故改为懒加载，本门禁锁死这一行为。

本脚本会**主动屏蔽 edge_tts**（即使本机装了该包），以确定性地模拟「依赖缺失」：
  1. 屏蔽后 import server 必须成功，且注册全部业务路由
  2. /api/tts 必须返回 503（优雅降级），而不是 500 / 崩溃
  3. server._load_edge_tts() 必须抛出原始导入异常

用法：python scripts/check_boot.py
退出码：0 = 全部通过；1 = 有问题。
"""
import importlib
import importlib.abc
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

failures = []
checks = 0


def check(cond, msg):
    global checks
    checks += 1
    if not cond:
        failures.append(msg)


class _BlockEdgeTTS(importlib.abc.MetaPathFinder):
    """模拟 edge-tts 依赖缺失：让 `import edge_tts` 必然失败。"""

    def find_spec(self, fullname, path=None, target=None):
        if fullname == "edge_tts" or fullname.startswith("edge_tts."):
            raise ImportError("edge_tts 被门禁屏蔽（模拟依赖缺失）")
        return None


# 必须注册的业务路由（方法 + 路径）
EXPECTED_ROUTES = [
    ("GET", "/api/health"),
    ("GET", "/api/access"),
    ("POST", "/api/chat"),
    ("POST", "/api/tts"),
    ("GET", "/api/voices"),
    ("GET", "/api/products"),
    ("POST", "/api/pay/create"),
    ("GET", "/api/membership"),
    ("GET", "/api/orders"),
    ("POST", "/api/pay/notify/hupijiao"),
    ("GET", "/api/pay/notify/hupijiao"),
    ("POST", "/api/pay/webhook/coinbase"),
    ("POST", "/api/pay/webhook/lemonsqueezy"),
    ("POST", "/api/wish/cast"),
    ("GET", "/api/wishes"),
    ("POST", "/api/wish/{wish_id}/resonance"),
    ("GET", "/api/wishes/leaderboard"),
    ("GET", "/api/wishes/pool-stats"),
]


def main():
    # ---- 屏蔽 edge_tts ----
    for name in [m for m in list(sys.modules) if m == "edge_tts" or m.startswith("edge_tts.")]:
        del sys.modules[name]
    sys.meta_path.insert(0, _BlockEdgeTTS())

    # ---- 1. 依赖缺失时 server 仍必须能导入 ----
    try:
        server = importlib.import_module("server")
    except Exception as e:
        check(False, f"屏蔽 edge_tts 后 server.py 无法导入：{type(e).__name__}: {e}")
        report()
        return
    check(True, "屏蔽 edge_tts 后 server.py 仍可导入")

    # ---- 2. 全部业务路由都在 ----
    paths = set()
    for r in server.app.routes:
        for m in (getattr(r, "methods", None) or set()):
            paths.add((m, r.path))
    for method, p in EXPECTED_ROUTES:
        check((method, p) in paths, f"路由缺失：{method} {p}")

    # ---- 3. 懒加载入口存在且按预期抛错 ----
    loader = getattr(server, "_load_edge_tts", None)
    check(loader is not None, "server.py 缺少 _load_edge_tts 懒加载入口")
    if loader is not None:
        try:
            loader()
            check(False, "edge_tts 被屏蔽时 _load_edge_tts() 竟然没有抛错")
        except ImportError:
            check(True, "_load_edge_tts() 按预期抛出 ImportError")
        except Exception as e:
            check(False, f"_load_edge_tts() 抛出了非 ImportError：{type(e).__name__}: {e}")

    # ---- 4. /api/tts 优雅降级为 503 ----
    try:
        from starlette.testclient import TestClient
    except Exception as e:
        check(False, f"无法导入 starlette TestClient：{type(e).__name__}: {e}")
        report()
        return

    server.app.dependency_overrides[server.get_current_user] = lambda: {"token": "boot-check"}
    try:
        with TestClient(server.app) as client:
            resp = client.post("/api/tts", json={"text": "门禁自检"})
            check(resp.status_code == 503,
                  f"edge_tts 缺失时 /api/tts 应返回 503，实际返回 {resp.status_code}")
            # 其余接口不受影响
            health = client.get("/api/health")
            check(health.status_code == 200,
                  f"edge_tts 缺失时 /api/health 应照常返回 200，实际 {health.status_code}")
            voices = client.get("/api/voices")
            check(voices.status_code == 200,
                  f"edge_tts 缺失时 /api/voices 应照常返回 200，实际 {voices.status_code}")
    except Exception as e:
        check(False, f"接口自检异常：{type(e).__name__}: {e}")
    finally:
        server.app.dependency_overrides.clear()

    report()


def report():
    print("=== 天机道长 · 服务可启动性门禁 ===")
    print(f"检查 {checks} 项")
    if failures:
        print(f"\n✗ {len(failures)} 项不通过：")
        for f in failures:
            print("   · " + f)
    else:
        print("\n✓ 全部通过")
    print(f"\n=== {'FAIL ' + str(len(failures)) if failures else 'PASS'} ===\n")
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
