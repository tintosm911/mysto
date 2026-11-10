#!/usr/bin/env node
/**
 * 密钥泄漏扫描 —— 只扫 git 跟踪的文件（.env 本来就被 .gitignore 排除，
 * 但 .env.example / .env.template 这类"模板文件"历史上真的带出过真 key）。
 *
 * 用法：
 *   node scripts/check-secrets.mjs            # 扫描当前工作区已跟踪文件
 *
 * 退出码：0 = 干净；1 = 发现疑似密钥。
 */
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, extname } from 'node:path';

const ROOT = process.cwd();
const NUL = String.fromCharCode(0);

/** 允许出现的明文占位/示例（这些不是真密钥） */
const ALLOW = [
  /^sk-your-?key$/i,
  /^sk-xxx+$/i,
  /^your[-_].*key$/i,
  /^<.*>$/,
  /^\$\{.*\}$/,
  /^\$[A-Z_]+$/,
];

const RULES = [
  { name: 'OpenAI / 硅基流动 / DeepSeek 风格', re: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'Anthropic', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'GitHub token', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/g },
  { name: 'GitHub fine-grained PAT', re: /\bgithub_pat_[A-Za-z0-9_]{50,}\b/g },
  { name: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'Stripe 密钥', re: /\b(?:sk|pk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { name: '私钥块', re: /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g },
];

/** 这些文件天然含密钥，属于预期内（且已在 .gitignore 中） */
const SKIP_FILES = new Set(['.env', '.env.local', '.env.production', 'key.pem', 'id_rsa']);

const SKIP_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.zip', '.ico', '.woff', '.woff2', '.ttf']);

function gitFiles() {
  try {
    const out = execSync('git ls-files', { cwd: ROOT, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    return out.split('\n').map((s) => s.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

function scanText(text, file, findings) {
  for (const rule of RULES) {
    const re = new RegExp(rule.re.source, rule.re.flags);
    let m;
    while ((m = re.exec(text)) !== null) {
      const hit = m[0];
      if (ALLOW.some((a) => a.test(hit))) continue;
      const line = text.slice(0, m.index).split('\n').length;
      findings.push({ file, line, rule: rule.name, preview: `${hit.slice(0, 8)}...${hit.slice(-4)}` });
    }
  }
}

function main() {
  const files = gitFiles();
  if (!files) {
    console.error('不是 git 仓库，或 git ls-files 执行失败');
    process.exit(1);
  }

  const findings = [];
  let scanned = 0;

  for (const rel of files) {
    const abs = join(ROOT, rel);
    if (!existsSync(abs)) continue;
    if (SKIP_FILES.has(rel)) continue;
    if (SKIP_EXT.has(extname(rel).toLowerCase())) continue;
    let text;
    try {
      text = readFileSync(abs, 'utf8');
    } catch {
      continue;
    }
    if (text.indexOf(NUL) !== -1) continue; // 二进制
    scanned++;
    scanText(text, rel, findings);
  }

  if (findings.length === 0) {
    console.log(`=== PASS ===  已扫描 ${scanned} 个 git 跟踪文件，未发现疑似密钥。`);
    process.exit(0);
  }

  console.log(`=== FAIL ===  发现 ${findings.length} 处疑似密钥（扫描 ${scanned} 个文件）：\n`);
  for (const f of findings) {
    console.log(`  · ${f.file}:${f.line}  [${f.rule}]  ${f.preview}`);
  }
  console.log('');
  console.log('若为误报，请在下方 ALLOW 列表登记完整串；');
  console.log('若确为泄漏：先轮换该密钥，再改历史（git filter-repo / BFG），并把密钥写入 .env 而非 .env.example。');
  process.exit(1);
}

main();
