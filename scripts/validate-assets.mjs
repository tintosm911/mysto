/* 素材库 × 神兽签库 一致性校验（0 依赖） */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(process.argv[2] || '.');
const sandbox = { globalThis: null, console };
sandbox.globalThis = sandbox;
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
