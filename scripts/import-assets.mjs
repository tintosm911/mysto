#!/usr/bin/env node
/* =============================================================================
 * 天机阁 · 素材自动入库脚本
 * -----------------------------------------------------------------------------
 * 用法：
 *   node scripts/import-assets.mjs --src <素材目录> [--cutout] [--dry] [--no-copy]
 *
 * 行为：
 *   1. 扫描目录，按文件名/路径推断 kind / character / emotion / pose
 *   2. 读取图片头获取真实格式与尺寸（不依赖任何 npm 包）
 *   3. --cutout 时调用 remove_image_background 抠成透明底
 *   4. 拷贝进 assets/library/<kind>/<character>/（或原地注册）
 *   5. 合并写入 assets/library/manifest.js
 *
 * 命名约定（推断用，也可被同目录 _meta.json 覆盖）：
 *   characters/<角色id>/<情绪>.png   → kind=character
 *   scenes/<场景名>.png             → kind=scene
 *   fx/<特效名>.png                 → kind=fx
 *   cards/<卡片名>.png              → kind=card
 *   icons/<图标名>.png              → kind=icon
 *   ui/<装饰名>.png                 → kind=ui
 *
 * _meta.json 示例（放在同一目录）：
 *   { "daoshi_smile.png": { "emotion":"smile", "usage":["chat"], "tags":["夜景"] } }
 *
 * 注意：Company 网禁 npm，因此本脚本 0 依赖，只用 Node 内置模块。
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const LIBRARY_ROOT = path.join(SITE_ROOT, 'assets', 'library');
const MANIFEST_PATH = path.join(LIBRARY_ROOT, 'manifest.js');

const IMG_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp']);
const VIDEO_EXT = new Set(['.mp4', '.mov', '.webm']);
const AUDIO_EXT = new Set(['.mp3', '.wav', '.m4a', '.aac']);

/* ---------------------------------------------------------------- 参数 */
function parseArgs(argv) {
  const a = { src: '', cutout: false, dry: false, copy: true };
  for (let i = 2; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--src') a.src = argv[++i] || '';
    else if (t === '--cutout') a.cutout = true;
    else if (t === '--dry') a.dry = true;
    else if (t === '--no-copy') a.copy = false;
    else if (t.startsWith('--src=')) a.src = t.slice(6);
  }
  return a;
}

/* ------------------------------------------------- 图片头解析（0 依赖） */
function probeImage(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(65536);
    const n = fs.readSync(fd, buf, 0, 65536, 0);
    const b = buf.subarray(0, n);

    // PNG
    if (n > 24 && b.readUInt32BE(0) === 0x89504e47) {
      return { mime: 'image/png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    }
    // GIF
    if (n > 10 && b.toString('ascii', 0, 3) === 'GIF') {
      return { mime: 'image/gif', width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
    }
    // WEBP
    if (n > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const tag = b.toString('ascii', 12, 16);
      if (tag === 'VP8X') {
        return {
          mime: 'image/webp',
          width: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1,
          height: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1
        };
      }
      if (tag === 'VP8 ') {
        return { mime: 'image/webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
      }
      if (tag === 'VP8L') {
        const bits = b.readUInt32LE(21);
        return { mime: 'image/webp', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
    }
    // JPEG
    if (n > 4 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i < n - 9) {
        if (b[i] !== 0xff) { i++; continue; }
        const marker = b[i + 1];
        if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
        const len = b.readUInt16BE(i + 2);
        const isSOF = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) ||
                      (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
        if (isSOF) {
          return { mime: 'image/jpeg', width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
        }
        i += 2 + len;
      }
      return { mime: 'image/jpeg', width: 0, height: 0 };
    }
  } catch (e) {
    /* 忽略 */
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch (e) { /* ignore */ }
  }
  return { mime: '', width: 0, height: 0 };
}

/* --------------------------------------------------------- 路径 → 语义 */
const EMOTIONS = ['calm', 'serious', 'smile', 'laugh', 'surprise', 'sad', 'angry', 'think', 'shy', 'closed'];
const POSES = ['full', 'standing', 'bust', 'closeup', 'icon'];

const KIND_DEFAULTS = {
  character: { usage: ['chat', 'comic', 'social'], pose: 'bust', alpha: true },
  scene: { usage: ['comic', 'chat', 'social'], pose: 'full', alpha: false },
  fx: { usage: ['comic', 'interact'], pose: 'icon', alpha: true },
  card: { usage: ['social'], pose: 'full', alpha: false },
  icon: { usage: ['chat', 'interact', 'deploy'], pose: 'icon', alpha: true },
  ui: { usage: ['deploy'], pose: 'icon', alpha: true }
};

function slug(s) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^\w一-龥-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* 目录名 → kind 的别名表（用户目录常复数，脚本要认） */
const DIR_KIND = {
  character: 'character', characters: 'character', role: 'character', roles: 'character', cast: 'character',
  scene: 'scene', scenes: 'scene', background: 'scene', backgrounds: 'scene', bg: 'scene',
  fx: 'fx', effect: 'fx', effects: 'fx', overlay: 'fx', overlays: 'fx',
  card: 'card', cards: 'card',
  icon: 'icon', icons: 'icon',
  ui: 'ui', decor: 'ui', decoration: 'ui', elements: 'ui',
  video: 'video', videos: 'video', audio: 'audio', sounds: 'audio'
};

function infer(relPath) {
  const segs = relPath.split(/[\\/]+/).filter(Boolean);
  const file = segs[segs.length - 1];
  const base = path.basename(file, path.extname(file));

  let kind = null;
  let character = null;

  const kindIdx = segs.findIndex((s) => Object.prototype.hasOwnProperty.call(DIR_KIND, s));
  if (kindIdx >= 0) {
    kind = DIR_KIND[segs[kindIdx]];
    // characters/<角色id>/... → 角色归属取紧邻的下一级目录
    if (kind === 'character') {
      const next = segs[kindIdx + 1];
      if (next && !Object.prototype.hasOwnProperty.call(DIR_KIND, next)) character = slug(next);
    }
  } else {
    const p = segs.join('/');
    if (p.includes('character')) kind = 'character';
    else if (p.includes('scene')) kind = 'scene';
    else if (p.includes('fx') || p.includes('effect')) kind = 'fx';
    else if (p.includes('card')) kind = 'card';
    else if (p.includes('icon')) kind = 'icon';
    else kind = 'ui';
  }

  // 文件名形如 "daoshi_smile" → character=daoshi, emotion=smile
  const parts = base.split(/[_\-\s]+/).filter(Boolean);
  let emotion = 'calm';
  let pose = null;
  parts.forEach((p) => {
    const low = p.toLowerCase();
    if (EMOTIONS.includes(low)) emotion = low;
    else if (POSES.includes(low)) pose = low;
    else if (kind === 'character' && !character && /^[a-z]{2,12}$/.test(low)) character = low;
  });

  const d = KIND_DEFAULTS[kind] || KIND_DEFAULTS.ui;
  return {
    kind,
    character,
    emotion,
    pose: pose || d.pose,
    usage: d.usage.slice(),
    alpha: d.alpha,
    tags: []
  };
}

/* ----------------------------------------------------------- 清单读写 */
function readManifest() {
  let m = { version: '1.0', updated: '', characters: [], assets: [] };
  const src = fs.readFileSync(MANIFEST_PATH, 'utf8');
  // ⚠ module.exports 必须初始化为真值对象，否则清单里
  //   `if (typeof module === 'object' && module.exports) module.exports = M;`
  //   这行不会执行 → 读出来的是空清单 → 写回时把角色人格表整个抹掉
  const sandbox = { module: { exports: {} } };
  // eslint-disable-next-line no-new-func
  new Function('module', 'exports', src)(sandbox.module, sandbox.module.exports);
  if (sandbox.module.exports && Array.isArray(sandbox.module.exports.assets)) {
    m = sandbox.module.exports;
  } else if (globalThis.TJ_ASSET_MANIFEST && Array.isArray(globalThis.TJ_ASSET_MANIFEST.assets)) {
    m = globalThis.TJ_ASSET_MANIFEST;
  }
  if (!Array.isArray(m.characters)) m.characters = [];
  if (!Array.isArray(m.assets)) m.assets = [];
  return m;
}

function writeManifest(m) {
  const body = JSON.stringify(m, null, 2);
  const out = `/* =============================================================================
 * 天机阁 · 素材库清单（asset manifest）
 * ⚠ 由 scripts/import-assets.mjs 自动生成于 ${new Date().toISOString().slice(0, 10)}
 * 手工编辑也安全，下次导入会按 id 合并而非覆盖。
 * ========================================================================== */
(function (root) {
  var M = ${body};
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (root) root.TJ_ASSET_MANIFEST = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`;
  fs.writeFileSync(MANIFEST_PATH, out, 'utf8');
}

/* ------------------------------------------------------------ 抠像 */
/**
 * ⚠ mcode-tools 在 Windows 上是 .cmd 批处理（内含 MCODE_AUTH_BROKER 等鉴权环境变量），
 *   不能直接 execFileSync（ENOENT），也不能绕过它直接调 exe（会丢鉴权）。
 *   正确姿势：cmd.exe /d /c 调 .cmd；复杂 JSON 走 --args-file 避开引号转义。
 */
function mcode(args) {
  const env = { ...process.env, HTTP_PROXY: '', HTTPS_PROXY: '', http_proxy: '', https_proxy: '', NO_PROXY: '*' };
  const cmdExe = process.env.ComSpec || 'C:\\Windows\\System32\\cmd.exe';
  return execFileSync(cmdExe, ['/d', '/c', 'mcode-tools.cmd ' + args.join(' ')], {
    encoding: 'utf8', env, maxBuffer: 32 * 1024 * 1024, windowsHide: true
  });
}

function callConnector(tool, payload) {
  fs.mkdirSync(path.join(SITE_ROOT, '.tmp'), { recursive: true });
  const f = path.join(SITE_ROOT, '.tmp', `conn-${process.pid}-${Date.now()}.json`);
  fs.writeFileSync(f, JSON.stringify(payload), 'utf8');
  try {
    return JSON.parse(mcode(['connector', 'call', tool, '--args-file', f]));
  } finally {
    try { fs.unlinkSync(f); } catch (e) { /* ignore */ }
  }
}

async function cutout(srcFile, destFile) {
  const up = JSON.parse(mcode(['upload_temp_url', srcFile]));
  const tempUrl = up.temp_url || up.tempUrl || up.url;
  if (!tempUrl) throw new Error('upload_temp_url 未返回 temp_url');
  // ⚠ image_url 是字符串，不是 {url:...} 对象
  const res = callConnector('connector__matrix__remove_image_background', { image_url: tempUrl });
  const nodeId = res.node_id || (res.data && res.data.node_id);
  if (!nodeId) throw new Error('抠像未返回 node_id: ' + JSON.stringify(res).slice(0, 300));
  const asset = JSON.parse(mcode(['get_asset_url', nodeId]));
  const url = asset.download_url;
  const bin = execFileSync('curl.exe', ['-sSL', '--fail', url], { maxBuffer: 64 * 1024 * 1024 });
  fs.writeFileSync(destFile, bin);
  return nodeId;
}

/* ---------------------------------------------------------------- 主流程 */
async function main() {
  const args = parseArgs(process.argv);
  if (!args.src) {
    console.error('用法: node scripts/import-assets.mjs --src <素材目录> [--cutout] [--dry] [--no-copy]');
    process.exit(1);
  }
  const srcRoot = path.resolve(args.src);
  if (!fs.existsSync(srcRoot)) {
    console.error('目录不存在: ' + srcRoot);
    process.exit(1);
  }

  // 收集文件
  const files = [];
  (function walk(dir) {
    for (const name of fs.readdirSync(dir)) {
      if (name.startsWith('.') || name === '_meta.json') continue;
      const p = path.join(dir, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else if (IMG_EXT.has(path.extname(name).toLowerCase()) || VIDEO_EXT.has(path.extname(name).toLowerCase()) || AUDIO_EXT.has(path.extname(name).toLowerCase())) {
        files.push(p);
      }
    }
  })(srcRoot);

  if (!files.length) {
    console.log('目录内没有可入库的素材文件: ' + srcRoot);
    return;
  }

  const manifest = readManifest();
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  const added = [];
  const skipped = [];

  for (const abs of files) {
    const rel = path.relative(srcRoot, abs);
    const ext = path.extname(abs).toLowerCase();
    const base = path.basename(abs, path.extname(abs));
    const meta = infer(rel);

    // 同目录 _meta.json 覆盖
    const dirMetaPath = path.join(path.dirname(abs), '_meta.json');
    let overrides = {};
    if (fs.existsSync(dirMetaPath)) {
      try { overrides = JSON.parse(fs.readFileSync(dirMetaPath, 'utf8'))[path.basename(abs)] || {}; }
      catch (e) { console.warn('  ! _meta.json 解析失败: ' + dirMetaPath); }
    }

    let mime = '', width = 0, height = 0, alpha = false;
    if (IMG_EXT.has(ext)) {
      const p = probeImage(abs);
      mime = p.mime; width = p.width; height = p.height;
      alpha = ext === '.png' || ext === '.webp';
    } else if (VIDEO_EXT.has(ext)) {
      mime = 'video/' + (ext === '.mp4' ? 'mp4' : ext.slice(1));
    } else if (AUDIO_EXT.has(ext)) {
      mime = 'audio/' + (ext === '.mp3' ? 'mpeg' : ext.slice(1));
    }

    let kind = meta.kind;
    if (kind === 'ui' && (VIDEO_EXT.has(ext))) kind = 'video';
    if (kind === 'ui' && (AUDIO_EXT.has(ext))) kind = 'audio';
    if (overrides.kind) kind = overrides.kind;

    const character = overrides.character !== undefined ? overrides.character : meta.character;
    const emotion = overrides.emotion !== undefined ? overrides.emotion : meta.emotion;
    const pose = overrides.pose !== undefined ? overrides.pose : meta.pose;
    const usage = overrides.usage || (kind === 'video' || kind === 'audio' ? ['comic'] : meta.usage);
    const tags = overrides.tags || meta.tags;

    const id = overrides.id || (
      kind === 'character'
        ? `char_${character || 'unknown'}_${emotion}`
        : `${kind}_${slug(base)}`
    );

    // 目标路径
    let destRel;
    if (args.copy) {
      const sub = kind === 'character' && character
        ? path.join('characters', character)
        : (kind === 'scene' ? 'scenes' : kind === 'fx' ? 'fx' : kind === 'card' ? 'cards' : kind === 'icon' ? 'icons' : kind === 'video' ? 'videos' : kind === 'audio' ? 'audio' : 'ui');
      destRel = path.join('assets', 'library', sub, path.basename(abs));
    } else {
      destRel = path.relative(SITE_ROOT, abs).split(path.sep).join('/');
    }
    const destAbs = path.join(SITE_ROOT, destRel);

    if (args.dry) {
      console.log(`  [dry] ${rel} → id=${id} kind=${kind} char=${character || '-'} emo=${emotion} ${width}x${height} ${mime}`);
      continue;
    }

    fs.mkdirSync(path.dirname(destAbs), { recursive: true });
    if (args.copy && path.resolve(abs) !== path.resolve(destAbs)) {
      fs.copyFileSync(abs, destAbs);
    }

    let note = overrides.note || '';
    if (args.cutout && IMG_EXT.has(ext)) {
      try {
        const tmp = destAbs.replace(/\.[a-z0-9]+$/i, '') + '.cutout.png';
        const nodeId = await cutout(destAbs, tmp);
        if (fs.existsSync(tmp)) {
          fs.renameSync(tmp, destAbs);
          alpha = true;
          note = (note ? note + ' · ' : '') + '抠像 ' + nodeId;
        }
      } catch (e) {
        console.warn('  ! 抠像失败（保留原图）: ' + path.basename(abs) + ' → ' + e.message);
      }
    }

    const entry = {
      id,
      kind,
      character: character || null,
      usage,
      file: destRel.split(path.sep).join('/'),
      mime,
      width,
      height,
      alpha,
      pose,
      emotion,
      tags,
      lang: overrides.lang || [],
      license: overrides.license || 'user-provided',
      source: overrides.source || ('import-' + new Date().toISOString().slice(0, 10)),
      bytes: fs.existsSync(destAbs) ? fs.statSync(destAbs).size : 0,
      note
    };

    if (byId.has(id)) {
      entry.bytes = entry.bytes || byId.get(id).bytes;
      skipped.push(id);
    } else {
      added.push(id);
    }
    byId.set(id, entry);
  }

  if (args.dry) {
    console.log(`\n[dry] 扫到 ${files.length} 个文件，未写入。`);
    return;
  }

  manifest.assets = Array.from(byId.values());
  manifest.updated = new Date().toISOString().slice(0, 10);
  writeManifest(manifest);

  console.log(`\n✔ 入库完成：新增 ${added.length} 条，覆盖 ${skipped.length} 条，合计 ${manifest.assets.length} 条`);
  if (added.length) console.log('  新增: ' + added.join(', '));
  console.log('  清单: ' + path.relative(SITE_ROOT, MANIFEST_PATH));
}

main().catch((e) => { console.error('失败: ' + e.message); process.exit(1); });
