#!/usr/bin/env python3
"""天机道长 · 后端声明核对门禁

对外承诺（terms.html / privacy.html）与后端实现必须一致。
凡是「我们说了什么」的地方，这里逐条回代码找证据。

用法：python scripts/check_claims.py
退出码：0 = 全部通过；1 = 有声明与实现不符。
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

failures = []
checks = 0


def read(rel):
    with open(os.path.join(ROOT, rel), "r", encoding="utf-8") as f:
        return f.read()


def check(cond, msg):
    global checks
    checks += 1
    if not cond:
        failures.append(msg)


def main():
    server = read("server.py")
    schema = read("db/schema.sql")
    cfg = read("config.py")
    agent = read("agent.py")
    prompts = read("prompts/system.py")

    # ---------- 1. 出生资料不落库 ----------
    users = re.search(r"CREATE TABLE IF NOT EXISTS users \((.*?)\n\)", schema, re.S)
    check(users is not None, "找不到 users 表定义")
    if users:
        body = users.group(1).lower()
        for field in ("birth", "birthday", "gender", "出生"):
            check(field not in body,
                  f"users 表出现出生资料字段 '{field}'，与「出生资料不写入账号数据库」冲突")

    write_stmts = re.findall(r"(?i)insert\s+into\s+(\w+)", schema + server + agent)
    for tbl in write_stmts:
        check(tbl.lower() not in ("user_profile", "birth", "profile"),
              f"代码中出现向 {tbl} 表写入资料的语句，需确认是否含出生资料")

    # ---------- 2. /api/tts 的语音文件不留存 ----------
    tts_block = re.search(r"@app\.post\(\"/api/tts\"\).*?(?=\n@app\.|\Z)", server, re.S)
    check(tts_block is not None, "找不到 /api/tts 端点")
    if tts_block:
        blk = tts_block.group(0)
        check("BackgroundTask" in blk,
              "/api/tts 未挂 BackgroundTask，语音 mp3 会永久留在服务器磁盘上")
        check("remove_quietly" in blk,
              "/api/tts 未在响应后删除语音文件")

    check("cleanup_tts_files" in server,
          "server.py 未调用 cleanup_tts_files，崩溃残留的语音文件不会被清理")
    check(os.path.exists(os.path.join(ROOT, "tts_store.py")),
          "缺少 tts_store.py 模块")

    # ---------- 3. 隐私政策点名的第三方确实在用 ----------
    check("edge_tts" in server, "未使用 edge-tts，privacy.html 不应点名 Microsoft Edge 语音服务")
    # edge-tts 必须懒加载：顶层 import 会让「依赖装不上」升级为「整个 API 起不来」
    top_level_edge = re.search(r"^(?:import|from)\s+edge_tts\b", server, re.M)
    check(top_level_edge is None,
          "server.py 顶层 import edge_tts：依赖装不上时整个 API 会起不来，应改为懒加载")
    check("_load_edge_tts" in server,
          "server.py 缺少 edge-tts 懒加载入口 _load_edge_tts")
    check("tianji-tts" in read("tts_store.py") or "tianji-tts" in server,
          "TTS 临时目录名与 privacy.html / terms.html 描述不一致")

    # ---------- 4. LLM 服务商配置自洽 ----------
    m = re.search(r'LLM_PROVIDER:\s*str\s*=\s*os\.getenv\("LLM_PROVIDER",\s*"(\w+)"\)', cfg)
    check(m is not None, "config.py 解析不出 LLM_PROVIDER 默认值")
    if m:
        default = m.group(1)
        env_example = read(".env.example")
        mm = re.search(r"^LLM_PROVIDER=(\w+)", env_example, re.M)
        check(mm is not None, ".env.example 未声明 LLM_PROVIDER")
        if mm:
            check(mm.group(1) == default,
                  f"LLM_PROVIDER 默认值({default}) 与 .env.example({mm.group(1)}) 不一致")
        # 默认 provider 必须在 llm_api_key() 里有对应分支，且该分支的 key 变量非空模板
        check(re.search(rf'if\s+cls\.LLM_PROVIDER\s*==\s*"{default}"', cfg),
              f"config.llm_api_key() 缺少 {default} 分支")

    # ---------- 5. 不把出生资料写进日志 ----------
    log_lines = [l for l in server.splitlines()
                 if re.search(r"logger\.(info|debug|warning|error)", l)
                 and re.search(r"user_profile|birth|birthday", l, re.I)]
    check(not log_lines,
          "server.py 把 user_profile/出生资料写进了日志：" + "; ".join(log_lines[:2]))

    # ---------- 6. 支付密钥不在代码里 ----------
    for rel in ("server.py", "config.py", "pay/orders.py", "pay/lemon_squeezy.py",
                "pay/coinbase.py", "pay/hupijiao.py"):
        src = read(rel)
        check(not re.search(r"(sk|pk)_(live|test)_[A-Za-z0-9]{16,}", src),
              f"{rel} 里出现疑似真实支付密钥")
        check(not re.search(r"(sk-|sk-ant-)[A-Za-z0-9_-]{24,}", src),
              f"{rel} 里出现疑似真实模型密钥")

    # ---------- 输出 ----------
    print(f"检查项：{checks}")
    if failures:
        print(f"\n=== FAIL ===  {len(failures)} 处声明与实现不符：\n")
        for f in failures:
            print("  · " + f)
        return 1
    print("=== PASS ===  对外声明与后端实现一致。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
