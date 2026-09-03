"""天机道长 · Agent 核心（DeepSeek + Function Calling）"""
import json
import re
import httpx
from typing import List, Dict, AsyncGenerator

from config import config
from prompts.system import get_master_prompt, BAZI_PARAM_EXTRACTION_PROMPT, DREAM_KEYWORD_EXTRACTION_PROMPT
from prompts.mood import MOODS, get_mood_role, get_emotion_prompt
from tools import bazi as bazi_tool
from tools import dream as dream_tool
from tools import yaogua as yaogua_tool
from tools import wuge as wuge_tool
from tools import mbti as mbti_tool
from tools import zwei as zwei_tool
from tools import vedic as vedic_tool


# ============================================================
# 工具定义（OpenAI Function Calling 格式）
# ============================================================
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "bazi_chart",
            "description": "八字排盘：用户要求算命、排八字、看四柱时调用。需要姓名、性别、出生年月日时。",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "姓名"},
                    "sex": {"type": "integer", "description": "0男 1女"},
                    "year": {"type": "integer"},
                    "month": {"type": "integer"},
                    "day": {"type": "integer"},
                    "hour": {"type": "integer"},
                    "minute": {"type": "integer", "default": 0},
                },
                "required": ["name", "sex", "year", "month", "day", "hour"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "dream_lookup",
            "description": "解梦：用户描述梦境时调用。从梦境描述提取意象，匹配解梦词典。",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "用户的梦境描述"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "yaogua",
            "description": "摇卦/六爻：用户要求起卦、占卜、看卦时调用。",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "wuge",
            "description": "五格姓名学：用户给姓名要求打分、起名、看五格时调用。",
            "parameters": {
                "type": "object",
                "properties": {
                    "surname": {"type": "string", "description": "姓"},
                    "given": {"type": "string", "description": "名"},
                },
                "required": ["surname", "given"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "zwei_chart",
            "description": "紫微斗数：用户提到紫微、命宫、主星、流年时调用。",
            "parameters": {
                "type": "object",
                "properties": {
                    "year": {"type": "integer"},
                    "month": {"type": "integer"},
                    "day": {"type": "integer"},
                    "hour": {"type": "integer"},
                    "sex": {"type": "integer", "description": "0男 1女"},
                },
                "required": ["year", "month", "day", "hour", "sex"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "mbti_summary",
            "description": "MBTI 性格分析：用户提供 4 字母组合（ISTJ/ENFP 等）时调用。",
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {"type": "string", "description": "4字母MBTI代码"},
                },
                "required": ["code"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "vedic_nakshatra",
            "description": "吠陀星宿：用户提到印度占星、吠陀、星宿时调用。",
            "parameters": {
                "type": "object",
                "properties": {
                    "year": {"type": "integer"},
                    "month": {"type": "integer"},
                    "day": {"type": "integer"},
                },
                "required": ["year", "month", "day"],
            },
        },
    },
]


# ============================================================
# 工具执行器
# ============================================================
def execute_tool(name: str, args: dict) -> str:
    """执行工具调用，返回 JSON 字符串"""
    try:
        if name == "bazi_chart":
            result = bazi_tool.bazi_chart(
                name=args["name"],
                sex=args.get("sex", 0),
                year=args["year"],
                month=args["month"],
                day=args["day"],
                hour=args["hour"],
                minute=args.get("minute", 0),
            )
        elif name == "dream_lookup":
            result = dream_tool.dream_lookup(args["query"])
        elif name == "yaogua":
            result = yaogua_tool.yaogua()
        elif name == "wuge":
            result = wuge_tool.wuge(args["surname"], args["given"])
        elif name == "zwei_chart":
            result = zwei_tool.zwei_chart(
                year=args["year"],
                month=args["month"],
                day=args["day"],
                hour=args["hour"],
                sex=args["sex"],
            )
        elif name == "mbti_summary":
            result = mbti_tool.mbti_summary(args["code"])
        elif name == "vedic_nakshatra":
            result = vedic_tool.vedic_nakshatra(
                year=args["year"],
                month=args["month"],
                day=args["day"],
            )
        else:
            result = {"error": f"未知工具: {name}"}
        return json.dumps(result, ensure_ascii=False)
    except Exception as e:
        return json.dumps({"error": str(e)}, ensure_ascii=False)


# ============================================================
# 情绪检测
# ============================================================
async def detect_mood(client: httpx.AsyncClient, query: str) -> str:
    """用 DeepSeek 检测用户情绪"""
    if not query or not query.strip():
        return "default"
    prompt = get_emotion_prompt(query)
    try:
        resp = await client.post(
            f"{config.llm_base_url()}/chat/completions",
            headers={
                "Authorization": f"Bearer {config.llm_api_key()}",
                "Content-Type": "application/json",
            },
            json={
                "model": config.llm_model(),
                "messages": [
                    {"role": "system", "content": "你是一个情绪分类器，只返回一个单词。"},
                    {"role": "user", "content": prompt},
                ],
                "temperature": 0.0,
                "max_tokens": 16,
            },
            timeout=15,
        )
        if resp.status_code == 200:
            data = resp.json()
            label = data["choices"][0]["message"]["content"].strip().lower()
            # 清理：取第一个英文单词
            label = re.sub(r"[^a-z]", "", label)
            if label in MOODS:
                return label
    except Exception:
        pass
    return "default"


# ============================================================
# 主对话（含多轮工具调用）
# ============================================================
async def chat(
    messages: List[Dict[str, str]],
    user_profile: Dict = None,
    memory_summary: str = "",
) -> AsyncGenerator[Dict, None]:
    """
    流式对话生成器。
    每次 yield 一个事件：
      {"type": "mood", "mood": "..."}
      {"type": "tool_call", "name": "...", "args": {...}}
      {"type": "tool_result", "name": "...", "result": {...}}
      {"type": "delta", "content": "..."}
      {"type": "done", "full": "..."}
      {"type": "error", "message": "..."}
    """
    if not config.llm_api_key():
        yield {"type": "error", "message": f"{config.provider_label()} API key 未配置，请检查 .env"}
        return

    # 情绪检测（取最近一条 user）
    last_user_msg = next((m["content"] for m in reversed(messages) if m["role"] == "user"), "")
    mood = "default"

    async with httpx.AsyncClient() as client:
        try:
            mood = await detect_mood(client, last_user_msg)
            yield {"type": "mood", "mood": mood}
        except Exception:
            yield {"type": "mood", "mood": "default"}

        # 拼装系统 prompt
        system_prompt = get_master_prompt(
            user_profile=user_profile,
            mood=mood,
            mood_role=get_mood_role(mood),
            memory_summary=memory_summary,
        )

        full_messages = [{"role": "system", "content": system_prompt}] + messages

        # 多轮 tool-calling
        max_iter = 3
        collected = ""
        for iteration in range(max_iter):
            try:
                resp = await client.post(
                    f"{config.llm_base_url()}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {config.llm_api_key()}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": config.llm_model(),
                        "messages": full_messages,
                        "tools": TOOLS,
                        "tool_choice": "auto",
                        "temperature": 0.7,
                        "max_tokens": 1500,
                        "stream": False,
                    },
                    timeout=60,
                )
            except Exception as e:
                yield {"type": "error", "message": f"{config.provider_label()} 调用失败: {e}"}
                return

            if resp.status_code != 200:
                yield {"type": "error", "message": f"{config.provider_label()} {resp.status_code}: {resp.text[:200]}"}
                return

            data = resp.json()
            choice = data["choices"][0]
            msg = choice["message"]

            # 处理 tool_calls
            if msg.get("tool_calls"):
                full_messages.append(msg)
                for tc in msg["tool_calls"]:
                    fn = tc["function"]
                    name = fn["name"]
                    try:
                        args = json.loads(fn["arguments"])
                    except Exception:
                        args = {}
                    yield {"type": "tool_call", "name": name, "args": args}
                    result_str = execute_tool(name, args)
                    try:
                        result_obj = json.loads(result_str)
                    except Exception:
                        result_obj = result_str
                    yield {"type": "tool_result", "name": name, "result": result_obj}
                    full_messages.append({
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": result_str,
                    })
                # 继续下一轮，让 LLM 解读
                continue

            # 普通文本回复
            content = msg.get("content", "")
            collected = content
            yield {"type": "delta", "content": content}
            break

        yield {"type": "done", "full": collected}
