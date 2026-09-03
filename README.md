# 天机道长 · 智能对话解读机器人

升级版天机阁对话机器人。在 [KeQianWang/mystical-oracle](https://github.com/KeQianWang/mystical-oracle) 基础上自研。

## 升级点 vs 原版

| 维度 | 原版（mystical-oracle） | 本项目 |
|---|---|---|
| 角色 | 鬼吹灯"陈玉楼"（IP 风险） | 自创"天机道长"（避 IP） |
| 文本 LLM | Ollama 本地 | DeepSeek-V3 云端（中文最优） |
| 语音 | Azure TTS（英文为主） | Edge TTS 免费中文 100+ 音色 |
| 工具 | 4 个（八字/解梦/摇卦/搜索） | 7 个 MVP（含紫微/五格/MBTI/吠陀） |
| 算法 | 全靠外部 API（缘分居） | 自研算法 + 词典本地化 |
| 部署 | Python 服务端 | FastAPI + SSE 流式 |
| 嵌入 | 独立站 | 嵌入现有天机阁静态站 |

## 技术栈

- **后端**：FastAPI 0.115 + Uvicorn
- **LLM**：DeepSeek-V3（chat/completions + function calling）
- **TTS**：Edge TTS（微软，免费，无 key）
- **前端**：原生 HTML/JS + Web Speech API（STT）+ EventSource（SSE）

## 快速开始

```bash
cd tianji-bot
pip install -r requirements.txt
cp .env.example .env
# 编辑 .env 填入 DEEPSEEK_API_KEY

python server.py
# 启动后访问 http://localhost:7860/docs
```

## API 端点

- `GET /api/health` — 健康检查
- `POST /api/chat` — SSE 流式对话（含 function calling）
- `POST /api/tts` — Edge TTS 文字转语音（MP3）
- `GET /api/voices` — 常用中文音色列表

## 7 个工具

1. `bazi_chart` — 八字排盘
2. `dream_lookup` — 解梦（60 词内置词典）
3. `yaogua` — 摇卦/六爻（铜钱 18 变 + 64 卦）
4. `wuge` — 五格姓名学（康熙笔画）
5. `zwei_chart` — 紫微斗数
6. `mbti_summary` — MBTI 16 型
7. `vedic_nakshatra` — 吠陀 27 宿

## 与天机阁静态站集成

前端 chat panel 嵌入 `tianji-ge/index.html`，复用 47 个工具的算法。

## License

仅供学习研究使用。
