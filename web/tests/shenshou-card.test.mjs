/* 天机阁 · 签卡渲染器单元测试（纯逻辑，Canvas 绘制由浏览器验证） */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** 在 vm 沙箱里加载浏览器全局脚本 */
function loadBrowserScripts(files) {
  const ctx = { console };
  ctx.globalThis = ctx;
  ctx.window = ctx; // asset-library.js 靠 window.TJ_ASSET_MANIFEST 自动载入
  vm.createContext(ctx);
  for (const f of files) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  }
  return ctx;
}

const ctx = loadBrowserScripts([
  'assets/compliance.js',
  'assets/library/manifest.js',
  'assets/asset-library.js',
  'assets/shenshou-data.js',
  'assets/shenshou-card.js'
]);
const C = ctx.TJCard;
const S = ctx.TJShenshou;
const K = ctx.TJCompliance;

test('TJCard 已加载并暴露接口', () => {
  assert.ok(C, 'window.TJCard 未加载');
  for (const fn of ['render', 'dataURL', 'download', 'layout', 'pickFor', 'defaultLink', 'hash', 'artOf']) {
    assert.equal(typeof C[fn], 'function', '缺少接口 ' + fn);
  }
  assert.equal(typeof C.DEFAULT_LINK, 'string', '缺少 DEFAULT_LINK 常量');
});

test('hash 与 shenshou-data.js 的 hash 逐位一致', () => {
  for (const s of ['', 'a', '1990-08-15我的八字', '天机阁', 'x'.repeat(200)]) {
    assert.equal(C.hash(s), S.hash(s), 'hash 不一致: ' + JSON.stringify(s));
  }
});

/* 标准 FNV-1a 32 位黄金向量（独立常量，不从实现反读）。
   期望值由 Math.imul 实现独立算出并写死在这里：
   一旦实现退化成 float64 乘法（h * 16777619），乘积超过 2^53 后丢精度，
   这些向量会立刻失败 —— 原来"用 C.hash 自己算期望"的自证断言抓不到这种漂移。 */
const FNV1A_GOLDEN = [
  ['', 2166136261],
  ['a', 3826002220],
  ['foobar', 3214735720],
  ['1990-08-15我的八字', 3080099269],
  ['天机阁', 2754193793],
  ['x'.repeat(200), 3018110693],
];

test('hash 是标准 FNV-1a 32 位（黄金向量逐条比对）', () => {
  for (const [s, expected] of FNV1A_GOLDEN) {
    assert.equal(C.hash(s), expected,
      'hash 与标准 FNV-1a 不一致: ' + JSON.stringify(s.slice(0, 20)) +
      '（若实现用了 float64 乘法而非 Math.imul，会在此失败）');
  }
  // 实现层面：必须用 Math.imul 做 32 位乘法
  const src = fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8');
  assert.ok(/Math\.imul\(h, 16777619\)/.test(src), 'hash 未使用 Math.imul，float64 乘法会丢精度');
  assert.ok(!/h\s*=\s*\(h\s*\*\s*16777619\)/.test(src), 'hash 仍在用 float64 乘法');
});

test('版式坐标表关键字段齐全且不越界', () => {
  const L = C.layout();
  assert.equal(L.canvas.width, 1080);
  assert.equal(L.canvas.height, 1920);
  for (const k of ['title', 'subtitle', 'image', 'name', 'en', 'motto', 'badge',
    'verse', 'yi', 'stars', 'verdict', 'link', 'disc', 'foot']) {
    assert.ok(L[k], '版式缺少 ' + k);
  }
  // 所有文字基线必须在画布内，且严格递增（自上而下）
  const order = ['title', 'subtitle', 'name', 'en', 'motto', 'badge',
    'verse', 'yi', 'stars', 'verdict', 'link', 'disc', 'foot'];
  let prev = -1;
  for (const k of order) {
    assert.ok(L[k].y > prev, '版式 y 非递增于 ' + k);
    assert.ok(L[k].y < 1920, '版式越界于 ' + k);
    prev = L[k].y;
  }
  assert.ok(L.badge.x + L.badge.w <= 1080, '徽章横向越界');
  assert.ok(L.image.x + L.image.w <= 1080, '主图横向越界');
});

test('版式含 spec §5.3 的 13 个区，声明字号 19px，主图不压住卦名', () => {
  const L = C.layout();
  assert.equal(L.disc.size, 19, '签卡声明字号须为 19px（spec §5.3）');
  assert.equal(L.title.size, 38);
  assert.equal(L.subtitle.size, 24);
  assert.equal(L.name.size, 64);
  assert.equal(L.badge.w, 130);
  assert.equal(L.badge.h, 54);
  assert.equal(L.image.w, 480);
  assert.equal(L.image.h, 780);
  assert.ok(L.image.y + L.image.h < L.name.y, '主图底部压住卦名');
  assert.ok(L.foot.y + 40 <= 1920, '落款溢出画布');
});

/* spec §5.3 版式表逐行抄下来的独立常量（不从 layout() 反读）。
   区名 → [基准 y, 字号, 颜色]；顶区一行在 spec 里含 title/subtitle 两个子区，故共 14 个子区、13 行表。
   期望值来自 spec 表格本身，改实现不会自动改这张表 —— 坐标静默漂移会被立刻抓住。 */
const SPEC_LAYOUT = {
  title:    [140,  38, '#6bd0e8'],
  subtitle: [186,  24, 'rgba(127,147,166,.9)'],
  name:     [1115, 64, '#eaf6ff'],
  en:       [1163, 24, '#7f93a6'],
  motto:    [1208, 26, '#6bd0e8'],
  badge:    [1258, 28, '#6bd0e8'],
  verse:    [1372, 34, '#dfe8f0'],
  yi:       [1512, 26, '#9fb3c4'],
  stars:    [1592, 26, '#6bd0e8'],
  verdict:  [1692, 28, '#ffe9a8'],
  link:     [1772, 22, 'rgba(127,147,166,.85)'],
  disc:     [1834, 19, 'rgba(127,147,166,.6)'],
  foot:     [1880, 22, 'rgba(127,147,166,.75)'],
};

test('版式坐标/字号/颜色与 spec §5.3 逐项一致（独立常量表，防静默漂移）', () => {
  const L = C.layout();
  for (const [zone, [y, size, color]] of Object.entries(SPEC_LAYOUT)) {
    assert.equal(L[zone].y, y, zone + ' 的基准 y 与 spec §5.3 不符');
    assert.equal(L[zone].size, size, zone + ' 的字号与 spec §5.3 不符');
    assert.equal(L[zone].color, color, zone + ' 的颜色与 spec §5.3 不符');
  }
  // 主图与徽章的框位（spec 表：主图 x=300 宽480高780；签号 130×54 圆角 10）
  assert.equal(L.image.x, 300, '主图 x 与 spec §5.3 不符');
  assert.equal(L.image.w, 480, '主图宽与 spec §5.3 不符');
  assert.equal(L.image.h, 780, '主图高与 spec §5.3 不符');
  assert.equal(L.badge.w, 130, '签号徽章宽与 spec §5.3 不符');
  assert.equal(L.badge.h, 54, '签号徽章高与 spec §5.3 不符');
  assert.equal(L.badge.r, 10, '签号徽章圆角与 spec §5.3 不符');
  assert.equal(L.badge.textColor, '#08131f', '签号徽章字色与 spec §5.3 不符');
  // 签诗两句：y=1372，行距 62 → 第二句落在 1434（spec 表「签诗 1372 / 1434」）
  assert.equal(L.verse.gap, 62, '签诗行距与 spec §5.3 不符');
  assert.equal(L.verse.y + L.verse.gap, 1434, '签诗第二句基线与 spec §5.3 不符');
});

test('layout() 返回深拷贝，外部改写不污染基准版式', () => {
  const a = C.layout();
  a.name.y = 42;
  a.canvas.width = 1;
  const b = C.layout();
  assert.equal(b.name.y, 1115, '基准版式被外部改写污染');
  assert.equal(b.canvas.width, 1080, '基准画布尺寸被外部改写污染');
});

test('pickFor 同 seed 稳定复现', () => {
  const pool = Array.from({ length: 21 }, (_, i) => ({ id: 'x' + i }));
  const a = C.pickFor('1990-08-15我的八字', pool);
  const b = C.pickFor('1990-08-15我的八字', pool);
  assert.equal(a.id, b.id);
});

test('pickFor 不同 seed 产出分散结果（不是恒定映射）', () => {
  const pool = Array.from({ length: 21 }, (_, i) => ({ id: 'x' + i }));
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(C.pickFor('问题编号' + i, pool).id);
  assert.ok(seen.size >= 8, '映射过于集中，命中仅 ' + seen.size + ' 种');
});

test('pickFor 空池返回 null', () => {
  assert.equal(C.pickFor('任意', []), null);
});

test('pickFor 默认使用签库 21 只神兽，且按 spec §5.6 的 SHENSHOU 原序取模', () => {
  const sh = C.pickFor('tianji1990-08-15我想算八字');
  assert.ok(sh, '未取到神兽');
  assert.equal(typeof sh.card, 'string');
  assert.ok(S.byId(sh.id), '取到不存在的神兽 ' + sh.id);
  // spec §5.6：sh = SHENSHOU[hash(seed) % 21]，用原序而非 codex() 的品级排序。
  // 期望值写成独立常量（标准 FNV-1a 的 hash = 2210646886，% 21 = 7），
  // 不用 C.hash 自己算 —— 否则算法漂移时测试会跟着一起绿。
  assert.equal(sh.id, 'jiaoren', '映射与 spec §5.6 的黄金结果不符（SHENSHOU 原序第 7 只）');
  assert.equal(sh.id, S.SHENSHOU[7].id, '映射未走 spec §5.6 的 SHENSHOU 原序');
});

test('defaultLink 为 https 绝对地址且与 DEFAULT_LINK 一致', () => {
  const l = C.defaultLink();
  assert.match(l, /^https:\/\//);
  assert.equal(l, C.DEFAULT_LINK);
});

test('artOf 优先取 bgCard，缺 bgCard 时回退 card', () => {
  const sh = S.byId('qilin');
  const fallback = C.artOf(sh);
  assert.ok(fallback, 'artOf 未取到签库素材');
  assert.equal(fallback, ctx.TJAssets.get(sh.card).file, '无 bgCard 时未回退到 card');

  const bgId = 'card_codex_qinglong';
  const withBg = Object.assign({}, sh, { bgCard: bgId });
  assert.equal(C.artOf(withBg), ctx.TJAssets.get(bgId).file, '未优先取 bgCard');

  // bgCard 指向不存在的素材时应降级到 card，而不是抛错
  const badBg = Object.assign({}, sh, { bgCard: '__nope__' });
  assert.equal(C.artOf(badBg), fallback, 'bgCard 素材缺失时未降级');
});

test('签卡声明短版与 compliance.js 的 D1_SHORT 逐字一致（防兜底文案陈旧）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8');
  assert.ok(src.includes(K.D1_SHORT),
    'shenshou-card.js 的兜底声明文案与 compliance.js 的 D1_SHORT 不一致');
  assert.ok(C.D1_SHORT === K.D1_SHORT, 'TJCard.D1_SHORT 与 compliance.js 不一致');
});

test('全部 21 只神兽都有 card 素材且素材在清单内', () => {
  assert.equal(S.SHENSHOU.length, 21);
  for (const sh of S.SHENSHOU) {
    assert.equal(typeof sh.card, 'string', sh.id + ' 缺 card 字段');
    const a = ctx.TJAssets.get(sh.card);
    assert.ok(a && a.file, sh.id + ' 的 card 素材不在清单内：' + sh.card);
  }
});

test('主图按 contain 适配：21 张素材原比例全部保住，且不越出版式区', () => {
  const box = C.layout().image;
  let stretched = 0, overflow = 0;
  for (const sh of S.SHENSHOU) {
    const a = ctx.TJAssets.get(sh.card);
    const r = C.containRect(a.width, a.height, box);
    const srcAr = a.width / a.height;
    const outAr = r.w / r.h;
    if (Math.abs(outAr - srcAr) / srcAr > 0.001) stretched++;
    if (r.x < box.x - 0.5 || r.y < box.y - 0.5
      || r.x + r.w > box.x + box.w + 0.5 || r.y + r.h > box.y + box.h + 0.5) overflow++;
  }
  assert.equal(stretched, 0, stretched + ' 张素材被拉伸变形（应为 contain 适配）');
  assert.equal(overflow, 0, overflow + ' 张素材越出版式区');
});

test('containRect 退化输入不崩（尺寸为 0 时回退到整盒）', () => {
  const box = C.layout().image;
  const r = C.containRect(0, 0, box);
  assert.equal(r.w, box.w);
  assert.equal(r.h, box.h);
  const r2 = C.containRect(null, undefined, box);
  assert.equal(r2.w, box.w);
});

test('渲染路径确实走 containRect（不再硬拉伸）', () => {
  const src = fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8');
  assert.ok(/containRect\(img\.naturalWidth/.test(src), 'render 未用 naturalWidth 做 contain 适配');
  assert.ok(!/drawImage\(img, L\.image\.x, L\.image\.y, L\.image\.w, L\.image\.h\)/.test(src),
    'render 仍在把主图硬拉伸到版式盒');
});

test('下载文件名规则固定（天机阁神兽签-<id>.png）', () => {  assert.equal(typeof C.filename, 'function', '缺少 filename 接口');
  assert.equal(C.filename({ id: 'yingzhao' }), '天机阁神兽签-yingzhao.png');
  assert.equal(C.filename(null), '天机阁神兽签-beast.png');
  assert.equal(C.filename({}), '天机阁神兽签-beast.png');
  // download() 必须复用同一个 filename，避免两处口径漂移
  const src = fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8');
  assert.ok(/a\.download = filename\(sh\)/.test(src), 'download() 未复用 filename()');
});

test('签页与主站均已接入 TJCard（防止退回自绘）', () => {
  const page = fs.readFileSync(path.join(ROOT, 'shenshou.html'), 'utf8');
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

  // 签页：引入渲染器、canvas 已是 1080×1920、绘制与下载都走 TJCard
  assert.ok(/<script src="assets\/shenshou-card\.js(\?v=\d+)?"><\/script>/.test(page), '签页未引入 shenshou-card.js');
  assert.ok(/<script src="assets\/compliance\.js(\?v=\d+)?"><\/script>/.test(page), '签页未引入 compliance.js');
  assert.ok(/<canvas id="cardCanvas" width="1080" height="1920">/.test(page), '签页 canvas 尺寸未改为 1080×1920');
  assert.ok(/TJCard\.render\(/.test(page), '签页未调用 TJCard.render');
  assert.ok(/TJCard\.download\(/.test(page), '签页下载未走 TJCard.download');
  assert.ok(/TJCard\.artOf\(/.test(page), '签页 artOf 未委托 TJCard.artOf');
  assert.ok(!/function hexA\(/.test(page), '签页仍留着已迁走的 hexA');
  assert.ok(!/ctx\.createRadialGradient/.test(page), '签页仍自绘卡片背景');

  // 主站：引入签库与渲染器（chat 面板要用）
  assert.ok(/<script src="assets\/shenshou-data\.js(\?v=\d+)?" defer><\/script>/.test(home), '主站未引入 shenshou-data.js');
  assert.ok(/<script src="assets\/shenshou-card\.js(\?v=\d+)?" defer><\/script>/.test(home), '主站未引入 shenshou-card.js');
});

test('新引入的静态资源都带版本号（防部署后用户拿到旧缓存）', () => {
  const page = fs.readFileSync(path.join(ROOT, 'shenshou.html'), 'utf8');
  const home = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const [name, src] of [['shenshou.html', page], ['index.html', home]]) {
    for (const f of ['shenshou-card.js', 'shenshou-data.js', 'compliance.js']) {
      const re = new RegExp('assets\\/' + f.replace('.', '\\.') + '\\?v=\\d+');
      assert.ok(re.test(src), name + ' 的 ' + f + ' 引用缺少版本号 ?v=N');
    }
  }
  assert.ok(/assets\/chat-card\.css\?v=\d+/.test(home), 'index.html 的 chat-card.css 引用缺少版本号');
});
