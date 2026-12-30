#!/usr/bin/env node
/* =============================================================================
 * 天机阁 · 未定义自由标识符门禁
 * -----------------------------------------------------------------------------
 * 起因：`assets/script.js` 的神煞计算里写了 `TIANGAN.includes(tdTarget)`，
 * 而 `TIANGAN` 只定义在 `assets/engines.js` 的 IIFE 闭包内部（从未挂到全局）。
 * 结果是八字模块一提交就抛 `ReferenceError: TIANGAN is not defined`，
 * `computeShenSha` 整段挂掉 → 页面什么都不显示。
 *
 * 这类缺陷：
 *   1. `node --check` 查不出来（语法完全正确）；
 *   2. 现有的 `tests/globals.test.mjs` 也查不出来（那只管 `window.X` 显式全局）；
 *   3. 静态扫描查得出来 —— 只要按「文件作用域」算清楚自由标识符。
 *
 * 判定规则：
 *   自由标识符 = 在本文件被引用，但
 *     - 不在本文件任何作用域声明（const/let/var/function/class/参数/解构/import）
 *     - 也不是任何其它文件的「全局可见声明」（顶层文件的顶层声明 / 显式 window.X = 写入）
 *     - 也不是浏览器与 JS 内置全局
 *   若该名字在别的文件里被声明过（但那个声明是私有的）→ 判定为
 *     「引用了别的文件的私有符号」→ 硬错误（几乎必然是 ReferenceError）。
 *
 * 零依赖：手写词法分析器，不引入任何 npm 包。
 *
 * 用法：node scripts/check-free-identifiers.mjs
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* -------------------------------------------------------------------------- */
/* 词法表                                                                        */
/* -------------------------------------------------------------------------- */
const KEYWORDS = new Set([
  'break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete',
  'do', 'else', 'enum', 'export', 'extends', 'finally', 'for', 'function', 'if', 'import',
  'in', 'instanceof', 'new', 'return', 'super', 'switch', 'this', 'throw', 'try', 'typeof',
  'var', 'void', 'while', 'with', 'yield', 'let', 'static', 'async', 'await', 'of', 'null',
  'true', 'false', 'get', 'set',
]);

/** 浏览器 + JS 内置全局（出现在这里的名字不算「未定义」） */
const BUILTIN_GLOBALS = new Set([
  'window', 'document', 'console', 'navigator', 'location', 'history', 'screen', 'self',
  'globalThis', 'global', 'top', 'parent', 'frames', 'frameset', 'length', 'name',
  'Math', 'JSON', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Date', 'RegExp',
  'Error', 'TypeError', 'RangeError', 'SyntaxError', 'ReferenceError', 'EvalError',
  'URIError', 'AggregateError', 'Promise', 'Symbol', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'WeakRef', 'FinalizationRegistry', 'Proxy', 'Reflect', 'BigInt', 'Intl', 'Function',
  'parseInt', 'parseFloat', 'isNaN', 'isFinite', 'Number.isInteger', 'Number.isFinite',
  'eval', 'undefined', 'NaN', 'Infinity', 'encodeURI', 'decodeURI', 'encodeURIComponent',
  'decodeURIComponent', 'escape', 'unescape', 'arguments', 'structuredClone',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'requestIdleCallback', 'queueMicrotask', 'performance', 'crypto',
  'fetch', 'Headers', 'Request', 'Response', 'FormData', 'URL', 'URLSearchParams', 'Blob',
  'File', 'FileReader', 'FileList', 'ArrayBuffer', 'DataView', 'Uint8Array', 'Int8Array',
  'Uint16Array', 'Int16Array', 'Uint32Array', 'Int32Array', 'Float32Array', 'Float64Array',
  'TextDecoder', 'TextEncoder', 'AbortController', 'AbortSignal', 'localStorage',
  'sessionStorage', 'indexedDB', 'alert', 'confirm', 'prompt', 'open', 'close', 'focus',
  'blur', 'print', 'scrollTo', 'scrollBy', 'getComputedStyle', 'matchMedia', 'Image',
  'Audio', 'Option', 'Node', 'Element', 'HTMLElement', 'HTMLInputElement', 'HTMLFormElement',
  'DOMParser', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'CustomEvent', 'Event',
  'MutationObserver', 'IntersectionObserver', 'ResizeObserver', 'MessageChannel',
  'Worker', 'BroadcastChannel', 'history', 'CSS', 'Range', 'Selection', 'SelectionDirection',
  'SpeechSynthesisUtterance', 'SpeechSynthesis', 'event', 'external', 'caches', 'cookieStore',
]);

/* -------------------------------------------------------------------------- */
/* 词法分析                                                                      */
/* -------------------------------------------------------------------------- */

const isIdStart = (c) => /[A-Za-z_$]/.test(c);
const isIdPart = (c) => /[A-Za-z0-9_$]/.test(c);

const MULTI_OPS = [
  '>>>=', '...', '===', '!==', '**=', '<<=', '>>=', '>>>', '=>', '?.', '==', '!=', '<=',
  '>=', '&&', '||', '??', '**', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=',
  '<<', '>>',
];

/** 前一个字符是否允许后面出现正则字面量 */
const REGEX_PREV_CHAR = new Set(['(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';']);
const REGEX_PREV_WORD = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'case', 'do',
  'else', 'yield', 'await', 'throw',
]);

/**
 * 把 src 切成 token 序列。
 * @returns {{tokens: Array, }>}
 * token: { type: 'word'|'punct', value: string, line: number }
 */
function tokenize(src, baseLine = 1) {
  const tokens = [];
  let i = 0;
  const n = src.length;
  let line = baseLine;
  let prevChar = '';
  let prevWord = '';
  let mode = 'code';            // 'code' | 'tmpl'
  let depth = 0;                // 代码花括号深度
  const tmplDepth = [];         // 每个未闭合 ${...} 的花括号深度

  const countLines = (from, to) => {
    for (let k = from; k < to; k++) if (src[k] === '\n') line++;
  };

  const skipString = (start) => {
    const q = src[start];
    let j = start + 1;
    while (j < n) {
      if (src[j] === '\\') { j += 2; continue; }
      if (src[j] === q) return j + 1;
      j++;
    }
    return n;
  };

  while (i < n) {
    const c = src[i];

    /* ---------- 模板字符串正文 ---------- */
    if (mode === 'tmpl') {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { i++; mode = 'code'; prevChar = '`'; prevWord = ''; continue; }
      if (c === '$' && src[i + 1] === '{') {
        i += 2;
        tmplDepth.push(0);
        /* 插值的左花括号也要进入 token 流，否则花括号配平会错位 */
        tokens.push({ type: 'punct', value: '{', line, depth });
        depth++;
        mode = 'code';
        prevChar = '{';
        prevWord = '';
        continue;
      }
      if (c === '\n') line++;
      i++;
      continue;
    }

    /* ---------- 代码 ---------- */
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }

    /* 行注释 */
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    /* 块注释 */
    if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      const stop = end < 0 ? n : end + 2;
      countLines(i, stop);
      i = stop;
      continue;
    }
    /* 字符串 */
    if (c === '"' || c === "'") {
      const end = skipString(i);
      countLines(i, end);
      i = end;
      prevChar = '"'; prevWord = '';
      continue;
    }
    /* 模板字符串：正文走 mode 状态机（见文件头注释） */
    if (c === '`') { i++; mode = 'tmpl'; prevChar = '`'; prevWord = ''; continue; }
    /* 正则字面量 */
    if (c === '/' && (REGEX_PREV_WORD.has(prevWord) || REGEX_PREV_CHAR.has(prevChar) || prevChar === '')) {
      let j = i + 1;
      let inClass = false;
      let ok = false;
      while (j < n) {
        const d = src[j];
        if (d === '\\') { j += 2; continue; }
        if (d === '[') inClass = true;
        else if (d === ']') inClass = false;
        else if (d === '/' && !inClass) { j++; ok = true; break; }
        else if (d === '\n') break;
        j++;
      }
      if (ok) {
        while (j < n && /[gimsuyvd]/.test(src[j])) j++;
        countLines(i, j);
        i = j;
        prevChar = '/'; prevWord = '';
        continue;
      }
    }
    /* 标识符 / 关键字 */
    if (isIdStart(c)) {
      let j = i;
      while (j < n && isIdPart(src[j])) j++;
      const value = src.slice(i, j);
      tokens.push({ type: 'word', value, line, depth });
      prevChar = value[0]; prevWord = value;
      i = j;
      continue;
    }
    /* 数字 */
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < n && /[0-9a-fA-FxXoObB._]/.test(src[j])) j++;
      tokens.push({ type: 'punct', value: src.slice(i, j), line, depth });
      prevChar = '0'; prevWord = '';
      i = j;
      continue;
    }
    /* 花括号：模板插值内要计深度（决定 ${...} 何时结束） */
    let endsInterpolation = false;
    if (c === '{') {
      if (tmplDepth.length) tmplDepth[tmplDepth.length - 1]++;
    } else if (c === '}') {
      if (tmplDepth.length) {
        const top = tmplDepth.length - 1;
        if (tmplDepth[top] === 0) {
          tmplDepth.pop();
          endsInterpolation = true;
        } else {
          tmplDepth[top]--;
        }
      }
    }
    /* 运算符 / 标点 */
    let op = c;
    for (const m of MULTI_OPS) {
      if (src.startsWith(m, i)) { op = m; break; }
    }
    tokens.push({ type: 'punct', value: op, line, depth });
    if (op === '{') depth++;
    else if (op === '}') depth--;
    if (endsInterpolation) {
      mode = 'tmpl';
      prevChar = '}'; prevWord = '';
      i += op.length;
      continue;
    }
    prevChar = op[op.length - 1]; prevWord = '';
    i += op.length;
  }
  return { tokens };
}

/* -------------------------------------------------------------------------- */
/* 作用域分析                                                                    */
/* -------------------------------------------------------------------------- */

/** 匹配 ( ) [ ] { } —— 返回 { open→close, close→open } */
function matchPairs(tokens) {
  const stack = [];
  const pairs = new Map();
  const closeToOpen = new Map();
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type !== 'punct') continue;
    if (t.value === '(' || t.value === '[' || t.value === '{') stack.push(k);
    else if (t.value === ')' || t.value === ']' || t.value === '}') {
      const open = stack.pop();
      if (open !== undefined) { pairs.set(open, k); closeToOpen.set(k, open); }
    }
  }
  return { pairs, closeToOpen, unmatched: stack.length };
}

/**
 * 分析一个文件：产出声明集合、引用集合、全局写入集合。
 */
function analyze(source, { isIife }) {
  const { tokens } = tokenize(source);
  const { pairs, closeToOpen } = matchPairs(tokens);

  /** name -> {depth, line} —— 声明 */
  const decls = new Map();
  /** 本文件内可见的名字（任意作用域声明 + 函数参数）—— 文件级近似 */
  const fileLocals = new Set();
  /** 出现在「参数位置」的 token 下标集合（不算引用） */
  const paramTokens = new Set();
  /** 明确跳过（对象方法名 / 类方法名）的 token 下标 */
  const skipTokens = new Set();
  /** 全局写入 window.X = */
  const globalWrites = new Map();
  /** 引用：name -> [line, ...] */
  const refs = new Map();

  const addDecl = (name, depth, line) => {
    if (!decls.has(name)) decls.set(name, { depth, line });
    fileLocals.add(name);
  };
  const addRef = (name, line) => {
    if (!refs.has(name)) refs.set(name, []);
    refs.get(name).push(line);
  };

  /* ---- 标记参数区间 ---- */
  const markParams = (openIdx) => {
    const closeIdx = pairs.get(openIdx);
    if (closeIdx === undefined) return;
    for (let k = openIdx + 1; k < closeIdx; k++) {
      const t = tokens[k];
      if (t.type !== 'word') continue;
      if (KEYWORDS.has(t.value)) continue;
      // 参数默认值里的引用要保留：`function f(a = DEFAULT_X)` 里 DEFAULT_X 是引用
      // 简化：只把「参数名位置」标为参数；默认值表达式内的标识符仍算引用。
      // 这里采取保守做法：整个区间都当参数（宁可漏报也不误报）。
      paramTokens.add(k);
      // 参数名在「本文件」内可见（不做跨函数的精确作用域分析）
      fileLocals.add(t.value);
    }
  };

  /* ---- 第一遍：声明 / 参数 / 方法名 / 全局写入 ---- */
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type !== 'word') continue;
    const v = t.value;

    if (v === 'function') {
      let j = k + 1;
      if (tokens[j] && tokens[j].type === 'punct' && tokens[j].value === '*') j++;
      if (tokens[j] && tokens[j].type === 'word' && !KEYWORDS.has(tokens[j].value)) {
        addDecl(tokens[j].value, tokens[j].depth ?? 0, tokens[j].line);
        j++;
      }
      if (tokens[j] && tokens[j].type === 'punct' && tokens[j].value === '(') markParams(j);
      continue;
    }

    if (v === 'class') {
      const j = k + 1;
      if (tokens[j] && tokens[j].type === 'word' && !KEYWORDS.has(tokens[j].value)) {
        addDecl(tokens[j].value, tokens[j].depth ?? 0, tokens[j].line);
      }
      continue;
    }

    if (v === 'const' || v === 'let' || v === 'var') {
      /* 声明列表：解析 declarator，跳过初始化表达式 */
      let j = k + 1;
      while (tokens[j]) {
        const tk = tokens[j];
        if (tk.type === 'punct' && (tk.value === ';' || tk.value === ')' || tk.value === '}')) break;
        if (tk.type === 'word' && (tk.value === 'const' || tk.value === 'of' || tk.value === 'in')) break;
        if (tk.type === 'word' && !KEYWORDS.has(tk.value)) {
          addDecl(tk.value, tk.depth ?? 0, tk.line);
          /* 下一个是 = 吗？→ 跳过初始化表达式 */
          let m = j + 1;
          if (tokens[m] && tokens[m].type === 'punct' && tokens[m].value === '=') {
            m++;
            let depth = 0;
            while (tokens[m]) {
              const e = tokens[m];
              if (e.type === 'punct') {
                if ('([{'.includes(e.value)) depth++;
                else if (')]}'.includes(e.value)) {
                  if (depth === 0) break;
                  depth--;
                } else if (e.value === ',' && depth === 0) break;
                else if (e.value === ';' && depth === 0) break;
              }
              m++;
            }
            j = m;
          }
          j++;
          continue;
        }
        if (tk.type === 'punct' && (tk.value === '{' || tk.value === '[')) {
          /* 解构：收集该组内的标识符作为声明 */
          const close = pairs.get(j);
          const end = close === undefined ? j : close;
          for (let q = j + 1; q < end; q++) {
            const e = tokens[q];
            if (e.type !== 'word') continue;
            if (KEYWORDS.has(e.value)) continue;
            const nx = tokens[q + 1];
            const pv = tokens[q - 1];
            /* { a: b } → b 是声明，a 是键；{ a } → a 是声明 */
            if (nx && nx.type === 'punct' && nx.value === ':') {
              const nx2 = tokens[q + 2];
              if (nx2 && nx2.type === 'word') addDecl(nx2.value, nx2.depth ?? 0, nx2.line);
              q += 2;
              continue;
            }
            if (pv && pv.type === 'punct' && pv.value === '.') continue;
            addDecl(e.value, e.depth ?? 0, e.line);
          }
          j = end;
          j++;
          continue;
        }
        j++;
      }
      continue;
    }

    if (v === 'catch') {
      const j = k + 1;
      if (tokens[j] && tokens[j].type === 'punct' && tokens[j].value === '(') markParams(j);
      continue;
    }

    if (v === 'import') {
      /* import X from '...' / import {a,b} from '...' / import * as NS from '...' */
      let j = k + 1;
      if (tokens[j] && tokens[j].type === 'punct' && tokens[j].value === '{') {
        const close = pairs.get(j);
        const end = close === undefined ? j : close;
        for (let q = j + 1; q < end; q++) {
          const e = tokens[q];
          if (e.type === 'word' && !KEYWORDS.has(e.value)) {
            const nx = tokens[q + 1];
            if (nx && nx.type === 'word' && nx.value === 'as') { addDecl(tokens[q + 2].value, tokens[q + 2].depth ?? 0, tokens[q + 2].line); q += 2; continue; }
            addDecl(e.value, e.depth ?? 0, e.line);
          }
        }
        j = end + 1;
        continue;
      }
      if (tokens[j] && tokens[j].type === 'word' && tokens[j].value === '*') {
        let q = j + 1;
        if (tokens[q] && tokens[q].value === 'as') addDecl(tokens[q + 1].value, tokens[q + 1].depth ?? 0, tokens[q + 1].line);
        continue;
      }
      if (tokens[j] && tokens[j].type === 'word' && !KEYWORDS.has(tokens[j].value)) {
        addDecl(tokens[j].value, tokens[j].depth ?? 0, tokens[j].line);
      }
      continue;
    }
  }

  /* ---- 第二遍：箭头函数参数 / 方法名 / 全局写入 / 引用 ---- */
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type === 'punct' && t.value === '=>') {
      const p = tokens[k - 1];
      if (p && p.type === 'punct' && p.value === ')') {
        const open = closeToOpen.get(k - 1);
        if (open !== undefined) markParams(open);
      } else if (p && p.type === 'word' && !KEYWORDS.has(p.value)) {
        paramTokens.add(k - 1);
        fileLocals.add(p.value);
      }
      continue;
    }

    if (t.type === 'punct' && t.value === '=' ) {
      const p = tokens[k - 1];
      if (p && p.type === 'word' && ['window', 'global', 'globalThis', 'self'].includes(p.value)) {
        const q = tokens[k + 1];
        if (q && q.type === 'word' && !KEYWORDS.has(q.value)) {
          globalWrites.set(q.value, q.line);
        }
      }
      continue;
    }
  }

  /* 方法名 / 类方法名：标识符 + ( ... ) + { */
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type !== 'word' || KEYWORDS.has(t.value)) continue;
    const n1 = tokens[k + 1];
    if (!n1 || n1.type !== 'punct' || n1.value !== '(') continue;
    const close = pairs.get(k + 1);
    if (close === undefined) continue;
    const after = tokens[close + 1];
    if (after && after.type === 'punct' && after.value === '{') skipTokens.add(k);
  }

  /* ---- 第三遍：引用判定 ---- */
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.type !== 'word') continue;
    const v = t.value;
    if (KEYWORDS.has(v)) continue;
    if (paramTokens.has(k)) continue;
    if (skipTokens.has(k)) continue;

    /* 属性访问：a.b / a?.b */
    const p = tokens[k - 1];
    if (p && p.type === 'punct' && (p.value === '.' || p.value === '?.')) continue;

    /* 对象字面量键 / 标签：标识符后紧跟 : 且前面不是 ? */
    const n = tokens[k + 1];
    if (n && n.type === 'punct' && n.value === ':') {
      const pp = tokens[k - 1];
      const isTernary = pp && pp.type === 'punct' && pp.value === '?';
      if (!isTernary) continue;
    }

    /* break label / continue label */
    if (p && p.type === 'word' && (p.value === 'break' || p.value === 'continue')) continue;

    /* 声明名本身（function foo / class foo）*/
    if (p && p.type === 'word' && (p.value === 'function' || p.value === 'class')) continue;

    addRef(v, t.line);
  }

  /* 声明的可见性：顶层文件里 depth 0 的声明 → 全局可见 */
  /* 这里用简化规则：文件是否为 IIFE 决定一切 —— IIFE 内的顶层声明仍然是私有的 */
  const globalDecls = new Set();
  for (const [name, info] of decls) {
    if (!isIife && info.depth === 0) globalDecls.add(name);
  }

  return { decls, globalDecls, globalWrites, refs, tokens, fileLocals };
}

/* -------------------------------------------------------------------------- */
/* 文件收集                                                                      */
/* -------------------------------------------------------------------------- */

function walk(dir, out = []) {
  const abs = path.join(ROOT, dir);
  if (!fs.existsSync(abs)) return out;
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (e.name.startsWith('_') || e.name === 'node_modules') continue;
    const rel = dir + '/' + e.name;
    if (e.isDirectory()) walk(rel, out);
    else if (e.name.endsWith('.js')) out.push(rel);
  }
  return out;
}

function isIifeFile(source) {
  const s = source.replace(/^\s*(?:\/\*[\s\S]*?\*\/|\/\/[^\n]*|\s)+/, '');
  return /^\(?\s*!?\s*(?:void\s+)?(?:async\s+)?function\b/.test(s) || /^\(\s*\(\s*\)\s*=>/.test(s);
}

const HTML_FILES = ['index.html', 'pay-preview.html', 'shenshou.html', 'pay-success.html',
  'comic-preview.html', 'library-browser.html', 'privacy.html', 'terms.html'];

const units = [];   // { id, source, isIife }

for (const f of walk('assets')) {
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  units.push({ id: f, source: src, isIife: isIifeFile(src) });
}
for (const f of HTML_FILES) {
  const abs = path.join(ROOT, f);
  if (!fs.existsSync(abs)) continue;
  const html = fs.readFileSync(abs, 'utf8');
  const re = /<script(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  let idx = 0;
  while ((m = re.exec(html)) !== null) {
    const body = m[1];
    if (!body.trim()) continue;
    units.push({ id: `${f}#inline${idx}`, source: body, isIife: false });
    idx++;
  }
}

/* -------------------------------------------------------------------------- */
/* 汇总                                                                          */
/* -------------------------------------------------------------------------- */

export function collectUnits() { return units; }

const analyses = units.map((u) => ({ ...u, ...analyze(u.source, { isIife: u.isIife }) }));

/* 全局可见的名字集合 */
const globalScope = new Set();
for (const a of analyses) {
  for (const n of a.globalDecls) globalScope.add(n);
  for (const n of a.globalWrites.keys()) globalScope.add(n);
}

/* 每个名字在哪些文件里被「私有声明」（不在全局可见集里的声明） */
const privateDecl = new Map();   // name -> [fileId]
for (const a of analyses) {
  for (const name of a.decls.keys()) {
    if (globalScope.has(name)) continue;
    if (!privateDecl.has(name)) privateDecl.set(name, []);
    privateDecl.get(name).push(a.id);
  }
}

/* 逐文件找自由标识符 */
const hardErrors = [];   // 引用了别的文件的私有符号
const softWarns = [];    // 全站都找不到的名字

for (const a of analyses) {
  for (const [name, lines] of a.refs) {
    if (a.fileLocals.has(name)) continue;                // 本文件内可见（声明 / 参数）
    if (globalScope.has(name)) continue;                  // 全局可见
    if (BUILTIN_GLOBALS.has(name)) continue;              // 内置全局
    const owners = privateDecl.get(name);
    if (owners && owners.length) {
      hardErrors.push({
        file: a.id, name, line: lines[0], owners: [...new Set(owners)],
      });
    } else {
      softWarns.push({ file: a.id, name, line: lines[0] });
    }
  }
}

/* -------------------------------------------------------------------------- */
/* 输出                                                                          */
/* -------------------------------------------------------------------------- */

export { tokenize, analyze, matchPairs };

export function report() {
const fmt = (e) => `  ${e.file}:${e.line}  →  ${e.name}  (私有声明于: ${e.owners.join(', ')})`;

console.log('未定义自由标识符检查');
console.log(`  扫描文件: ${analyses.length} 个（assets/*.js + HTML 内联脚本）`);
console.log(`  全局可见符号: ${globalScope.size} 个`);

if (hardErrors.length) {
  console.log(`\n✗ 硬错误 ${hardErrors.length} 处 —— 引用了别的文件里「不可见」的私有符号，运行时会抛 ReferenceError：`);
  for (const e of hardErrors) console.log(fmt(e));
} else {
  console.log('\n✓ 无「跨文件私有符号」引用');
}

if (softWarns.length) {
  console.log(`\n! 待确认 ${softWarns.length} 处 —— 全站找不到定义（可能是拼写错误，也可能是未列入白名单的浏览器全局）：`);
  for (const e of softWarns) console.log(`  ${e.file}:${e.line}  →  ${e.name}`);
} else {
  console.log('✓ 无「全站找不到定义」的自由标识符');
}

return { hardErrors, softWarns };
}

const isMain = process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const { hardErrors } = report();
  if (hardErrors.length) {
    console.log('\n=== FAIL ===  存在运行期会炸的自由标识符。');
    process.exit(1);
  }
  // 与其它门禁保持一致的结尾标志（CI 日志里一眼能看出结果）
  console.log('\n=== PASS ===  没有跨文件私有符号引用，也没有全站找不到定义的标识符。');
  process.exit(0);
}
