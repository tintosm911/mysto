/* 天机阁 · API 基址拼 URL 门禁
 *
 * 起因（真实隐患，不是假设）：
 *   早期 url(p) = apiBase() + p，而 p 本身已经写全了 '/api/xxx'。
 *   演示模式（基址为空）恰好拼对 → 开发期一切正常、测试全绿；
 *   一旦部署时注入 TIANJI_API_BASE = '/api'，全站接口（聊天 / 支付 / 许愿池）
 *   全部变成 '/api/api/xxx' → nginx 照转 → 后端 404，而前端不报错。
 *   也就是说：上线当天才会炸。
 *
 * 这里锁三件事：
 *   1. config.js 的 url() 对四种基址都拼对，且任何一种都不出现 /api/api/
 *   2. 正式基址下，pay.js / wish.js 真正发出的每个请求 URL 都恰好是 /api/xxx
 *   3. 全站没有任何脚本自己拼 base + '/api'（唯一真相源是 config.js）
 *
 * 门禁纪律（沿用本项目既有要求）：
 *   · 检测器必须自检 —— 第 3 条的扫描器要喂一段「故意违规」的样本，
 *     抓不到就说明扫描器是摆设，那种全绿是假的。
 *   · 注释里的字符串不算数 —— 注释必须先剥掉再扫，
 *     否则门禁会被注释里的同名串骗过（本项目已在此栽过两次）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* ============================================================
 * 工具：剥注释（保留行号）
 * ============================================================ */

/** 剥掉 JS 注释，保留换行以便报行号。
 *  注意：这是按字符扫的状态机，不是正则 —— 正则分不清字符串里的 // 和注释。 */
function stripComments(src) {
  let out = '';
  let i = 0;
  let state = 'code'; // code | line | block | sq | dq | tpl
  const n = src.length;
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; i += 2; continue; }
      if (c === "'") { state = 'sq'; out += c; i++; continue; }
      if (c === '"') { state = 'dq'; out += c; i++; continue; }
      if (c === '`') { state = 'tpl'; out += c; i++; continue; }
      out += c; i++; continue;
    }
    if (state === 'line') {
      if (c === '\n') { state = 'code'; out += c; }
      i++; continue;
    }
    if (state === 'block') {
      if (c === '*' && d === '/') { state = 'code'; i += 2; continue; }
      if (c === '\n') out += c;   // 保留换行，行号才对得上
      i++; continue;
    }
    // 字符串字面量：原样保留，转义符吃掉下一个字符
    const quote = state === 'sq' ? "'" : state === 'dq' ? '"' : '`';
    out += c;
    if (c === '\\') { out += d; i += 2; continue; }
    if (c === quote) state = 'code';
    i++;
  }
  return out;
}

/* ============================================================
 * 工具：裸拼接检测器
 * ============================================================ */

/** 违规形态一：变量 / 调用结果 直接拼 '/api...'
 *  违规形态二：模板字符串插值后接 /api
 *  合法写法是把完整路径交给 url() / apiUrl() / TIANJI_API.url()。 */
const RAW_CONCAT = [
  /\+\s*['"`]\/api/,
  /\$\{[^}]*\}\s*\/api/,
];

function scanRawConcat(src) {
  const hits = [];
  stripComments(src).split('\n').forEach((line, i) => {
    if (RAW_CONCAT.some((re) => re.test(line))) hits.push({ n: i + 1, line: line.trim() });
  });
  return hits;
}

/** 扫 assets/ 下所有 .js，以及各 HTML 页面里的内联脚本 */
function scanAllFrontend() {
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.js')) files.push(p);
    }
  };
  walk(path.join(ROOT, 'assets'));

  const hits = [];
  for (const f of files) {
    for (const h of scanRawConcat(fs.readFileSync(f, 'utf8'))) {
      hits.push(path.relative(ROOT, f).replace(/\\/g, '/') + ':' + h.n + '  ' + h.line);
    }
  }
  for (const page of fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'))) {
    const html = read(page);
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const m of inline) {
      for (const h of scanRawConcat(m[1])) {
        hits.push(page + '#内联:' + h.n + '  ' + h.line);
      }
    }
  }
  return hits;
}

/* ============================================================
 * 工具：浏览器脚本沙箱（记录所有 fetch 的 URL）
 * ============================================================ */
function mkEl(id) {
  return {
    id, value: '', innerHTML: '', textContent: '', style: {}, dataset: {},
    hidden: false, disabled: false,
    classList: { add() {}, remove() {}, contains() { return false; } },
    parentNode: { removeChild() {} },
    appendChild() {}, removeChild() {}, remove() {}, focus() {},
    setAttribute() {}, getAttribute: () => null, addEventListener() {},
    closest: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    querySelector: () => null, querySelectorAll: () => [],
  };
}

function loadScripts(files, base) {
  const calls = [];
  const els = {};
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, Promise, URL, AbortController,
    fetch(u, opts) {
      calls.push({ url: String(u), opts });
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({}) });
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
  ctx.globalThis = ctx;
  ctx.window = ctx;
  if (base !== undefined) ctx.TIANJI_API_BASE = base;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(read(f), ctx, { filename: f });
  return { ctx, calls, els };
}

function loadConfig(base) {
  const c = { console };
  c.globalThis = c;
  c.window = c;
  if (base !== undefined) c.TIANJI_API_BASE = base;
  vm.createContext(c);
  vm.runInContext(read('assets/config.js'), c, { filename: 'assets/config.js' });
  return c;
}

/* ============================================================
 * 1. config.js 的 url() 是唯一真相源
 * ============================================================ */
test('config.js 的 url() 对四种基址都拼对，且绝不出现 /api/api/', () => {
  const cases = [
    ['', '/api/chat'],
    ['/api', '/api/chat'],
    ['https://x.com', 'https://x.com/api/chat'],
    ['https://x.com/api', 'https://x.com/api/chat'],
    ['/api/', '/api/chat'],                       // 基址末尾多一个斜杠
    ['https://x.com/api/', 'https://x.com/api/chat'],
  ];
  for (const [base, want] of cases) {
    const got = loadConfig(base).TIANJI_API.url('/api/chat');
    assert.strictEqual(got, want, `基址 ${JSON.stringify(base)} 拼成了 ${got}`);
    assert.ok(!got.includes('/api/api/'), `基址 ${JSON.stringify(base)} 拼出了 /api/api/`);
  }
  // 路径不以 /api 开头时照常追加，不做去重
  assert.strictEqual(loadConfig('/api').TIANJI_API.url('/health'), '/api/health');
  assert.strictEqual(loadConfig('https://x.com').TIANJI_API.url('/health'), 'https://x.com/health');
  // 路径恰好是 '/api'（无尾斜杠）也不该被拼成 /api/api
  assert.strictEqual(loadConfig('/api').TIANJI_API.url('/api'), '/api');
});

test('演示模式（基址为空）下 url() 原样返回路径，不偷偷加任何前缀', () => {
  const c = loadConfig('');
  assert.strictEqual(c.TIANJI_API.demo(), true);
  assert.strictEqual(c.TIANJI_API.url('/api/wish/cast'), '/api/wish/cast');
});

/* ============================================================
 * 2. 正式基址下真正发出的请求
 * ============================================================ */
test('正式基址 /api 下，pay.js 与 wish.js 发出的每个请求都恰好是 /api/xxx', async () => {
  const pay = loadScripts(['assets/config.js', 'assets/pay.js'], '/api');
  await pay.ctx.TJPay.access();
  await pay.ctx.TJPay.products();
  await pay.ctx.TJPay.createOrder('single');
  await pay.ctx.TJPay.orderStatus('ord_1');

  const wish = loadScripts(['assets/config.js', 'assets/wish.js'], '/api');
  wish.els.wishText = mkEl('wishText');
  wish.els.wishText.value = '愿家人身体康健';
  wish.ctx.TJWish.castCoin({ target: mkEl('btn') });
  await new Promise((r) => setTimeout(r, 30));

  const all = [...pay.calls, ...wish.calls];
  // 检测器自检：一条请求都没抓到 = 这个用例形同虚设
  assert.ok(pay.calls.length >= 4, 'pay.js 只发出 ' + pay.calls.length + ' 个请求，用例可能失效');
  assert.ok(wish.calls.length >= 4, 'wish.js 只发出 ' + wish.calls.length + ' 个请求，用例可能失效');

  for (const { url } of all) {
    assert.ok(url.startsWith('/api/'), '请求 URL 不是 /api/ 开头：' + url);
    assert.ok(!url.includes('/api/api/'), '拼出了 /api/api/：' + url);
  }
  // 关键接口真的在里面（防止「全绿但其实什么都没测」）
  const urls = all.map((c) => c.url);
  for (const p of ['/api/access', '/api/products', '/api/pay/create', '/api/orders',
    '/api/wish/cast', '/api/wishes/pool-stats']) {
    assert.ok(urls.includes(p), '没抓到对 ' + p + ' 的请求');
  }
});

test('chat.js 的 4 个接口全部走 apiUrl，不再自己拼基址', () => {
  const chat = read('assets/chat.js');
  for (const ep of ['/api/tts', '/api/voices', '/api/health', '/api/chat']) {
    assert.ok(chat.includes(`apiUrl('${ep}')`), 'chat.js 没有用 apiUrl 调 ' + ep);
  }
});

/* ============================================================
 * 3. 全站禁止裸拼接
 * ============================================================ */
test('前端没有任何脚本自己拼 base + /api（唯一真相源是 config.js）', () => {
  const hits = scanAllFrontend();
  assert.equal(hits.length, 0,
    '发现裸拼接（会拼出 /api/api/xxx）：\n  ' + hits.join('\n  '));
});

test('检测器自检：故意违规的样本必须被抓到，注释里的不算', () => {
  const sample = [
    "const CHAT_API_BASE = window.TIANJI_API_BASE || '';",
    "fetch(CHAT_API_BASE + '/api/chat');            // 真违规，必须被抓",
    "fetch(apiBase() + '/api/orders');              // 真违规，必须被抓",
    "const u = `${CHAT_API_BASE}/api/health`;       // 真违规，必须被抓",
    "// fetch(CHAT_API_BASE + '/api/tts');          // 注释，不算",
    "/* fetch(CHAT_API_BASE + '/api/voices'); */    // 块注释，不算",
    "const ok = url('/api/access');                 // 合法写法，不算",
  ].join('\n');

  const hits = scanRawConcat(sample);
  assert.equal(hits.length, 3,
    '检测器应当恰好抓到 3 处真违规（注释不计），实际：' + JSON.stringify(hits));
  // 反向再确认一次：合法写法不能被误报
  assert.equal(scanRawConcat("const ok = url('/api/access');").length, 0,
    '合法写法被误报成违规');
});

/* ============================================================
 * 负向验证：门禁必须真的会红
 * ============================================================ */
test('负向验证：把去重逻辑拿掉（还原成修复前的写法），门禁判据必须不通过', () => {
  const good = read('assets/config.js');
  // 还原成修复前的样子：url = base + path，路径里已经写了 /api
  const buggy = good.replace(
    /url: function \(path\) \{[\s\S]*?\n    \}\n/,
    'url: function (path) { return window.TIANJI_API_BASE + path; }\n'
  );
  assert.notEqual(buggy, good, '没找到 url() 实现 —— 负向验证无从谈起，这个门禁就是摆设');

  const c = { console };
  c.globalThis = c;
  c.window = c;
  c.TIANJI_API_BASE = '/api';
  vm.createContext(c);
  vm.runInContext(buggy, c, { filename: 'buggy-config.js' });

  const got = c.TIANJI_API.url('/api/chat');
  // 1) 负向样本确实复现了 bug
  assert.strictEqual(got, '/api/api/chat', '负向样本没复现出 bug —— 对照失效');
  // 2) 门禁的两条判据，这个样本一条都不满足（= 去掉守卫门禁必红）
  assert.notStrictEqual(got, '/api/chat', '负向样本竟然满足了「必须是 /api/chat」');
  assert.ok(got.includes('/api/api/'), '负向样本没有触发「不得含 /api/api/」判据');
});

/* ============================================================
 * 4. 加载顺序与反代配置
 * ============================================================ */
test('每个用到 pay/wish/chat 的页面都先加载 config.js', () => {
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html'));
  let checked = 0;
  for (const page of pages) {
    const order = [...read(page).matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    const at = (name) => order.findIndex((s) => s.includes(name));
    const deps = ['assets/pay.js', 'assets/wish.js', 'assets/chat.js'].filter((d) => at(d) >= 0);
    if (!deps.length) continue;          // 这页不发请求，跳过
    checked++;
    const cfg = at('assets/config.js');
    assert.ok(cfg >= 0, page + ' 用了 ' + deps.join('/') + ' 却没加载 config.js');
    for (const dep of deps) {
      assert.ok(cfg < at(dep), `${page} 里 ${dep} 排在 config.js 前面 —— 读不到 TIANJI_API`);
    }
  }
  assert.ok(checked >= 3, '只有 ' + checked + ' 个页面被检查到，扫描面可能不对');
});

test('nginx 把 /api/ 原样转给后端（proxy_pass 不能带尾斜杠）', () => {
  const conf = fs.readFileSync(path.join(REPO, 'deploy', 'nginx.conf'), 'utf8');
  const m = conf.match(/location\s+\/api\/\s*\{[\s\S]*?proxy_pass\s+([^;]+);/);
  assert.ok(m, 'nginx.conf 里没找到 /api/ 反代段');
  assert.ok(!/\/\s*$/.test(m[1].trim()),
    'proxy_pass 带了尾斜杠（' + m[1].trim() + '）—— nginx 会剥掉 /api 前缀，后端收到 /chat 必然 404');
});

test('改动过的脚本在所有页面里的版本号一致（静态站无缓存控制）', () => {
  // 扫全部页面，不是只看「已知的那三个」—— 漏改一个页面就是一次线上旧缓存事故
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).map((f) => [f, read(f)]);
  assert.ok(pages.length >= 5, '只找到 ' + pages.length + ' 个页面，扫描面可能不对');
  const ver = (src, name) => {
    const m = src.match(new RegExp('assets/' + name.replace('.', '\\.') + '\\?v=(\\d+)'));
    return m ? m[1] : null;
  };
  for (const name of ['config.js', 'pay.js', 'wish.js', 'chat.js', 'styles.css']) {
    const seen = new Set();
    for (const [, src] of pages) {
      const v = ver(src, name);
      if (v !== null) seen.add(v);
    }
    assert.ok(seen.size <= 1, name + ' 在不同页面里引用了不同版本：' + [...seen].join(' / '));
  }
  // 本轮改过的三个脚本，引用处不得回落到改动前的版本
  for (const [f, src] of pages) {
    const c = ver(src, 'config.js');
    if (c !== null) assert.ok(Number(c) >= 2, f + ' 还在引用改动前的 config.js（v' + c + '）');
    const p = ver(src, 'pay.js');
    if (p !== null) assert.ok(Number(p) >= 4, f + ' 还在引用改动前的 pay.js（v' + p + '）');
    const ch = ver(src, 'chat.js');
    if (ch !== null) assert.ok(Number(ch) >= 10, f + ' 还在引用改动前的 chat.js（v' + ch + '）');
  }
});
