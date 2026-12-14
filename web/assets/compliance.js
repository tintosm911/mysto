/* =============================================================================
 * 天机阁 · 合规文案（单一真相源）
 * -----------------------------------------------------------------------------
 * 四条声明集中定义，各页面与签卡统一引用，避免口径漂移。
 *   D0 品牌定位声明（2026-12-14 新增）· D1 娱乐性质 · D2 数据处理 · D3 退款政策
 * 法律依据与落点清单见
 *   docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md §4
 *   docs/superpowers/specs/2026-12-14-positioning-and-verifiable-calculation-design.md §2
 *
 * ⚠ 任何声明文本在写入前必须先在代码里核实为真。
 *   2026-11-09 核实结论：排盘在浏览器本地计算（engines.js），
 *   但 chat 请求会携带 user_profile（含出生日期）发到后端并拼进 LLM 提示词
 *   （server.py:132 → agent.py:249 → prompts/system.py:54-57）。
 *   因此 D2 不得写成「数据不上传服务器」。
 *
 *   2026-11-09 补充核实（Task 3 落位前）：
 *   · 全站仅 assets/chat.js 发网络请求（/api/chat、/api/tts、/api/voices、
 *     /api/health），其余排盘模块（engines.js 八字/紫微/奇门/农历、
 *     tarot-data.js 塔罗、data/hexagrams.js 易经、data/shengxiao.js 星座）
 *     均为本地计算或本地查表 → D2「浏览器本地」成立。
 *   · 全站无广告与行为追踪脚本（已扫 gtag/analytics/umami/hotjar/fbq 等），
 *     唯一第三方请求为 Google Fonts CDN → terms.html §2 据实披露。
 *   · AI 对话路径的排盘由服务端算法计算（tools/bazi.py、tools/zwei.py），
 *     非浏览器本地 → D1 不写「本地」，terms.html §1/§2 据实区分两条路径。
 *
 *   2026-11-09 D1 修订：补入「心理」与「不替代专业心理咨询与危机干预支持」。
 *   依据 = MysticX.AI App Store 条款结构（medical / legal / financial /
 *   psychological / therapeutic / crisis support）与其面对的同类拒付风险；
 *   本站定位为「东方智慧空间 / 自我反思」，不做疗愈宣称，但主动声明不替代
 *   专业心理支持可降低被误判为「AI 心理疗愈」进而触发拒付与平台审核风险。
 * ========================================================================== */
(function (root) {
  'use strict';

  /** D1 娱乐性质声明（纽约 Penal Law §165.35 / FTC 要求） */
  var D1 = '排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、心理、财务或投资建议，不替代专业心理咨询与危机干预支持，也不保证任何结果。';

  /** D0 品牌定位声明（2026-12-14 新增）
   *  作用：把「免责」从页脚提到**品牌定位层** —— 用户在第一屏就应该知道
   *  这站是什么、不是什么、凭什么可信。
   *  与 D1 的分工：D0 是定位句（第一屏，说清差异与边界）；D1 是法律免责全文（页脚 + 付费窗）。
   *  D0 不得单独承担法律免责职能，必须与 D1 同时出现。 */
  var D0 = '排盘由算法算出，每一步都写得出；AI 只负责把它讲成好懂的话。这里不替你做决定，也不预言结果，只做一处可以安静自省的东方智慧空间。';

  /** D2 数据处理声明（精确表述：本地排盘 / 对话按需上传） */
  var D2 = '排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。';

  /** D3 退款政策（降拒付率；Stripe 要求商品描述与实际一致） */
  var D3 = '付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。';

  /** 签卡图内短版（19px 字号，字数需精简） */
  var D1_SHORT = '仅供娱乐与自我反思参考 · 不构成医疗/法律/心理/财务/投资建议';

  var API = {
    D0: D0,
    D1: D1,
    D2: D2,
    D3: D3,
    D1_SHORT: D1_SHORT,

    /** 按 id 取声明文本；未知 id 返回空串 */
    get: function (id) {
      if (id === 'D0') return D0;
      if (id === 'D1') return D1;
      if (id === 'D2') return D2;
      if (id === 'D3') return D3;
      if (id === 'D1_SHORT') return D1_SHORT;
      return '';
    },

    /** 生成页脚声明块 HTML（纯字符串，可在 node 中断言） */
    html: function () {
      return '<div class="tj-compliance" data-tj-compliance="1">'
        + '<p class="tj-c-d1">' + D1 + '</p>'
        + '<p class="tj-c-d2">' + D2 + '</p>'
        + '<p class="tj-c-d3">' + D3
        + ' <a class="tj-c-link" href="terms.html">服务条款与退款政策</a></p>'
        + '</div>';
    },

    /** 挂载到目标元素（幂等，重复调用不重复插入） */
    mount: function (el) {
      if (!el || typeof el.insertAdjacentHTML !== 'function') return false;
      if (el.querySelector('[data-tj-compliance]')) return false;
      el.insertAdjacentHTML('beforeend', API.html());
      return true;
    }
  };

  if (typeof module === 'object' && module.exports) module.exports = API;
  if (root) root.TJCompliance = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
