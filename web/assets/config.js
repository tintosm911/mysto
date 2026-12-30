/* 天机阁 · 全站运行时配置（唯一真相源）
 *
 * API 基址三态（spec §5.5）：
 *   ''（空串）  → 演示模式，一个网络请求都不发
 *   '/api'      → 同域反代（正式上线推荐，静态站与 API 同源）
 *   绝对地址    → 跨域后端（需后端 ALLOWED_ORIGINS 放行本域）
 *
 * 注意：不能用「取值 || 默认值」—— 空串是 falsy，那样会把
 * 「留空 = 演示模式」变成「留空 = 照样连默认域名」，进而在演示模式下把出生资料
 * POST 到第三方域名（spec §3.3 要求同域反代）。
 *
 * 用法：<script src="assets/config.js"></script> 之后 inline 覆盖
 *       window.TIANJI_API_BASE = '/api';
 */
(function () {
  'use strict';
  var raw = window.TIANJI_API_BASE;
  if (raw === undefined || raw === null) raw = '';
  window.TIANJI_API_BASE = String(raw);

  window.TIANJI_API = {
    /** 当前 API 基址（实时读，改了立刻生效） */
    base: function () { return window.TIANJI_API_BASE; },
    /** 是否演示模式（基址为空） */
    demo: function () { return window.TIANJI_API_BASE === ''; },
    /**
     * 拼完整 URL —— 全站唯一真相源。
     * 其他脚本（pay.js / wish.js / chat.js）一律调它，**不要自己拼字符串**。
     *
     * 路径一律写全（'/api/chat'），基址是「API 根」。四种基址都要拼对：
     *   ''                  → '/api/chat'          （演示模式，不发请求）
     *   '/api'              → '/api/chat'          （同域反代，正式上线推荐）
     *   'https://x.com'     → 'https://x.com/api/chat'
     *   'https://x.com/api' → 'https://x.com/api/chat'
     *
     * ★ 这里曾经踩过一个坑，代价很大，记下来别再踩：
     *   基址 '/api' 与路径 '/api/xxx' 直接相加 → '/api/api/xxx'。
     *   演示模式（基址为空）恰好拼对，所以这个 bug 在开发期**一直不显形**，
     *   一旦部署注入 '/api'，全站接口（聊天 / 支付 / 许愿池）集体 404。
     *   所以规则是：基址已经以 /api 结尾时，路径里的 /api 不再重复加。
     */
    url: function (path) {
      var b = window.TIANJI_API_BASE || '';
      if (!b) return path;                       // 演示模式：原样返回，交给调用方决定发不发
      var base = String(b).replace(/\/+$/, '');  // 去掉基址末尾多余的 /
      if (/\/api$/.test(base) && (path === '/api' || path.indexOf('/api/') === 0)) {
        return base + path.slice(4);             // 基址已含 /api，别再加一遍
      }
      return base + path;
    }
  };
})();
