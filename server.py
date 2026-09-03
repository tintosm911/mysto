"""天机道长 · FastAPI 服务"""
import os
import asyncio
import tempfile
import uuid
from typing import List, Dict, Optional

import edge_tts
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, FileResponse
from pydantic import BaseModel

from config import config
from agent import chat


app = FastAPI(title="天机道长 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# 数据模型
# ============================================================
class Message(BaseModel):
    role: str  # "user" / "assistant" / "system"
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]
    user_profile: Optional[Dict] = None
    memory_summary: str = ""


class TTSRequest(BaseModel):
    text: str
    voice: Optional[str] = None


# ============================================================
# 路由
# ============================================================
@app.get("/")
async def root():
    return {
        "name": "天机道长 API",
        "version": "1.0.0",
        "provider": config.provider_label(),
        "model": config.llm_model(),
        "endpoints": ["/api/chat", "/api/tts", "/api/health"],
    }


@app.get("/api/health")
async def health():
    return {
        "status": "ok",
        "provider": config.provider_label(),
        "model": config.llm_model(),
        "api_key_configured": bool(config.llm_api_key()),
        "voice": config.EDGE_TTS_VOICE,
    }


@app.post("/api/chat")
async def api_chat(req: ChatRequest):
    """SSE 流式对话"""
    messages = [m.model_dump() for m in req.messages]

    async def event_gen():
        try:
            async for event in chat(
                messages=messages,
                user_profile=req.user_profile,
                memory_summary=req.memory_summary,
            ):
                # SSE 格式
                import json
                data = json.dumps(event, ensure_ascii=False)
                yield f"data: {data}\n\n"
        except Exception as e:
            import json
            err = json.dumps({"type": "error", "message": str(e)}, ensure_ascii=False)
            yield f"data: {err}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/tts")
async def api_tts(req: TTSRequest):
    """Edge TTS 文字转语音"""
    if not req.text or not req.text.strip():
        raise HTTPException(400, "text 不能为空")
    voice = req.voice or config.EDGE_TTS_VOICE
    # 生成到临时文件
    out_dir = os.path.join(tempfile.gettempdir(), "tianji-tts")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{uuid.uuid4().hex}.mp3")
    try:
        communicate = edge_tts.Communicate(req.text, voice)
        await communicate.save(out_path)
    except Exception as e:
        raise HTTPException(500, f"TTS 失败: {e}")
    if not os.path.exists(out_path):
        raise HTTPException(500, "TTS 文件未生成")
    return FileResponse(
        out_path,
        media_type="audio/mpeg",
        headers={"Cache-Control": "no-store"},
    )


@app.get("/api/voices")
async def api_voices():
    """返回常用中文 Edge TTS 音色"""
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


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=config.PORT, log_level="info")
