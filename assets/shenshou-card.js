/* =============================================================================
 * 天机阁 · 卦象签卡渲染器（签页与 chat 面板共用）
 * -----------------------------------------------------------------------------
 * 输出 1080×1920 PNG。版式坐标见
 *   docs/superpowers/specs/2026-11-09-monetization-delivery-loop-design.md §5.3
 *
 * 对外接口（全局 window.TJCard）：
 *   render(sh, opts)    -> Promise<HTMLCanvasElement>
 *   dataURL(sh, opts)   -> Promise<string>            'image/png'
 *   download(sh, opts)  -> Promise<void>              触发 <a download>
 *   layout()            -> Object                     1080 基准版式坐标表（深拷贝）
 *   pickFor(seed, list) -> Object|null                确定性映射神兽
 *   artOf(sh)           -> string                     素材地址（bgCard 优先）
 *   defaultLink()       -> string
 *   hash(str)           -> number                     FNV-1a，与 shenshou-data.js 一致
 *   DEFAULT_LINK        -> string
 *   D1_SHORT            -> string                     签卡内声明短版
 *
 * 设计约束（spec §5.2）：
 *   · 不依赖 DOM 结构、不读应用全局状态（State.*）、不主动发起网络请求；
 *     素材与声明文本优先取调用方 opts，缺失时才回落到 TJAssets / TJCompliance，
 *     两者均为**可选依赖**，缺失时降级而不报错。
 *   · 签页与 chat 两处必须像素级一致 → 素材解析（artOf）与版式（layout）
 *     全部收在本模块，两边只调 TJCard.render()。
 * ========================================================================== */
(function (root) {
  'use strict';

  var W = 1080, H = 1920;
  var SANS = '"PingFang SC","Microsoft YaHei",sans-serif';
  var SERIF = '"Songti SC","SimSun",serif';

  /** 默认分享链接（目标域名，DNS 生效前即为预期值） */
  var DEFAULT_LINK = 'https://mysto.fun/shenshou.html';

  /** 默认落款 */
  var DEFAULT_FOOTER = '天机阁 · 命格图腾';

  /**
   * 签卡内声明短版（兜底值）。
   * ⚠ 必须与 assets/compliance.js 的 D1_SHORT 逐字一致 —— 有单测钉死。
   * 改了那边记得改这里，否则签卡上的声明会与全站口径漂移。
   */
  var D1_SHORT = '仅供娱乐与自我反思参考 · 不构成医疗/法律/心理/财务/投资建议';

  /* ---------- 版式（1080×1920 基准，坐标写死勿改） ---------- */
  var L = {
    canvas: { width: W, height: H },
    title:    { y: 140,  size: 38, color: '#6bd0e8' },
    subtitle: { y: 186,  size: 24, color: 'rgba(127,147,166,.9)' },
    image:    { x: 300,  y: 270, w: 480, h: 780 },
    name:     { y: 1115, size: 64, weight: '600', color: '#eaf6ff' },
    en:       { y: 1163, size: 24, color: '#7f93a6' },
    motto:    { y: 1208, size: 26, color: '#6bd0e8' },
    badge:    { x: 475,  y: 1258, w: 130, h: 54, r: 10, size: 28,
                color: '#6bd0e8', textColor: '#08131f' },
    verse:    { y: 1372, gap: 62, size: 34, color: '#dfe8f0' },
    yi:       { y: 1512, size: 26, color: '#9fb3c4' },
    stars:    { y: 1592, size: 26, color: '#6bd0e8' },
    verdict:  { y: 1692, size: 28, color: '#ffe9a8' },
    link:     { y: 1772, size: 22, color: 'rgba(127,147,166,.85)' },
    disc:     { y: 1834, size: 19, color: 'rgba(127,147,166,.6)' },
    foot:     { y: 1880, size: 22, color: 'rgba(127,147,166,.75)' }
  };

  /* ---------- 工具 ---------- */

  /** FNV-1a 32 位稳定哈希 —— 必须与 shenshou-data.js 的 hash() 逐位一致
   *  注意：必须用 Math.imul 做 32 位乘法。写成 h * 16777619 会走 float64 乘法，
   *  乘积超过 2^53 后精度丢失，结果与标准 FNV-1a 不同（实测 "foobar" 差 2964925840）。
   */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function hexA(hex, a) {
    var h = String(hex || '#d4af37').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16);
    var g = parseInt(h.substr(2, 2), 16);
    var b = parseInt(h.substr(4, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }

  /** 字号自适应：超出最大宽度则逐步缩小，最低 12px */
  function fitSize(ctx, text, maxWidth, baseSize, weight) {
    var size = baseSize;
    function set() { ctx.font = (weight ? weight + ' ' : '') + size + 'px ' + SANS; }
    set();
    while (ctx.measureText(text).width > maxWidth && size > 12) {
      size -= 2;
      set();
    }
    return size;
  }

  function starText(n) {
    var S = root.TJShenshou;
    if (S && typeof S.stars === 'function') return S.stars(n);
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= n ? '★' : '☆');
    return s;
  }

  /* ---------- 素材 ---------- */

  /**
   * contain 适配：保持原图比例，在绘制盒内居中。
   * ⚠ 为什么不能直接 drawImage(img, x, y, w, h)：
   *   版式盒是 480×780（ar 0.615），但 21 张素材原比例各不相同
   *   （720×1600 ar 0.45 / 899×1600 ar 0.562 / 1080×1440 ar 0.75 …），
   *   强行拉伸会让每一张都变形（实测横向最多压窄 28%、纵向最多拉高 22%）。
   *   480×780 是**版式区**的尺寸，图片在区内按 contain 摆放才是正确做法。
   */
  function containRect(iw, ih, box) {
    if (!iw || !ih || !box) {
      return { x: box.x, y: box.y, w: box.w, h: box.h };
    }
    var scale = Math.min(box.w / iw, box.h / ih);
    var w = iw * scale, h = ih * scale;
    return {
      x: box.x + (box.w - w) / 2,
      y: box.y + (box.h - h) / 2,
      w: w,
      h: h
    };
  }

  /**
   * 签卡主图地址（spec §5.7 · 背景来源可插拔）
   * 优先取专用背景图 sh.bgCard；没有或素材缺失则回退 sh.card；都没有则空串。
   */
  function artOf(sh) {
    if (!sh) return '';
    var A = root.TJAssets;
    if (!A || typeof A.get !== 'function') return '';
    if (sh.bgCard) {
      var b = A.get(sh.bgCard);
      if (b && b.file) return b.file;
    }
    var a = A.get(sh.card);
    return a && a.file ? a.file : '';
  }

  /* ---------- 映射 ---------- */

  /**
   * 按 seed 文本确定性映射一只神兽。
   * 默认池用签库原序 SHENSHOU（spec §5.6：sh = SHENSHOU[hash(seed) % 21]），
   * 不用 codex() —— codex() 按品级排序，会让同一 seed 落到另一只。
   */
  function pickFor(seedText, list) {
    var pool = list;
    if (!pool) {
      var S = root.TJShenshou;
      pool = S ? (S.SHENSHOU || []) : [];
    }
    if (!pool || !pool.length) return null;
    return pool[hash(String(seedText)) % pool.length];
  }

  /* ---------- 绘制 ---------- */

  /** 绘制文字层（图片已就绪后调用） */
  function drawTextLayer(ctx, sh, o) {
    var lay = L;
    ctx.textAlign = 'center';

    /* 卦名 */
    ctx.fillStyle = lay.name.color;
    fitSize(ctx, sh.name || '', W - 200, lay.name.size, lay.name.weight);
    ctx.fillText(sh.name || '', W / 2, lay.name.y);

    /* 英文名 */
    ctx.fillStyle = lay.en.color;
    ctx.font = lay.en.size + 'px ' + SANS;
    ctx.fillText(sh.en || '', W / 2, lay.en.y);

    /* 签题 */
    ctx.fillStyle = lay.motto.color;
    ctx.font = lay.motto.size + 'px ' + SANS;
    ctx.fillText(sh.title || '', W / 2, lay.motto.y);

    /* 签号徽章 */
    var bw = lay.badge.w, bh = lay.badge.h;
    var bx = (W - bw) / 2, by = lay.badge.y;
    ctx.fillStyle = lay.badge.color;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, lay.badge.r);
    else ctx.rect(bx, by, bw, bh);
    ctx.fill();
    ctx.fillStyle = lay.badge.textColor;
    ctx.font = '700 ' + lay.badge.size + 'px ' + SANS;
    ctx.fillText((sh.rank || '') + '签', W / 2, by + Math.round(bh * 0.68));

    /* 签诗 */
    ctx.fillStyle = lay.verse.color;
    ctx.font = lay.verse.size + 'px ' + SERIF;
    var verse = sh.verse || [];
    for (var i = 0; i < verse.length; i++) {
      ctx.fillText(verse[i], W / 2, lay.verse.y + i * lay.verse.gap);
    }

    /* 宜忌 */
    ctx.fillStyle = lay.yi.color;
    ctx.font = lay.yi.size + 'px ' + SANS;
    var yiText = '宜 ' + (sh.good || '') + '　忌 ' + (sh.bad || '');
    fitSize(ctx, yiText, W - 140, lay.yi.size);
    ctx.fillText(yiText, W / 2, lay.yi.y);

    /* 四维星级 */
    ctx.fillStyle = lay.stars.color;
    ctx.font = lay.stars.size + 'px ' + SANS;
    var st = sh.stars || {};
    var starLine = '事业 ' + starText(st.career) + '　财运 ' + starText(st.wealth)
                 + '　感情 ' + starText(st.love) + '　健康 ' + starText(st.health);
    fitSize(ctx, starLine, W - 120, lay.stars.size);
    ctx.fillText(starLine, W / 2, lay.stars.y);

    /* 批语 */
    ctx.fillStyle = lay.verdict.color;
    var verdict = '「' + (sh.verdict || '') + '」';
    fitSize(ctx, verdict, W - 160, lay.verdict.size);
    ctx.fillText(verdict, W / 2, lay.verdict.y);

    /* 分享链接 */
    ctx.fillStyle = lay.link.color;
    fitSize(ctx, o.link, W - 160, lay.link.size);
    ctx.fillText(o.link, W / 2, lay.link.y);

    /* 合规声明 */
    if (o.disc) {
      ctx.fillStyle = lay.disc.color;
      fitSize(ctx, o.disc, W - 120, lay.disc.size);
      ctx.fillText(o.disc, W / 2, lay.disc.y);
    }

    /* 落款 */
    ctx.fillStyle = lay.foot.color;
    ctx.font = lay.foot.size + 'px ' + SANS;
    ctx.fillText(o.foot, W / 2, lay.foot.y);
  }

  /** 渲染签卡，返回 Promise<HTMLCanvasElement> */
  function render(sh, opts) {
    opts = opts || {};
    if (!sh) return Promise.reject(new Error('TJCard.render 需要神兽对象'));
    var cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    var ctx = cv.getContext('2d');
    if (!ctx) return Promise.reject(new Error('TJCard.render 无法取得 2D 上下文'));

    var color = sh.color || '#d4af37';
    var discText = opts.disclaimerText;
    if (discText === undefined) {
      var K = root.TJCompliance;
      discText = K && K.D1_SHORT ? K.D1_SHORT : D1_SHORT;
    }
    var o = {
      link: opts.link || DEFAULT_LINK,
      foot: opts.footer || DEFAULT_FOOTER,
      disc: opts.disclaimer === false ? '' : discText
    };

    /* 底色渐变 */
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#071320');
    g.addColorStop(0.55, '#0a1e2e');
    g.addColorStop(1, '#04080f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 神兽主色光晕 */
    var rg = ctx.createRadialGradient(W * 0.5, H * 0.40, 20, W * 0.5, H * 0.40, W * 0.72);
    rg.addColorStop(0, hexA(color, 0.42));
    rg.addColorStop(1, hexA(color, 0));
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    /* 双层描边 */
    ctx.strokeStyle = 'rgba(107,208,232,.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, W - 68, H - 68);
    ctx.strokeStyle = 'rgba(107,208,232,.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    /* 顶区 */
    ctx.textAlign = 'center';
    ctx.fillStyle = L.title.color;
    ctx.font = '300 ' + L.title.size + 'px ' + SANS;
    ctx.fillText('神 兽 签', W / 2, L.title.y);
    ctx.fillStyle = L.subtitle.color;
    ctx.font = L.subtitle.size + 'px ' + SANS;
    ctx.fillText('CELESTIAL BEAST DIVINATION', W / 2, L.subtitle.y);

    /* 主图 + 文字层 */
    var src = opts.image || artOf(sh);

    return new Promise(function (resolve) {
      function done() {
        drawTextLayer(ctx, sh, o);
        resolve(cv);
      }
      if (!src) { done(); return; }
      var img = new Image();
      img.onload = function () {
        // contain 适配：保住原图比例，不拉伸
        var r = containRect(img.naturalWidth || img.width, img.naturalHeight || img.height, L.image);
        ctx.globalAlpha = 0.97;
        ctx.drawImage(img, r.x, r.y, r.w, r.h);
        ctx.globalAlpha = 1;
        done();
      };
      img.onerror = done;
      img.src = src;
    });
  }

  function dataURL(sh, opts) {
    return render(sh, opts).then(function (cv) { return cv.toDataURL('image/png'); });
  }

  /** 下载文件名（提成纯函数，便于自动验证） */
  function filename(sh) {
    return '天机阁神兽签-' + (sh && sh.id ? sh.id : 'beast') + '.png';
  }

  function download(sh, opts) {
    return dataURL(sh, opts).then(function (url) {
      var a = document.createElement('a');
      a.download = filename(sh);
      a.href = url;
      if (document.body && document.body.appendChild) document.body.appendChild(a);
      a.click();
      if (a.parentNode) a.parentNode.removeChild(a);
    });
  }

  root.TJCard = {
    render: render,
    dataURL: dataURL,
    download: download,
    filename: filename,
    /** 返回深拷贝，避免调用方改写基准版式 */
    layout: function () { return JSON.parse(JSON.stringify(L)); },
    pickFor: pickFor,
    artOf: artOf,
    containRect: containRect,
    defaultLink: function () { return DEFAULT_LINK; },
    hash: hash,
    DEFAULT_LINK: DEFAULT_LINK,
    D1_SHORT: D1_SHORT
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
