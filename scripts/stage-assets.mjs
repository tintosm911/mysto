#!/usr/bin/env node
/* =============================================================================
 * 天机阁 · 用户素材暂存脚本
 * -----------------------------------------------------------------------------
 * 用户从微信/桌面发来的图片，文件名往往是中文（微信图片_2026xxxx.jpg），
 * 直接把中文名写进 JSON 规格文件容易踩编码坑。
 * 所以这里改用「ASCII 令牌匹配」：
 *   源文件名里含有一段唯一的 ASCII 片段（如 "014-asset"），
 *   规格文件只写这段令牌，脚本自己在源目录里扫出来。
 *
 * 用法：
 *   node scripts/stage-assets.mjs --spec assets/_incoming/_spec.json [--srcdir <目录>] [--dry]
 *
 * 产物：
 *   assets/_incoming/<to>        拷贝好的素材
 *   assets/_incoming/<dir>/_meta.json   该目录的元数据覆盖表
 *
 * _meta.json 格式与 import-assets.mjs 约定一致：
 *   { "<文件名>": { "id": "...", "kind": "...", "character": "...", "usage": [...], "tags": [...] } }
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const INCOMING = path.join(SITE_ROOT, 'assets', '_incoming');

/* ---------------------------------------------------------------- 参数 */
function parseArgs(argv) {
  const a = { spec: '', srcdir: '', dry: false };
  for (let i = 2; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--spec') a.spec = argv[++i] || '';
    else if (t === '--srcdir') a.srcdir = argv[++i] || '';
    else if (t === '--dry') a.dry = true;
    else if (t.startsWith('--spec=')) a.spec = t.slice(7);
    else if (t.startsWith('--srcdir=')) a.srcdir = t.slice(9);
  }
  return a;
}

/* ------------------------------------------------------- 源目录扫描 */
function scanSource(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    let st;
    try { st = fs.statSync(p); } catch (e) { continue; }
    if (st.isFile() && /\.(jpg|jpeg|png|webp|gif)$/i.test(name)) out.push({ name, path: p });
  }
  return out;
}

/* ------------------------------------------------------------- 主流程 */
function main() {
  const args = parseArgs(process.argv);
  if (!args.spec) {
    console.error('用法: node scripts/stage-assets.mjs --spec <规格.json> [--srcdir <目录>] [--dry]');
    process.exit(1);
  }
  const specPath = path.isAbsolute(args.spec) ? args.spec : path.join(SITE_ROOT, args.spec);
  const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
  const srcdir = args.srcdir || spec.srcdir;
  if (!srcdir) { console.error('规格文件缺少 srcdir，或命令行未给 --srcdir'); process.exit(1); }

  const sources = scanSource(srcdir);
  if (!sources.length) { console.error('源目录没有图片: ' + srcdir); process.exit(1); }

  /* 源目录里的第一个文件所在目录即源目录（用于按需补全） */
  const metaByDir = new Map();
  const missing = [];
  let copied = 0;

  for (const item of spec.items) {
    const hit = sources.find((s) => s.name.includes(item.match));
    if (!hit) { missing.push(item.match); continue; }

    const dest = path.join(INCOMING, item.to);
    if (!args.dry) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(hit.path, dest);
    }
    copied++;

    const dir = path.dirname(dest);
    if (!metaByDir.has(dir)) metaByDir.set(dir, {});
    const meta = Object.assign({}, item.meta || {});
    if (item.id) meta.id = item.id;
    if (item.kind) meta.kind = item.kind;
    if (item.character !== undefined) meta.character = item.character;
    if (item.emotion) meta.emotion = item.emotion;
    if (item.pose) meta.pose = item.pose;
    if (item.usage) meta.usage = item.usage;
    if (item.tags) meta.tags = item.tags;
    if (item.note) meta.note = item.note;
    metaByDir.get(dir)[path.basename(dest)] = meta;
  }

  if (!args.dry) {
    for (const [dir, meta] of metaByDir.entries()) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, '_meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    }
  }

  console.log(`✔ 暂存 ${copied}/${spec.items.length} 个素材 → ${path.relative(SITE_ROOT, INCOMING)}`);
  if (missing.length) console.log('  ⚠ 未匹配（令牌无命中）: ' + missing.join(', '));
  console.log('  元数据目录: ' + metaByDir.size + ' 个');
  if (args.dry) console.log('  [dry] 未写盘');
}

main();
