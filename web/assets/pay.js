/* 天机阁 · 支付模块
 *
 * 覆盖 spec：
 *   §6.3 权益查询（今日免费详批 / 详批剩余 N 次）
 *   §6.4 前端付费窗（三档并排 + D1 + D3 + terms 链接）
 *   §6.5 支付后回跳（?up=1 → 刷新权益 → 立即恢复详批）
 *
 * 依赖：assets/config.js（API 基址）、assets/compliance.js（声明文案）、assets/pay.css
 * 暴露：window.TJPay
 */
(function () {
  'use strict';

  var K = window.TJCompliance || {};
  var D1 = K.D1 || '';
  var D3 = K.D3 || '';

  var State = {
    access: null,        // 最近一次 /api/access 结果
    orderId: null,       // 当前跟踪的订单
    timer: null,         // 轮询定时器
    payWindow: null,     // 收银台新窗口
    created: false,      // 付费窗容器是否已建
    onPaid: null         // 本次支付的完成回调（许愿池等「后端已下单」场景用）
  };

  /* ============================================================
   * 基础
   * ============================================================ */
  function apiBase() { return window.TIANJI_API_BASE || ''; }
  function isDemo() { return apiBase() === ''; }
  /** 拼 URL 一律走 config.js 的唯一真相源
   *  （自己拼 base + path 会在基址 '/api' 时拼出 '/api/api/xxx'） */
  function url(p) { return window.TIANJI_API.url(p); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function money(n, currency) {
    if (currency === 'CNY') return '¥' + Number(n).toFixed(n % 1 === 0 ? 0 : 2);
    return '$' + Number(n).toFixed(2);
  }

  /** 演示模式下的兜底价格表（真实价格以后端 /api/products 为准，
   *  tests/pay.test.mjs 会把这里与后端 PRODUCTS 逐项比对，漂移即红） */
  var DEMO_PRODUCTS = [
    { key: 'single', name: '单次详批', description: '1 次完整八字 / 紫微 / 解梦 / 起卦详批', cny_price: 9.9, usd_price: 1.5, duration_days: null, icon: '🔮' },
    { key: 'monthly', name: '月度会员', description: '30 天无限次问命', cny_price: 29, usd_price: 4, duration_days: 30, icon: '📅' },
    { key: 'yearly', name: '年度会员', description: '365 天无限次问命', cny_price: 299, usd_price: 39, duration_days: 365, icon: '🎁' }
  ];

  /* ============================================================
   * 权益
   * ============================================================ */
  /** 查访问权。演示模式返回 demo 标记，不发请求 */
  function access() {
    if (isDemo()) {
      return Promise.resolve({
        demo: true, allowed: true, mode: 'demo', is_member: false,
        remaining: null, unlocks_remaining: 0,
        daily_free_remaining: null, daily_free_total: 1, need_purchase: false
      });
    }
    return fetch(url('/api/access'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /** 产品列表（真实价格以后端为准） */
  function products() {
    if (isDemo()) return Promise.resolve(DEMO_PRODUCTS);
    return fetch(url('/api/products'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.products) return DEMO_PRODUCTS;
        return d.products.filter(function (p) {
          return p.type === 'single' || p.type === 'monthly' || p.type === 'yearly';
        });
      })
      .catch(function () { return DEMO_PRODUCTS; });
  }

  /** 额度文案：会员 / 详批剩余 N 次 / 今日免费详批 x/y */
  function quotaText(acc) {
    if (!acc) return '';
    if (acc.demo) return '演示模式 · 不消耗详批';
    if (acc.mode === 'member') return '会员 · 无限次问命';
    if (acc.remaining === 0) return '今日免费详批已用完';
    if (acc.unlocks_remaining > 0) return '详批剩余 ' + acc.remaining + ' 次';
    return '今日免费详批 ' + (acc.daily_free_total - acc.daily_free_remaining) + '/' + acc.daily_free_total;
  }

  /** 渲染额度提示条到容器 */
  function renderQuota(el, acc) {
    if (!el) return;
    if (!acc) { el.hidden = true; return; }
    el.hidden = false;
    el.className = 'tj-quota' + (acc.demo ? ' is-demo' : '')
      + (acc.mode === 'member' ? ' is-member' : '')
      + (acc.need_purchase ? ' is-empty' : '');
    el.textContent = quotaText(acc);
  }

  /** 拉最新权益并渲染 */
  function refreshQuota(el) {
    return access().then(function (acc) {
      State.access = acc;
      renderQuota(el, acc);
      return acc;
    });
  }

  /* ============================================================
   * 下单
   * ============================================================ */
  /** 创建订单 → {order_id, channel, pay_url|checkout_url|hosted_url, qr_code, amount, currency} */
  function createOrder(productKey, opts) {
    opts = opts || {};
    var body = {
      product_key: productKey,
      channel: opts.channel || 'auto',
      currency_hint: opts.currencyHint || 'auto'
    };
    if (opts.returnUrl) body.return_url = opts.returnUrl;
    return fetch(url('/api/pay/create'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body)
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (d) {
        if (!r.ok) {
          var msg = '创建订单失败';
          if (d && d.detail) {
            msg = typeof d.detail === 'string' ? d.detail : (d.detail.message || msg);
          }
          var err = new Error(msg);
          err.detail = d && d.detail;
          throw err;
        }
        return d;
      });
    });
  }

  /** 查订单状态 */
  function orderStatus(orderId) {
    return fetch(url('/api/orders'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        var list = (d && d.orders) || [];
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === orderId) return list[i];
        }
        return null;
      })
      .catch(function () { return null; });
  }

  /* ============================================================
   * 付费窗
   * ============================================================ */
  function ensurePaywall() {
    if (State.created && document.getElementById('tj-pay-mask')) return document.getElementById('tj-pay-mask');
    var mask = document.createElement('div');
    mask.className = 'tj-pay-mask';
    mask.id = 'tj-pay-mask';
    mask.setAttribute('role', 'dialog');
    mask.setAttribute('aria-modal', 'true');
    mask.setAttribute('aria-label', '付费窗');
    mask.innerHTML =
      '<div class="tj-pay-card">' +
      '  <button class="tj-pay-close" type="button" aria-label="关闭">×</button>' +
      '  <h3 class="tj-pay-title"></h3>' +
      '  <p class="tj-pay-sub"></p>' +
      '  <div class="tj-pay-tiers"></div>' +
      '  <div class="tj-pay-state"></div>' +
      '  <div class="tj-pay-legal">' +
      '    <p class="tj-pay-d1"></p>' +
      '    <p class="tj-pay-d3"></p>' +
      '    <p><a href="terms.html">服务条款与退款政策</a> · <a href="privacy.html">隐私政策</a></p>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closePaywall();
    });
    mask.querySelector('.tj-pay-close').addEventListener('click', closePaywall);
    State.created = true;
    return mask;
  }

  /**
   * 打开付费窗
   * @param {object} detail 402 响应体（含 products / message / quota_reset_note）
   */
  function openPaywall(detail) {
    detail = detail || {};
    var mask = ensurePaywall();
    mask.classList.add('show');

    mask.querySelector('.tj-pay-title').textContent = detail.message || '今日免费详批已用完';
    mask.querySelector('.tj-pay-sub').textContent =
      (detail.quota_reset_note || '每日 0 点（UTC+8）重置') + ' · 签卡免费，AI 深度解读收费';
    // 声明文案取自 compliance.js 真相源，不硬编码副本
    mask.querySelector('.tj-pay-d1').textContent = D1;
    mask.querySelector('.tj-pay-d3').textContent = D3;
    mask.querySelector('.tj-pay-state').textContent = '';
    mask.querySelector('.tj-pay-state').className = 'tj-pay-state';

    var tiers = mask.querySelector('.tj-pay-tiers');
    var list = detail.products && detail.products.length ? detail.products : null;
    var draw = function (ps) {
      tiers.innerHTML = ps.map(function (p) {
        var featured = p.key === 'monthly' ? ' is-featured' : '';
        var price = p.cny_price != null ? money(p.cny_price, 'CNY')
          : (p.usd_price != null ? money(p.usd_price, 'USD') : '—');
        return '<div class="tj-pay-tier' + featured + '" data-key="' + esc(p.key) + '">' +
          '  <div class="tj-pay-tier-name">' + esc(p.icon || '') + ' ' + esc(p.name) + '</div>' +
          '  <div class="tj-pay-tier-price">' + price + '</div>' +
          '  <div class="tj-pay-tier-desc">' + esc(p.description || '') + '</div>' +
          '  <button class="tj-pay-buy" type="button">立即购买</button>' +
          '</div>';
      }).join('');
      tiers.querySelectorAll('.tj-pay-buy').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var key = btn.closest('.tj-pay-tier').getAttribute('data-key');
          buy(key);
        });
      });
    };

    if (list) { draw(list); }
    else { products().then(draw); }

    return mask;
  }

  function closePaywall() {
    var mask = document.getElementById('tj-pay-mask');
    if (mask) mask.classList.remove('show');
    stopPolling();
  }

  function setState(html, cls) {
    var box = document.querySelector('#tj-pay-mask .tj-pay-state');
    if (!box) return;
    box.innerHTML = html || '';
    box.className = 'tj-pay-state' + (cls ? ' ' + cls : '');
  }

  /* ============================================================
   * 购买流程
   * ============================================================ */
  function buy(productKey) {
    if (isDemo()) {
      setState('演示模式：未连接支付后端，无法发起真实支付。<br>' +
        '上线后此处会跳转第三方收银台（虎皮椒 / LemonSqueezy / Coinbase Commerce），' +
        '支付完成后详批自动恢复。', 'is-error');
      return Promise.resolve(null);
    }

    // 先同步开空白窗口 —— 等 fetch 回来再跳转，避免被浏览器当弹窗拦掉
    var w = window.open('', '_blank');
    if (w) {
      State.payWindow = w;
      try {
        w.document.write('<title>正在前往收银台…</title><body style="font-family:sans-serif;background:#07021a;color:#b8b0c8;padding:40px">正在前往收银台…</body>');
        w.document.close();
      } catch (e) { /* 忽略：跨域时写不进去，后面用 location 跳转 */ }
    }

    setState('正在创建订单…');
    document.querySelectorAll('#tj-pay-mask .tj-pay-buy').forEach(function (b) { b.disabled = true; });

    return createOrder(productKey, { returnUrl: currentReturnUrl() })
      .then(function (order) {
        State.orderId = order.order_id;
        var payUrl = order.pay_url || order.checkout_url || order.hosted_url || '';
        var currency = order.currency || 'CNY';
        var amount = order.amount;

        var html = '订单号 <code>' + esc(order.order_id) + '</code> · 金额 ' + money(amount, currency) +
          '<br>渠道：' + esc(order.channel) + '。请在新标签页完成支付，支付成功后本页会自动恢复详批。';
        if (order.qr_code && /^https?:|^data:/.test(order.qr_code)) {
          html += '<img class="tj-pay-qr" src="' + esc(order.qr_code) + '" alt="支付二维码"/>';
        }
        if (payUrl) {
          html += '<div class="tj-pay-actions">' +
            '<a class="tj-pay-link" href="' + esc(payUrl) + '" target="_blank" rel="noopener">打开收银台 →</a>' +
            '<button class="tj-pay-again" type="button">我已支付，查一下</button>' +
            '</div>';
        } else {
          html += '<div class="tj-pay-actions"><button class="tj-pay-again" type="button">我已支付，查一下</button></div>';
        }
        setState(html);

        if (payUrl && State.payWindow && !State.payWindow.closed) {
          try { State.payWindow.location.href = payUrl; } catch (e) { /* 忽略 */ }
        }

        document.querySelectorAll('#tj-pay-mask .tj-pay-buy').forEach(function (b) { b.disabled = false; });

        var again = document.querySelector('#tj-pay-mask .tj-pay-again');
        if (again) again.addEventListener('click', checkPaid);

        startPolling();
        return order;
      })
      .catch(function (err) {
        document.querySelectorAll('#tj-pay-mask .tj-pay-buy').forEach(function (b) { b.disabled = false; });
        if (State.payWindow && !State.payWindow.closed) { try { State.payWindow.close(); } catch (e) { } }
        setState('下单失败：' + esc(err.message || err), 'is-error');
        return null;
      });
  }

  /** 当前页作为回跳地址（支付成功后带 ?up=1 回来刷新权益） */
  function currentReturnUrl() {
    try {
      var u = new URL(window.location.href);
      u.searchParams.set('up', '1');
      return u.toString();
    } catch (e) {
      return '';
    }
  }

  /** 手动查一次订单状态 */
  function checkPaid() {
    if (!State.orderId) return Promise.resolve(null);
    return orderStatus(State.orderId).then(function (o) {
      if (o && o.status === 'paid') {
        onPaid();
        return o;
      }
      setState('订单 ' + esc(State.orderId) + ' 当前状态：' + esc((o && o.status) || '查询失败') +
        '。<br>若已付款，请稍候几秒再点一次；渠道回调通常在 1 分钟内到达。');
      return o;
    });
  }

  function onPaid() {
    stopPolling();
    setState('已收到付款，详批已恢复。可以继续问命了。', 'is-ok');
    refreshQuota(document.querySelector('#tj-quota'));
    if (typeof window.onTianjiPaid === 'function') {
      try { window.onTianjiPaid(State.orderId); } catch (e) { /* 忽略 */ }
    }
    // 本次支付的完成回调（许愿池：支付成功 → 心愿入池 + 刷新愿望墙）
    if (typeof State.onPaid === 'function') {
      try { State.onPaid(State.orderId); } catch (e) { /* 忽略 */ }
    }
    setTimeout(closePaywall, 1600);
  }

  /**
   * 展示「后端已经创建好的订单」的收银台 + 轮询。
   * 与 buy() 的区别：订单是别处创建的（许愿池调 /api/wish/cast），
   * 这里只负责把收银台摆出来并盯住支付状态。
   * @param {object} payData 后端返回的 pay 对象（pay_url / checkout_url / hosted_url / qr_code / amount / currency / channel）
   * @param {object} opts {orderId, title, hint, onPaid}
   */
  function payPrepared(payData, opts) {
    opts = opts || {};
    payData = payData || {};
    var mask = ensurePaywall();
    mask.classList.add('show');

    if (opts.title) mask.querySelector('.tj-pay-title').textContent = opts.title;
    if (opts.hint) mask.querySelector('.tj-pay-sub').textContent = opts.hint;
    mask.querySelector('.tj-pay-d1').textContent = D1;
    mask.querySelector('.tj-pay-d3').textContent = D3;

    State.orderId = opts.orderId || payData.order_id || '';
    State.onPaid = typeof opts.onPaid === 'function' ? opts.onPaid : null;

    var payUrl = payData.pay_url || payData.checkout_url || payData.hosted_url || '';
    var currency = payData.currency || 'CNY';
    var html = '订单号 <code>' + esc(State.orderId) + '</code>';
    if (payData.amount != null) html += ' · 金额 ' + money(payData.amount, currency);
    if (payData.channel) html += '<br>渠道：' + esc(payData.channel) + '。';
    if (payData.qr_code && /^https?:|^data:/.test(payData.qr_code)) {
      html += '<img class="tj-pay-qr" src="' + esc(payData.qr_code) + '" alt="支付二维码"/>';
    }
    html += '<div class="tj-pay-actions">';
    if (payUrl) {
      html += '<a class="tj-pay-link" href="' + esc(payUrl) + '" target="_blank" rel="noopener">打开收银台 →</a>';
    }
    html += '<button class="tj-pay-again" type="button">我已支付，查一下</button></div>';
    setState(html);

    if (payUrl && State.payWindow && !State.payWindow.closed) {
      try { State.payWindow.location.href = payUrl; } catch (e) { /* 忽略 */ }
    }
    var again = document.querySelector('#tj-pay-mask .tj-pay-again');
    if (again) again.addEventListener('click', checkPaid);

    startPolling();
    return true;
  }

  /* ---------- 轮询 ---------- */
  function startPolling() {
    stopPolling();
    State.timer = setInterval(function () {
      if (!State.orderId) { stopPolling(); return; }
      orderStatus(State.orderId).then(function (o) {
        if (o && o.status === 'paid') onPaid();
      });
    }, 4000);
  }

  function stopPolling() {
    if (State.timer) { clearInterval(State.timer); State.timer = null; }
  }

  /* ============================================================
   * 演示模式提示的显隐
   * ------------------------------------------------------------
   * 起因：index.html 里那行「演示模式：点击直接显示投币效果（不实际扣款）」
   * 是写死在 HTML 里的 —— 接上后端后它也不会消失，正式站上用户会在
   * 付款按钮正上方看到「不实际扣款」。对外可见的声明必须与实际一致。
   * 演示模式（TIANJI_API_BASE 为空）时保留这句提示。
   * ============================================================ */
  (function initDemoNotice() {
    if (isDemo()) return;
    var el = document.getElementById('wishDemoNote');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  })();

  /* ============================================================
   * 暴露
   * ============================================================ */
  window.TJPay = {
    access: access,
    products: products,
    refreshQuota: refreshQuota,
    renderQuota: renderQuota,
    quotaText: quotaText,
    createOrder: createOrder,
    orderStatus: orderStatus,
    openPaywall: openPaywall,
    closePaywall: closePaywall,
    checkPaid: checkPaid,
    payPrepared: payPrepared,
    isDemo: isDemo,
    apiBase: apiBase,
    url: url,
    DEMO_PRODUCTS: DEMO_PRODUCTS
  };
})();
