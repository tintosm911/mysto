"""天机道长 · TTS 临时文件管理

对话派生的语音文件只用于单次响应，发出后必须立即删除，
服务器磁盘上不能长期堆积（详见 terms.html「本站不在服务器上持久化」一节）。

本模块刻意不依赖 edge_tts / fastapi，便于独立测试。
"""
import os
import tempfile
import time
import uuid

TTS_TMP_DIR = os.path.join(tempfile.gettempdir(), "tianji-tts")


def remove_quietly(path: str) -> None:
    """删除文件；失败不抛，避免影响响应收尾。"""
    try:
        os.remove(path)
    except OSError:
        pass


def new_tts_path() -> str:
    """在临时目录里分配一个新的 mp3 路径（不创建文件）。"""
    os.makedirs(TTS_TMP_DIR, exist_ok=True)
    return os.path.join(TTS_TMP_DIR, f"{uuid.uuid4().hex}.mp3")


def cleanup_tts_files(max_age_seconds: int = 3600) -> int:
    """清理 TTS 临时目录里超过 max_age_seconds 的残留 mp3，返回清理数量。

    正常路径下文件在响应发出后即被删除；本函数是进程崩溃 / 被杀时的兜底。
    """
    if not os.path.isdir(TTS_TMP_DIR):
        return 0
    removed = 0
    now = time.time()
    for name in os.listdir(TTS_TMP_DIR):
        if not name.endswith(".mp3"):
            continue
        p = os.path.join(TTS_TMP_DIR, name)
        try:
            if now - os.path.getmtime(p) > max_age_seconds:
                os.remove(p)
                removed += 1
        except OSError:
            pass
    return removed
