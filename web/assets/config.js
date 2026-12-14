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
    /** 拼完整 URL */
    url: function (path) { return window.TIANJI_API_BASE + path; }
  };
})();
