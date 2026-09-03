# 天机阁 · 域名注册 + 解析配置指南

15 分钟把 `tianjige.com` 从"注册"变成"指向你的天机阁"。

## 推荐域名

| 域名 | 适合 | 续费/年 |
|---|---|---|
| **tianjige.com** | 商业、海外访问 | ¥80 |
| **tianjige.cn** | 国内、备案后用 | ¥35 |
| **tianjige.io** | 技术品牌、海外 | ¥400 |
| **tianji.ge** | 短而独特（.ge 是格鲁吉亚国别域） | ¥150 |
| **tjg.ai** | AI 品牌、贵但酷 | ¥400+ |

**推荐 tianjige.com**（通用、好记、品牌一致）。

---

## 方案 A：Cloudflare 注册（5 分钟，全球生效）

### 步骤 1：注册 Cloudflare 账号
1. 打开 https://dash.cloudflare.com/sign-up
2. 填邮箱 + 密码
3. 验证邮箱

### 步骤 2：注册 tianjige.com
1. 登录后点 **Add Site**
2. 输 `tianjige.com`
3. 选 **Free Plan**（够用）
4. Cloudflare 会扫 DNS 记录（首次需要 60 秒）

### 步骤 3：付款
1. 选 **1 year** 续费
2. 信用卡 / PayPal 支付（约 $11 = ¥80）
3. 完成后域名注册成功

### 步骤 4：配置 DNS（关键）
进入 Cloudflare DNS 面板，加 3 条记录：

| 类型 | 名称 | 内容 | 代理 |
|---|---|---|---|
| CNAME | @ | `17m0et2gt88gt.space.mcode.cn` | ✅ Proxied |
| CNAME | chat | `tianji-bot-xxxx.onrender.com` | ✅ Proxied |
| CNAME | www | `tianjige.com` | ✅ Proxied |

**等待生效**：5-30 分钟（DNS 全球传播）

### 步骤 5：测试
- 浏览器打开 `https://tianjige.com` → 应看到天机阁首页
- 浏览器打开 `https://chat.tianjige.com/api/health` → 应看到 `{"status":"ok"}`

---

## 方案 B：阿里云注册（国内访问快，但要备案）

### 步骤 1：注册阿里云账号
1. 打开 https://www.aliyun.com
2. 实名认证（用身份证，约 5 分钟）

### 步骤 2：注册 tianjige.cn（.cn 必须备案才能解析到国内）
1. 打开 https://wanwang.aliyun.com
2. 搜 `tianjige.cn`
3. 加购物车 → 付款（¥35）
4. 完成实名认证后才能用（要拍身份证 + 人脸识别）

### 步骤 3：备案（.cn 必需）
1. 阿里云备案系统 https://beian.aliyun.com
2. 填写主体信息（个人 / 企业）
3. 上传身份证
4. 等待审核（**7-15 天**）

### 步骤 4：DNS 解析
备案通过后：
| 类型 | 主机记录 | 记录值 |
|---|---|---|
| CNAME | @ | `17m0et2gt88gt.space.mcode.cn` |
| CNAME | chat | `tianji-bot-xxxx.onrender.com` |
| CNAME | www | `tianjige.cn` |

国内访问：30 分钟生效。
海外访问：仍然慢（要看是否走海外节点）。

**如果想 .cn 国内外都流畅**：用阿里云 DNS 解析 + 全球加速（需 ¥30/月）。

---

## 方案 C：Namecheap 注册（海外老牌，¥75/年）

类似 Cloudflare，但：
- 付款方式多（Alipay 支付宝）
- 续费稍贵
- 控制面板老派

适合已有 Namecheap 账号的用户。

---

## 我推荐：方案 A（Cloudflare）

理由：
- **5 分钟生效**（vs 阿里云备案 7-15 天）
- **价格最低**（$11 = ¥80）
- **全球访问**（Cloudflare CDN 自动加速）
- **免费 SSL**（自动签发 Let's Encrypt）
- **免费隐私保护**（隐藏 whois 信息）
- **控制面板最现代**（傻瓜式）

---

## 域名注册后的最终配置

### 1. 修改天机阁 index.html
```html
<script>
  window.TIANJI_CHAT_API = 'https://chat.tianjige.com';
</script>
```

### 2. 让 Mavis 重新 deploy
```
我要重新部署天机阁
```

我会跑 `website_deploy`，新 URL 还是 `https://17m0et2gt88gt.space.mcode.cn`，
但你也可以**只用域名访问**：
- `https://tianjige.com` → 静态站
- `https://chat.tianjige.com` → 后端

---

## SSL 证书

Cloudflare 自动签发 + 续期，**不用管**。

如果用阿里云，备案后会送 SSL，也不用管。

---

## 域名续费提醒

建议：
- Cloudflare：设 **Auto-renew**（自动续费）
- 阿里云：设 **自动续费**
- 提前 30 天续费（到期前 30 天会发邮件）

---

## 总时间

| 步骤 | 时间 |
|---|---|
| Cloudflare 注册 | 2 分钟 |
| tianjige.com 付款 | 3 分钟 |
| 配置 DNS | 5 分钟 |
| DNS 全球传播 | 5-30 分钟（等） |
| 验证 + 接入 | 5 分钟 |
| **合计** | **~20 分钟（含等）** |

---

## 下一步

域名注册后：
1. 把 `tianjige.com` 和 `chat.tianjige.com` 告诉我
2. 我会改 `index.html` 的 `window.TIANJI_CHAT_API`
3. 跑 `website_deploy` 重新部署
4. 你用 `https://tianjige.com` 访问就是新版本

**两个域名要不要一起注册？** 建议 `tianjige.com` 一个搞定，chat 用子域 `chat.tianjige.com` 免费（同一域名下无限子域）。

---

## 备案说明

如果你的网站访问用户**主要在国内**，且想用 `.cn` 域名 → 必须 ICP 备案（7-15 天）。
如果用 `.com` 域名 → **不用备案**（推荐，国际域名）。
