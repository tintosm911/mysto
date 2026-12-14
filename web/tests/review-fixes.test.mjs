/* 天机阁 · 独立评审修复轮的回归测试
 *
 * 这些用例针对评审发现的具体缺陷，每一条都钉住「不能改回去」的行为。
 * 跨仓库断言在后端仓库不可用时自动跳过。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 后端位置：合并前是两个仓库（兄弟目录 tianji-bot/），合并后前端在 mysto 仓库的
// web/ 下、后端就是仓库根本身。两种布局都要认，否则对拍会静默失效。
const BOT = [path.resolve(ROOT, '..', 'tianji-bot'), path.resolve(ROOT, '..')]
  .find((p) => fs.existsSync(p)) || path.resolve(ROOT, '..');
const hasBot = fs.existsSync(path.join(BOT, 'server.py'));

// 门禁自检：这些【后端】用例都是 { skip: !hasBot }。路径一旦解析不到后端，
// 它们会被静默跳过 —— 测试数不变、覆盖率悄悄归零。所以这里显式断言它跑到了。
test('【门禁自检】后端对拍真的在跑（不是被静默 skip）', () => {
  assert.ok(hasBot,
    `按 ${BOT} 找不到后端 —— 所有【后端】用例会静默 skip，跨仓库对拍形同虚设`);
});
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const chat = read('assets/chat.js');
const home = read('index.html');

/** 按花括号配对提取一段代码块（比正则稳，注释与嵌套都不会截错） */
function extractBlock(src, startIdx) {
  const open = src.indexOf('{', startIdx);
  assert.ok(open !== -1, '未找到代码块的起始花括号');
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) return src.slice(open, i + 1);
    }
  }
  throw new Error('代码块花括号未配对');
}

/** 去掉行注释与块注释，避免注释里的字面量干扰断言 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/* ---------- 评审 Major：window.TIANJI_CHAT_API 留空 ≠ 演示模式 ---------- */

test('chat.js 用显式 undefined/null 判断取代逻辑或回退（空串必须留空，不能回退默认域名）', () => {
  const code = stripComments(chat);
  assert.ok(!/window\.TIANJI_API_BASE\s*\|\|/.test(code),
    'chat.js 仍用「取值 || 默认值」—— 空串是 falsy，会回退到默认域名');
  assert.ok(/TIANJI_API_BASE\s*===\s*undefined/.test(code),
    'chat.js 未显式区分「未设置」与「设为空」');
  assert.ok(/TIANJI_API_BASE\s*===\s*null/.test(code),
    'chat.js 未显式区分 null');
});

test('CHAT_API_BASE 的取值行为符合 spec：空串 = 演示模式，一个请求都不发', () => {
  // 从源码里取出实际的取值表达式，在沙箱里用不同 window 值求值
  const m = chat.match(/const CHAT_API_BASE = [\s\S]*?;/);
  assert.ok(m, '未找到 CHAT_API_BASE 定义');
  const expr = m[0].replace(/^const CHAT_API_BASE\s*=\s*/, '').replace(/;\s*$/, '');
  const evaluate = (win) => {
    // eslint-disable-next-line no-new-func
    const fn = new Function('window', 'return (' + expr + ');');
    return fn(win);
  };

  assert.strictEqual(evaluate({ TIANJI_API_BASE: '' }), '',
    '空串必须原样保留为演示模式（空 = 不联网）');
  assert.strictEqual(evaluate({ TIANJI_API_BASE: '/api' }), '/api',
    '同域反代路径应原样使用');
  assert.strictEqual(evaluate({ TIANJI_API_BASE: 'https://x.example' }), 'https://x.example',
    '绝对地址应原样使用');
  // 安全默认：未设置 / null 一律退回演示模式，绝不默认连任何域名
  assert.strictEqual(evaluate({}), '',
    '未设置时应退回演示模式（安全默认），不得默认连第三方域名');
  assert.strictEqual(evaluate({ TIANJI_API_BASE: null }), '',
    'null 应退回演示模式（安全默认）');
});

test('主站当前配置为演示模式，且演示分支确实存在', () => {
  assert.ok(/window\.TIANJI_API_BASE\s*=\s*''/.test(home),
    '主站未把 TIANJI_API_BASE 设为空串（演示模式）');
  const idx = chat.indexOf('if (!CHAT_API_BASE)');
  assert.ok(idx !== -1, 'chat.js 缺少「后端地址为空 → 演示模式」分支');
  // 演示分支必须不发请求
  const block = extractBlock(chat, idx);
  assert.ok(!/fetch\(/.test(block), '演示模式分支里出现 fetch');
});

test('演示模式下整个页面加载不发任何网络请求', () => {
  // 面板初始化时唯一的网络调用是 loadVoices()，演示模式下必须跳过
  const idx = chat.indexOf('loadVoices();');
  assert.ok(idx !== -1, '未找到 loadVoices 调用点');
  const before = chat.slice(Math.max(0, idx - 120), idx);
  assert.ok(/if\s*\(\s*CHAT_API_BASE\s*\)/.test(before),
    'loadVoices() 未被 CHAT_API_BASE 判空守卫 —— 演示模式仍会发请求');
  // 其余 fetch 只能在明确的真后端分支里
  const fetches = [...chat.matchAll(/fetch\(/g)];
  assert.ok(fetches.length <= 4, 'chat.js 的 fetch 调用点异常增多: ' + fetches.length);
});

test('chat.js 静态资源版本号已随本次修改 bump（防用户拿到旧缓存）', () => {
  assert.ok(/assets\/chat\.js\?v=\d+/.test(home), '主站 chat.js 引用缺少版本号');
  const v = Number((home.match(/assets\/chat\.js\?v=(\d+)/) || [])[1]);
  assert.ok(v >= 5, 'chat.js 版本号未 bump 到 5（本次改了 CHAT_API_BASE 逻辑）');
});

/* ---------- 评审 Major：退款承诺没有可执行入口 ---------- */

test('terms.html 的退款条款指向真实邮箱（不再写「通过客服渠道提交」的空头承诺）', () => {
  const terms = read('terms.html');
  assert.ok(!/通过客服渠道提交/.test(terms), 'terms.html 仍是无入口的「通过客服渠道提交」');
  assert.match(terms, /mailto:support@mysto\.fun/, 'terms.html 缺真实退款申请邮箱');
  assert.match(terms, /退款申请请发送至/, 'terms.html 未写明退款申请入口');
});

test('三处页脚均露出客服与退款邮箱（用户找得到入口）', () => {
  for (const f of ['index.html', 'shenshou.html', 'pay-preview.html']) {
    const src = read(f);
    assert.ok(src.includes('mailto:support@mysto.fun'), f + ' 页脚缺客服/退款邮箱');
  }
});

/* ---------- 评审 Major：/api/tts 语音文件永久落盘 ---------- */

test('【后端】/api/tts 的语音文件在响应后即删除，不留在服务器磁盘上', { skip: !hasBot }, () => {
  const server = fs.readFileSync(path.join(BOT, 'server.py'), 'utf8');
  const blk = server.match(/@app\.post\("\/api\/tts"\)[\s\S]*?(?=\n@app\.|\Z)/);
  assert.ok(blk, '找不到 /api/tts 端点');
  assert.ok(/BackgroundTask/.test(blk[0]), '/api/tts 未挂 BackgroundTask，mp3 会永久留存');
  assert.ok(/remove_quietly/.test(blk[0]), '/api/tts 未在响应后删除 mp3');

  const store = path.join(BOT, 'tts_store.py');
  assert.ok(fs.existsSync(store), '缺少 tts_store.py（清理逻辑应独立成模块才可测）');
  const src = fs.readFileSync(store, 'utf8');
  assert.ok(/def cleanup_tts_files/.test(src), 'tts_store.py 缺 cleanup_tts_files');
  assert.ok(/def remove_quietly/.test(src), 'tts_store.py 缺 remove_quietly');
});

/* ---------- 评审 Minor：昵称字段从未写入 ---------- */

test('terms.html 不再声称保存从未写入的「昵称」字段', () => {
  const terms = read('terms.html');
  const accountLine = (terms.match(/账号数据[^<]*/) || [''])[0];
  assert.ok(!/昵称/.test(accountLine),
    'terms.html 仍声称保存昵称，但后端 users.nickname 从未被写入');
});
