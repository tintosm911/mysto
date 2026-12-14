#!/usr/bin/env node
/* =============================================================================
 * 天机阁 · HTML 内联脚本门禁
 * -----------------------------------------------------------------------------
 * 起因（真实事故）：支付页里一个**提前闭合的 `</script>`** 让整段许愿池脚本
 * 变成了页面正文（可见文本从 816 字涨到 4242 字）。页面看着"有点怪"，
 * 但没有报错 —— 脚本根本没执行。
 *
 * `node --check` 只查 .js 文件，查不到 HTML 里内联的脚本。
 *
 * 本门禁做两件事：
 *   1. **标签配平**：`<script>` 开标签数必须等于 `</script>` 闭标签数。
 *      少一个 → 有脚本被截断成文本；多一个 → 有内容被当成脚本。
 *   2. **逐段语法检查**：把每段内联脚本喂给 vm.Script 编译，语法错就报出来。
 *
 * 零依赖：用 node 内置的 node:vm 编译，不起临时文件、不 spawn 进程。
 *
 * 用法：node scripts/check-inline-scripts.mjs
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const HTML_FILES = [
  'index.html', 'pay-preview.html', 'pay-success.html', 'shenshou.html',
  'comic-preview.html', 'library-browser.html', 'privacy.html', 'terms.html',
];

const failures = [];
let checks = 0;

function check(cond, label, detail = '') {
  checks++;
  if (cond) {
    console.log(`  \x1b[32m✓\x1b[0m ${label}`);
  } else {
    failures.push(label + (detail ? ` —— ${detail}` : ''));
    console.log(`  \x1b[31m✗\x1b[0m ${label}` + (detail ? ` —— ${detail}` : ''));
  }
}

console.log('HTML 内联脚本门禁');

let totalBlocks = 0;

for (const f of HTML_FILES) {
  const abs = path.join(ROOT, f);
  if (!fs.existsSync(abs)) continue;
  const html = fs.readFileSync(abs, 'utf8');

  /* ---- 1. 标签配平 ---- */
  const opens = [];
  const closes = [];
  const openRe = /<script\b([^>]*)>/gi;
  let m;
  while ((m = openRe.exec(html)) !== null) {
    opens.push({ idx: m.index, attrs: m[1] || '', end: openRe.lastIndex });
  }
  const closeRe = /<\/script\s*>/gi;
  while ((m = closeRe.exec(html)) !== null) {
    closes.push({ idx: m.index });
  }
  check(opens.length === closes.length,
    `${f}: <script> 开闭标签配平（${opens.length} 开 / ${closes.length} 闭）`,
    '不配平说明有脚本被提前闭合截断，或有内容被误当成脚本');

  /* ---- 2. 逐段语法检查 ---- */
  for (let i = 0; i < opens.length; i++) {
    const o = opens[i];
    if (/\bsrc\s*=/i.test(o.attrs)) continue;   // 外链脚本不在这查
    const c = closes[i];
    if (!c) break;
    const body = html.slice(o.end, c.idx);
    if (!body.trim()) continue;
    totalBlocks++;
    try {
      new vm.Script(body, { filename: `${f}#inline${i}` });
    } catch (e) {
      check(false, `${f} 第 ${i + 1} 段内联脚本语法正确`, e.message);
    }
  }
}

check(totalBlocks > 0, `实际检查了 ${totalBlocks} 段内联脚本`,
  '一段都没查到 → 扫描规则可能失效');

console.log(`\n检查项：${checks}`);
if (failures.length) {
  console.log('\x1b[31m=== FAIL ===\x1b[0m');
  for (const f of failures) console.log(`  · ${f}`);
  process.exit(1);
}
console.log('\x1b[32m=== PASS ===\x1b[0m  内联脚本都不会被静默截断。');
