/* 天机阁 · 许愿池接线测试
 *
 * 背景：许愿池此前有两套实现 ——
 *   · index.html 走 chat.js 里的旧版：点一下只播硬币动画、本地自增计数，
 *     愿望墙与排行榜是**写死的示例数据**。看着像在收费，实际一分钱没收；
 *   · pay-preview.html 自己内联了一份新版：真的调后端，但与主页各写各的。
 * 后端 /api/wish/cast 等 5 个接口一直就绪，是前端没接。
 *
 * 本测试锁住：接的是真后端、演示模式不发请求也不编数据、
 * 两个页面不再有硬编码示例、前后端接口路径对得上。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BOT = [path.resolve(ROOT, '..', 'tianji-bot'), path.resolve(ROOT, '..')]
  .find((p) => fs.existsSync(p)) || path.resolve(ROOT, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const wishJs = read('assets/wish.js');
const indexHtml = read('index.html');
const previewHtml = read('pay-preview.html');
const chatJs = read('assets/chat.js');
const payJs = read('assets/pay.js');

/* ---- DOM 桩：够 wish.js 跑起来 ---- */
function mkEl(id) {
  return {
    id, value: '', innerHTML: '', textContent: '', style: {}, dataset: {},
    classList: { add() {}, remove() {}, contains() { return false; } },
    appendChild() {}, removeChild() {}, remove() {}, focus() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, closest: () => null,
  };
}

function loadWish(apiBase) {
  const els = {};
  const calls = [];
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, URL,
    TIANJI_API_BASE: apiBase,
    fetch(u, opts) {
      calls.push({ url: u, opts });
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ wishes: [], leaderboard: [], wish_count: 0, total_yuan: 0 }),
      });
    },
    document: {
      getElementById(id) { return els[id] || (els[id] = mkEl(id)); },
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: () => mkEl(''),
      addEventListener() {},
      body: { appendChild() {} },
    },
  };
  ctx.globalThis = ctx; ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/config.js'), 'utf8'), ctx);
  vm.runInContext(wishJs, ctx, { filename: 'assets/wish.js' });
  return { ctx, calls, els };
}

/* ============================================================
 * 接的是真后端
 * ============================================================ */
test('wish.js 暴露许愿池所需的全部接口', () => {
  const { ctx } = loadWish('');
  assert.ok(ctx.TJWish, 'window.TJWish 未暴露');
  for (const fn of ['castCoin', 'loadWishPool', 'renderWall', 'renderLeaderboard',
    'resonate', 'wishHint', 'isDemo']) {
    assert.equal(typeof ctx.TJWish[fn], 'function', '缺少接口 ' + fn);
  }
  // 两个页面的 inline onclick 用的是全局名
  for (const fn of ['castCoin', 'selectWishAmt', 'selectCustomWishAmt', 'selectWishTag']) {
    assert.equal(typeof ctx[fn], 'function', '缺少全局函数 ' + fn);
  }
});

test('wish.js 调用的接口在后端 server.py 里真实存在（跨仓库对拍）', () => {
  const server = fs.readFileSync(path.join(BOT, 'server.py'), 'utf8');
  // 后端路由（FastAPI 装饰器里的路径）
  const routes = [...server.matchAll(/@app\.(?:get|post)\("([^"]+)"/g)].map((m) => m[1]);
  // 前端 URL 一律写全 /api/xxx：
  //   · 查询串（?limit=12）不是路由的一部分，对拍前要剥掉
  //   · 共鸣是动态拼的：url('/api/wish/' + encodeURIComponent(id) + '/resonance')
  const front = [...wishJs.matchAll(
    /url\('(\/api\/[^']*)'(\s*\+\s*encodeURIComponent\([^)]*\)\s*\+\s*'\/resonance')?/g
  )].map((m) => (m[2] ? '/api/wish/{wish_id}/resonance' : m[1].split('?')[0]));
  assert.ok(front.length >= 4, 'wish.js 里没找到足够的 API 调用：' + JSON.stringify(front));

  for (const p of front) {
    assert.ok(routes.includes(p), `后端没有路由 ${p}（前端却在调它）`);
  }
  // 共鸣地址要跟后端的路径参数模板对得上
  assert.ok(routes.includes('/api/wish/{wish_id}/resonance'),
    '后端没有 /api/wish/{wish_id}/resonance 路由');
  assert.match(wishJs, /url\('\/api\/wish\/'\s*\+\s*encodeURIComponent\([^)]*\)\s*\+\s*'\/resonance'\)/,
    'wish.js 没有按 /api/wish/{id}/resonance 拼共鸣地址');
});

test('wish.js 调的是许愿专用的 5 个接口，不是普通商品下单', () => {
  for (const p of ['/api/wish/cast', '/api/wishes', '/api/wishes/leaderboard',
    '/api/wishes/pool-stats']) {
    assert.ok(wishJs.includes(p), 'wish.js 缺少接口 ' + p);
  }
  assert.ok(!wishJs.includes('/api/pay/create'),
    'wish.js 不该走普通商品下单接口 —— 许愿有专属接口（含愿望落库）');
});

/* ============================================================
 * 演示模式：既不发请求，也不编数据
 * ============================================================ */
test('演示模式下一个网络请求都不发', () => {
  const { calls } = loadWish('');
  assert.equal(calls.length, 0, '演示模式发起了请求：' + JSON.stringify(calls.map((c) => c.url)));
});

test('演示模式投币不发请求，也不改任何统计数字', () => {
  const { ctx, calls, els } = loadWish('');
  els.wishText = mkEl('wishText');
  els.wishText.value = '愿家人身体康健';
  ctx.TJWish.castCoin({ target: mkEl('btn') });
  assert.equal(calls.length, 0, '演示模式投币竟然发了请求');
  // 统计数字必须是占位符，不能被本地自增
  assert.equal(els.wishPoolCount && els.wishPoolCount.textContent, '—',
    '演示模式下心愿数应显示 —，不能是编出来的数字');
  assert.equal(els.wishPoolTotal && els.wishPoolTotal.textContent, '—',
    '演示模式下累计金额应显示 —');
});

test('演示模式不显示示例愿望（演示模式绝不展示假数据）', () => {
  const { els } = loadWish('');
  const grid = els.wishGrid.innerHTML;
  assert.ok(/演\s*示\s*模\s*式/.test(grid), '演示模式的愿望墙应明确说明未载入');
  assert.ok(!/wish-card-text/.test(grid), '演示模式却渲染出了愿望卡片 —— 那是假数据');
  assert.ok(!/愿\s*家\s*人\s*身\s*体\s*康\s*健/.test(els.wishGrid.innerHTML + grid),
    '愿望墙里出现了写死的示例心愿');
});

/* ============================================================
 * 正式模式：走真实后端
 * ============================================================ */
test('正式模式投币会调 /api/wish/cast，并带上档位/类别/心愿', async () => {
  const { ctx, calls, els } = loadWish('/api');
  els.wishText = mkEl('wishText');
  els.wishText.value = '愿家人身体康健';
  ctx.TJWish.castCoin({ target: mkEl('btn') });
  await new Promise((r) => setTimeout(r, 30));

  const cast = calls.find((c) => c.url === '/api/wish/cast');
  assert.ok(cast, '投币没有调用 /api/wish/cast，实际调用：' + JSON.stringify(calls.map((c) => c.url)));
  const body = JSON.parse(cast.opts.body);
  assert.equal(body.product_key, 'wish_6', '默认档位应为 wish_6');
  assert.equal(body.category, '综合');
  assert.equal(body.text, '愿家人身体康健');
  assert.equal(cast.opts.method, 'POST');
  assert.equal(cast.opts.credentials, 'include', '必须带 cookie（后端靠它识别用户）');
});

test('自定义金额被拒绝（后端只有 4 档 wish 商品）', async () => {
  const { ctx, calls, els } = loadWish('/api');
  els.wishText = mkEl('wishText');
  els.wishText.value = '愿事事顺遂';
  ctx.TJWish.State.amount = 50; // 不在四档里
  ctx.TJWish.castCoin({ target: mkEl('btn') });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls.filter((c) => c.url === '/api/wish/cast').length, 0,
    '自定义金额竟然发起了下单 —— 后端没有这个商品，必然失败');
  assert.match(els.wishHint.textContent, /6\s*\/\s*¥?\s*18\s*\/\s*¥?\s*66\s*\/\s*¥?\s*128/,
    '应提示只有四档金额');
});

test('正式模式会拉池统计 / 愿望墙 / 愿望榜', async () => {
  const { calls } = loadWish('/api');
  await new Promise((r) => setTimeout(r, 30));
  const urls = calls.map((c) => c.url);
  assert.ok(urls.includes('/api/wishes/pool-stats'), '没拉池统计');
  assert.ok(urls.some((u) => u.startsWith('/api/wishes?')), '没拉愿望墙');
  assert.ok(urls.some((u) => u.startsWith('/api/wishes/leaderboard')), '没拉愿望榜');
});

test('愿望墙按后端返回渲染（不掺任何本地假数据）', () => {
  const { ctx, els } = loadWish('/api');
  ctx.TJWish.renderWall([
    { id: 7, category: '事业', category_emoji: '💼', amount_cents: 6600,
      text: '愿项目顺利签约', resonance: 12, time_str: '3 分钟前', dazhang_reply: '业精于勤' },
  ]);
  const html = els.wishGrid.innerHTML;
  assert.match(html, /愿项目顺利签约/);
  assert.match(html, /3 分钟前/);
  assert.match(html, /业精于勤/);
  assert.match(html, /data-wish-id="7"/, '共鸣需要带 wish id');
  assert.equal((html.match(/wish-card-w"/g) || []).length, 1, '渲染了多余的卡片');
});

/* ============================================================
 * 页面结构：两页共用一份实现，且没有硬编码示例
 * ============================================================ */
test('两个页面都引入 wish.js，且没有各自的许愿池实现', () => {
  for (const [name, html] of [['index.html', indexHtml], ['pay-preview.html', previewHtml]]) {
    assert.match(html, /assets\/wish\.js\?v=\d+/, name + ' 没引入 wish.js');
  }
  // chat.js 不再自带许愿池实现
  assert.ok(!chatJs.includes('window.castCoin'), 'chat.js 还在定义 castCoin —— 与 wish.js 重复');
  assert.ok(!chatJs.includes('WishState'), 'chat.js 还留着旧的 WishState');
  assert.ok(!previewHtml.includes('function castCoin'), 'pay-preview.html 还在内联一份 castCoin');
  assert.ok(!previewHtml.includes('WISH_TIERS'), 'pay-preview.html 还在内联一份 WISH_TIERS');
});

test('index.html 与 pay-preview.html 不再硬编码示例愿望与榜单', () => {
  for (const [name, html] of [['index.html', indexHtml], ['pay-preview.html', previewHtml]]) {
    assert.ok(!/class="wish-card-w"/.test(html), name + ' 里还有写死的愿望卡片');
    assert.ok(!/class="lb-item"/.test(html), name + ' 里还有写死的榜单条目');
  }
  // 容器必须留好，否则 wish.js 没地方渲染
  assert.match(indexHtml, /id="wishGrid"/);
  assert.match(indexHtml, /id="lbList"/);
});

test('许愿流程复用付费窗（pay.js 暴露 payPrepared）', () => {
  assert.match(payJs, /function payPrepared\s*\(/, 'pay.js 缺少 payPrepared');
  const { ctx } = loadWish('');
  // 付费窗在 pay.js 里，这里只断言 wish.js 用到了它
  assert.ok(wishJs.includes('payPrepared'), 'wish.js 没有复用付费窗');
  assert.ok(ctx.TJWish);
});

test('wish.js 的资源引用带版本号（防部署后拿到旧缓存）', () => {
  assert.match(indexHtml, /assets\/wish\.js\?v=\d+/);
  assert.match(previewHtml, /assets\/wish\.js\?v=\d+/);
});
