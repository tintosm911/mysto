/* 素材库 × 神兽签库 一致性校验（0 依赖） */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(process.argv[2] || '.');
const sandbox = { globalThis: null, console };
sandbox.globalThis = sandbox;
sandbox.window = sandbox;   // asset-library.js 靠 window.TJ_ASSET_MANIFEST 自动载入
vm.createContext(sandbox);

function load(rel) {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInContext(code, sandbox, { filename: rel });
}

load('assets/library/manifest.js');
load('assets/shenshou-data.js');

const M = sandbox.TJ_ASSET_MANIFEST;
const S = sandbox.TJShenshou;

let fail = 0;
const bad = (msg) => { fail++; console.log('  ✗ ' + msg); };
const ok = (msg) => console.log('  ✓ ' + msg);

/* ---- 1. 清单基本结构 ---- */
console.log('\n[1] 清单结构');
const assets = M.assets || [];
const chars = M.characters || [];
ok(`素材 ${assets.length} 条 / 角色 ${chars.length} 位（updated ${M.updated}）`);

const charIds = new Set(chars.map(c => c.id));
const assetIds = new Set(assets.map(a => a.id));
if (assetIds.size !== assets.length) bad('素材 id 有重复');
if (charIds.size !== chars.length) bad('角色 id 有重复');

/* ---- 2. 素材文件存在性 ---- */
console.log('\n[2] 素材文件落盘');
let missFile = 0, missAv = 0;
for (const a of assets) {
  if (!fs.existsSync(path.join(ROOT, a.file))) { bad(`文件缺失 ${a.id} -> ${a.file}`); missFile++; }
  if (a.avatar_file && !fs.existsSync(path.join(ROOT, a.avatar_file))) { bad(`头像缺失 ${a.id} -> ${a.avatar_file}`); missAv++; }
}
if (!missFile && !missAv) ok(`${assets.length} 条素材主文件 + 头像全部落盘`);

/* ---- 3. 素材 → 角色归属 ---- */
console.log('\n[3] 素材归属角色');
const orphan = assets.filter(a => a.character && !charIds.has(a.character));
if (orphan.length) orphan.forEach(a => bad(`素材 ${a.id} 指向未登记角色 "${a.character}"`));
else ok('所有带 character 的素材都能在角色表中找到');

/* ---- 4. 角色人格表完整性 ---- */
console.log('\n[4] 角色人格表');
const badChar = chars.filter(c => !c.name || !c.nameEn || !c.color || !c.persona);
if (badChar.length) badChar.forEach(c => bad(`角色 ${c.id} 缺字段（name/nameEn/color/persona）`));
else ok(`${chars.length} 位角色字段齐全`);
const fallbackNames = chars.filter(c => c.name === c.id);
if (fallbackNames.length) fallbackNames.forEach(c => bad(`角色 ${c.id} 名称退化成了 id`));
else ok('无退化成 id 的角色名');

/* ---- 5. 签库 → 素材卡 ---- */
console.log('\n[5] 神兽签库 → 素材卡');
const all = S.codex();
ok(`签库 ${all.length} 只`);
for (const sh of all) {
  if (!sh.card) { bad(`${sh.id} 没有绑定 card`); continue; }
  if (!assetIds.has(sh.card)) { bad(`${sh.id} 的 card "${sh.card}" 不在素材清单中`); continue; }
  const a = assets.find(x => x.id === sh.card);
  if (!fs.existsSync(path.join(ROOT, a.file))) bad(`${sh.id} 的卡图文件缺失 ${a.file}`);
}
ok('每只神兽的 card 均可解析到已落盘的素材');

/* ---- 5b. 签卡渲染契约 ---- */
console.log('\n[5b] 签卡渲染契约');
load('assets/compliance.js');
load('assets/asset-library.js');
load('assets/shenshou-card.js');
const C = sandbox.TJCard;
const K = sandbox.TJCompliance;

if (!C) {
  bad('shenshou-card.js 未暴露 TJCard');
} else {
  for (const fn of ['render', 'dataURL', 'download', 'layout', 'pickFor', 'artOf', 'defaultLink', 'hash']) {
    if (typeof C[fn] !== 'function') bad(`TJCard 缺少接口 ${fn}`);
  }
  const L = C.layout();
  if (!L || L.canvas.width !== 1080 || L.canvas.height !== 1920) {
    bad(`签卡画布规格不是 1080×1920：${L && L.canvas.width}×${L && L.canvas.height}`);
  }
  const zones = ['title', 'subtitle', 'image', 'name', 'en', 'motto', 'badge',
                 'verse', 'yi', 'stars', 'verdict', 'link', 'disc', 'foot'];
  const missing = zones.filter(z => !L[z]);
  if (missing.length) bad(`版式缺少：${missing.join(', ')}`);
  if (L.disc && L.disc.size !== 19) bad(`签卡声明字号不是 19px：${L.disc.size}`);
  if (!/bgCard/.test(fs.readFileSync(path.join(ROOT, 'assets/shenshou-card.js'), 'utf8'))) {
    bad('artOf 未支持 bgCard 背景插拔');
  }
  if (K && C.D1_SHORT !== K.D1_SHORT) bad('签卡声明短版与 compliance.js 的 D1_SHORT 不一致');
  if (C.hash('天机阁') !== S.hash('天机阁')) bad('TJCard.hash 与签库 hash 不一致');
  if (C.pickFor('tianji1990-08-15我想算八字') === null) bad('TJCard.pickFor 取不到神兽');
  ok('TJCard 接口 / 1080×1920 / 13 个版式区 / 19px 声明 / bgCard 插拔 均就位');
}

/* ---- 5c. 页面集成 ---- */
console.log('\n[5c] 页面集成');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const shenshouHtml = fs.readFileSync(path.join(ROOT, 'shenshou.html'), 'utf8');
const payHtml = fs.readFileSync(path.join(ROOT, 'pay-preview.html'), 'utf8');
const chatJs = fs.readFileSync(path.join(ROOT, 'assets/chat.js'), 'utf8');

for (const [name, src] of [['index.html', indexHtml], ['shenshou.html', shenshouHtml]]) {
  if (!/shenshou-data\.js/.test(src)) bad(`${name} 未引入 shenshou-data.js`);
  if (!/shenshou-card\.js/.test(src)) bad(`${name} 未引入 shenshou-card.js`);
}
if (!/chat-card\.css/.test(indexHtml)) bad('index.html 未引入 chat-card.css');
if (!/tj-chat-card/.test(chatJs)) bad('chat.js 未挂载签卡弹层容器');
if (!/<canvas id="cardCanvas" width="1080" height="1920">/.test(shenshouHtml)) {
  bad('签页 canvas 尺寸不是 1080×1920');
}
if (!fs.existsSync(path.join(ROOT, 'terms.html'))) bad('terms.html 不存在');
for (const [name, src] of [['index.html', indexHtml], ['shenshou.html', shenshouHtml], ['pay-preview.html', payHtml]]) {
  if (K) {
    for (const id of ['D1', 'D2', 'D3']) {
      if (!src.includes(K[id])) bad(`${name} 缺 ${id} 原文`);
    }
  }
  if (!/terms\.html/.test(src)) bad(`${name} 缺 terms.html 链接`);
}
ok('三页均已接入签库与签卡渲染器，声明落位完整');

/* ---- 6. 分族覆盖 ---- */
console.log('\n[6] 图鉴分族');
const groups = S.codexByFamily();
const covered = groups.reduce((n, g) => n + g.items.length, 0);
groups.forEach(g => console.log(`  · ${g.name}（${g.key}） ${g.items.length} 只`));
if (covered !== all.length) bad(`分族覆盖 ${covered} / ${all.length}，有遗漏`);
else ok(`分族覆盖全部 ${all.length} 只`);

/* ---- 7. 签文案案完整性 ---- */
console.log('\n[7] 签文完整性');
const need = ['id', 'name', 'en', 'title', 'rank', 'element', 'imagery', 'verse', 'reading', 'good', 'bad', 'stars', 'verdict', 'color', 'family'];
for (const sh of all) {
  const lack = need.filter(k => sh[k] === undefined || sh[k] === null || sh[k] === ''
    || (Array.isArray(sh[k]) && !sh[k].length));
  if (lack.length) bad(`${sh.id} 缺字段：${lack.join(', ')}`);
}
if (!fail) ok('签号/意象/签诗/解曰/宜忌/批语/星级/主色/分族 全部非空');

console.log(`\n=== ${fail ? 'FAIL ' + fail : 'PASS'} ===\n`);
process.exit(fail ? 1 : 0);
