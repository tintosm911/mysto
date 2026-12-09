/* ==========================================================================
 * 天机阁 · 天机道长 chat panel
 * 功能：浮动按钮 + 侧栏 chat + 语音 STT + TTS + 工具调用状态显示
 * 依赖：assets/styles.css（深紫金调变量）
 * 后端：POST /api/chat (SSE), POST /api/tts, GET /api/voices
 * ========================================================================== */
(function () {
  'use strict';

  // 本脚本自身的地址（用于定位同目录的 chat-card.css），defer 加载时依然有效
  const SELF_URL = (document.currentScript && document.currentScript.src) || '';

  // ============================================================
  // 配置
  // ============================================================
  // 后端地址。三种取值的语义（spec §5.5）：
  //   ''（空串，含未设置）→ 演示模式，一个网络请求都不发（出生资料绝不出设备）
  //   '/api'              → 同域反代（正式上线推荐，静态站与 API 同源）
  //   绝对地址             → 跨域后端，需后端 ALLOWED_ORIGINS 放行本域
  // 安全默认是「演示模式」：未配置时宁可不联网，也不能把出生资料发到第三方域名。
  const CHAT_API_BASE = (window.TIANJI_API_BASE === undefined || window.TIANJI_API_BASE === null)
    ? ''
    : String(window.TIANJI_API_BASE);

  // ============================================================
  // DOM
  // ============================================================
  const STYLE = `
    .tj-chat-fab {
      position: fixed; right: 24px; bottom: 24px; z-index: 9990;
      width: 60px; height: 60px; border-radius: 50%;
      background: linear-gradient(135deg, #6a3aa3 0%, #2a1349 100%);
      box-shadow: 0 8px 32px rgba(106,58,163,0.4), 0 0 0 2px rgba(255,215,0,0.2);
      border: 2px solid var(--gold-1, #ffd24a);
      cursor: pointer; display: flex; align-items: center; justify-content: center;
      color: #ffd24a; font-size: 28px; transition: all 0.3s;
    }
    .tj-chat-fab:hover { transform: scale(1.05); box-shadow: 0 12px 40px rgba(106,58,163,0.6); }
    .tj-chat-fab-dot {
      position: absolute; top: 6px; right: 6px;
      width: 10px; height: 10px; border-radius: 50%;
      background: #4ade80; box-shadow: 0 0 0 2px #2a1349;
    }
    .tj-chat-fab-dot.off { background: #9ca3af; }

    .tj-chat-panel {
      position: fixed; right: 24px; bottom: 100px; z-index: 9991;
      width: 420px; height: 640px; max-height: 80vh;
      background: linear-gradient(180deg, #0e0524 0%, #1a0935 100%);
      border: 1px solid rgba(255,210,74,0.3);
      border-radius: 16px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,210,74,0.1);
      display: none; flex-direction: column; overflow: hidden;
      font-family: var(--font-sans, system-ui);
    }
    .tj-chat-panel.open { display: flex; animation: tjSlideUp 0.3s; }
    @keyframes tjSlideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

    .tj-chat-head {
      padding: 14px 18px; background: linear-gradient(90deg, #2a1349 0%, #1a0935 100%);
      border-bottom: 1px solid rgba(255,210,74,0.2);
      display: flex; align-items: center; justify-content: space-between;
    }
    .tj-chat-title { color: #ffd24a; font-size: 16px; font-weight: 600; letter-spacing: 0.1em; }
    .tj-chat-subtitle { color: #9ca3af; font-size: 11px; margin-top: 2px; }
    .tj-chat-close { background: none; border: none; color: #9ca3af; cursor: pointer; font-size: 22px; padding: 0 4px; }
    .tj-chat-close:hover { color: #ffd24a; }

    .tj-chat-msgs {
      flex: 1; overflow-y: auto; padding: 16px;
      display: flex; flex-direction: column; gap: 12px;
    }
    .tj-chat-msgs::-webkit-scrollbar { width: 4px; }
    .tj-chat-msgs::-webkit-scrollbar-thumb { background: rgba(255,210,74,0.2); border-radius: 2px; }

    .tj-msg { max-width: 86%; padding: 10px 14px; border-radius: 12px; line-height: 1.6; font-size: 13.5px; word-wrap: break-word; }
    .tj-msg-user {
      align-self: flex-end; background: linear-gradient(135deg, #4a1f7a 0%, #2a1349 100%);
      color: #fff; border: 1px solid rgba(255,210,74,0.2);
    }
    .tj-msg-bot {
      align-self: flex-start; background: rgba(255,255,255,0.05);
      color: #e8e8e8; border: 1px solid rgba(255,210,74,0.15);
      position: relative; padding-left: 50px;
    }
    /* 角色头像：素材库供图，随回复情绪切换。用 CSS 变量挂图，
       不改 DOM 结构 —— 下方 .tj-msg-meta 工具栏依赖现有嵌套关系 */
    .tj-msg-bot::before {
      content: ''; position: absolute; left: 8px; top: 8px;
      width: 34px; height: 34px; border-radius: 50%;
      background-image: var(--tj-avatar, none);
      background-size: cover; background-position: center 13%;
      background-color: rgba(255,210,74,0.08);
      border: 1px solid rgba(255,210,74,0.32);
      box-shadow: 0 2px 10px rgba(0,0,0,0.45);
      transition: opacity 0.35s ease;
    }
    .tj-chat-head-avatar {
      width: 40px; height: 40px; border-radius: 50%; object-fit: cover;
      border: 1px solid rgba(255,210,74,0.4); background: #1a0935;
      flex: 0 0 40px; margin-right: 10px;
    }
    .tj-chat-head-main { display: flex; align-items: center; }
    .tj-msg-bot .tj-msg-meta { font-size: 10px; color: #9ca3af; margin-top: 6px; display: flex; gap: 8px; align-items: center; }
    .tj-msg-bot .tj-msg-meta button { background: none; border: 1px solid rgba(255,210,74,0.2); color: #ffd24a; padding: 2px 8px; border-radius: 4px; cursor: pointer; font-size: 10px; }
    .tj-msg-bot .tj-msg-meta button:hover { background: rgba(255,210,74,0.1); }
    .tj-msg-bot .tj-card-beast { color: #6bd0e8; font-size: 10px; letter-spacing: .02em; opacity: .92; }
    /* chat 面板底部合规声明（spec §4.3 落点，首次展开时填入 D1） */
    .tj-chat-compliance {
      padding: 8px 14px 10px; font-size: 10px; line-height: 1.7;
      color: rgba(255,255,255,.38); text-align: center;
      border-top: 1px solid rgba(255,210,74,.12);
    }
    .tj-chat-compliance:empty { display: none; }

    .tj-msg-tool {
      align-self: flex-start; max-width: 86%;
      padding: 6px 12px; border-radius: 8px;
      background: rgba(255,210,74,0.05);
      border-left: 2px solid #ffd24a;
      color: #9ca3af; font-size: 11px;
      font-family: var(--font-mono, monospace);
    }
    .tj-msg-tool::before { content: "⚙ "; color: #ffd24a; }

    .tj-typing { align-self: flex-start; padding: 8px 14px; color: #9ca3af; font-size: 12px; }
    .tj-typing::after { content: "▎"; animation: tjBlink 1s infinite; }
    @keyframes tjBlink { 0%, 50% { opacity: 1; } 51%, 100% { opacity: 0; } }

    .tj-chat-input-wrap {
      padding: 12px; border-top: 1px solid rgba(255,210,74,0.2);
      display: flex; gap: 8px; align-items: flex-end;
      background: rgba(0,0,0,0.2);
    }
    .tj-chat-input {
      flex: 1; min-height: 40px; max-height: 120px;
      padding: 10px 12px; background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,210,74,0.2); border-radius: 8px;
      color: #e8e8e8; font-size: 13.5px; resize: none; outline: none;
      font-family: var(--font-sans, system-ui);
    }
    .tj-chat-input:focus { border-color: rgba(255,210,74,0.5); }
    .tj-chat-input::placeholder { color: #6b7280; }
    .tj-btn {
      padding: 10px 14px; background: linear-gradient(135deg, #6a3aa3 0%, #2a1349 100%);
      border: 1px solid rgba(255,210,74,0.3); color: #ffd24a;
      border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: 500;
      transition: all 0.2s; min-width: 44px; height: 40px;
      display: flex; align-items: center; justify-content: center;
    }
    .tj-btn:hover { background: linear-gradient(135deg, #7c4ab8 0%, #3a1859 100%); }
    .tj-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .tj-btn.recording { background: #dc2626; border-color: #dc2626; color: #fff; animation: tjPulse 1.5s infinite; }
    @keyframes tjPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }

    .tj-voice-row {
      padding: 6px 12px; display: flex; gap: 6px; align-items: center;
      background: rgba(0,0,0,0.15); border-top: 1px solid rgba(255,210,74,0.1);
    }
    .tj-voice-row label { color: #9ca3af; font-size: 11px; }
    .tj-voice-row select {
      background: rgba(255,255,255,0.05); color: #e8e8e8;
      border: 1px solid rgba(255,210,74,0.2); border-radius: 4px;
      padding: 2px 6px; font-size: 11px; outline: none;
    }
    .tj-voice-toggle {
      margin-left: auto; display: flex; align-items: center; gap: 4px;
      color: #9ca3af; font-size: 11px; cursor: pointer;
    }
    .tj-voice-toggle input { accent-color: #ffd24a; }

    .tj-welcome {
      align-self: flex-start; max-width: 86%;
      padding: 12px 14px; border-radius: 12px;
      background: linear-gradient(135deg, rgba(255,210,74,0.08) 0%, rgba(106,58,163,0.05) 100%);
      border: 1px solid rgba(255,210,74,0.2);
      color: #e8e8e8; font-size: 13px; line-height: 1.7;
    }
    .tj-welcome b { color: #ffd24a; }
  `;

  // ============================================================
  // 工具函数
  // ============================================================
  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'className') e.className = v;
      else if (k === 'innerHTML') e.innerHTML = v;
      else if (k === 'textContent') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    });
    if (children) children.forEach(c => c && e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return e;
  }

  function loadProfile() {
    try { return JSON.parse(localStorage.getItem('tianji_profile') || '{}'); } catch { return {}; }
  }
  function saveProfile(p) { localStorage.setItem('tianji_profile', JSON.stringify(p)); }

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem('tianji_history') || '[]'); } catch { return []; }
  }
  function saveHistory(h) {
    // 只保留最近 20 条
    const trimmed = h.slice(-20);
    localStorage.setItem('tianji_history', JSON.stringify(trimmed));
  }

  // ============================================================
  // 语音 TTS（Edge TTS 后端 + 浏览器 Web Speech 双路）
  // ============================================================
  async function speakEdge(text, voice) {
    try {
      const r = await fetch(CHAT_API_BASE + '/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice: voice || undefined }),
      });
      if (!r.ok) throw new Error('TTS HTTP ' + r.status);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (e) {
      console.warn('Edge TTS failed, fallback to Web Speech:', e);
      speakBrowser(text);
    }
  }

  function speakBrowser(text) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 1.0;
    u.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const cn = voices.find(v => v.lang === 'zh-CN' || v.lang.startsWith('zh'));
    if (cn) u.voice = cn;
    window.speechSynthesis.speak(u);
  }

  // ============================================================
  // 语音 STT（Web Speech API）
  // ============================================================
  const STT = (() => {
    let rec = null;
    let onResult = null;
    function isAvailable() { return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window; }
    function start(onText) {
      if (!isAvailable()) {
        alert('当前浏览器不支持语音识别，请用 Chrome / Edge');
        return false;
      }
      if (rec) try { rec.stop(); } catch {}
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      rec = new SR();
      rec.lang = 'zh-CN';
      rec.continuous = false;
      rec.interimResults = false;
      onResult = onText;
      rec.onresult = (e) => {
        const text = e.results[0][0].transcript;
        if (onResult) onResult(text);
      };
      rec.onerror = (e) => console.warn('STT error:', e.error);
      rec.onend = () => { /* noop */ };
      rec.start();
      return true;
    }
    function stop() { if (rec) try { rec.stop(); } catch {} }
    return { start, stop, isAvailable };
  })();

  // ============================================================
  // 状态
  // ============================================================
  const State = {
    isOpen: false,
    isStreaming: false,
    history: loadHistory(),
    profile: loadProfile(),
    voiceEnabled: localStorage.getItem('tianji_voice') === '1',
    voiceName: localStorage.getItem('tianji_voice_name') || 'zh-CN-XiaoxiaoNeural',
    currentController: null,
  };

  // ============================================================
  // 渲染
  // ============================================================
  function ensureMounted() {
    if (document.getElementById('tj-chat-style')) return;
    const s = document.createElement('style');
    s.id = 'tj-chat-style';
    s.textContent = STYLE;
    document.head.appendChild(s);

    const fab = el('button', { className: 'tj-chat-fab', id: 'tj-chat-fab', title: '天机道长·问命', 'aria-label': '天机道长' });
    fab.innerHTML = '🔮<span class="tj-chat-fab-dot" id="tj-fab-dot"></span>';
    fab.addEventListener('click', togglePanel);
    document.body.appendChild(fab);

    const panel = el('div', { className: 'tj-chat-panel', id: 'tj-chat-panel' });
    panel.innerHTML = `
      <div class="tj-chat-head">
        <div class="tj-chat-head-main">
          <img class="tj-chat-head-avatar" id="tj-chat-head-avatar" alt="天机道长">
          <div>
            <div class="tj-chat-title">天 机 道 长</div>
            <div class="tj-chat-subtitle">修行 60 年 · 替人解惑</div>
          </div>
        </div>
        <button class="tj-chat-close" id="tj-chat-close" aria-label="关闭">×</button>
      </div>
      <div class="tj-chat-msgs" id="tj-chat-msgs"></div>
      <div class="tj-voice-row">
        <label>语音：</label>
        <select id="tj-voice-select"><option>加载中…</option></select>
        <label class="tj-voice-toggle"><input type="checkbox" id="tj-voice-toggle" ${State.voiceEnabled ? 'checked' : ''}/> 朗读回复</label>
      </div>
      <div class="tj-quota-row"><span class="tj-quota" id="tj-quota" hidden></span></div>
      <div class="tj-chat-input-wrap">
        <textarea class="tj-chat-input" id="tj-chat-input" rows="1" placeholder="问命 · 如「我是 1990-8-15 午时生，男」"></textarea>
        <button class="tj-btn" id="tj-mic" title="语音输入">🎙</button>
        <button class="tj-btn" id="tj-send" title="发送">➤</button>
      </div>
      <div class="tj-chat-compliance" id="tj-chat-compliance"></div>
    `;
    document.body.appendChild(panel);

    // 签卡预览弹层（容器常驻，避免首屏点击时再建节点）
    ensureCardHost();

    // 面板头像：素材库取材（缺素材则隐藏，不留破图）
    const headAvatar = document.getElementById('tj-chat-head-avatar');
    if (headAvatar) {
      const src = avatarFor('calm');
      if (src) headAvatar.src = src;
      else headAvatar.style.display = 'none';
    }

    document.getElementById('tj-chat-close').addEventListener('click', togglePanel);
    document.getElementById('tj-voice-toggle').addEventListener('change', (e) => {
      State.voiceEnabled = e.target.checked;
      localStorage.setItem('tianji_voice', State.voiceEnabled ? '1' : '0');
    });
    document.getElementById('tj-voice-select').addEventListener('change', (e) => {
      State.voiceName = e.target.value;
      localStorage.setItem('tianji_voice_name', State.voiceName);
    });
    const input = document.getElementById('tj-chat-input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = Math.min(120, input.scrollHeight) + 'px';
    });
    document.getElementById('tj-send').addEventListener('click', sendMessage);
    document.getElementById('tj-mic').addEventListener('click', toggleMic);

    // 演示模式（后端地址为空）下不发任何网络请求（spec §5.5）
    if (CHAT_API_BASE) {
      loadVoices();
    } else {
      const sel = document.getElementById('tj-voice-select');
      if (sel) {
        sel.innerHTML = '<option>演示模式无语音</option>';
        sel.disabled = true;
      }
    }
    renderWelcome();
    renderHistory();
    refreshQuota();
  }

  /** 刷新额度提示条（spec §6.3 / §6.4）。演示模式不消耗额度，显示为演示标记 */
  function refreshQuota() {
    if (!window.TJPay) return;
    const el = document.getElementById('tj-quota');
    window.TJPay.refreshQuota(el).then(function (acc) {
      State.access = acc;
      return acc;
    });
  }

  function togglePanel() {
    State.isOpen = !State.isOpen;
    const panel = document.getElementById('tj-chat-panel');
    panel.classList.toggle('open', State.isOpen);
    if (State.isOpen) {
      showChatCompliance();
      refreshQuota();
      setTimeout(() => document.getElementById('tj-chat-input').focus(), 100);
    }
  }

  /**
   * chat 面板底部的合规声明（spec §4.3 / §4.6 落点之一）。
   * 首次展开面板时写入一行 D1；文本取自 assets/compliance.js 的单一真相源，不在此处硬编码副本。
   */
  function showChatCompliance() {
    const box = document.getElementById('tj-chat-compliance');
    if (!box || box.dataset.filled) return;
    const K = window.TJCompliance;
    if (!K || !K.D1) return;
    box.dataset.filled = '1';
    box.textContent = K.D1;
  }

  function toggleMic() {
    const btn = document.getElementById('tj-mic');
    if (btn.classList.contains('recording')) {
      STT.stop();
      btn.classList.remove('recording');
      return;
    }
    btn.classList.add('recording');
    const ok = STT.start((text) => {
      btn.classList.remove('recording');
      const input = document.getElementById('tj-chat-input');
      input.value = text;
      input.style.height = 'auto';
      input.style.height = Math.min(120, input.scrollHeight) + 'px';
      sendMessage();
    });
    if (!ok) btn.classList.remove('recording');
  }

  async function loadVoices() {
    const sel = document.getElementById('tj-voice-select');
    try {
      const r = await fetch(CHAT_API_BASE + '/api/voices');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      if (!sel) return;
      sel.innerHTML = '';
      d.voices.forEach(v => {
        const opt = document.createElement('option');
        opt.value = v.id;
        opt.textContent = v.name;
        if (v.id === State.voiceName) opt.selected = true;
        sel.appendChild(opt);
      });
    } catch (e) {
      // 演示模式 / 后端未就绪：把「加载中…」换成实情，别让用户一直等一个不会来的结果
      if (sel) {
        sel.innerHTML = '';
        const opt = document.createElement('option');
        opt.textContent = CHAT_API_BASE ? '音色不可用' : '演示模式无语音';
        sel.appendChild(opt);
        sel.disabled = true;
      }
      console.warn('加载音色失败:', e);
    }
  }

  function renderWelcome() {
    const msgs = document.getElementById('tj-chat-msgs');
    if (!msgs) return;
    const w = el('div', { className: 'tj-welcome' });
    w.innerHTML = `
      贫道<b>天机道长</b>，修行六十余载，常驻<b>天机阁</b>。<br>
      来客可问：<b>八字</b> · <b>解梦</b> · <b>摇卦</b> · <b>紫微</b> · <b>五格</b> · <b>MBTI</b> · <b>吠陀星宿</b> 等。<br>
      <span style="color:#9ca3af;font-size:12px;">首次来访请告知<b>姓名 · 性别 · 出生年月日时</b>。</span>
    `;
    msgs.appendChild(w);
  }

  // ============================================================
  // 角色头像（素材库）：随回复情绪切换
  // ============================================================
  // 顺序敏感：强情绪在前，calm 兜底
  const EMOTION_RULES = [
    ['laugh|哈哈|笑死|有趣|逗|妙啊|恭喜', 'laugh'],
    ['怒|可恨|太差|过分|不可|警告|胡说', 'angry'],
    ['悲|哭|痛|伤|失去|可怜|遗憾|错过', 'sad'],
    ['惊|竟然|不可思议|居然|震惊|没想到', 'surprise'],
    ['羞|脸红|别说了|难为情|羞', 'shy'],
    ['思|让我想|琢磨|或许|也许|不妨|假设', 'think'],
    ['喜|吉|好|福|顺|美|妙|宜|得', 'smile'],
    ['沉|静|默|定|闭|专|稳|缓', 'serious']
  ];

  function inferEmotion(text) {
    const t = String(text || '');
    if (!t) return 'calm';
    for (let i = 0; i < EMOTION_RULES.length; i++) {
      if (new RegExp(EMOTION_RULES[i][0]).test(t)) return EMOTION_RULES[i][1];
    }
    return 'calm';
  }

  /** 取素材库头像；素材缺失时返回 null（安静降级，不留破图） */
  function avatarFor(emotion) {
    if (!window.TJAssets) return null;
    try {
      const a = window.TJAssets.forChat({ character: 'daoshi', emotion: emotion });
      if (!a) return null;
      return window.TJAssets.avatarSrc ? window.TJAssets.avatarSrc(a.id) : a.file;
    } catch (e) { return null; }
  }

  /** 给气泡挂头像；情绪未变则不重复设置 */
  function setBotAvatar(node, text) {
    if (!node) return;
    const em = inferEmotion(text);
    if (node.dataset.tjEmo === em) return;
    node.dataset.tjEmo = em;
    const src = avatarFor(em);
    if (src) node.style.setProperty('--tj-avatar', 'url("' + src + '")');
    else node.style.removeProperty('--tj-avatar');
  }

  // ============================================================
  // 签卡（免费层）：签库固定字段 → 1080×1920 PNG
  // ------------------------------------------------------------
  // spec §5.6：seed = "tianji" + 生日 + 用户提问前 20 字（去空白与标点）
  // spec §5.1：签卡内容全部取自签库，不请求后端、不消耗任何额度
  // ============================================================

  /**
   * 去掉空白与标点，只留有效字符。
   * spec §5.6 的公式是 normalize(msg.slice(0, 20)) —— **先截前 20 字再去标点**，
   * 顺序不能反（反了的话长消息会取到第 20 字之后的词，与 spec 不一致）。
   */
  function normalizeSeedText(s) {
    return String(s || '').slice(0, 20).replace(/[\s\p{P}\p{S}]/gu, '');
  }

  /** 由用户提问算出 seed → 映射到签库里的某只神兽 */
  function beastFor(userText) {
    if (!window.TJCard) return null;
    const birth = (State.profile && State.profile.birth) || '';
    const seed = 'tianji' + birth + normalizeSeedText(userText);
    return window.TJCard.pickFor(seed);
  }

  /** 注入签卡弹层样式（主站已在 head 里链了，这里兜底其它页面） */
  function ensureCardCss() {
    if (document.querySelector('link[data-tj-card-css]')) return;
    const href = SELF_URL
      ? SELF_URL.replace(/chat\.js(\?.*)?$/, 'chat-card.css')
      : 'assets/chat-card.css';
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-tj-card-css', '1');
    document.head.appendChild(link);
  }

  /** 创建（或取回）签卡弹层容器 */
  function ensureCardHost() {
    ensureCardCss();
    let host = document.getElementById('tj-chat-card');
    if (host) return host;
    host = el('div', { className: 'tj-chat-card', id: 'tj-chat-card' });
    host.addEventListener('click', (e) => {
      if (e.target === host) host.classList.remove('on');
    });
    document.body.appendChild(host);
    return host;
  }

  /** 打开签卡预览弹层（免费，不消耗任何额度） */
  async function openCard(sh) {
    if (!window.TJCard || !sh) return;
    const host = ensureCardHost();
    const cv = await window.TJCard.render(sh, { link: window.TJCard.defaultLink() });

    host.innerHTML = '';
    const box = el('div', { className: 'tj-chat-card-box' });
    cv.className = 'tj-chat-card-canvas';
    box.appendChild(cv);

    const bar = el('div', { className: 'tj-chat-card-bar' });
    const save = el('button', { className: 'tj-chat-card-btn primary' });
    save.textContent = '保存图片';
    save.addEventListener('click', () => window.TJCard.download(sh, { link: window.TJCard.defaultLink() }));
    const close = el('button', { className: 'tj-chat-card-btn' });
    close.textContent = '关闭';
    close.addEventListener('click', () => host.classList.remove('on'));
    bar.appendChild(save);
    bar.appendChild(close);
    box.appendChild(bar);

    const tip = el('div', { className: 'tj-chat-card-tip' });
    tip.innerHTML = '签卡包含神兽图腾、签诗与宜忌，可直接保存分享 —— '
      + '转发它的人会打开签页抽自己的签。'
      + '（本站内容仅供文化娱乐与自我反思参考，详见 <a href="terms.html">服务条款</a>）';
    box.appendChild(tip);

    host.appendChild(box);
    host.classList.add('on');
  }

  /**
   * 统一构建 bot 消息工具栏：朗读 / 复制 / 签卡 /（演示模式标签）
   * 三条消息路径（真后端 / 演示 / fallback 演示）统一走这里，避免按钮行为漂移。
   * @param {HTMLElement} botMsg 气泡节点
   * @param {string} content 回复正文（朗读 / 复制用）
   * @param {Object} [opts]
   * @param {boolean} [opts.speak] 是否显示「🔊 朗读」
   * @param {boolean} [opts.demo] 是否显示「演示模式」标签
   * @param {string} [opts.seedText] 本轮用户提问（签卡映射用，spec §5.6）
   */
  function attachMeta(botMsg, content, opts) {
    opts = opts || {};
    const meta = el('div', { className: 'tj-msg-meta' });

    if (opts.speak) {
      const speakBtn = el('button');
      speakBtn.textContent = '🔊 朗读';
      speakBtn.addEventListener('click', () => {
        if (State.voiceEnabled) speakEdge(content, State.voiceName);
      });
      meta.appendChild(speakBtn);
    }

    const copyBtn = el('button');
    copyBtn.textContent = '📋 复制';
    copyBtn.addEventListener('click', () => {
      navigator.clipboard.writeText(content).then(() => {
        copyBtn.textContent = '✓ 已复制';
        setTimeout(() => copyBtn.textContent = '📋 复制', 1500);
      });
    });
    meta.appendChild(copyBtn);

    // 签卡（免费层）：内容全部来自签库，不打后端、不消耗额度
    const sh = beastFor(opts.seedText);
    if (sh) {
      const beastTag = el('span', { className: 'tj-card-beast' });
      beastTag.textContent = '本次卦象 · ' + sh.name + ' · ' + sh.title;
      meta.appendChild(beastTag);

      const cardBtn = el('button');
      cardBtn.textContent = '🖼 签卡';
      cardBtn.title = '生成这张卦象的签卡图片（免费）';
      cardBtn.addEventListener('click', () => openCard(sh));
      meta.appendChild(cardBtn);
    }

    if (opts.demo) {
      const demoTag = el('span', { style: 'color:#6b7280;font-size:10px;margin-left:auto;' });
      demoTag.textContent = '演示模式';
      meta.appendChild(demoTag);
    }

    botMsg.appendChild(meta);
    return meta;
  }

  function renderHistory() {
    if (!State.history.length) return;
    const msgs = document.getElementById('tj-chat-msgs');
    if (!msgs) return;
    State.history.forEach(m => {
      const cls = m.role === 'user' ? 'tj-msg-user' : 'tj-msg-bot';
      const div = el('div', { className: 'tj-msg ' + cls });
      div.textContent = m.content;
      if (m.role !== 'user') setBotAvatar(div, m.content);
      msgs.appendChild(div);
    });
    msgs.scrollTop = msgs.scrollHeight;
  }

  function appendMsg(role, content) {
    const msgs = document.getElementById('tj-chat-msgs');
    const cls = role === 'user' ? 'tj-msg-user' : 'tj-msg-bot';
    const div = el('div', { className: 'tj-msg ' + cls });
    div.textContent = content;
    if (role !== 'user') setBotAvatar(div, content);
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
    return div;
  }

  function appendToolCall(name, args) {
    const msgs = document.getElementById('tj-chat-msgs');
    const div = el('div', { className: 'tj-msg-tool' });
    div.textContent = `道长调用「${name}」· 参数: ${JSON.stringify(args).substring(0, 80)}`;
    msgs.appendChild(div);
    msgs.scrollTop = msgs.scrollHeight;
  }

  function appendTyping() {
    const msgs = document.getElementById('tj-chat-msgs');
    const t = el('div', { className: 'tj-typing' });
    t.textContent = '道长在想';
    msgs.appendChild(t);
    msgs.scrollTop = msgs.scrollHeight;
    return t;
  }

  // ============================================================
  // 演示模式（后端不可达时启用，调用前端本地算法）
  // ============================================================
  const DEMO_KEYWORDS = {
    bazi: ['八字', '命', '排盘', '算命', '算我', '生辰', '四柱', '五行', '属什么'],
    dream: ['梦', '梦见', '做梦', '梦里'],
    yaogua: ['卦', '占卜', '摇一卦', '起卦', '算一卦', '算卦', '抽签'],
    zwei: ['紫微', '命宫', '主星', '紫微斗数'],
    wuge: ['姓名', '名字', '打分', '五格', '起名'],
    mbti: ['mbti', 'MBTI', '性格测试', '十六型', '16型'],
    vedic: ['吠陀', '印度占星', '星宿'],
  };

  async function isDemoMode() {
    // 已确认过直接用缓存
    if (State.demoModeChecked) return State.demoMode;
    // 后端地址为空 → 直接演示模式
    if (!CHAT_API_BASE) {
      State.demoMode = true;
      State.demoModeChecked = true;
      return true;
    }
    try {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 2000);
      const r = await fetch(CHAT_API_BASE + '/api/health', { signal: ctrl.signal });
      clearTimeout(tid);
      State.demoMode = !r.ok;
    } catch (e) {
      State.demoMode = true;
    }
    State.demoModeChecked = true;
    return State.demoMode;
  }

  function extractBirthFromText(text) {
    // 1990-8-15 / 1990年8月15日 / 1990.8.15 / 八月十五
    const m = text.match(/(\d{4})[-\s年月日./]*(\d{1,2})[-\s月日./]*(\d{1,2})/);
    if (m) return { year: +m[1], month: +m[2], day: +m[3] };
    return null;
  }

  function extractHourFromText(text) {
    const m = text.match(/(\d{1,2})[\s]*[时点]/);
    if (m) return parseInt(m[1], 10);
    return 12;
  }

  function extractSexFromText(text) {
    if (/女|女士|姑娘/.test(text)) return 1;
    if (/男|先生|小伙|兄/.test(text)) return 0;
    return 0;
  }

  function detectTool(text) {
    for (const [name, kws] of Object.entries(DEMO_KEYWORDS)) {
      if (kws.some(k => text.includes(k))) return name;
    }
    return null;
  }

  function generateDemoReply(tool, args, toolResult) {
    // 道士风格的回复（演示用）
    if (tool === 'bazi') {
      const b = toolResult;
      return [
        '嗯，容老夫看看这' + (b.year || '八字') + '的玄机。',
        '',
        '【年柱】' + (b.年柱 || '—') + '　【月柱】' + (b.月柱 || '—'),
        '【日柱】' + (b.日柱 || '—') + '　【时柱】' + (b.时柱 || '—'),
        '',
        '你日主为【' + (b.日主 || '—') + '】，' + (b.日主 === '甲' || b.日主 === '乙' ? '甲乙木日主，多仁善而思虑深远，宜东方木火之地以助生气。' : b.日主 === '丙' || b.日主 === '丁' ? '丙丁火日主，热情明照，但忌太过燥烈，宜水以济之。' : b.日主 === '戊' || b.日主 === '己' ? '戊己土日主，厚重包容，能载万物，宜金水以养。' : b.日主 === '庚' || b.日主 === '辛' ? '庚辛金日主，刚毅果断，宜火以炼之成器。' : '壬癸水日主，智略灵活，宜金生之、木泄之。'),
        '',
        '「命由我作，福自己求。」八字既定，运在人为。来客可继续问老夫流年、婚姻、事业。',
      ].join('\n');
    }
    if (tool === 'dream') {
      const d = toolResult;
      if (!d.matched || !d.matched.length) {
        return '这梦境颇有意味，只是老夫一时未识全貌。来客可描述得更细致些（颜色、动作、人物），老夫再细细推敲。';
      }
      const lines = ['唔，容老夫翻一翻《周公解梦》。', ''];
      d.matched.slice(0, 3).forEach(m => {
        lines.push('【' + m.keyword + '】');
        lines.push(m.z);
        lines.push('（' + m.p + '）');
        lines.push('');
      });
      lines.push('梦境乃心之映照，正所谓「日有所思，夜有所梦」。来客眼下境况如何？不妨说说，老夫帮你参详。');
      return lines.join('\n');
    }
    if (tool === 'yaogua') {
      const y = toolResult;
      return [
        '老夫已为你起得一卦，请细看：',
        '',
        '【本卦】' + y.main_hex,
        '【变卦】' + y.changed_hex,
        '',
        '卦象已出，吉凶自在其中。',
        y.changed_hex !== '无变卦' ? '本卦与变卦相参，可见事态之转化。' : '六爻皆静，事缓则圆。',
        '',
        '来客可继续问老夫应期、方位、所问何事。',
      ].join('\n');
    }
    if (tool === 'zwei') {
      const z = toolResult;
      return [
        '老夫已为你排出紫微斗数：',
        '',
        '【命宫】' + (z.命宫 || '—') + '　【五行局】' + (z.五行局 || '—'),
        '【主星】' + (z.主星 ? z.主星.join(' · ') : '—'),
        '【生年四化】' + (z.生年四化 ? z.生年四化.join('、') : '—'),
        '',
        '十二宫位环布命宫四周，各有所主。来客可继续问老夫财帛、官禄、夫妻等宫。',
      ].join('\n');
    }
    if (tool === 'wuge') {
      const w = toolResult;
      return [
        '老夫已为你排出五格：',
        '',
        '【天格】' + w.天格.value + '（' + w.天格.luck + '）',
        '【人格】' + w.人格.value + '（' + w.人格.luck + '）',
        '【地格】' + w.地格.value + '（' + w.地格.luck + '）',
        '【外格】' + w.外格.value + '（' + w.外格.luck + '）',
        '【总格】' + w.总格.value + '（' + w.总格.luck + '）',
        '',
        '五格各有所主，' + (w.人格.luck.includes('吉') ? '人格居吉，主运多顺。' : '人格需缓行，宜谦受益。'),
      ].join('\n');
    }
    if (tool === 'mbti') {
      const m = toolResult;
      return [
        '哦？' + m.code + '（' + m.name + '）',
        '',
        '「' + m.role + '」',
        '',
        '你的天赋领域在【' + m.talent + '】。',
        '',
        '想看更细的九栏目？告诉我，老夫细细道来。',
      ].join('\n');
    }
    if (tool === 'vedic') {
      const v = toolResult;
      return [
        '老夫已按吠陀之法查得你的月宿：',
        '',
        '【星宿】' + v.nakshatra,
        '【守护】' + v.ruler,
        '',
        v.meaning,
      ].join('\n');
    }
    return '此缘未到，老夫暂不能解。请换个问法，或说出姓名、生辰。';
  }

  async function runLocalTool(tool, text) {
    // 调用 tianji-ge 已有算法
    if (tool === 'bazi') {
      const b = extractBirthFromText(text);
      if (!b) return null;
      const h = extractHourFromText(text);
      try {
        return window.TJMystic.bazi.buildBazi(b.year, b.month, b.day, h, 0);
      } catch (e) { return null; }
    }
    if (tool === 'zwei') {
      const b = extractBirthFromText(text);
      if (!b) return null;
      const h = extractHourFromText(text);
      const s = extractSexFromText(text);
      try {
        return window.TJMystic.zwei.buildChart(b.year, b.month, b.day, h, s);
      } catch (e) { return null; }
    }
    if (tool === 'dream') {
      if (!window.DREAMS) return null;
      const matched = [];
      for (const entry of window.DREAMS) {
        for (const k of entry.k) {
          if (text.includes(k)) { matched.push({ keyword: entry.k[0], z: entry.z, p: entry.p }); break; }
        }
        if (matched.length >= 5) break;
      }
      return { matched, count: matched.length };
    }
    if (tool === 'yaogua') {
      // 用 Python 版简化算法（前端没有六爻算法）
      const yao = () => Math.floor(Math.random() * 4);
      const lines = [];
      for (let i = 0; i < 6; i++) {
        const v = yao();
        lines.push({ v, isYang: v === 1 || v === 3, changes: v === 0 || v === 3 });
      }
      // 64 卦简表
      const HEX64 = [
        '坤为地','山地剥','水地比','风地观','雷地豫','火地晋','泽地萃','天地否',
        '地山谦','艮为山','水山蹇','风山渐','雷山小过','火山旅','泽山咸','天山遁',
        '地水师','山水蒙','坎为水','风水涣','雷水解','火水未济','泽水困','天水讼',
        '地雷复','山雷颐','水雷屯','风雷益','雷雷震','火雷噬嗑','泽雷随','天雷无妄',
        '地风升','山风蛊','水风井','风风巽','雷风恒','火风鼎','泽风大过','天风姤',
        '地火明夷','山火贲','水火既济','风火家人','雷火丰','火火离','泽火革','天火同人',
        '地泽临','山泽损','水泽节','风泽中孚','雷泽归妹','火泽睽','泽泽兑','天泽履',
        '地天泰','山天大畜','水天需','风天小畜','雷天大壮','火天大有','泽天夬','天天乾',
      ];
      let mainBin = 0;
      for (let i = 0; i < 6; i++) {
        if (lines[5 - i].isYang) mainBin |= (1 << i);
      }
      const mainHex = HEX64[mainBin];
      let changedHex = '无变卦';
      if (lines.some(l => l.changes)) {
        let changedBin = 0;
        for (let i = 0; i < 6; i++) {
          const isYang = lines[5 - i].changes ? !lines[5 - i].isYang : lines[5 - i].isYang;
          if (isYang) changedBin |= (1 << i);
        }
        changedHex = HEX64[changedBin];
      }
      return { lines, main_hex: mainHex, changed_hex: changedHex, summary: '本卦【' + mainHex + '】→ 变卦【' + changedHex + '】' };
    }
    if (tool === 'wuge') {
      // 提取姓 + 名（启发式）
      const m = text.match(/(?:姓|名[字]?)[：:\s]*([\u4e00-\u9fa5]{1,2})[\s,，]+([\u4e00-\u9fa5]{1,3})/);
      let surname, given;
      if (m) { surname = m[1]; given = m[2]; }
      else {
        // 提取所有汉字，前 1-2 字符当姓，后面当名
        const chars = text.match(/[\u4e00-\u9fa5]/g) || [];
        if (chars.length >= 2) { surname = chars[0]; given = chars.slice(1, 4).join(''); }
      }
      if (!surname || !given) return null;
      try {
        return window.computeWuge(surname, given);
      } catch (e) { return null; }
    }
    if (tool === 'mbti') {
      const m = text.match(/\b([IE][NS][TF][JP])\b/i);
      if (m) {
        const code = m[1].toUpperCase();
        const T = {
          ISTJ:{name:'物流师',role:'沉静严谨、靠谱一丝不苟',talent:'组织管理/制度建设/财务审计'},
          ISFJ:{name:'守卫者',role:'温暖守护、默默奉献',talent:'关怀他人/实际服务/细节把控'},
          INFJ:{name:'提倡者',role:'深沉理想主义、直觉强烈',talent:'心理咨询/战略规划/创作写作'},
          INTJ:{name:'建筑师',role:'理性独立、长远眼光',talent:'系统设计/战略思维/复杂问题拆解'},
          ISTP:{name:'鉴赏家',role:'冷静理性、动手能力强',talent:'危机处理/技术分析/工具使用'},
          ISFP:{name:'探险家',role:'温和艺术、活在当下',talent:'艺术创作/美学设计/临场体验'},
          INFP:{name:'调解者',role:'理想浪漫、价值导向',talent:'文学创作/价值思考/心理治疗'},
          INTP:{name:'逻辑学家',role:'理性好奇、思想深邃',talent:'理论研究/逻辑推演/抽象思考'},
          ESTP:{name:'企业家',role:'活力充沛、行动派',talent:'谈判说服/现场应变/商业嗅觉'},
          ESFP:{name:'表演者',role:'热情活泼、感染力强',talent:'公众表达/现场氛围/情感共鸣'},
          ENFP:{name:'竞选者',role:'热情创造、可能性探索',talent:'创意生成/人际连结/故事讲述'},
          ENTP:{name:'辩论家',role:'机智聪慧、思维敏捷',talent:'战略博弈/创意辩论/创新方案'},
          ESTJ:{name:'总经理',role:'务实果断、领导力强',talent:'组织管理/制度执行/危机决策'},
          ESFJ:{name:'执政官',role:'热心协调、群体和谐',talent:'人际协调/团队建设/服务支持'},
          ENFJ:{name:'主人公',role:'富有感染力、关怀他人成长',talent:'人才培养/团队激励/公共演说'},
          ENTJ:{name:'指挥官',role:'果断领导、战略远见',talent:'战略规划/团队领导/决策判断'},
        };
        return T[code] ? { code, ...T[code] } : null;
      }
      return null;
    }
    if (tool === 'vedic') {
      const b = extractBirthFromText(text);
      if (!b) return null;
      const NAK = ['Ashwini','Bharani','Krittika','Rohini','Mrigashira','Ardra','Punarvasu','Pushya','Ashlesha','Magha','Phalguni','Hasta','Chitra','Swati','Vishakha','Anuradha','Jyeshtha','Mula','Purva Ashadha','Uttara Ashadha','Shravana','Dhanistha','Shatabhisha','Purva Bhadrapada','Uttara Bhadrapada','Revati'];
      const idx = (b.year + b.month * 31 + b.day) % 27;
      return { nakshatra: NAK[idx], ruler: '见原文', meaning: '吠陀星宿映射潜意识倾向与生命功课' };
    }
    return null;
  }

  async function streamDemo(text, onDelta, onToolCall) {
    // 检测工具
    const tool = detectTool(text);
    let reply = '';
    if (tool) {
      const args = { text };
      onToolCall(tool, args);
      const result = await runLocalTool(tool, text);
      if (result) {
        reply = generateDemoReply(tool, args, result);
      } else {
        reply = '来客说的是【' + toolName(tool) + '】之缘，但老夫尚需更多信息。\n请告知【姓名·性别·出生年月日时】或更详细的梦境，老夫再细细推敲。';
      }
    } else {
      // 通用回复
      const greets = [
        '来客有礼，老夫天机道长在此候教。',
        '唔，来客请坐，先说说所问何事？',
        '善哉，来客欲问命理、占卜、解梦，皆可与老夫细说。',
        '老夫观来客气息平和，不知所问何事？',
      ];
      reply = greets[Math.floor(Math.random() * greets.length)] + '\n\n老夫可为你测算：\n· 【八字命理】告知生辰即可\n· 【解梦】描述梦境\n· 【摇卦】直接说「起卦」\n· 【紫微】告知生辰看命宫主星\n· 【五格】告知姓名\n· 【MBTI】告知 4 字母如 INFJ\n· 【吠陀】告知生辰看星宿';
    }

    // 模拟流式输出（按字拆）
    const chars = reply.split('');
    let buf = '';
    for (let i = 0; i < chars.length; i++) {
      buf += chars[i];
      onDelta(chars[i]);
      // 中文按字延迟 25ms，标点 60ms（更自然）
      const delay = /[\u4e00-\u9fa5]/.test(chars[i]) ? 25 : (/[，。、！？：；]/.test(chars[i]) ? 80 : 35);
      await new Promise(r => setTimeout(r, delay));
    }
    return reply;
  }

  function toolName(t) {
    return { bazi: '八字排盘', dream: '解梦', yaogua: '摇卦', zwei: '紫微', wuge: '五格', mbti: 'MBTI', vedic: '吠陀' }[t] || t;
  }

  // ============================================================
  // 发送消息（SSE 流式 / 演示模式）
  // ============================================================
  async function sendMessage() {
    const input = document.getElementById('tj-chat-input');
    const text = (input.value || '').trim();
    if (!text || State.isStreaming) return;
    input.value = '';
    input.style.height = 'auto';

    appendMsg('user', text);
    State.history.push({ role: 'user', content: text });
    saveHistory(State.history);

    // 简单档案提取
    if (/^\d{4}[-年]\d{1,2}[-月]\d{1,2}/.test(text) && !State.profile.birth) {
      const m = text.match(/(\d{4})[-年](\d{1,2})[-月](\d{1,2})/);
      if (m) {
        State.profile.birth = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
        saveProfile(State.profile);
      }
    }

    State.isStreaming = true;
    document.getElementById('tj-send').disabled = true;
    const typing = appendTyping();
    const botMsg = appendMsg('bot', '');
    let botContent = '';

    // ============================================================
    // 演示模式（后端不可达）
    // ============================================================
    if (await isDemoMode()) {
      if (!State.demoMode) {
        State.demoMode = true;
        // 在 fab dot 上加 demo 标识
        const dot = document.getElementById('tj-fab-dot');
        if (dot) { dot.classList.add('off'); dot.title = '演示模式（后端未连接）'; }
      }
      const reply = await streamDemo(
        text,
        (delta) => {
          botContent += delta;
          botMsg.textContent = botContent; setBotAvatar(botMsg, botContent);
          const msgs = document.getElementById('tj-chat-msgs');
          msgs.scrollTop = msgs.scrollHeight;
        },
        (tool, args) => {
          typing.remove();
          appendToolCall(toolName(tool), args);
        }
      );
      typing.remove();
      if (State.voiceEnabled) speakBrowser(reply);
      State.history.push({ role: 'assistant', content: reply });
      saveHistory(State.history);
      // 添加工具栏（朗读 / 复制 / 签卡 / 演示模式标签）
      attachMeta(botMsg, reply, { demo: true, seedText: text });
      State.isStreaming = false;
      document.getElementById('tj-send').disabled = false;
      return;
    }

    // ============================================================
    // 真后端（SSE 流式）
    // ============================================================
    let controller;
    try {
      controller = new AbortController();
      State.currentController = controller;
      const resp = await fetch(CHAT_API_BASE + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: State.history,
          user_profile: State.profile,
          memory_summary: '',
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        typing.remove();
        // 402 = 付费墙（spec §6.3/§6.4）：今日免费详批用完 → 弹付费窗
        if (resp.status === 402) {
          let detail = null;
          try {
            const j = await resp.json();
            detail = (j && j.detail) || null;
          } catch (e) { /* 忽略：响应体不是 JSON */ }
          botMsg.textContent = (detail && detail.message) || '今日免费详批已用完。';
          if (window.TJPay) {
            window.TJPay.openPaywall(detail);
            window.TJPay.refreshQuota(document.getElementById('tj-quota'));
          }
          return;
        }
        const errText = await resp.text();
        botMsg.textContent = `[错误 ${resp.status}] ${errText.substring(0, 200)}`;
        return;
      }

      const reader = resp.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() || '';
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const evt = JSON.parse(payload);
            handleEvent(evt, typing, botMsg, (delta) => {
              botContent += delta;
              botMsg.textContent = botContent; setBotAvatar(botMsg, botContent);
              const msgs = document.getElementById('tj-chat-msgs');
              msgs.scrollTop = msgs.scrollHeight;
            });
          } catch (e) {
            console.warn('parse SSE failed:', e, payload);
          }
        }
      }
      typing.remove();
      // 添加工具栏（朗读 / 复制 / 签卡）
      if (botContent) {
        attachMeta(botMsg, botContent, { speak: true, seedText: text });

        if (State.voiceEnabled) {
          speakEdge(botContent, State.voiceName);
        }
        State.history.push({ role: 'assistant', content: botContent });
        saveHistory(State.history);
      }
    } catch (e) {
      typing.remove();
      // 真后端连不上 → 自动 fallback 到演示模式（重试一次）
      console.warn('后端不可达，切换演示模式:', e.message);
      State.demoMode = true;
      State.demoModeChecked = true;
      const dot = document.getElementById('tj-fab-dot');
      if (dot) { dot.classList.add('off'); dot.title = '演示模式（后端未连接）'; }
      try {
        const reply = await streamDemo(
          text,
          (delta) => {
            botContent += delta;
            botMsg.textContent = botContent; setBotAvatar(botMsg, botContent);
            const msgs = document.getElementById('tj-chat-msgs');
            msgs.scrollTop = msgs.scrollHeight;
          },
          (tool, args) => {
            typing.remove();
            appendToolCall(toolName(tool), args);
          }
        );
        typing.remove();
        if (State.voiceEnabled) speakBrowser(reply);
        State.history.push({ role: 'assistant', content: reply });
        saveHistory(State.history);
        // 添加工具栏（复制 / 签卡 / 演示模式标签）
        attachMeta(botMsg, reply, { demo: true, seedText: text });
      } catch (e2) {
        botMsg.textContent = '[道长叹气] ' + e2.message;
      }
    } finally {
      State.isStreaming = false;
      State.currentController = null;
      document.getElementById('tj-send').disabled = false;
    }
  }

  function handleEvent(evt, typing, botMsg, onDelta) {
    if (evt.type === 'mood') {
      // 可显示情绪标签
    } else if (evt.type === 'tool_call') {
      appendToolCall(evt.name, evt.args);
    } else if (evt.type === 'tool_result') {
      // 工具结果已通过 tool_call 提示
    } else if (evt.type === 'delta') {
      typing.remove();
      onDelta(evt.content);
    } else if (evt.type === 'error') {
      typing.remove();
      botMsg.textContent = '[道长叹气] ' + (evt.message || '未知错误');
    }
  }

  // ============================================================
  // 🪙 许愿池交互（演示模式：点击 → 硬币飞入池）
  // ============================================================
  const WishState = { amount: 6, tag: '综合', text: '' };

  function selectWishAmt(el) {
    document.querySelectorAll('.wish-amt').forEach(a => a.classList.remove('active'));
    if (el.classList.contains('custom')) {
      el.classList.add('active');
      const input = document.getElementById('wishCustomAmt');
      if (input) {
        WishState.amount = parseInt(input.value) || 0;
        input.focus();
      }
    } else {
      el.classList.add('active');
      WishState.amount = parseInt(el.dataset.amt) || 0;
      const input = document.getElementById('wishCustomAmt');
      if (input) input.value = '';
    }
  }
  function selectCustomWishAmt(input) {
    document.querySelectorAll('.wish-amt').forEach(a => a.classList.remove('active'));
    const wrap = input.closest('.wish-amt');
    if (wrap) wrap.classList.add('active');
    WishState.amount = parseInt(input.value) || 0;
  }
  function selectWishTag(el) {
    document.querySelectorAll('.wish-tag').forEach(t => t.classList.remove('active'));
    el.classList.add('active');
    WishState.tag = el.dataset.tag || '综合';
  }
  function castCoin() {
    const textEl = document.getElementById('wishText');
    WishState.text = (textEl && textEl.value || '').trim();
    if (!WishState.text) { alert('请写下您的心愿'); return; }
    if (!WishState.amount || WishState.amount < 1) { alert('请选择或输入金额（最低 ¥1）'); return; }
    const btn = event.target;
    const btnRect = btn.getBoundingClientRect();
    const pool = document.querySelector('.wish-pool');
    if (!pool) { alert('许愿池未找到'); return; }
    const poolRect = pool.getBoundingClientRect();
    const coin = document.createElement('div');
    coin.className = 'wish-coin-fly';
    coin.textContent = '🪙';
    coin.style.left = (btnRect.left + btnRect.width/2 - 16) + 'px';
    coin.style.top = btnRect.top + 'px';
    document.body.appendChild(coin);
    setTimeout(() => {
      coin.style.left = (poolRect.left + poolRect.width/2 - 16) + 'px';
      coin.style.top = (poolRect.top + poolRect.height/2 - 16) + 'px';
      coin.style.transform = 'rotate(720deg) scale(0.4)';
      coin.style.opacity = '0';
    }, 50);
    setTimeout(() => {
      coin.remove();
      const cntEl = document.getElementById('wishPoolCount');
      const totEl = document.getElementById('wishPoolTotal');
      if (cntEl) cntEl.textContent = (parseInt(cntEl.textContent.replace(/,/g, '') || '0') + 1).toLocaleString();
      if (totEl) {
        const oldY = parseFloat((totEl.textContent || '0').replace(/[¥,]/g, '')) || 0;
        const newY = oldY + WishState.amount;
        totEl.textContent = '¥' + newY.toLocaleString();
      }
      showWishToast('✅ 心愿已投：' + WishState.text.substring(0, 20) + (WishState.text.length > 20 ? '...' : ''));
      if (textEl) textEl.value = '';
      WishState.text = '';
      const cnt2 = document.getElementById('wishCount');
      if (cnt2) cnt2.textContent = '0';
    }, 1300);
  }
  function showWishToast(text) {
    const t = document.createElement('div');
    t.textContent = text;
    t.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,rgba(255,210,74,0.95) 0%,rgba(106,58,163,0.95) 100%);color:#1a0935;padding:12px 24px;border-radius:24px;font-size:14px;font-weight:600;z-index:10001;box-shadow:0 8px 24px rgba(0,0,0,0.4);';
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 0.5s'; }, 1500);
    setTimeout(() => t.remove(), 2200);
  }

  window.selectWishAmt = selectWishAmt;
  window.selectCustomWishAmt = selectCustomWishAmt;
  window.selectWishTag = selectWishTag;
  window.castCoin = castCoin;

  // ============================================================
  // ⬆ 一键到顶按钮（v6.9）
  // ============================================================
  (function initToTop() {
    const btn = document.getElementById('toTopBtn');
    if (!btn) return;
    const SHOW_THRESHOLD = 400; // 滚动 400px 后显示
    let ticking = false;
    function update() {
      if (window.scrollY > SHOW_THRESHOLD) {
        btn.classList.add('show');
      } else {
        btn.classList.remove('show');
      }
      ticking = false;
    }
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });
    btn.addEventListener('click', () => {
      // 平滑滚动到顶
      try {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (e) {
        window.scrollTo(0, 0);
      }
    });
    // 初始状态
    update();
  })();

  // ============================================================
  // 启动
  // ============================================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureMounted);
  } else {
    ensureMounted();
  }
})();
