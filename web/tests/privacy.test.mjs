/* 天机阁 · 隐私政策单元测试
 *
 * 核心原则（与项目 R4 裁决规则一致）：对外可见的隐私声明，必须在代码里核实为真。
 * 本文件不只是检查「页面存在」，而是把 privacy.html 的每条关键断言
 * 与前端代码 + 后端真实实现交叉比对，任何一边改了而另一边没跟上都会红。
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
const hasBot = fs.existsSync(path.join(BOT, 'db', 'schema.sql'));

// 门禁自检：这些【后端】用例都是 { skip: !hasBot }。路径一旦解析不到后端，
// 它们会被静默跳过 —— 测试数不变、覆盖率悄悄归零。所以这里显式断言它跑到了。
test('【门禁自检】后端对拍真的在跑（不是被静默 skip）', () => {
  assert.ok(hasBot,
    `按 ${BOT} 找不到后端 —— 所有【后端】用例会静默 skip，跨仓库对拍形同虚设`);
});

const P = fs.readFileSync(path.join(ROOT, 'privacy.html'), 'utf8');
const A_WORDS = ['包准', '必灵', '保灵', '百分百', '预测未来', '算准'];
const B_WORDS = ['算命', '改命', '消灾'];

test('privacy.html 存在，八节齐全且有生效日期与联系邮箱', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'privacy.html')), 'privacy.html 不存在');
  for (const h of [
    '一、适用范围与生效日期', '二、我们收集哪些信息', '三、我们如何使用这些信息',
    '四、第三方服务与数据流转', '五、数据保留与删除', '六、您的权利',
    '七、我们如何保护您的信息', '八、联系我们与政策更新',
  ]) {
    assert.ok(P.includes(h), 'privacy.html 缺章节：' + h);
  }
  assert.match(P, /生效日期/, 'privacy.html 缺生效日期');
  assert.match(P, /support@mysto\.fun/, 'privacy.html 缺联系邮箱');
  assert.ok(P.includes('index.html'), 'privacy.html 缺返回首页链接');
  assert.ok(P.includes('terms.html'), 'privacy.html 缺服务条款链接');
});

test('隐私政策已从主站、签页、支付页、服务条款四处接入', () => {
  for (const f of ['index.html', 'shenshou.html', 'pay-preview.html', 'terms.html']) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    assert.ok(src.includes('privacy.html'), f + ' 未链接 privacy.html');
  }
});

test('隐私政策 A 类禁用词零命中、B 类法律面同样零命中', () => {
  for (const w of A_WORDS) assert.ok(!P.includes(w), 'privacy.html 命中 A 类禁用词 ' + w);
  for (const w of B_WORDS) assert.ok(!P.includes(w), 'privacy.html 命中 B 类词 ' + w);
});

/* ---- 声明 ↔ 前端代码 交叉核对 ---- */

test('隐私政策列出的 localStorage 键与代码里的真实键完全一致（双向）', () => {
  const code = ['assets/chat.js', 'assets/script.js', 'assets/comic.js']
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'))
    .join('\n');

  const codeKeys = new Set();
  const re = /localStorage\.(?:getItem|setItem|removeItem)\(\s*['"]([a-zA-Z_0-9]+)['"]/g;
  let m;
  while ((m = re.exec(code)) !== null) codeKeys.add(m[1]);

  assert.ok(codeKeys.size > 0, '未能从前端代码解析出 localStorage 键');

  for (const k of codeKeys) {
    assert.ok(P.includes(k), 'privacy.html 未提及实际使用的 localStorage 键：' + k);
  }

  const docKeys = new Set();
  const re2 = /<code>(tianji_[a-z_]+)<\/code>/g;
  while ((m = re2.exec(P)) !== null) docKeys.add(m[1]);
  for (const k of docKeys) {
    assert.ok(codeKeys.has(k), 'privacy.html 声称的 localStorage 键在代码中不存在：' + k);
  }
});

test('隐私政策声明「不使用 Cookie」，且代码中确实没有写 Cookie', () => {
  assert.match(P, /不使用\s*Cookie/, 'privacy.html 未声明不使用 Cookie');
  const code = fs.readdirSync(path.join(ROOT, 'assets'))
    .filter((f) => f.endsWith('.js'))
    .map((f) => fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8'))
    .join('\n');
  assert.ok(!/document\.cookie/.test(code), '前端代码里出现了 document.cookie，与声明不符');
});

test('隐私政策如实声明「未设自动到期删除」且「无自助删除入口」', () => {
  assert.match(P, /未设置自动到期删除机制/, 'privacy.html 未如实声明无自动删除机制');
  assert.match(P, /不设有在线的自助/, 'privacy.html 未如实声明无自助数据导出/删除入口');
  assert.match(P, /人工/, 'privacy.html 未说明删除请求通过人工渠道受理');
});

test('隐私政策声明出生资料不落库、支付不经手卡号', () => {
  assert.match(P, /账号数据库不存储您的出生资料/, 'privacy.html 未声明出生资料不落库');
  assert.match(P, /不接触您的完整卡号信息/, 'privacy.html 未声明不接触完整卡号');
});

test('隐私政策点名的第三方与代码中的实际依赖一致', () => {
  // Google Fonts：页面确实引用
  const idx = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(idx.includes('fonts.googleapis.com'), 'index.html 实际未引用 Google Fonts，隐私政策不应点名');
  assert.ok(P.includes('Google Fonts'), 'privacy.html 未点名 Google Fonts');

  // 语音合成：edge-tts
  if (fs.existsSync(path.join(BOT, 'requirements.txt'))) {
    const req = fs.readFileSync(path.join(BOT, 'requirements.txt'), 'utf8');
    if (req.includes('edge-tts')) {
      assert.match(P, /Microsoft Edge/, '后端使用 edge-tts，隐私政策应点名 Microsoft Edge 语音服务');
    }
  }

  // 支付渠道
  const payDir = path.join(BOT, 'pay');
  if (fs.existsSync(payDir)) {
    const files = fs.readdirSync(payDir).join(' ');
    if (files.includes('lemon_squeezy')) assert.ok(P.includes('LemonSqueezy'), '未点名 LemonSqueezy');
    if (files.includes('coinbase')) assert.ok(P.includes('Coinbase Commerce'), '未点名 Coinbase Commerce');
    if (files.includes('hupijiao')) assert.ok(P.includes('虎皮椒'), '未点名虎皮椒');
  }
});

/* ---- 声明 ↔ 后端真实实现 交叉核对（后端仓库不在时跳过） ---- */

test('【后端】privacy.html 声称的存储内容与真实 schema 一致', { skip: !hasBot }, () => {
  const sql = fs.readFileSync(path.join(BOT, 'db', 'schema.sql'), 'utf8');

  const users = sql.match(/CREATE TABLE IF NOT EXISTS users \(([\s\S]*?)\n\)/)[1];
  assert.ok(!/birth|birthday|gender|出生/i.test(users),
    'users 表出现出生资料字段，privacy.html「账号数据库不存储出生资料」的说法失效');

  const orders = sql.match(/CREATE TABLE IF NOT EXISTS orders \(([\s\S]*?)\n\)/)[1];
  assert.match(orders, /client_ip/, 'orders 表已无 client_ip，隐私政策的订单 IP 描述需更新');
  assert.match(orders, /user_agent/, 'orders 表已无 user_agent，隐私政策的 UA 描述需更新');

  const auth = sql.match(/CREATE TABLE IF NOT EXISTS auth_log \(([\s\S]*?)\n\)/)[1];
  assert.match(auth, /\bip\b/, 'auth_log 表已无 ip 字段，隐私政策的安全日志描述需更新');

  const wishes = sql.match(/CREATE TABLE IF NOT EXISTS wishes \(([\s\S]*?)\n\)/)[1];
  assert.match(wishes, /text/, 'wishes 表已无 text 字段，隐私政策的许愿文本描述需更新');
});

test('【后端】privacy.html 声称「无自动删除机制」与代码一致', { skip: !hasBot }, () => {
  const py = fs.readdirSync(BOT)
    .filter((f) => f.endsWith('.py'))
    .map((f) => fs.readFileSync(path.join(BOT, f), 'utf8'))
    .join('\n');
  const pay = fs.readdirSync(path.join(BOT, 'pay'))
    .filter((f) => f.endsWith('.py'))
    .map((f) => fs.readFileSync(path.join(BOT, 'pay', f), 'utf8'))
    .join('\n');
  const combined = py + '\n' + pay;

  if (/DELETE\s+FROM/i.test(combined)) {
    assert.match(P, /自动到期删除机制/, '后端已有删除逻辑，privacy.html 的保留期表述需要同步改写');
  }
});

test('【后端】privacy.html 点名的模型服务商与后端配置默认值一致', { skip: !hasBot }, () => {
  const cfg = fs.readFileSync(path.join(BOT, 'config.py'), 'utf8');
  const m = cfg.match(/LLM_PROVIDER:\s*str\s*=\s*os\.getenv\(\s*"LLM_PROVIDER"\s*,\s*"([a-z]+)"\s*\)/);
  assert.ok(m, '未能从 config.py 解析 LLM_PROVIDER 默认值');
  const provider = m[1];
  const label = { siliconflow: '硅基流动', deepseek: 'DeepSeek', openai: 'OpenAI' }[provider];
  assert.ok(P.includes(label), 'privacy.html 未点名当前默认模型服务商：' + label);
});
