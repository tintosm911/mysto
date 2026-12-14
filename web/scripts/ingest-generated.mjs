#!/usr/bin/env node
/* =============================================================================
 * 天机阁 · AI 生成资产入库脚本
 * -----------------------------------------------------------------------------
 * 把 generate_image / remove_image_background 返回的 node_id 批量落地为本地素材，
 * 并登记进 assets/library/manifest.js。
 *
 * 用法：
 *   node scripts/ingest-generated.mjs --items .tmp/sheets.json [--no-cutout]
 *
 * items JSON 格式：
 *   [{ "node_id":"...", "charId":"daoshi", "emotion":"calm", "name":"天机道长",
 *      "usage":["chat","comic","social"], "tags":["道袍","莲花冠"], "cutout":true }]
 *
 * 注意：remove_image_background 的 image_url 是「字符串」，不是对象。
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');
const MANIFEST_PATH = path.join(SITE_ROOT, 'assets', 'library', 'manifest.js');
const TMP_DIR = path.join(SITE_ROOT, '.tmp');

function parseArgs(argv) {
  const a = { items: '', cutout: true };
  for (let i = 2; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--items') a.items = argv[++i] || '';
    else if (t.startsWith('--items=')) a.items = t.slice(8);
    else if (t === '--no-cutout') a.cutout = false;
  }
  return a;
}

/**
 * 统一走无代理环境（公司网 7897 是死代理）。
 *
 * ⚠ mcode-tools 在 Windows 上是 .cmd 批处理（内含 MCODE_AUTH_BROKER 等鉴权环境变量），
 *   不能直接 execFileSync（ENOENT），也不能绕过它直接调 exe（会丢鉴权）。
 *   正确姿势：cmd.exe /d /c 调 .cmd。
 * ⚠ 复杂 JSON 参数一律走 --args-file，避免 cmd 引号转义地狱。
 */
function mcode(args) {
  const env = {
    ...process.env,
    HTTP_PROXY: '', HTTPS_PROXY: '', http_proxy: '', https_proxy: '', NO_PROXY: '*'
  };
  const cmdExe = process.env.ComSpec || 'C:\\Windows\\System32\\cmd.exe';
  const line = 'mcode-tools.cmd ' + args.join(' ');
  return execFileSync(cmdExe, ['/d', '/c', line], {
    encoding: 'utf8', env, maxBuffer: 64 * 1024 * 1024, windowsHide: true
  });
}

/** 调 Connector 工具：JSON 走临时 args 文件 */
let _argSeq = 0;
function callConnector(tool, payload) {
  fs.mkdirSync(TMP_DIR, { recursive: true });
  const f = path.join(TMP_DIR, `conn-${process.pid}-${_argSeq++}.json`);
  fs.writeFileSync(f, JSON.stringify(payload), 'utf8');
  try {
    return JSON.parse(mcode(['connector', 'call', tool, '--args-file', f]));
  } finally {
    try { fs.unlinkSync(f); } catch (e) { /* ignore */ }
  }
}

function download(url, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  // ⚠ 必须清代理：公司网 HTTP_PROXY=127.0.0.1:7897 是死代理，直连 OSS 才通
  const env = {
    ...process.env,
    HTTP_PROXY: '', HTTPS_PROXY: '', http_proxy: '', https_proxy: '',
    ALL_PROXY: '', NO_PROXY: '*'
  };
  execFileSync('curl.exe', ['-sSL', '--fail', '--noproxy', '*', '-o', dest, url], {
    env, maxBuffer: 128 * 1024 * 1024
  });
  return fs.statSync(dest).size;
}

/** PNG 头取真实尺寸（抠像输出恒为 PNG） */
function probePng(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(26);
    fs.readSync(fd, buf, 0, 26, 0);
    if (buf.readUInt32BE(0) !== 0x89504e47) return { width: 0, height: 0 };
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  } finally { fs.closeSync(fd); }
}

/** 下载原始图 → 上传 → 抠像 → 下载透明 PNG */
async function makeCutout(nodeId, destPng) {
  const raw = path.join(TMP_DIR, `cut-${path.basename(destPng)}`);
  const rawUrl = JSON.parse(mcode(['get_asset_url', nodeId])).download_url;
  download(rawUrl, raw);

  const up = JSON.parse(mcode(['upload_temp_url', raw]));
  const tempUrl = up.temp_url || up.tempUrl || up.url;
  if (!tempUrl) throw new Error('upload_temp_url 未返回 temp_url');

  // ⚠ image_url 是字符串，不是 {url:...} 对象
  const res = callConnector('connector__matrix__remove_image_background', { image_url: tempUrl });
  const cutNodeId = res.node_id || (res.data && res.data.node_id);
  if (!cutNodeId) throw new Error('抠像未返回 node_id: ' + JSON.stringify(res).slice(0, 300));

  const cutUrl = JSON.parse(mcode(['get_asset_url', cutNodeId])).download_url;
  download(cutUrl, destPng);
  return cutNodeId;
}

/* ------------------------------------------------------------ 清单读写 */
function readManifest() {
  const src = fs.readFileSync(MANIFEST_PATH, 'utf8');
  const sandbox = { module: { exports: {} } };
  // eslint-disable-next-line no-new-func
  new Function('module', 'exports', src)(sandbox.module, sandbox.module.exports);
  const m = sandbox.module.exports;
  if (!m || !Array.isArray(m.assets)) throw new Error('清单读取失败（module.exports 需初始化为真值）');
  if (!Array.isArray(m.characters)) m.characters = [];
  return m;
}

function writeManifest(m) {
  const body = JSON.stringify(m, null, 2);
  fs.writeFileSync(MANIFEST_PATH, `/* =============================================================================
 * 天机阁 · 素材库清单（asset manifest）
 * ⚠ 由 scripts/import-assets.mjs / scripts/ingest-generated.mjs 自动维护
 *   手工编辑也安全，下次导入按 id 合并而非覆盖。
 * ========================================================================== */
(function (root) {
  var M = ${body};
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (root) root.TJ_ASSET_MANIFEST = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`, 'utf8');
}

/* ---------------------------------------------------------------- 主流程 */
async function main() {
  const args = parseArgs(process.argv);
  if (!args.items) {
    console.error('用法: node scripts/ingest-generated.mjs --items <json> [--no-cutout]');
    process.exit(1);
  }
  const items = JSON.parse(fs.readFileSync(args.items, 'utf8'));
  if (!Array.isArray(items) || !items.length) { console.error('items 为空'); process.exit(1); }

  fs.mkdirSync(TMP_DIR, { recursive: true });
  const manifest = readManifest();
  const byId = new Map(manifest.assets.map((a) => [a.id, a]));
  let ok = 0, fail = 0;

  for (const it of items) {
    const charId = it.charId;
    const emotion = it.emotion || 'calm';
    const id = it.id || `char_${charId}_${emotion}`;
    const destRel = `assets/library/characters/${charId}/${emotion}.png`;
    const destAbs = path.join(SITE_ROOT, destRel);
    try {
      let nodeId = it.node_id;
      if (args.cutout && it.cutout !== false) {
        nodeId = await makeCutout(it.node_id, destAbs);
      } else {
        const url = JSON.parse(mcode(['get_asset_url', it.node_id])).download_url;
        download(url, destAbs);
      }
      const bytes = fs.statSync(destAbs).size;
      const dim = probePng(destAbs);
      const entry = {
        id,
        kind: 'character',
        character: charId,
        usage: it.usage || ['chat', 'comic', 'social'],
        file: destRel.split(path.sep).join('/'),
        mime: 'image/png',
        width: dim.width || it.width || 0,
        height: dim.height || it.height || 0,
        alpha: args.cutout && it.cutout !== false,
        pose: it.pose || 'bust',
        emotion,
        tags: it.tags || [],
        lang: [],
        license: 'ai-generated',
        source: 'matrix-generate:' + it.node_id,
        bytes,
        note: it.note || ''
      };
      byId.set(id, entry);
      console.log(`  ✔ ${id}  ${(bytes / 1024).toFixed(0)}KB  cutout=${entry.alpha}`);
      ok++;
    } catch (e) {
      console.error(`  ✘ ${id}: ${e.message}`);
      fail++;
    }
  }

  manifest.assets = Array.from(byId.values());
  manifest.updated = new Date().toISOString().slice(0, 10);
  writeManifest(manifest);
  console.log(`\n入库完成：成功 ${ok}，失败 ${fail}，清单合计 ${manifest.assets.length} 条`);
}

main().catch((e) => { console.error('失败: ' + e.message); process.exit(1); });
