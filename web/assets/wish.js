/* 天机阁 · 许愿池前端模块（接后端真实数据）
 *
 * 为什么要抽成共用模块
 * ====================
 * 此前许愿池有两套实现：
 *   · index.html → chat.js 里的旧版：点一下只播硬币动画、本地自增计数，
 *     愿望墙和排行榜是**写死的示例数据** —— 看着像在收费，实际一分钱没收；
 *   · pay-preview.html → 自己内联了一份新版：真的调后端，但和主页各写各的。
 * 后端 /api/wish/cast 等 5 个接口一直就绪（pay/wishes.py），
 * 是前端没接。现统一到这一份，两个页面共用。
 *
 * 铁律
 * ====
 * 1. 演示模式（TIANJI_API_BASE 为空）下**一个网络请求都不发**，
 *    也**不伪造任何数据**（不显示示例愿望、不自增心愿数与总额）。
 * 2. 愿望墙 / 排行榜 / 池统计只显示后端返回的真实数据。
 * 3. 心愿在**支付成功后**才进入池子（后端 orders.py 把 status 从 pending
 *    改成 cast），前端不提前显示。
 * 4. 后端只有 4 个 wish 商品（¥6 / ¥18 / ¥66 / ¥128），
 *    自定义金额无法下单 —— 提示要说清楚，不要假装能付。
 */
(function () {
  'use strict';

  // 后端 PRODUCTS 里实际存在的许愿档位
  var WISH_TIERS = { 6: 'wish_6', 18: 'wish_18', 66: 'wish_66', 128: 'wish_128' };
  var State = { amount: 6, tag: '综合', text: '' };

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

  /* ============================================================
   * 池子统计 / 愿望墙 / 愿望榜：只显示后端真实数据
   * ============================================================ */

  /** 两个页面的容器 id 不一样，两个都写上 */
  function setPoolText(ids, text) {
    if (typeof ids === 'string') ids = [ids];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    });
  }

  function emptyBox(cls, text) {
    return '<div class="' + cls + '" style="grid-column:1/-1;text-align:center;color:var(--ink-3);'
      + 'font-size:13px;padding:28px 0;">' + esc(text) + '</div>';
  }

  function renderWall(list) {
    var grid = document.getElementById('wishGrid');
    if (!grid) return;
    if (!list.length) {
      grid.innerHTML = emptyBox('wish-empty', '暂 时 没 有 人 许 愿');
      return;
    }
    grid.innerHTML = list.map(function (w) {
      var id = Number(w.id || 0);
      var n = Number(w.resonance || 0);
      return '<div class="wish-card-w">' +
        '<div class="wish-card-head">' +
        '<span class="wish-tag-mini">' + esc(w.category_emoji || '') + ' ' + esc(w.category || '') + '</span>' +
        '<span class="wish-amount-mini">¥' + (Number(w.amount_cents || 0) / 100).toFixed(0) + '</span>' +
        '</div>' +
        '<p class="wish-card-text">"' + esc(w.text || '') + '"</p>' +
        '<div class="wish-card-foot">' +
        '<span class="wish-card-time">' + esc(w.time_str || '') + '</span>' +
        '<span class="wish-card-cs wish-resonate" data-wish-id="' + id + '" role="button" tabindex="0"'
        + ' title="点一下共鸣">' + '🌟 ' + n + ' 共鸣</span>' +
        '</div>' +
        '<div class="wish-card-dz"><span style="color: var(--gold-1);">道长批：</span>'
        + esc(w.dazhang_reply || '') + '</div>' +
        '</div>';
    }).join('');
  }

  function renderLeaderboard(list) {
    var lb = document.getElementById('lbList');
    if (!lb) return;
    if (!list.length) {
      lb.innerHTML = '<div class="lb-empty" style="text-align:center;color:var(--ink-3);'
        + 'font-size:13px;padding:18px 0;">本 周 暂 无 榜 单</div>';
      return;
    }
    var medals = ['🥇', '🥈', '🥉'];
    var colors = ['gold', 'silver', 'bronze'];
    lb.innerHTML = list.map(function (item, i) {
      return '<div class="lb-item">' +
        '<span class="lb-rank' + (i < 3 ? ' ' + colors[i] : '') + '">' + (medals[i] || (i + 1)) + '</span>' +
        '<span class="lb-text">' + esc(item.text || '') + '</span>' +
        '<span class="lb-count">¥' + (Number(item.total_cents || 0) / 100).toLocaleString() + '</span>' +
        '</div>';
    }).join('');
  }

  /** 拉池统计 / 愿望墙 / 愿望榜（三个接口互不依赖，分开拉、分开降级） */
  function loadWishPool() {
    var grid = document.getElementById('wishGrid');
    var lb = document.getElementById('lbList');

    if (isDemo()) {
      // 演示模式：不发请求，也不编数据
      setPoolText(['wishPoolCount', 'poolTotal'], '—');
      setPoolText(['wishPoolTotal', 'poolAmount'], '—');
      if (grid) grid.innerHTML = emptyBox('wish-empty', '演 示 模 式 · 愿 望 墙 未 载 入');
      if (lb) {
        lb.innerHTML = '<div class="lb-empty" style="text-align:center;color:var(--ink-3);'
          + 'font-size:13px;padding:18px 0;">演 示 模 式 · 榜 单 未 载 入</div>';
      }
      return Promise.resolve(null);
    }

    fetch(url('/api/wishes/pool-stats'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) {
        if (!s) { setPoolText(['wishPoolCount', 'poolTotal'], '—'); setPoolText(['wishPoolTotal', 'poolAmount'], '—'); return; }
        setPoolText(['wishPoolCount', 'poolTotal'], Number(s.wish_count || 0).toLocaleString());
        setPoolText(['wishPoolTotal', 'poolAmount'], '¥' + Number(s.total_yuan || 0).toLocaleString());
      })
      .catch(function () {
        setPoolText(['wishPoolCount', 'poolTotal'], '—');
        setPoolText(['wishPoolTotal', 'poolAmount'], '—');
      });

    var wall = fetch(url('/api/wishes?limit=12'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        renderWall((d && d.wishes) || []);
        return d;
      })
      .catch(function () {
        if (grid) grid.innerHTML = emptyBox('wish-empty', '愿 望 墙 暂 时 无 法 载 入');
      });

    var board = fetch(url('/api/wishes/leaderboard?limit=5'), { credentials: 'include' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        renderLeaderboard((d && d.leaderboard) || []);
        return d;
      })
      .catch(function () {
        if (lb) {
          lb.innerHTML = '<div class="lb-empty" style="text-align:center;color:var(--ink-3);'
            + 'font-size:13px;padding:18px 0;">榜 单 暂 时 无 法 载 入</div>';
        }
      });

    return Promise.all([wall, board]);
  }

  /* ============================================================
   * 共鸣
   * ============================================================ */
  function resonate(wishId, el) {
    if (isDemo()) { wishHint('演 示 模 式：未连接支付后端，共鸣不会记录。', true); return Promise.resolve(null); }
    return fetch(url('/api/wish/' + encodeURIComponent(wishId) + '/resonance'), {
      method: 'POST',
      credentials: 'include'
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && el) el.textContent = '🌟 ' + Number(d.resonance || 0) + ' 共鸣';
        return d;
      })
      .catch(function () { wishHint('共 鸣 没 有 送 到，再试一次。', true); return null; });
  }

  /* ============================================================
   * 表单
   * ============================================================ */
  function wishHint(msg, isError) {
    var el = document.getElementById('wishHint');
    if (!el) return;
    el.textContent = msg || '';
    el.style.color = isError ? '#e0a0a5' : 'var(--ink-2)';
  }

  function selectWishAmt(el) {
    document.querySelectorAll('.wish-amt').forEach(function (a) { a.classList.remove('active'); });
    el.classList.add('active');
    var input = document.getElementById('wishCustomAmt');
    if (el.classList.contains('custom')) {
      State.amount = parseInt(input ? input.value : '', 10) || 0;
      if (input) input.focus();
    } else {
      State.amount = parseInt(el.dataset.amt, 10) || 0;
      if (input) input.value = '';
    }
    wishHint('');
  }

  function selectCustomWishAmt(input) {
    document.querySelectorAll('.wish-amt').forEach(function (a) { a.classList.remove('active'); });
    var wrap = input.closest ? input.closest('.wish-amt') : null;
    if (wrap) wrap.classList.add('active');
    State.amount = parseInt(input.value, 10) || 0;
  }

  function selectWishTag(el) {
    document.querySelectorAll('.wish-tag').forEach(function (t) { t.classList.remove('active'); });
    el.classList.add('active');
    State.tag = el.dataset.tag || '综合';
  }

  /* ============================================================
   * 投币
   * ============================================================ */

  /** 硬币飞进池子的动画（纯视觉，不代表已付款） */
  function flyCoin(btn) {
    var pool = document.querySelector('.wish-pool');
    var poolRect = pool ? pool.getBoundingClientRect()
      : { left: window.innerWidth / 2 - 30, top: window.innerHeight / 2 };
    var btnRect = btn && btn.getBoundingClientRect ? btn.getBoundingClientRect() : null;
    var coin = document.createElement('div');
    coin.className = 'wish-coin-fly';
    coin.textContent = '🪙';
    coin.style.left = (btnRect ? btnRect.left + btnRect.width / 2 - 16 : poolRect.left + poolRect.width / 2 - 16) + 'px';
    coin.style.top = (btnRect ? btnRect.top : poolRect.top + poolRect.height / 2 - 16) + 'px';
    document.body.appendChild(coin);
    setTimeout(function () {
      coin.style.left = (poolRect.left + poolRect.width / 2 - 16) + 'px';
      coin.style.top = (poolRect.top + poolRect.height / 2 - 16) + 'px';
      coin.style.transform = 'rotate(720deg) scale(0.4)';
      coin.style.opacity = '0';
    }, 50);
    setTimeout(function () { coin.remove(); }, 1300);
  }

  function castCoin(ev) {
    var textEl = document.getElementById('wishText');
    State.text = ((textEl && textEl.value) || '').trim();
    if (!State.text) { wishHint('请 先 写 下 您 的 心 愿', true); return; }

    var productKey = WISH_TIERS[State.amount];
    if (!productKey) {
      wishHint('暂 只 支 持 ¥6 / ¥18 / ¥66 / ¥128 四 档 金 额，请 选 择 预 设 档 位 后 再 投 币。', true);
      return;
    }

    if (isDemo()) {
      // 演示模式：不发请求、不扣款、不改任何统计数字
      flyCoin(ev && ev.target);
      wishHint('演 示 模 式：未连接支付后端，不会真实扣款，也不会记录心愿。', true);
      return;
    }

    var btn = (ev && ev.target) || document.querySelector('.wish-form .btn-primary');
    flyCoin(btn);
    wishHint('正 在 创 建 订 单 …');

    fetch(url('/api/wish/cast'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        product_key: productKey,
        category: State.tag,
        text: State.text,
        channel: 'auto',
        currency_hint: 'cny'
      })
    })
      .then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok) throw new Error((j && (j.detail || j.message)) || ('创 建 订 单 失 败 ' + r.status));
          return j;
        });
      })
      .then(function (data) {
        var pay = data.pay || {};
        // 复用付费窗展示收银台 + 轮询订单状态（支付成功才进池）
        if (window.TJPay && typeof window.TJPay.payPrepared === 'function') {
          window.TJPay.payPrepared(pay, {
            orderId: data.order_id,
            title: '🪙 许 愿 池',
            hint: '请在新标签页完成支付，支付成功后心愿才会进入池中。',
            onPaid: function () {
              wishHint('心 愿 已 投：' + State.text.substring(0, 20));
              if (textEl) textEl.value = '';
              State.text = '';
              var cnt = document.getElementById('wishCount');
              if (cnt) cnt.textContent = '0';
              loadWishPool();
            }
          });
        } else {
          // 没有付费窗模块（不该发生）：把收银台链接直接摆出来
          var payUrl = pay.pay_url || pay.checkout_url || pay.hosted_url || '';
          wishHint(payUrl ? ('订 单 已 创 建，请点击此链接完成支付：' + payUrl) : '订 单 已 创 建。');
        }
      })
      .catch(function (err) {
        wishHint('投 币 失 败：' + (err && err.message ? err.message : String(err)), true);
      });
  }

  /* ============================================================
   * 挂载
   * ============================================================ */
  window.TJWish = {
    WISH_TIERS: WISH_TIERS,
    State: State,
    isDemo: isDemo,
    apiBase: apiBase,
    url: url,
    loadWishPool: loadWishPool,
    renderWall: renderWall,
    renderLeaderboard: renderLeaderboard,
    resonate: resonate,
    wishHint: wishHint,
    castCoin: castCoin,
    flyCoin: flyCoin
  };

  // index.html / pay-preview.html 里 inline onclick 用的是全局名
  window.selectWishAmt = selectWishAmt;
  window.selectCustomWishAmt = selectCustomWishAmt;
  window.selectWishTag = selectWishTag;
  window.castCoin = castCoin;

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.classList && t.classList.contains('wish-resonate')) {
      var id = t.dataset ? t.dataset.wishId : null;
      if (id) resonate(id, t);
    }
  });

  // 心愿字数计数（两个页面都有 #wishCount）
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || t.id !== 'wishText') return;
    State.text = t.value;
    var cnt = document.getElementById('wishCount');
    if (cnt) cnt.textContent = t.value.length;
  });

  loadWishPool();
})();
