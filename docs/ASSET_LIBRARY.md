# 天机阁 · 素材库规范与接入指南

> 定位：素材库是**对话、互动、社交**三个新功能的公共底座。
> 一次入库，处处可用——不再出现「这个头像在 chat 里有、在抽签里没有」。
>
> 状态：v1.0 骨架已就绪，等待素材入库 · 2026-11-08

---

## 1. 为什么单独建库

天机阁已有 51 个模块，但素材是**散在各个 HTML 里的硬编码**：

| 现状 | 问题 |
|---|---|
| 角色 SVG 写在 `characters.js` 里 | 换角色 = 改代码 |
| 许愿池锦鲤内联在 `index.html` | 社交分享没法引用 |
| chat panel 用 emoji 做情绪 | 没有东方人格感 |
| 塔罗/星象用 CSS 画 | 跨端不一致、无法做动画 |

**素材库把「形象」从代码里抽出来**，变成可检索、可注册、可跨功能复用的数据资产。

---

## 2. 目录结构

```
tianji-ge/assets/
├── asset-library.js              ★ 注册表（检索 API，11.5KB）
├── library/
│   ├── manifest.js               ★ 素材清单（唯一真相源，可被脚本改写）
│   ├── characters/<角色id>/*.png   角色立绘 / 表情差分（透明底）
│   ├── scenes/*.png                场景背景
│   ├── fx/*.png                    特效叠加层（透明底）
│   ├── cards/*.png                 分享卡 / 抽签卡 / 角色卡
│   ├── icons/*.png                 图标
│   ├── videos/*.mp4                视频片段
│   └── audio/*.mp3                 音效
└── characters.js                 旧 SVG 角色（降级层，保留）

scripts/
└── import-assets.mjs             ★ 自动入库脚本（0 依赖）
```

---

## 3. 素材条目 Schema

```jsonc
{
  "id": "char_daoshi_calm",        // 唯一 ID，重复导入按 id 覆盖
  "kind": "character",             // character|scene|fx|ui|card|icon|video|audio
  "character": "daoshi",           // 归属角色 id（可空）
  "usage": ["chat","comic","social"], // 消费用途
  "file": "assets/library/characters/daoshi/calm.png",
  "mime": "image/png",
  "width": 1024,
  "height": 1536,
  "alpha": true,                   // 透明底
  "pose": "bust",                  // full|standing|bust|closeup|icon
  "emotion": "calm",               // calm|serious|smile|laugh|surprise|sad|angry|think|shy|closed
  "tags": ["道袍","莲花冠","夜景"],
  "lang": [],                      // 支持语言，空 = 语言无关
  "license": "user-provided",      // user-provided|ai-generated|cc0|licensed
  "source": "import-2026-11-08",
  "bytes": 7955,
  "note": ""
}
```

### kind 与用途的对应

| kind | 含义 | 默认 usage |
|---|---|---|
| `character` | 角色立绘 / 头像 / 表情差分 | chat, comic, social |
| `scene` | 场景背景 | comic, chat, social |
| `fx` | 特效叠加层（符咒 / 灵气 / 光柱） | comic, interact |
| `card` | 分享卡 / 抽签卡 / 角色卡 | social |
| `icon` | 图标 | chat, interact, deploy |
| `ui` | 界面装饰 | deploy |
| `video` | 视频片段 | comic |
| `audio` | 音效 | comic, chat |

---

## 4. 你发素材给我时

### 最省事的投放方式

把素材按下面的目录结构丢进 `tianji-ge/assets/library/`，我跑一条命令就全部入库：

```
assets/library/
├── characters/
│   ├── daoshi/           ← 目录名 = 角色 id
│   │   ├── calm.png      ← 文件名 = 表情（calm/serious/smile/laugh/…）
│   │   └── smile.png
│   ├── xiangu/
│   └── koi/
├── scenes/
│   └── temple_rain.png
├── fx/
│   └── talisman_glow.png
└── cards/
    └── share_daoshi.png
```

> **不需要**你手工写 manifest —— 脚本会自己推断 kind / character / emotion 并写清单。

### 需要精确控制时

在同一目录放 `_meta.json`：

```json
{
  "daoshi_smile.png": {
    "emotion": "smile",
    "usage": ["chat", "social"],
    "tags": ["夜景", "拂尘"],
    "license": "user-provided",
    "source": "batch-2026-11-08"
  }
}
```

### 素材规格建议

| 项目 | 建议 | 硬限制（工具链） |
|---|---|---|
| 角色立绘 | 1024×1536 以上，PNG | 单边 ≥256，≤5760px，比例 0.4–2.5 |
| 头像 | 512×512，正方形构图 | 同上 |
| 场景 | 1920×1080 或 1080×1920 | 同上 |
| 特效 | 512×512，透明底 PNG | 同上 |
| 格式 | PNG（透明）/ JPG（不透明） | JPG/PNG/WEBP/HEIC/HEIF |
| 体积 | 单文件 < 10MB | ≤30MB |
| 视频 | MP4（H.264 + AAC） | ≤15s，≤50MB |
| 音频 | MP3 / WAV | ≤15s，≤15MB |

### 非透明素材

直接给我原图即可，我会走 `remove_image_background` 抠成透明底（Connector 工具），
或用 `--cutout` 让脚本自动抠。**不会覆盖你的原文件。**

---

## 5. 入库命令

```powershell
# 演练（只看会入库成什么，不写文件）
node scripts/import-assets.mjs --src assets/library --dry

# 正式入库（自动分类 + 拷贝 + 写 manifest）
node scripts/import-assets.mjs --src assets/library

# 从外部文件夹导入 + 自动抠像
node scripts/import-assets.mjs --src "D:/素材/道长" --cutout
```

脚本会：
1. 扫描目录，按命名规则推断 kind / character / emotion / pose
2. 读图片头拿**真实格式与尺寸**（不信扩展名，0 npm 依赖）
3. `--cutout` 时调 `remove_image_background` 抠像
4. 拷进 `assets/library/<kind>/<character>/`
5. 合并写入 `manifest.js`（同 id 覆盖，不重复）

---

## 6. 检索 API

### 基础

```js
TJAssets.get('char_daoshi_calm');          // 取单个
TJAssets.search({ kind:'character', character:'daoshi' });
TJAssets.pick({ kind:'fx' });               // 随机取一个
TJAssets.all();
TJAssets.characters();                     // 角色表
TJAssets.stats();                          // 库存统计
```

### 对话（chat）

```js
// 按角色 + 情绪取最合适的一张；找不到自动回落，永不崩
var art = TJAssets.forChat({ character:'daoshi', emotion:'smile' });
// 内部优先级：精确情绪 > 默认情绪 > 任意情绪 > 该角色任意 > 图标
```

### 互动（interact）

```js
// 掷杯 / 抽签 / 性格测试的随机反应
var react = TJAssets.forInteraction({ character:'koi', emotion:'laugh' });
```

### 社交（social）

```js
// 分享卡 / 抽签结果图；无专属卡片时用角色立绘兜底
var card = TJAssets.forSocial({ character:'daoshi' });
```

### 漫画（comic）

```js
// 按角色 + 姿态取立绘，供 L1 角色层使用
var stand = TJAssets.forComic({ character:'xiangu', pose:'full' });
```

### 运行时追加

```js
// 用户上传后立即可用，不必重写 manifest 文件
TJAssets.register({ id:'char_xxx', kind:'character', character:'daoshi', ... });
TJAssets.unregister('char_xxx');
```

---

## 7. 与 AI 角色卡产线的关系

两条线汇入同一个库：

```
用户素材 ──┐
           ├─→ assets/library/  ──→ manifest.js ──→ TJAssets
AI 角色卡 ─┘   （抠像 / 超分）
```

- **AI 角色卡**（厚涂国漫电影感，2K/9:16）走 `generate_image` → `remove_image_background`
  → 存入 `characters/<id>/calm.png` → 由入库脚本登记。
- **用户素材**若与 AI 角色卡同名，**用户素材优先**（覆盖），并把 `license` 标为 `user-provided`。
- 角色卡定稿后，H3 动作片用角色卡原图作 `reference_images`，保证跨镜头不撞脸。

---

## 8. 一致性红线

1. **一个角色 id 只能有一张脸。** 同一 `character` 下的所有立绘必须可辨识为同一人；
   差异只允许出现在表情 / 姿态 / 服装细节。
2. **透明底优先。** 角色立绘与 fx 素材必须抠像，否则在深紫背景上会出现矩形色块。
3. **主色一致。** 角色主色以 `characters` 表里的 `color` 为准，素材色相不得偏离。
4. **命盘数据永远不来自素材。** 八字文字由代码渲染，素材只提供形象。

---

## 9. 许可与来源

所有素材必须标 `license`：

| license | 含义 | 可否商用 |
|---|---|---|
| `user-provided` | 用户提供，我方素材 | 需用户确认授权范围 |
| `ai-generated` | AI 生成（MiniMax Matrix） | 可 |
| `cc0` | 公共领域 | 可 |
| `licensed` | 第三方授权 | 需记录授权凭证 |

`source` 字段保留来源批次，方便溯源与下架。

---

## 10. 状态

| # | 项 | 状态 |
|---|---|---|
| 1 | 注册表 `asset-library.js`（检索 + 4 个消费方适配器） | ✅ 完成 |
| 2 | 清单 `manifest.js`（7 角色人格表就位） | ✅ 完成 |
| 3 | 入库脚本 `import-assets.mjs`（0 依赖，含抠像） | ✅ 完成 |
| 4 | 目录规范与投放方式 | ✅ 完成 |
| 5 | 用户素材入库 | ⏳ 等素材 |
| 6 | AI 角色卡 7 张生成 + 抠像 + 入库 | ⏳ 待生成 |
| 7 | chat panel 接入 `forChat`（表情随情绪切换） | ⏳ 待开发 |
| 8 | 互动玩法接入 `forInteraction` | ⏳ 待开发 |
| 9 | 社交分享卡接入 `forSocial` | ⏳ 待开发 |
| 10 | 上传接口 → `register()` 打通 | ⏳ 待开发 |
