/* ==========================================================================
 * 天机阁 · 道长漫画 · 渲染器
 * 把 TJNarrative.build() 的分镜脚本渲染成 DOM
 * API: window.TJComic.render(container, baziResult, opts)
 * ========================================================================== */
(function (global) {
  'use strict';

  const T = global.TJNarrative;
  const C = global.TJComic;

  /* ---------- 面板内容：命盘卡 ---------- */
  function renderChartData(r, panel) {
    const labels = { '年柱': '年', '月柱': '月', '日柱': '日', '时柱': '时' };
    let html = '';

    if (panel.chart) {
      html += '<div class="tj-data__title">四 柱</div><div class="tj-pillars">' +
        ['年柱', '月柱', '日柱', '时柱'].map(function (k) {
          const gz = panel.chart[k] || '';
          const pos = labels[k];
          const ss = r.十神 && r.十神[pos + '干'] ? r.十神[pos + '干'][1] : '';
          return '<div class="tj-pillar"><small>' + pos + ' 柱</small><b>' +
            gz.charAt(0) + '<br/>' + gz.charAt(1) + '</b><i>' + (ss || '') + '</i></div>';
        }).join('') + '</div>';
    }

    if (panel.wx) {
      const order = ['木', '火', '土', '金', '水'];
      const max = Math.max.apply(null, order.map(function (w) { return panel.wx[w] || 0; }).concat([1]));
      html += '<div class="tj-data__title" style="margin-top:14px">五 行 旺 衰</div><div class="tj-wx">' +
        order.map(function (w) {
          const v = panel.wx[w] || 0;
          return '<div class="tj-wx-row"><span class="tj-wx-name">' + w + '</span>' +
            '<span class="tj-wx-bar"><span class="tj-wx-fill" style="width:' +
            ((v / max) * 100).toFixed(1) + '%"></span></span>' +
            '<span class="tj-wx-val">' + v.toFixed(1) + '</span></div>';
        }).join('') + '</div>';
    }

    if (panel.dayun && panel.dayun.length) {
      html += '<div class="tj-data__title" style="margin-top:14px">大 运 流 年</div><div class="tj-dayun">' +
        panel.dayun.map(function (d) {
          return '<div class="tj-dayun__item"><b>' + d['大运'] + '</b><span>' + d['年龄'] + '</span></div>';
        }).join('') + '</div>';
    }

    if (panel.trade) {
      const t = panel.trade;
      const rows = [
        ['命格等级', t.命格], ['财星', t.财星], ['官杀', t.官杀], ['食伤', t.食伤]
      ].filter(function (x) { return x[1]; });
      if (rows.length) {
        html += '<div class="tj-data__title" style="margin-top:14px">三 才 分 布</div><div class="tj-trade">' +
          rows.map(function (x) {
            return '<div class="tj-trade__row"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>';
          }).join('') + '</div>';
      }
    }

    return html;
  }

  /* ---------- 面板 HTML ---------- */
  function renderPanel(p, r, idx, opts) {
    const o = opts || {};
    const wx = r.日主五行 || '土';
    // 气泡左右交替：道长居左则气泡右置，反之亦然
    const charOnLeft = ['daozhang', 'masked', 'koi'].indexOf(p.char) >= 0;
    const bubbleSide = charOnLeft ? 'right' : 'left';
    const mirror = o.mirrorAll ? true : (idx % 2 === 1 && p.kind === 'scene');

    let html = '<article class="tj-panel" data-wx="' + wx + '" data-panel="' + p.id + '" data-idx="' + idx + '">';
    const hasData = (p.kind === 'chart' || p.wx || p.trade);
    if (hasData) html += ' tj-panel--data';
    if (p.kind === 'ending') html += ' tj-panel--ending';
    html += '<div class="tj-panel__bg"></div>';
    html += C.renderDeco(p.deco, p.tint);

    // 旁白
    if (p.caption) html += '<div class="tj-caption">' + p.caption + '</div>';

    // 主角标签
    if (p.heroTag) {
      html += '<div class="tj-hero-tag"><b>' + p.heroTag + '</b><span>本 命 主 角</span></div>';
    }

    // 角色
    html += C.renderChar(p.char, { mirror: mirror, enter: true, delay: 120 + idx * 90 });

    // 气泡
    if (p.speech) {
      html += '<div class="tj-bubble tj-bubble--' + bubbleSide + '" data-text="' +
        escapeAttr(p.speech) + '">' + p.speech + '</div>';
    }

    // 数据卡
    if (p.kind === 'chart' || p.wx || p.trade) {
      html += '<div class="tj-data">' + renderChartData(r, p) + '</div>';
    }

    // 结尾 CTA
    if (p.cta) {
      html += '<div class="tj-cta"><h4>' + p.cta.title + '</h4><p>' + p.cta.sub + '</p>' +
        '<button class="tj-cta__btn" onclick="window.TJComicPreview && window.TJComicPreview.onCta && window.TJComicPreview.onCta()">' +
        p.cta.label + '<span class="tj-cta__price">' + p.cta.price + '</span></button></div>';
    }

    html += '</article>';
    return html;
  }

  function escapeAttr(s) {
    return String(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* ---------- 主渲染 ---------- */
  function render(container, baziResult, opts) {
    if (!container) return null;
    const o = opts || {};
    const r = baziResult;
    const script = T.build(r);

    const head =
      '<div class="tj-comic-bar">' +
        '<div class="tj-comic-bar__left">' +
          '<span>道 长 漫 画</span>' +
          '<span class="tj-comic-bar__pill">' + (r.日主 || '') + ' · ' + (r.日主力量 || '') + '</span>' +
          '<span class="tj-comic-bar__pill">用 ' + (r.用神 || '') + ' / 喜 ' + (r.喜神 || '') + '</span>' +
        '</div>' +
        '<div class="tj-comic-bar__left">' +
          '<span class="tj-comic-bar__pill">' + script.panels.length + ' 格</span>' +
          (o.replay ? '<button class="tj-cta__btn" style="padding:7px 18px;font-size:11px" onclick="window.TJComicPreview && window.TJComicPreview.replay()">重 读</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="tj-progress"><div class="tj-progress__bar" id="tjProgBar"></div></div>';

    const body = script.panels.map(function (p, i) {
      return renderPanel(p, r, i, o);
    }).join('');

    container.innerHTML = head + body;
    container.classList.add('tj-comic');
    animateIn(container);
    return script;
  }

  /* ---------- 入场动画 + 打字机 ---------- */
  function animateIn(container) {
    const panels = container.querySelectorAll('.tj-panel');
    const bubbles = container.querySelectorAll('.tj-bubble');

    // 面板淡入
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add('is-live');
            io.unobserve(e.target);
          }
        });
      }, { threshold: 0.25 });
      panels.forEach(function (p) { io.observe(p); });
    } else {
      panels.forEach(function (p) { p.classList.add('is-live'); });
    }

    // 气泡打字机（逐格出现）
    bubbles.forEach(function (b, i) {
      const full = b.textContent;
      const delay = 260 + i * 150;
      setTimeout(function () {
        b.classList.add('is-in');
        typeOut(b, full);
      }, delay);
    });

    // 进度条
    const bar = container.querySelector('#tjProgBar');
    if (bar) {
      const onScroll = function () {
        const rect = container.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const done = Math.min(1, Math.max(0, -rect.top / (total || 1)));
        bar.style.width = (done * 100).toFixed(1) + '%';
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  function typeOut(el, text) {
    if (!text) return;
    el.textContent = '';
    el.classList.add('is-typing');
    let i = 0;
    const speed = 26;
    const timer = setInterval(function () {
      i++;
      el.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(timer);
        el.classList.remove('is-typing');
      }
    }, speed);
  }

  /* ---------- 角色图鉴 ---------- */
  function renderCast(container) {
    if (!container) return;
    const keys = Object.keys(C.CHAR);
    container.innerHTML = keys.map(function (k) {
      const c = C.CHAR[k];
      return '<div class="tj-cast-item">' +
        '<div class="tj-cast-item__fig">' + c.svg + '</div>' +
        '<b>' + c.name + '</b><span>' + c.desc + '</span></div>';
    }).join('');
  }

  global.TJComic.render = render;
  global.TJComic.renderPanel = renderPanel;
  global.TJComic.renderCast = renderCast;
  global.TJComic.animateIn = animateIn;

})(window);
