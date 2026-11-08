/* =============================================================================
 * 天机阁 · 合规文案（单一真相源）
 * -----------------------------------------------------------------------------
 * 三条声明集中定义，各页面与签卡统一引用，避免口径漂移。
 * 法律依据与落点清单见
 *   docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md §4
 *
 * ⚠ 任何声明文本在写入前必须先在代码里核实为真。
 *   2026-11-09 核实结论：排盘在浏览器本地计算（engines.js），
 *   但 chat 请求会携带 user_profile（含出生日期）发到后端并拼进 LLM 提示词
 *   （server.py:132 → agent.py:249 → prompts/system.py:54-57）。
 *   因此 D2 不得写成「数据不上传服务器」。
 * ========================================================================== */
(function (root) {
  'use strict';

  /** D1 娱乐性质声明（纽约 Penal Law §165.35 / FTC 要求） */
  var D1 = '排盘由算法计算，AI 只负责把它讲成好懂的话。所有内容仅供文化娱乐与自我反思参考，不构成医疗、法律、财务或投资建议，也不保证任何结果。';

  /** D2 数据处理声明（精确表述：本地排盘 / 对话按需上传） */
  var D2 = '排盘推算在您的浏览器本地完成，不上传服务器；只有在您主动发起 AI 对话时，已登记的出生资料才会随对话发送至服务器，用于生成解读。';

  /** D3 退款政策（降拒付率；Stripe 要求商品描述与实际一致） */
  var D3 = '付款后 7 日内、未消耗的详批可申请全额退款；已消耗的详批不予退款。';

  /** 签卡图内短版（19px 字号，字数需精简） */
  var D1_SHORT = '仅供娱乐与自我反思参考 · 不构成医疗/法律/财务/投资建议';

  var API = {
    D1: D1,
    D2: D2,
    D3: D3,
    D1_SHORT: D1_SHORT,

    /** 按 id 取声明文本；未知 id 返回空串 */
    get: function (id) {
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
