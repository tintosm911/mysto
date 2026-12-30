/* 天机阁 · 支付接线单元测试
 *
 * 覆盖 spec §6.3（权益）/ §6.4（付费窗）/ §6.5（回跳与幂等）的前端部分，
 * 并与后端真实实现交叉核对 —— 声明与实现任一边漂移都会红。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 后端位置：合并前是两个仓库（兄弟目录 tianji-bot/），合并后前端在 mysto 仓库的
// web/ 下、后端就是仓库根本身。两种布局都要认，否则对拍会静默失效。
const BOT = [path.resolve(ROOT, '..', 'tianji-bot'), path.resolve(ROOT, '..')]
  .find((p) => fs.existsSync(p)) || path.resolve(ROOT, '..');
const hasBot = fs.existsSync(path.join(BOT, 'pay', 'products.py'));

// 门禁自检：这些【后端】用例都是 { skip: !hasBot }。路径一旦解析不到后端，
// 它们会被静默跳过 —— 测试数不变、覆盖率悄悄归零。所以这里显式断言它跑到了。
test('【门禁自检】后端对拍真的在跑（不是被静默 skip）', () => {
  assert.ok(hasBot,
    `按 ${BOT} 找不到后端 —— 所有【后端】用例会静默 skip，跨仓库对拍形同虚设`);
});
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const home = read('index.html');
const chat = read('assets/chat.js');
const pay = read('assets/pay.js');
const payPreview = read('pay-preview.html');

/* ---- 在 vm 沙箱里载入浏览器全局脚本 ---- */
function loadBrowserScripts(files) {
  const ctx = {
    console,
    setTimeout, clearTimeout, setInterval, clearInterval,
    fetch: () => Promise.reject(new Error('测试环境不联网')),
    document: {
      createElement: () => ({
        style: {}, classList: { add() {}, remove() {} },
        appendChild() {}, setAttribute() {}, addEventListener() {},
        querySelector: () => null, querySelectorAll: () => [],
        innerHTML: '', textContent: '', disabled: false, hidden: false,
      }),
      body: { appendChild() {} },
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
    },
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

const ctx = loadBrowserScripts(['assets/compliance.js', 'assets/config.js', 'assets/pay.js']);
const TJPay = ctx.TJPay;
const K = ctx.TJCompliance;

/* ============================================================
 * 配置层
 * ============================================================ */
test('config.js 暴露 TIANJI_API 且三态语义正确', () => {
  assert.ok(ctx.TIANJI_API, 'config.js 未暴露 window.TIANJI_API');
  assert.ok(ctx.TIANJI_API_BASE === '', '未设置时应为演示模式（空串）');
  assert.strictEqual(ctx.TIANJI_API.demo(), true, '空串应为演示模式');
  assert.strictEqual(ctx.TIANJI_API.url('/api/access'), '/api/access', 'url 拼接不正确');
});

test('config.js 把 undefined / null 都归一到演示模式（安全默认，绝不默认连第三方域名）', () => {
  const c2 = { console, window: null };
  c2.window = c2; c2.globalThis = c2;
  vm.createContext(c2);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'), c2);
  assert.strictEqual(c2.TIANJI_API_BASE, '', '未设置时应为演示模式');
  assert.strictEqual(c2.TIANJI_API.demo(), true);

  const c3 = { console, TIANJI_API_BASE: null };
  c3.window = c3; c3.globalThis = c3;
  vm.createContext(c3);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'), c3);
  assert.strictEqual(c3.TIANJI_API_BASE, '', 'null 应归一到演示模式');

  const c4 = { console, TIANJI_API_BASE: '/api' };
  c4.window = c4; c4.globalThis = c4;
  vm.createContext(c4);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'), c4);
  assert.strictEqual(c4.TIANJI_API_BASE, '/api', '显式配置不应被改写');
  assert.strictEqual(c4.TIANJI_API.demo(), false);
});

test('主站与支付页都改用 TIANJI_API_BASE（旧的 TIANJI_CHAT_API 已下线）', () => {
  assert.ok(/window\.TIANJI_API_BASE\s*=\s*''/.test(home), '主站未设置 TIANJI_API_BASE');
  assert.ok(!/TIANJI_CHAT_API/.test(home), '主站仍在用已下线的 TIANJI_CHAT_API');
  assert.ok(!/TIANJI_CHAT_API/.test(chat), 'chat.js 仍在用已下线的 TIANJI_CHAT_API');
  assert.ok(/window\.TIANJI_API_BASE\s*=\s*''/.test(payPreview), '支付页未设置 TIANJI_API_BASE');
});

/* ============================================================
 * 支付模块
 * ============================================================ */
test('TJPay 暴露支付所需接口', () => {
  assert.ok(TJPay, 'window.TJPay 未暴露');
  for (const fn of ['access', 'products', 'refreshQuota', 'renderQuota', 'quotaText',
    'createOrder', 'orderStatus', 'openPaywall', 'closePaywall', 'checkPaid', 'isDemo']) {
    assert.equal(typeof TJPay[fn], 'function', '缺少接口 ' + fn);
  }
});

test('付费窗的 D1 / D3 取自 compliance.js 真相源，不硬编码副本', () => {
  assert.ok(!pay.includes(K.D1), 'pay.js 硬编码了 D1 副本，应改用 TJCompliance.D1');
  assert.ok(!pay.includes(K.D3), 'pay.js 硬编码了 D3 副本，应改用 TJCompliance.D3');
  assert.ok(/TJCompliance/.test(pay), 'pay.js 未引用 TJCompliance');
  assert.ok(/tj-pay-d1/.test(pay) && /tj-pay-d3/.test(pay), '付费窗缺少声明落点');
});

test('额度文案覆盖会员 / 剩余次数 / 已用完三种状态', () => {
  assert.match(TJPay.quotaText({ demo: true }), /演示模式/);
  assert.match(TJPay.quotaText({ mode: 'member', is_member: true }), /会员/);
  assert.match(TJPay.quotaText({ mode: 'single', unlocks_remaining: 2, remaining: 2, daily_free_remaining: 0, daily_free_total: 1 }), /剩余 2 次/);
  assert.match(TJPay.quotaText({ mode: 'free', unlocks_remaining: 0, remaining: 1, daily_free_remaining: 1, daily_free_total: 1 }), /今日免费详批 0\/1/);
  assert.match(TJPay.quotaText({ mode: 'none', need_purchase: true, remaining: 0, daily_free_remaining: 0, daily_free_total: 1 }), /已用完/);
});

test('接上后端时不再显示「演示模式…不实际扣款」提示（正式站不能对用户说不扣钱）', () => {
  // 起因：那行提示是写死在 index.html 里的，接上后端也不会消失 ——
  // 正式站上它就挂在付款按钮正上方，用户会以为投币不扣钱。
  assert.ok(/id="wishDemoNote"/.test(home),
    'index.html 的演示提示缺少 id="wishDemoNote"，无法按需移除');

  const removed = [];
  const runWith = (apiBase) => {
    const el = { id: 'wishDemoNote', parentNode: { removeChild(n) { removed.push(n); } } };
    const c = {
      console, setTimeout, clearTimeout, setInterval, clearInterval,
      fetch: () => Promise.reject(new Error('测试环境不联网')),
      TIANJI_API_BASE: apiBase,
      document: {
        createElement: () => ({
          style: {}, classList: { add() {}, remove() {} },
          appendChild() {}, setAttribute() {}, addEventListener() {},
          querySelector: () => null, querySelectorAll: () => [],
          innerHTML: '', textContent: '', disabled: false, hidden: false,
        }),
        body: { appendChild() {} },
        getElementById: (id) => (id === 'wishDemoNote' ? el : null),
        querySelector: () => null, querySelectorAll: () => [],
        addEventListener() {},
      },
    };
    c.globalThis = c; c.window = c;
    vm.createContext(c);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'), c);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/pay.js'), 'utf8'), c);
  };

  removed.length = 0;
  runWith('/api');
  assert.equal(removed.length, 1,
    '正式模式下「不实际扣款」提示没有被移除 —— 站点等于在告诉用户不扣钱');

  removed.length = 0;
  runWith('');
  assert.equal(removed.length, 0, '演示模式应当保留这句提示');
});

/* ============================================================
 * 与后端交叉核对
 * ============================================================ */
test('【后端】演示兜底价格表与后端 PRODUCTS 完全一致（防价格漂移）', { skip: !hasBot }, () => {
  const src = fs.readFileSync(path.join(BOT, 'pay', 'products.py'), 'utf8');
  for (const p of TJPay.DEMO_PRODUCTS) {
    const m = src.match(new RegExp('"' + p.key + '":\\s*\\{([\\s\\S]*?)\\n    \\},'));
    assert.ok(m, '后端 PRODUCTS 里找不到 ' + p.key);
    const cny = Number(m[1].match(/cny_cents":\s*(\d+)/)[1]) / 100;
    const usd = Number(m[1].match(/usd_cents":\s*(\d+)/)[1]) / 100;
    assert.equal(p.cny_price, cny, p.key + ' 的人民币价格与后端不一致');
    assert.equal(p.usd_price, usd, p.key + ' 的美元价格与后端不一致');
  }
});

test('【后端】/api/access 端点与付费墙闸门都在', { skip: !hasBot }, () => {
  const server = fs.readFileSync(path.join(BOT, 'server.py'), 'utf8');
  assert.ok(/@app\.get\("\/api\/access"\)/.test(server), '后端缺 /api/access 端点');
  const chatBlk = server.match(/@app\.post\("\/api\/chat"\)[\s\S]*?(?=\n@app\.|\Z)/);
  assert.ok(chatBlk, '找不到 /api/chat');
  assert.ok(/acquire_access/.test(chatBlk[0]), '/api/chat 未调用 acquire_access（付费墙闸门）');
  assert.ok(/402/.test(chatBlk[0]), '/api/chat 未返回 402');
  // 限流必须在扣额度之前，否则 429 会白吃一次免费详批
  assert.ok(chatBlk[0].indexOf('check_rate_limit') < chatBlk[0].indexOf('acquire_access'),
    '限流检查应排在 acquire_access 之前');
});

test('【后端】回跳地址指向真实存在的 pay-success.html', { skip: !hasBot }, () => {
  const server = fs.readFileSync(path.join(BOT, 'server.py'), 'utf8');
  assert.ok(server.includes('/pay-success.html'), '后端回跳地址未指向 pay-success.html');
  assert.ok(!server.includes('/pay/success'), '后端仍指向不存在的 /pay/success 路径');
  assert.ok(fs.existsSync(path.join(ROOT, 'pay-success.html')), '缺 pay-success.html 回跳页');
});

/* ============================================================
 * 页面接线
 * ============================================================ */
test('主站与支付页都引入 config.js / pay.js / pay.css', () => {
  assert.ok(/assets\/config\.js\?v=\d+/.test(home), '主站缺 config.js');
  assert.ok(/assets\/pay\.js\?v=\d+/.test(home), '主站缺 pay.js');
  assert.ok(/assets\/pay\.css\?v=\d+/.test(home), '主站缺 pay.css');
  assert.ok(/assets\/config\.js\?v=\d+/.test(payPreview), '支付页缺 config.js');
  assert.ok(/assets\/pay\.js\?v=\d+/.test(payPreview), '支付页缺 pay.js');
  assert.ok(/assets\/pay\.css\?v=\d+/.test(payPreview), '支付页缺 pay.css');
  // pay.js 必须在 compliance.js 之后（它要读 TJCompliance）
  assert.ok(home.indexOf('assets/compliance.js') < home.indexOf('assets/pay.js'),
    '主站 pay.js 必须在 compliance.js 之后加载');
});

test('chat.js 遇到 402 弹付费窗，而不是把错误码甩给用户', () => {
  assert.ok(/resp\.status === 402/.test(chat), 'chat.js 未处理 402');
  assert.ok(/TJPay\.openPaywall/.test(chat), 'chat.js 未在 402 时打开付费窗');
  assert.ok(/TJPay\.refreshQuota/.test(chat), 'chat.js 未在 402 后刷新额度');
  assert.ok(/id="tj-quota"/.test(chat), 'chat 面板缺额度提示容器');
  assert.ok(/function refreshQuota\(/.test(chat), 'chat.js 缺 refreshQuota');
});

test('支付页不再展示假收款码 / 假收款地址（会被用户当真）', () => {
  assert.ok(!/bc1q[a-z0-9]{20,}/.test(payPreview), '支付页仍留着假 Bitcoin 地址');
  assert.ok(!/0x1234\.\.\.5678/.test(payPreview), '支付页仍留着假 ETH 地址');
  assert.ok(!/qr-mock/.test(payPreview), '支付页仍用假二维码占位');
  assert.ok(!/这是 UI 预览/.test(payPreview), '支付页仍是 UI 预览态');
});

test('支付页与回跳页都能到达，且主站有入口', () => {
  assert.ok(/href="pay-preview\.html"/.test(home), '主站页脚缺支付页入口');
  assert.ok(/href="pay-preview\.html"/.test(read('shenshou.html')), '签页页脚缺支付页入口');
  assert.ok(/TJPay\.createOrder/.test(payPreview), '支付页未调用真实下单');
  assert.ok(/TJPay\.orderStatus/.test(payPreview), '支付页未查询订单状态');
  const success = read('pay-success.html');
  assert.ok(/TJPay\.orderStatus/.test(success), '回跳页未轮询订单状态');
  assert.ok(/order_id/.test(success), '回跳页未读取 order_id');
});
