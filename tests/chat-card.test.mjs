/* 天机阁 · chat 面板签卡集成（接线层回归测试，浏览器行为由 Task 7 端到端验证） */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const chat = read('assets/chat.js');
const home = read('index.html');

/** 只匹配调用点，不匹配函数定义 */
const CALLS = /attachMeta\(botMsg, (?:reply|botContent)[^)]*\)/g;

test('chat.js 抽出 attachMeta，三处消息路径统一调用', () => {
  assert.ok(/function attachMeta\(botMsg, content, opts\)/.test(chat), '未抽出 attachMeta');
  // 真后端 / 演示 / fallback 演示 —— 三条路径各一次
  const calls = chat.match(CALLS) || [];
  assert.equal(calls.length, 3, 'attachMeta 调用点应为 3 处，实际 ' + calls.length);
  assert.ok(calls.some(c => /botContent/.test(c) && /speak: true/.test(c)), '真后端路径未走 attachMeta');
  assert.equal(calls.filter(c => /demo: true/.test(c)).length, 2, '演示路径应有 2 处');
  // 旧的重复代码应已清空
  assert.equal((chat.match(/const meta = el\('div', \{ className: 'tj-msg-meta' \}\)/g) || []).length, 1,
    'tj-msg-meta 只应在 attachMeta 内构造一次');
});

test('签卡按钮存在且走 TJCard', () => {
  assert.ok(/🖼 签卡/.test(chat), '缺少「🖼 签卡」按钮');
  assert.ok(/function openCard\(/.test(chat), '缺少 openCard');
  assert.ok(/TJCard\.render\(/.test(chat), 'openCard 未调用 TJCard.render');
  assert.ok(/TJCard\.download\(/.test(chat), 'openCard 未调用 TJCard.download');
  assert.ok(/TJCard\.pickFor\(/.test(chat), '签卡映射未走 TJCard.pickFor');
});

test('映射 seed 用用户提问而非 bot 回复（spec §5.6）', () => {
  // 三处调用都必须把本轮用户提问 text 传进去
  const calls = chat.match(CALLS) || [];
  for (const c of calls) {
    assert.ok(/seedText: text/.test(c), '未传 seedText: ' + c);
  }
  assert.ok(/function normalizeSeedText\(/.test(chat), '缺少 normalizeSeedText');
  // 去空白与标点：Unicode 属性转义
  assert.ok(/\[\\s\\p\{P\}\\p\{S\}\]/u.test(chat), 'normalizeSeedText 未按 spec 去除空白与标点');
  // spec §5.6 的公式是 normalize(msg.slice(0, 20))：先截 20 字再去标点，顺序不能反
  assert.ok(/\.slice\(0, 20\)\.replace\(/.test(chat), 'normalizeSeedText 顺序与 spec §5.6 不一致');
  assert.ok(!/\.replace\([^)]*\)\.slice\(0, 20\)/.test(chat), 'normalizeSeedText 先去标点再截断，与 spec §5.6 相反');
  assert.ok(/'tianji' \+ birth \+ normalizeSeedText\(/.test(chat), 'seed 组装不符合 spec §5.6');
});

test('签卡生成不打后端（免费层，不消耗额度）', () => {
  const open = chat.match(/async function openCard\(sh\) \{[\s\S]*?\n  \}/);
  assert.ok(open, '未找到 openCard');
  assert.ok(!/fetch\(/.test(open[0]), 'openCard 里出现 fetch —— 签卡不应请求后端');
  assert.ok(!/api\//.test(open[0]), 'openCard 里出现 API 路径 —— 签卡不应触达后端');
});

test('弹层样式：独立 css + 主站已链接', () => {
  const css = read('assets/chat-card.css');
  assert.ok(/\.tj-chat-card\b/.test(css), 'chat-card.css 缺少弹层样式');
  assert.ok(/\.tj-chat-card-canvas/.test(css), 'chat-card.css 缺少画布样式');
  assert.ok(/\.tj-chat-card-btn/.test(css), 'chat-card.css 缺少按钮样式');
  assert.ok(/max-height/.test(css), 'chat-card.css 未约束画布高度（会溢出）');
  assert.ok(/<link rel="stylesheet" href="assets\/chat-card\.css(\?v=\d+)?"/.test(home), '主站未引入 chat-card.css');
});

test('签卡弹层容器由 chat.js 自建（幂等）', () => {
  assert.ok(/function ensureCardHost\(\)/.test(chat), '缺少 ensureCardHost');
  assert.ok(/id: 'tj-chat-card'/.test(chat), '弹层容器 id 不符');
  assert.ok(/ensureCardHost\(\);/.test(chat), 'ensureMounted 未创建弹层容器');
  assert.ok(/link\[data-tj-card-css\]/.test(chat), '样式注入未做幂等判断');
});

test('chat 面板底部有 D1 声明（spec §4.3 / §4.6 落点），且不硬编码副本', () => {
  assert.ok(/id="tj-chat-compliance"/.test(chat), 'chat 面板缺少合规声明容器');
  assert.ok(/function showChatCompliance\(\)/.test(chat), '缺少 showChatCompliance');
  assert.ok(/showChatCompliance\(\);/.test(chat), '面板展开时未调用 showChatCompliance');
  assert.ok(/box\.textContent = K\.D1/.test(chat), '声明文本未取自 TJCompliance.D1');
  const d1 = require(path.join(ROOT, 'assets/compliance.js')).D1;
  assert.ok(!chat.includes(d1), 'chat.js 硬编码了 D1 副本，应改用 TJCompliance.D1（防口径漂移）');
});
