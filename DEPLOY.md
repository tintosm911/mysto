# 天机道长 · 云端部署完整指南

30 分钟把天机道长后端从"本机代码"变成"全球可访问"。

## 方案对比

| 平台 | 免费额度 | 难度 | 国内访问 | 推荐度 |
|---|---|---|---|---|
| **Render** | 750h/月 | ⭐ | 较慢 | ⭐⭐⭐⭐⭐ |
| **Railway** | $5 | ⭐⭐ | 较慢 | ⭐⭐⭐⭐ |
| **Zeabur** | 一定免费 | ⭐⭐ | 快 | ⭐⭐⭐⭐ |
| **阿里云函数** | 100 万次/月 | ⭐⭐⭐ | **最快** | ⭐⭐⭐⭐ |
| **Vercel** | 100GB/月 | ⭐ | 慢 | ❌ 不支持长连接 |

**推荐 Render**（5 分钟一键 + 国外访问稳定），国内访问要求高再换阿里云。

---

## 步骤 1：注册 GitHub 账号（3 分钟）

1. 打开 https://github.com/signup
2. 填邮箱 + 密码 + 用户名
3. 验证邮箱
4. **选免费 Free Plan**

---

## 步骤 2：推代码到 GitHub（5 分钟）

打开 PowerShell：

```powershell
# 进入项目目录
cd C:\Users\Administrator\.minimax-agent-cn\projects\tianji-bot

# 配置 git（用你的 GitHub 邮箱和用户名）
git config --global user.email "你的邮箱@example.com"
git config --global user.name "你的用户名"

# 初始化并提交
git init
git add .
git status   # 确认 .env 没出现在列表里（重要！）
git commit -m "feat: 天机道长后端 v1.0"
```

### 在 GitHub 创建空仓库

1. 打开 https://github.com/new
2. Repository name: `tianji-bot`
3. Description: `天机道长 · DeepSeek 对话机器人`
4. 选 **Public**（Render 免费层只支持 public 仓库）
5. **不要**勾选 Add README / .gitignore / license（我们已有）
6. 点 Create repository

### 推送代码

GitHub 会显示推送命令，类似：

```powershell
git remote add origin https://github.com/你的用户名/tianji-bot.git
git branch -M main
git push -u origin main
```

执行后代码就上 GitHub 了。

---

## 步骤 3：注册 Render 账号（2 分钟）

1. 打开 https://dashboard.render.com/register
2. 选 **Sign in with GitHub**（最方便）
3. 授权 Render 访问你的 GitHub

---

## 步骤 4：一键部署（5 分钟）

1. 打开 https://dashboard.render.com/blueprints
2. 点 **New Blueprint Instance**
3. 选 `tianji-bot` 仓库 → Connect
4. Render 自动识别 `render.yaml`，显示：
   - Service: `tianji-bot`
   - Plan: Free
   - Health Check: `/api/health`
5. 在 **Environment Variables** 区填：
   ```
   DEEPSEEK_API_KEY = sk-tjktsqsktkbpimzfblqoinijfkfktdtkfqirmjtnnrprpitb
   ```
   （其他变量 `render.yaml` 里已配好默认值，不用改）
6. 点 **Apply** → 等 3-5 分钟构建完成
7. 拿到 URL 类似 `https://tianji-bot-xxxx.onrender.com`

---

## 步骤 5：验证后端（1 分钟）

浏览器打开：`https://tianji-bot-xxxx.onrender.com/api/health`

应看到：
```json
{
  "status": "ok",
  "deepseek_configured": true,
  "voice": "zh-CN-XiaoxiaoNeural"
}
```

---

## 步骤 6：接入天机阁前端（2 分钟）

打开 `tianji-ge/index.html`，找到这段：

```html
<script>
  // 天机道长 chat 后端地址（部署时改这里，留空 = 演示模式）
  window.TIANJI_CHAT_API = '';  // 留空强制演示模式，等后端就绪再改回 'https://your-backend.zeabur.app'
</script>
```

改成：

```html
<script>
  window.TIANJI_CHAT_API = 'https://tianji-bot-xxxx.onrender.com';
</script>
```

---

## 步骤 7：重新部署天机阁（30 秒）

让我（Mavis）跑 `website_deploy`，把新前端部署到公网：
- URL 还是 `https://17m0et2gt88gt.space.mcode.cn`
- 但右下角 🔮 按钮**真正连接** Render 后端了
- 浮动按钮小圆点变**绿色**（在线）
- 能"真聊天"了（每次对话消耗 DeepSeek token）

---

## 总时间

| 步骤 | 时间 |
|---|---|
| GitHub 注册 | 3 分钟 |
| 推代码 | 5 分钟 |
| Render 注册 | 2 分钟 |
| 一键部署 | 5 分钟 |
| 验证后端 | 1 分钟 |
| 接入前端 | 2 分钟 |
| 重新部署 | 0.5 分钟（找 Mavis 跑） |
| **合计** | **~20 分钟** |

---

## 常见问题

### Q: Render 免费层会"自动 sleep"吗？
A: 15 分钟无访问就 sleep。冷启动 5-10 秒。不影响使用。

### Q: 怎么升级到"不 sleep"？
A: 升级到 $7/月的 Starter Plan。

### Q: 国内访问慢怎么办？
A: 部署到阿里云函数计算（步骤稍不同）— 找我换指南。

### Q: DeepSeek key 怎么更新？
A: Render dashboard → tianji-bot → Environment → 改 → Save → 自动重部署。

### Q: 后端日志在哪看？
A: Render dashboard → tianji-bot → Logs。能看到 LLM 调用记录。

### Q: 多人同时用会卡吗？
A: 免费层单实例，免费额度内随便用。

---

## 完成示意

部署成功后，访问 `https://17m0et2gt88gt.space.mcode.cn`：

- 右下角 🔮 浮动按钮小圆点变**绿色**（之前是灰色 = 演示模式）
- 发送 `我最近工作压力大，看看命里怎么回事？`
- 道长能"听懂" + 调八字+紫微工具 + 给出**针对你的**完整解读
- 流式打字机效果（不是整段刷出）
- 能用 🔊 朗读（Edge TTS）
- 能用 🎙 麦克风输入（Web Speech API）

**与演示模式的区别**：
- 演示模式：固定模板回复（"老夫已为你排出..."）
- 真后端：DeepSeek 包装的天机道长人设 + 工具调用 + 自由发挥

---

## 下一步

部署成功后，可以：
- **加新工具**：在 `tools/` 加 Python 文件 + 在 `agent.py` 的 `TOOLS` 注册
- **调人设**：改 `prompts/system.py` 的 `MASTER_SYSTEM_PROMPT`
- **加情绪**：在 `prompts/mood.py` 的 `MOODS` 加新情绪
- **加记忆**：集成 Redis 存对话历史

让我知道部署结果。
