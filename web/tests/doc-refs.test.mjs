/* 天机阁 · 文档引用存在性门禁
 *
 * 起因（这个项目已经踩了两次）：
 *   1. `assets/compliance.js` 的注释里引用了一份**从未创建过**的 spec 文件；
 *   2. 后端 `DEPLOY.md` 的 cron 示例引用了从未创建的 `deploy/upload-backup.sh`。
 *
 * 这类「引用了不存在的东西」在代码和文档里看起来完全合理 ——
 * 只有机器能查出来。而且它们会误导后来的人：照着文档操作必然失败。
 *
 * 本测试扫描全仓（.md / .js / .html）里出现的仓库内路径引用，逐个核对文件是否真存在。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 后端位置：合并前是兄弟仓库 tianji-bot/，合并后（前端在 mysto 仓库的 web/ 下）
// 后端就是仓库根本身。两种布局都要认，否则跨仓库引用会被误报成空头引用。
const BOT_ROOTS = [
  path.join(ROOT, '..', 'tianji-bot'),
  path.join(ROOT, '..'),
];

/** 收集参与扫描的文件 */
function collect(dir, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (e.name.startsWith('_') || e.name === 'node_modules' || e.name === '.git') continue;
    const rel = dir + '/' + e.name;
    if (e.isDirectory()) collect(rel, out);
    else if (/\.(md|js|html|mjs|css)$/.test(e.name)) out.push(rel);
  }
  return out;
}

const files = [
  ...collect('assets'),
  ...collect('docs'),
  ...fs.readdirSync(ROOT)
    .filter((n) => /\.(md|html)$/.test(n))
    .map((n) => n),
];

/** 仓库内路径引用：docs/… / assets/… / scripts/… / tests/… 等 */
const REF_RE = /\b((?:docs|assets|scripts|tests)\/[A-Za-z0-9_.\/-]+\.[A-Za-z0-9]{1,8})/g;

test('代码与文档里引用的仓库内路径都真实存在', () => {
  // 规则：
  //  · .js / .html 里的引用一律查（代码注释里的过期路径会误导开发者）
  //  · .md 里只查 **行内代码**（`` `...` ``）—— 围栏代码块里的目录树是示意，
  //    例如 ASSET_LIBRARY.md 画的是「文件长什么样」，不是「这个文件必须存在」
  //  · 找不到时再去兄弟仓库（tianji-bot）核对一次：合并后路径会是对的
  const missing = [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    let scoped = src;
    if (f.endsWith('.md')) {
      // 去掉围栏代码块（``` ... ```），只留行内代码与正文
      scoped = src.replace(/```[\s\S]*?```/g, '');
    }
    for (const m of scoped.matchAll(REF_RE)) {
      const cand = m[1];
      if (/^(https?:|mailto:)/.test(cand)) continue;
      if (fs.existsSync(path.join(ROOT, cand))) continue;
      // 跨仓库：前端仓库里没有，去后端找（合并前是兄弟仓库，合并后是仓库根）
      if (BOT_ROOTS.some((b) => fs.existsSync(path.join(b, cand)))) continue;
      missing.push(`${f} → ${cand}`);
    }
  }
  assert.equal(missing.length, 0,
    '以下引用指向不存在的文件（代码/文档里的空头引用）：\n  ' +
    [...new Set(missing)].join('\n  '));
});

test('D0 定位声明所引用的 spec 文件存在', () => {
  const compliance = fs.readFileSync(path.join(ROOT, 'assets/compliance.js'), 'utf8');
  const m = compliance.match(/docs\/superpowers\/specs\/[A-Za-z0-9_.\-]+\.md/);
  assert.ok(m, 'compliance.js 没有引用定位升级 spec');
  assert.ok(fs.existsSync(path.join(ROOT, m[0])),
    `compliance.js 引用的 ${m[0]} 不存在 —— 这是空头声明`);
});

test('规格目录下的 spec 都有配套的验收标准章节', () => {
  const specDir = path.join(ROOT, 'docs/superpowers/specs');
  const specs = fs.readdirSync(specDir).filter((n) => n.endsWith('.md'));
  assert.ok(specs.length >= 2, 'spec 数量异常');
  for (const s of specs) {
    const src = fs.readFileSync(path.join(specDir, s), 'utf8');
    assert.ok(/验收|标准/.test(src), `${s} 没有验收标准章节`);
  }
});
