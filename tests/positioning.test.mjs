/* 天机阁 · 定位层 + 可验证计算 + 农历范围守卫 门禁（2026-12-09）
 *
 * 起因：P0 改版把「免责」从页脚提到品牌定位层，并把「四柱怎么算出来的」摊开给用户看。
 * 同时在核查过程中挖出一条真缺陷：站内农历表只覆盖 1900-01-31 ~ 2101-01-28，
 * 表外的日期此前会被**编造**（表头前算出负日，表尾后按「348 天年」凭空造农历），
 * 会污染紫微命宫 / 称骨骨重 / 万年历。
 *
 * 本文件锁死三件事：
 *   一、定位层：D0 必须在 hero 与 terms 各出现且**逐字一致**；D1 不得因此消失。
 *   二、可验证计算：八字结果必须调引擎的 explain()，且 explain 的推导数字必须可复算。
 *   三、范围守卫：引擎在表外返回 null；**每一个**调用点都必须有空值保护。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const require = createRequire(import.meta.url);

const home = read('index.html');
const terms = read('terms.html');
const script = read('assets/script.js');
const chat = read('assets/chat.js');
const compliance = require(path.join(ROOT, 'assets/compliance.js'));

/* ---- 加载站内引擎 ---- */
const ctx = { console };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(read('assets/engines.js'), ctx);
const M = ctx.TJMystic;
assert.ok(M && M.bazi && M.lunar && M.zwei, 'TJMystic 未加载');

/* ============================================================
 * 一、定位层
 * ============================================================ */

test('D0 定位声明存在且非空', () => {
  assert.ok(compliance.D0, 'compliance.js 未定义 D0');
  assert.ok(compliance.D0.length >= 30, 'D0 过短，撑不起定位声明');
  assert.equal(compliance.get('D0'), compliance.D0, 'get("D0") 与 D0 不一致');
});

test('D0 在主站 hero 与服务条款页各出现且逐字一致（恰好一次）', () => {
  for (const [name, src] of [['index.html', home], ['terms.html', terms]]) {
    const marker = 'data-tj-d0="1"';
    const n = src.split(marker).length - 1;
    assert.equal(n, 1, name + ' 的 D0 标记应恰好出现 1 次，实际 ' + n);
    assert.ok(src.includes(compliance.D0), name + ' 未逐字包含 D0（口径漂移）');
  }
});

test('D0 提到定位层后，D1 仍然必须保留（页脚 / 签页 / 支付页）', () => {
  assert.ok(home.includes(compliance.D1), 'index.html 页脚丢失 D1');
  assert.ok(read('shenshou.html').includes(compliance.D1), 'shenshou.html 丢失 D1');
  assert.ok(read('pay-preview.html').includes(compliance.D1), 'pay-preview.html 丢失 D1');
});

test('首屏定位文案已从「替你求答案」改成「把依据摊开」', () => {
  // 旧文案：问天机 / 问心念 / 问前路 / 寻一处属于你的答案 / 照见内在的答案
  for (const old of ['问 天 机', '问 心 念', '问 前 路', '寻 一 处 属 于 你 的 答 案', '照 见 内 心 的 答 案']) {
    assert.ok(!home.includes(old), '首页仍留旧承诺文案：' + old);
  }
  // 新定位三锚点
  assert.ok(home.includes('每 一 步 都 写 得 出 来'), '首页缺「每一步都写得出来」定位锚点');
  assert.ok(home.includes('不 替 你 决 定'), '首页缺「不替你决定」定位锚点');
  assert.ok(home.includes('排 盘 本 地'), '首页缺「排盘本地」定位锚点');
  assert.ok(home.includes('算 法 可 验'), '首页缺「算法可验」定位锚点');
});

test('head 的 title / description 已带定位与可验证关键词', () => {
  const title = (home.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
  const desc = (home.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
  assert.ok(title.includes('每一步都算得出'), 'title 缺可验证关键词：' + title);
  assert.ok(desc.includes('自省'), 'description 缺定位关键词：' + desc);
  assert.ok(desc.includes('每一步都写得出来'), 'description 缺可验证关键词：' + desc);
  // 旧 title / description 不得残留
  assert.ok(!title.includes('三术合参 |'), 'title 仍是旧版');
  assert.ok(!desc.includes('问天机'), 'description 仍是旧版');
});

/* ============================================================
 * 二、可验证计算
 * ============================================================ */

test('八字结果走引擎 explain() 渲染「计算依据」，前端不自己推算', () => {
  assert.ok(script.includes('buildBaziBasis'), 'script.js 缺少 buildBaziBasis');
  assert.ok(script.includes('TJMystic.bazi.explain('), 'script.js 未调用引擎 explain()');
  assert.ok(/计 算 依 据/.test(script), 'script.js 无「计 算 依 据」区块标题');
  // 前端不得出现自建的推算公式（避免第二套算法）
  assert.ok(!/mod\s*60/.test(script), 'script.js 出现自建 mod 60 推算 —— 应全部交给引擎');
  assert.ok(!/五虎遁|五鼠遁/.test(script), 'script.js 出现自建五虎遁/五鼠遁 —— 应全部交给引擎');
});

test('explain() 的推导数字可复算：日柱儒略日与 (JDN+49) mod 60 独立核对', () => {
  function jdn(y, m, d) {
    const a = Math.floor((14 - m) / 12);
    const yy = y + 4800 - a;
    const mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4)
      - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  const TG = '甲乙丙丁戊己庚辛壬癸'.split('');
  const DZ = '子丑寅卯辰巳午未申酉戌亥'.split('');
  for (const [y, m, d, h] of [[1990, 8, 15, 14], [2000, 1, 1, 0], [2023, 3, 22, 23], [2024, 2, 10, 7]]) {
    const e = M.bazi.explain(y, m, d, h);
    assert.ok(e, 'explain(' + [y, m, d, h] + ') 返回 null');
    assert.equal(e.日柱.儒略日, jdn(y, m, d), '儒略日与独立公式不符');
    const idx = (jdn(y, m, d) + 49) % 60;
    assert.equal(e.日柱.干支, TG[idx % 10] + DZ[idx % 12], '日柱与独立公式不符');
    assert.ok(e.日柱.序号推导.includes(String(e.日柱.儒略日)), '序号推导里没写儒略日');
  }
});

test('explain() 的口径三条齐全（含节气与真太阳时披露）', () => {
  const e = M.bazi.explain(1990, 8, 15, 14);
  assert.equal(e.口径.length, 3, '口径条数不是 3');
  const all = e.口径.join(' | ');
  assert.ok(all.includes('节气'), '口径未披露「不按节气分界」');
  assert.ok(all.includes('真太阳时'), '口径未披露「未做真太阳时校正」');
});

/* ============================================================
 * 三、农历范围守卫
 * ============================================================ */

test('引擎暴露农历表覆盖范围，且范围外返回 null（不编造）', () => {
  const r = M.lunar.范围;
  assert.ok(r, 'lunar.范围 未暴露');
  assert.equal(r.起始公历, '1900-01-31');
  assert.equal(r.结束公历, '2101-01-28');
  assert.equal(r.起始JDN, 2415051);
  assert.equal(r.结束JDN, 2488462);
  // 表外
  for (const d of [[1900, 1, 1], [1900, 1, 30], [2101, 1, 29], [2101, 2, 1], [2200, 1, 1]]) {
    assert.equal(M.lunar.solarToLunar(d[0], d[1], d[2]), null,
      d.join('-') + ' 应返回 null（表外无据，不予编造）');
  }
  // 边界（表内，不得误伤）
  assert.ok(M.lunar.solarToLunar(1900, 1, 31), '1900-01-31 是表内首日，不该被拒');
  assert.ok(M.lunar.solarToLunar(2101, 1, 28), '2101-01-28 是表内末日，不该被拒');
});

test('表外日期：紫微排盘与八字推导都返回 null，不抛异常', () => {
  assert.equal(M.zwei.buildChart(1900, 1, 1, 12, 1), null, '紫微表外应返回 null');
  assert.equal(M.bazi.explain(1900, 1, 1, 12), null, '八字推导表外应返回 null');
  assert.doesNotThrow(() => M.bazi.explain(2200, 1, 1, 12), '八字推导表外抛异常');
  assert.doesNotThrow(() => M.zwei.buildChart(2200, 1, 1, 12, 1), '紫微表外抛异常');
});

test('每一个农历 / 紫微调用点都有空值保护（表外不得让页面崩）', () => {
  const files = [['assets/script.js', script], ['assets/chat.js', chat]];
  const bad = [];
  for (const [name, src] of files) {
    for (const re of [/\.solarToLunar\s*\(/g, /\.buildChart\s*\(/g]) {
      let m;
      while ((m = re.exec(src))) {
        const after = src.slice(m.index, m.index + 320);
        if (!/if\s*\(!/.test(after)) {
          bad.push(name + ':' + src.slice(0, m.index).split('\n').length + ' → ' + after.split('\n')[0].trim());
        }
      }
    }
  }
  assert.equal(bad.length, 0,
    '以下调用点缺少空值保护（表外日期会让页面抛错）：\n  ' + bad.join('\n  '));
});

test('范围提示文案在站内统一（各模块口径一致）', () => {
  assert.ok(script.includes('lunarRangeNote'), 'script.js 缺少统一的范围提示函数');
  assert.ok(script.includes('站内农历表覆盖'), '范围提示文案缺失');
});
