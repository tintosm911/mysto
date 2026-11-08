/* ==========================================================================
 * 天机阁 · 道长漫画 · 叙事引擎
 * 命盘数据 → 分镜脚本（角色 / 场景 / 气泡对白 / 旁白）
 * 纯前端，零依赖。API: window.TJNarrative = { build, renderPanel, ... }
 * 模板全部本地，后端上线后可由 LLM 覆写对白，模板兜底。
 * ========================================================================== */
(function (global) {
  'use strict';

  /* ================================================================
   * 五行主题（每个五行一套配色 + 装饰组合）
   * ============================================================== */
  const WX_THEME = {
    木: { hue: '#3f9a6d', hue2: '#1e6b4a', deco: ['bamboo', 'clouds'], label: '木' },
    火: { hue: '#c9453f', hue2: '#7d1f2e', deco: ['moon', 'stars'],    label: '火' },
    土: { hue: '#b8873f', hue2: '#7a5622', deco: ['mountains', 'clouds'], label: '土' },
    金: { hue: '#c2b280', hue2: '#8a7c4e', deco: ['moon', 'clouds'],  label: '金' },
    水: { hue: '#3f7fa8', hue2: '#1d4a6b', deco: ['waves', 'stars'],   label: '水' }
  };

  /* ================================================================
   * 十神 → 角色原型映射
   * ============================================================== */
  const SHISHEN_ROLE = {
    '比肩':   { char: 'swordsman', pri: 3 },
    '劫财':   { char: 'swordsman', pri: 2 },
    '食神':   { char: 'fox',       pri: 4 },
    '伤官':   { char: 'fox',       pri: 3 },
    '正财':   { char: 'girl',      pri: 4 },
    '偏财':   { char: 'girl',      pri: 2 },
    '正官':   { char: 'masked',    pri: 4 },
    '七杀':   { char: 'masked',    pri: 3 },
    '正印':   { char: 'koi',       pri: 4 },
    '偏印':   { char: 'masked',    pri: 2 },
    '日主':   { char: 'koi',       pri: 1 }
  };

  /* ================================================================
   * 角色语气库（对白模板 {n} 占位）
   * ============================================================== */
  const VOICE = {
    daozhang: [
      '来者留步——报上生辰八字，且看你今日问的是何事。',
      '四柱既定，五行自分。这命盘上写的，不是命，是你的性子。',
      '你问我？天机从不泄机。我只把盘摊开，路要你自己走。',
      '用神在此，喜忌分明。记住——顺势者昌，逆势者劳。',
      '大运如河，你我皆在其中。哪一段是深，哪一段是浅，盘上已写明。',
      '命由我作，福自心求。这八个字，我送你了。'
    ],
    swordsman: [
      '我这人，认准了就往前冲。挡在前面的，一刀开路便是。',
      '别给我说什么注定。我只信手里的剑，和脚下这一步。',
      '难？难就对了。太顺的路，走不出真本事。',
      '你若与我同路，那便并肩；不同路，也各走各的痛快。',
      '这盘上写着我的脾气——直、硬、不回头。正合我意。',
      '行了，路我记住了。你自己那份，也赶紧走起来。'
    ],
    masked: [
      '……你说的话，我听过一半。剩下那一半，我先不算。',
      '别看我脸上这东西。它替我挡了很多，也让我看清了很多。',
      '这盘说我心思重。是重。重，才能不被人轻易推着走。',
      '信不信，随你。但我说的每一句，都是算过的。',
      '面具不是为了藏。是为了不让不相干的人，浪费我的时间。',
      '该说的我说了。听不听，是你的事。'
    ],
    girl: [
      '我心思细，你的事我大概猜到七八分了。要不要听？',
      '这盘说我财感好——说白了，就是看人准、算得清、舍得下注。',
      '喜欢这种事呢，藏着最没用。想要，就要让对方知道。',
      '我知道你在犹豫。别急，先把自己的底摸清楚，再去谈要什么。',
      '哎呀，别这么严肃嘛。命盘是死的，人是活的呀。',
      '记住啦——你值得被好好对待。这不是我哄你，是盘上写的。'
    ],
    fox: [
      '来得巧。我刚数完尾巴，你就来了。',
      '你这盘里有股机灵劲儿——不是坏，是太会看风向了。',
      '我修了一千年，就学会一件事：该藏的时候藏，该露的时候露。',
      '命这东西，信一半就够了。另一半，靠你自己改。',
      '食神是福气，也是野性。你这人，心里住着个不肯驯的自己。',
      '好了，谜底给你了。往后的路，让我看看你怎么走。'
    ],
    koi: [
      '锦鲤跃过龙门啦——虽然你还没跃，我替你也先高兴一下。',
      '我在这儿盘了许久，就等一个像你这样的人来问一问。',
      '你的盘啊，底子厚。厚的人不容易塌，塌了也爬得起来。',
      '别急。鱼在水里急不得，缓一缓，自有回游的时候。',
      '缘这字，很妙。你今日来问我，我便应了——这不也是缘？',
      '去吧。池子记得回来看看，我给你留着位置。'
    ]
  };

  /* ================================================================
   * 分镜旁白（道长批语 / 剧情提示）
   * ============================================================== */
  const NARRATION = {
    open: [
      '紫 气 东 来 · 云 海 观 星',
      '夜 雨 初 歇 · 道 观 灯 明',
      '一 炷 香 起 · 命 盘 铺 开'
    ],
    reveal: [
      '四 柱 落 定 · 五 行 现 形',
      '生 辰 既 录 · 天 机 初 显',
      '天 地 人 三 合 · 一 盘 尽 览'
    ],
    cast: [
      '性 格 化 形 · 一 人 一 魂',
      '命 灵 相 映 · 主 角 已 入',
      '五 行 化 人 · 此 是 君 象'
    ],
    body: [
      '日 主 之 性 · 强 弱 已 分',
      '五 行 偏 胜 · 心 事 皆 形',
      '性 情 之 渊 · 一 望 便 知'
    ],
    yong: [
      '用 神 喜 忌 · 一 生 之 枢',
      '喜 忌 已 定 · 取 舍 在 己',
      '顺 逆 之 门 · 掌 握 于 此'
    ],
    fortune: [
      '财 官 食 伤 · 三 才 布 局',
      '一 生 之 财 · 命 中 有 数',
      '求 取 之 道 · 盘 上 有 门'
    ],
    dayun: [
      '八 步 大 运 · 一 生 之 流',
      '青 少 至 老 · 各 有 高 低',
      '运 河 奔 涌 · 何 处 是 岸'
    ],
    ending: [
      '盘 终 · 道 长 搁 笔',
      '一 卷 已 尽 · 余 韵 未 了',
      '命 书 合 卷 · 道 语 长 存'
    ]
  };

  /* ================================================================
   * 工具：稳定哈希（同一命盘永远得到同样的分镜）
   * ============================================================== */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function pick(arr, seed, salt) {
    if (!arr || !arr.length) return '';
    return arr[(seed + (salt || 0)) % arr.length];
  }

  /* ================================================================
   * 统计十神权重 → 选主角
   * ============================================================== */
  function analyzeShishen(r) {
    const score = {};
    const ss = r.十神 || {};
    ['年', '月', '日', '时'].forEach(function (pos) {
      const g = ss[pos + '干'];
      if (g && g[1]) score[g[1]] = (score[g[1]] || 0) + 1.5;
      const z = ss[pos + '支'];
      if (z && Array.isArray(z[1])) {
        z[1].forEach(function (item) {
          const name = String(item).replace(/^[甲乙丙丁戊己庚辛壬癸]/, '');
          if (SHISHEN_ROLE[name]) score[name] = (score[name] || 0) + 0.5;
        });
      }
    });
    // 月支本气权重加倍（性格主轴）
    const monthZ = ss['月支'];
    if (monthZ && Array.isArray(monthZ[1]) && monthZ[1][0]) {
      const nm = String(monthZ[1][0]).replace(/^[甲乙丙丁戊己庚辛壬癸]/, '');
      if (SHISHEN_ROLE[nm]) score[nm] = (score[nm] || 0) + 1.2;
    }
    return score;
  }

  function pickHero(score, r) {
    let best = null, bestVal = -1;
    Object.keys(score).forEach(function (name) {
      const meta = SHISHEN_ROLE[name];
      if (!meta) return;
      // 身强偏刚毅，身弱偏柔和
      let v = score[name] * 10 + meta.pri;
      if (!r.是否身强 && (meta.char === 'swordsman')) v -= 3;
      if (r.是否身强 && (meta.char === 'girl')) v -= 2;
      if (v > bestVal) { bestVal = v; best = { name: name, char: meta.char }; }
    });
    if (!best) best = { name: '日主', char: 'koi' };
    return best;
  }

  /* ================================================================
   * 气泡对白：按角色 + 分镜位置给不同的话
   * ============================================================== */
  function lineFor(charKey, seed, salt) {
    const bank = VOICE[charKey] || VOICE.daozhang;
    return pick(bank, seed, salt);
  }

  /* ================================================================
   * 核心：build(r) → 分镜数组
   * r = engines.js buildBazi() 的返回值
   * ============================================================== */
  function build(r) {
    const seed = hash(JSON.stringify(r.四柱) + r.日主 + r.日主力量);
    const score = analyzeShishen(r);
    const hero = pickHero(score, r);
    const theme = WX_THEME[r.日主五行] || WX_THEME.土;
    const wxOrder = ['木', '火', '土', '金', '水'];
    const strongest = wxOrder.slice().sort(function (a, b) {
      return (r.五行旺衰[b] || 0) - (r.五行旺衰[a] || 0);
    });
    const sTop = strongest[0], sWeak = strongest[4];
    const trade = r.交易解读 || {};
    const dayun = (r.大运 || []).slice(0, 5);
    const panels = [];

    /* ---- 1. 序章：道长接引 ---- */
    panels.push({
      id: 'open',
      kind: 'scene',
      char: 'daozhang',
      deco: ['clouds', 'moon'],
      tint: theme.hue2,
      caption: pick(NARRATION.open, seed, 1),
      speech: lineFor('daozhang', seed, 1),
      fx: 'fade-up'
    });

    /* ---- 2. 命盘现：道长摊盘 ---- */
    panels.push({
      id: 'reveal',
      kind: 'chart',
      char: 'daozhang',
      deco: ['clouds', 'stars'],
      tint: theme.hue2,
      caption: pick(NARRATION.reveal, seed, 2),
      speech: '你生于' + (r.四柱['年柱'] || '') + '年，' + (r.四柱['月柱'] || '') + '月，' + (r.四柱['日柱'] || '') + '日，' + (r.四柱['时柱'] || '') + '时。看这四根柱子。',
      chart: r.四柱,
      fx: 'zoom-in'
    });

    /* ---- 3. 主角登场 ---- */
    panels.push({
      id: 'cast',
      kind: 'scene',
      char: hero.char,
      deco: theme.deco,
      tint: theme.hue,
      caption: pick(NARRATION.cast, seed, 3),
      speech: lineFor(hero.char, seed, 3),
      badge: { label: hero.name + ' · ' + hero.name.replace(/^.*$/, hero.name), sub: '主角 · ' + hero.name },
      heroTag: hero.name,
      fx: 'slide-left'
    });

    /* ---- 4. 性情：五行偏胜 ---- */
    panels.push({
      id: 'body',
      kind: 'scene',
      char: hero.char,
      deco: theme.deco,
      tint: theme.hue,
      caption: pick(NARRATION.body, seed, 4),
      speech: '你命里' + sTop + '最盛，' + sWeak + '最薄。这股偏颇写在性子里——你自己未必察觉。',
      wx: r.五行旺衰,
      fx: 'slide-right'
    });

    /* ---- 5. 用神：道长点睛 ---- */
    panels.push({
      id: 'yong',
      kind: 'scene',
      char: 'daozhang',
      deco: ['moon', 'clouds'],
      tint: theme.hue2,
      caption: pick(NARRATION.yong, seed, 5),
      speech: '你日主' + r.日主 + '，' + r.日主力量 + '。用神在' + r.用神 + '，喜' + r.喜神 + '，忌' + r.忌神 + '。记住这三个字，比记住整张盘都管用。',
      fx: 'zoom-in'
    });

    /* ---- 6. 财官食伤：主角或第二角色 ---- */
    const second = hero.char === 'girl' ? 'swordsman' : (hero.char === 'swordsman' ? 'girl' : 'fox');
    panels.push({
      id: 'fortune',
      kind: 'scene',
      char: second,
      deco: theme.deco,
      tint: theme.hue,
      caption: pick(NARRATION.fortune, seed, 6),
      speech: trade.命格 ? ('你这盘，' + trade.命格 + '。财星' + (trade.财星 || '——') + '，官杀' + (trade.官杀 || '——') + '，食伤' + (trade.食伤 || '——') + '。') : '你这盘，三才分布已定。',
      trade: trade,
      fx: 'slide-left'
    });

    /* ---- 7. 大运：道长铺陈 ---- */
    panels.push({
      id: 'dayun',
      kind: 'chart',
      char: 'daozhang',
      deco: ['mountains', 'clouds'],
      tint: theme.hue2,
      caption: pick(NARRATION.dayun, seed, 7),
      speech: '八步大运，' + (dayun[0] ? dayun[0]['大运'] : '') + '起于' + (dayun[0] ? dayun[0]['年龄'] : '') + '。哪一步是深，哪一步是浅，你走到才知道。',
      dayun: dayun,
      fx: 'fade-up'
    });

    /* ---- 8. 收束：道长批语 ---- */
    panels.push({
      id: 'ending',
      kind: 'ending',
      char: 'daozhang',
      deco: ['clouds', 'moon', 'stars'],
      tint: theme.hue2,
      caption: pick(NARRATION.ending, seed, 8),
      speech: '盘我看完了。' + (r.流年 ? ('今年' + r.流年 + '，') : '') + '剩下的路，你自己走——我只在这一页，替你看过了。',
      cta: {
        title: '解 锁 完 整 报 告',
        sub: '12 章深度解读 · 正缘画像 · 三年财运曲线 · 大运节点详解',
        price: '¥9.9',
        label: '解 锁'
      },
      fx: 'fade-up'
    });

    return {
      seed: seed,
      hero: hero,
      theme: theme,
      score: score,
      panels: panels
    };
  }

  global.TJNarrative = {
    build: build,
    WX_THEME: WX_THEME,
    SHISHEN_ROLE: SHISHEN_ROLE,
    VOICE: VOICE,
    NARRATION: NARRATION,
    hash: hash
  };

})(window);
