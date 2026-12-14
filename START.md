# 天机道长 · 启动指南

> **正式上线请看 `DEPLOY.md`（VPS 路线，本文的上位文档）。**
> 本文是本地开发与早期 Zeabur 部署的速查手册。
> 仓库结构：后端在仓库根目录，前端在 `web/` 子目录（两者已在同一份仓库里）。

## 1. 安装依赖（需联网环境，公司网可能拦 pypi）

```bash
cd mysto            # 仓库根目录（后端）
pip install -r requirements.txt
# 或国内镜像
pip install -i https://pypi.tuna.tsinghua.edu.cn/simple -r requirements.txt
```

需要：fastapi / uvicorn / httpx / pydantic / python-dotenv / edge-tts

## 2. 配置 API Key

```bash
cp .env.example .env
# 编辑 .env，填入模型服务商 API Key
# 默认 LLM_PROVIDER=siliconflow → 必须填 SILICONFLOW_API_KEY
# 注册：https://cloud.siliconflow.cn/  注册送 2000 万 tokens
SILICONFLOW_API_KEY=sk-xxxxxxxxxxxxxxxx
# 想用 DeepSeek：LLM_PROVIDER=deepseek + DEEPSEEK_API_KEY=sk-...
```

> ⚠️ **别只填 `DEEPSEEK_API_KEY`**：`LLM_PROVIDER` 默认是 `siliconflow`，
> 只会读 `SILICONFLOW_API_KEY`。填错的话 `/api/health` 会报
> `api_key_configured=false`，AI 对话上线即不可用，且不报错。

## 3. 启动服务

```bash
python server.py
# 默认监听 0.0.0.0:7860
```

打开浏览器：
- http://localhost:7860/docs — Swagger API 文档
- http://localhost:7860/api/health — 健康检查

## 4. 配合天机阁前端

### 4.1 本地开发

```bash
# 终端 1：起后端（仓库根目录）
cd mysto
python server.py

# 终端 2：起前端（用任意静态服务器，比如 Python http.server）
cd web
python -m http.server 5500
```

打开 http://localhost:5500，右下角有 🔮「天机道长」按钮，点击即可对话。

### 4.2 已部署的天机阁（公网）

修改 `web/index.html` 里的：

```html
<script>
  window.TIANJI_CHAT_API = 'https://your-backend.zeabur.app';
</script>
```

把 `your-backend.zeabur.app` 换成你的后端公网地址，重新 `website_deploy`。

> 注：正式上线推荐走 `DEPLOY.md` 的 **同域反代**（`window.TIANJI_API_BASE = '/api'`），
> 不用跨域，也省掉 CORS。

## 5. 部署后端到云端（备选：Zeabur 免费层）

> 正式路线是 `DEPLOY.md` 的 VPS + nginx。本节仅供快速试用。

### 5.1 准备

```bash
cd mysto
# 新增 Procfile（Zeabur 需要）
echo "web: python server.py" > Procfile
# requirements.txt 已经准备好
```

### 5.2 推到 GitHub

```bash
git init
git add .
git commit -m "init mysto"
gh repo create mysto --public --source=. --push
```

### 5.3 Zeabur 部署

1. 登录 https://zeabur.com
2. "New Project" → "GitHub" → 选 `mysto`
3. 环境变量加 `SILICONFLOW_API_KEY=sk-...`（默认 provider 是 siliconflow）
4. 部署，5 分钟内拿到 `https://xxx.zeabur.app`

### 5.4 接入天机阁

把 `https://xxx.zeabur.app` 填到 `web/index.html` 的 `window.TIANJI_CHAT_API`。

## 6. 故障排查

| 现象 | 排查 |
|---|---|
| `SILICONFLOW_API_KEY 未配置` | 检查 `.env` 文件（默认 provider 是 siliconflow，不是 deepseek） |
| `401` | API key 错误或欠费 |
| `TTS 失败` | 检查网络（Edge TTS 需访问 speech.platform.bing.com） |
| `chat 按钮不显示` | 检查浏览器 console，可能 chat.js 加载失败 |
| `MIC 按钮不响应` | 只支持 Chrome / Edge，且必须 https 或 localhost |

## 7. 调优

### 7.1 改人设

编辑 `prompts/system.py` 里的 `MASTER_SYSTEM_PROMPT`，重启后端生效。

### 7.2 加新工具

1. 在 `tools/` 加新文件，实现函数
2. 在 `agent.py` 的 `TOOLS` 列表加 function 定义
3. 在 `execute_tool` 加分支

### 7.3 改 TTS 音色

前端 chat panel 顶部"语音"下拉框选不同音色，状态自动存到 localStorage。
