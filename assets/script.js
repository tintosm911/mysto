/* ====== 天机阁 · 交互脚本 ====== */

(function () {
  'use strict';

  /* ----------- 1. 导航滚动状态 ----------- */
  const nav = document.querySelector('.nav');
  const onScroll = () => {
    if (window.scrollY > 30) nav.classList.add('scrolled');
    else nav.classList.remove('scrolled');
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ----------- 2. 滚动渐入 ----------- */
  const revealTargets = document.querySelectorAll(
    '.section-head, .pillar, .mystic-card, .tarot-card, .zodiac, .coda-inner, .draw-stage'
  );
  revealTargets.forEach((el) => el.classList.add('reveal'));

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
          setTimeout(() => entry.target.classList.add('in'), i * 60);
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealTargets.forEach((el) => io.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('in'));
  }

  /* ----------- 3. 塔罗牌翻转（点击永久翻转） ----------- */
  document.querySelectorAll('.tarot-card').forEach((card) => {
    card.addEventListener('click', () => card.classList.toggle('flipped'));
  });

  /* ----------- 4. 求签：三术合参的签池 ----------- */
  const FORTUNES = {
    east: [
      { source: '东 方 · 八 字', title: '上 上 签 · 龙 德 呈 祥', text: '命逢六合，气运正盛。当前所行之事，与时势相合，宜主动出击，谋定而后动，可成大器。', lucky: '青龙', number: '9', color: '金黄' },
      { source: '东 方 · 八 字', title: '中 上 签 · 厚 积 薄 发', text: '根基虽厚，发机尚迟。此刻宜守不宜攻，深耕内功，蓄势待发，待时来运转，自有坦途。', lucky: '玄武', number: '7', color: '玄黑' },
      { source: '东 方 · 紫 微', title: '中 签 · 守 正 待 时', text: '紫微化权，命宫有吉星照拂，但煞星同宫。行事须端正，言语要谨慎，谦和可避祸，进取可成事。', lucky: '天机', number: '5', color: '靛蓝' },
      { source: '东 方 · 紫 微', title: '中 上 签 · 文 昌 拱 命', text: '文昌化科，主聪慧显达。当前所问利于文书、考试、签约、谋略，宜以智取，不宜力胜。', lucky: '文昌', number: '1', color: '素白' },
      { source: '东 方 · 易 经', title: '签 · 乾 卦', text: '天行健，君子以自强不息。当前正是蓄力上升之时，宜刚毅果敢，但需警惕「亢龙有悔」。', lucky: '乾', number: '1', color: '赭红' },
      { source: '东 方 · 易 经', title: '签 · 坤 卦', text: '地势坤，君子以厚德载物。宜柔顺包容，借势而行，以退为进，反而能成全大局。', lucky: '坤', number: '8', color: '土黄' },
      { source: '东 方 · 易 经', title: '签 · 坎 卦', text: '习坎，有孚，维心亨。眼下虽处险境，但心诚则灵。坚守中正，可化险为夷，转危为安。', lucky: '坎', number: '6', color: '玄黑' },
      { source: '东 方 · 易 经', title: '签 · 离 卦', text: '明两作，离。大人以继明照于四方。当前宜展现才华、表达主张，但需附丽于人，方能光辉长明。', lucky: '离', number: '3', color: '朱红' },
      { source: '东 方 · 面 相', title: '中 签 · 神 清 气 和', text: '近期气色润泽，眼神有光。所问之事，心念已动，外象已显，但行止宜缓，三思后行。', lucky: '朱雀', number: '2', color: '绛紫' },
      { source: '东 方 · 风 水', title: '中 上 签 · 藏 风 聚 气', text: '居所气场和顺，文昌位得力。利于学习、创作、决策；宜整理书案、清扫晦气，开放新局。', lucky: '白虎', number: '4', color: '银白' }
    ],
    tarot: [
      { source: '西 方 · 塔 罗', title: '0 · The Fool · 愚 者', text: '新的旅程即将开始。保持赤子之心，敢于踏出舒适圈。信任直觉，前路虽未知，但每一步都算数。', lucky: '风元素', number: '0', color: '星白' },
      { source: '西 方 · 塔 罗', title: 'I · The Magician · 魔 术 师', text: '你拥有将愿景化为现实的所有工具。专注、行动、显化——此刻是创造的最佳时机。', lucky: '水星', number: '1', color: '金橙' },
      { source: '西 方 · 塔 罗', title: 'II · The High Priestess · 女 祭 司', text: '答案不在外界，而在你的内在智慧。静下来，听那低语。直觉比逻辑更接近真相。', lucky: '月亮', number: '2', color: '月白' },
      { source: '西 方 · 塔 罗', title: 'III · The Empress · 女 皇', text: '丰盛与创造的频率正在包围你。允许自己被滋养，无论是爱、还是物质——你值得。', lucky: '金星', number: '3', color: '翠绿' },
      { source: '西 方 · 塔 罗', title: 'IV · The Emperor · 皇 帝', text: '建立结构、设立边界、做自己的王。当前需要的不是柔软，而是稳定的秩序与决断。', lucky: '白羊', number: '4', color: '赭红' },
      { source: '西 方 · 塔 罗', title: 'VI · The Lovers · 恋 人', text: '一个关于「真实选择」的命题摆在你面前。跟随心的方向，而不是应该的逻辑。', lucky: '双子', number: '6', color: '橙黄' },
      { source: '西 方 · 塔 罗', title: 'VII · The Chariot · 战 车', text: '意志力是此刻最大的武器。前方有阻碍，但你的决心足以破局——前提是方向清晰。', lucky: '巨蟹', number: '7', color: '银灰' },
      { source: '西 方 · 塔 罗', title: 'IX · The Hermit · 隐 士', text: '退后一步。独处、反思、向内求索的时期。答案会在静默中浮现。', lucky: '处女', number: '9', color: '深紫' },
      { source: '西 方 · 塔 罗', title: 'X · Wheel of Fortune · 命 运 之 轮', text: '轮盘正在转动。旧的循环正在闭合，新的正在开启。顺势而为，不要逆流。', lucky: '木星', number: '10', color: '流光金' },
      { source: '西 方 · 塔 罗', title: 'XI · Strength · 力 量', text: '真正的力量不是压制，而是温柔地驯服。以柔克刚，以静制动，你比你想象的更强大。', lucky: '狮子', number: '11', color: '暖金' },
      { source: '西 方 · 塔 罗', title: 'XVII · The Star ·  star · 星 辰', text: '希望、疗愈、灵感的频率。这是抽到这张牌最温柔的祝福——相信宇宙，你正在被指引。', lucky: '水瓶', number: '17', color: '星蓝' },
      { source: '西 方 · 塔 罗', title: 'XIX · The Sun · 太 阳', text: '纯粹的喜悦与成功。事情会顺利，结果会明朗，喜悦是真实的。享受这一刻。', lucky: '太阳', number: '19', color: '金黄' },
      { source: '西 方 · 塔 罗', title: 'XXI · The World · 世 界', text: '一个完整周期的完成。你已经走过了必要的所有阶段。庆祝，整合，然后准备再次启程。', lucky: '土星', number: '21', color: '环宇色' }
    ],
    astro: [
      { source: '星 象 · 太 阳 座', title: '今 日 · 金 火 三 分', text: '金星与火星形成柔和相位，关系与行动力同时被激发。宜主动表达、推进合作，但避免冲动决定。', lucky: '金星', number: '6', color: '玫瑰金' },
      { source: '星 象 · 上 升 座', title: '今 日 · 月 亮 过 第 七 宫', text: '月亮正穿越你的关系宫位。情绪变得柔软、容易共情。适合修复关系、推进合作，但需留意情绪化决策。', lucky: '月亮', number: '7', color: '月白' },
      { source: '星 象 · 行 运', title: '今 日 · 水 星 顺 行', text: '水星恢复顺行，过去两周的沟通阻滞开始消散。误会被澄清，思路回归清晰，宜重启搁置的项目。', lucky: '水星', number: '5', color: '晴空蓝' },
      { source: '星 象 · 月 亮 座', title: '今 日 · 内 在 孩 子 醒 来', text: '月亮过境唤醒你内在的某种渴望——被看见、被拥抱、被允许。允许自己柔软，是今日最深的功课。', lucky: '巨蟹能量', number: '2', color: '柔粉' },
      { source: '星 象 · 木 星', title: '今 日 · 木 星 吉 照', text: '木星正在为你打开一扇门，机会以意想不到的方式出现。保持开放、保持好奇、保持感恩。', lucky: '木星', number: '3', color: '紫罗兰' },
      { source: '星 象 · 土 星', title: '今 日 · 土 星 考 验', text: '土星带来结构性的考验。这不是阻碍，而是邀请你成为更稳定、更负责的版本。踏实地走。', lucky: '摩羯能量', number: '8', color: '深墨绿' },
      { source: '星 象 · 金 星', title: '今 日 · 金 星 入 庙', text: '金星处于优势位置，美、爱、价值感都被放大。这是投资美感、表达情感、提升生活品质的好时机。', lucky: '金星', number: '4', color: '香槟金' },
      { source: '星 象 · 火 星', title: '今 日 · 火 星 启 动', text: '行动力被点燃。适合启动新项目、做艰难的决定、推进一直拖延的事。能量充沛，但记得留白。', lucky: '火星', number: '9', color: '朱红' }
    ]
  };

  // 合并所有签文
  const ALL_FORTUNES = [...FORTUNES.east, ...FORTUNES.tarot, ...FORTUNES.astro];
  let lastIndex = -1;

  const drawCard = document.getElementById('drawCard');
  const drawSource = document.getElementById('drawSource');
  const drawTitle = document.getElementById('drawTitle');
  const drawText = document.getElementById('drawText');
  const drawLucky = document.getElementById('drawLucky');
  const drawNumber = document.getElementById('drawNumber');
  const drawColor = document.getElementById('drawColor');
  const drawAgain = document.getElementById('drawAgain');

  function pickFortune() {
    let idx = Math.floor(Math.random() * ALL_FORTUNES.length);
    // 避免连续两次相同
    if (idx === lastIndex) idx = (idx + 1) % ALL_FORTUNES.length;
    lastIndex = idx;
    return ALL_FORTUNES[idx];
  }

  function renderFortune(f) {
    drawSource.textContent = f.source;
    drawTitle.textContent = f.title;
    drawText.textContent = f.text;
    drawLucky.textContent = f.lucky;
    drawNumber.textContent = f.number;
    drawColor.textContent = f.color;
  }

  // 首次：牌面朝下，等待点击
  let drawn = false;
  let drawMode = 'classic'; // classic | tarot

  // 模式切换
  document.querySelectorAll('[data-drawmode]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-drawmode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      drawMode = btn.dataset.drawmode;
      const hint = document.getElementById('drawHint');
      if (drawMode === 'tarot') {
        if (hint) hint.textContent = '塔 罗 模 式 · 78 张 牌 随 机 抽 取 · 含 正 逆 位';
        // 重置状态
        drawn = false;
        drawCard.classList.remove('revealed');
      } else {
        if (hint) hint.textContent = '每签随机抽取 · 东方玄学 / 西方塔罗 / 星象命理 三源并取';
        drawn = false;
        drawCard.classList.remove('revealed');
      }
    });
  });

  function renderTarotCard(c) {
    drawSource.textContent = (c.suit ? `${c.element} · ${c.cn.split('·')[0]}` : '大 阿 尔 克 那');
    drawTitle.textContent = `${c.cn}（${c.reversed ? '逆位' : '正位'}）`;
    drawText.textContent = c.descEffective;
    drawLucky.textContent = c.reversed ? '逆 · 慎' : '正 · 顺';
    drawNumber.textContent = c.id;
    drawColor.textContent = c.suit ? c.element : (c.id < 22 ? '圣 光' : '—');
  }

  // 塔罗深度渲染（用在塔罗区 + 求签区 + PDF）
  function tarotDeepText(c) {
    return c.reversed ? (c.descRev || c.rev) : (c.descUp || c.desc);
  }
  function tarotShortText(c) {
    return c.reversed ? `逆 位：${c.rev || ''}` : `正 位：${c.desc || ''}`;
  }

  drawCard.addEventListener('click', () => {
    if (!drawn) {
      if (drawMode === 'tarot' && window.TJTarot) {
        const deck = window.TJTarot.shuffle(window.TJTarot.ALL);
        const c = deck[0];
        c.reversed = Math.random() < 0.5;
        c.kwEffective = c.reversed ? c.rev : c.kw;
        c.descEffective = c.reversed ? (c.descRev || c.rev) : (c.descUp || c.desc);
        renderTarotCard(c);
      } else {
        const f = pickFortune();
        renderFortune(f);
      }
      drawCard.classList.add('revealed');
      drawn = true;
    }
  });

  drawAgain.addEventListener('click', (e) => {
    e.stopPropagation();
    // 先翻回背面，再抽新签
    drawCard.classList.remove('revealed');
    drawn = false;
    setTimeout(() => {
      if (drawMode === 'tarot' && window.TJTarot) {
        const deck = window.TJTarot.shuffle(window.TJTarot.ALL);
        const c = deck[0];
        c.reversed = Math.random() < 0.5;
        c.kwEffective = c.reversed ? c.rev : c.kw;
        c.descEffective = c.reversed ? (c.descRev || c.rev) : (c.descUp || c.desc);
        renderTarotCard(c);
      } else {
        const f = pickFortune();
        renderFortune(f);
      }
      drawCard.classList.add('revealed');
    }, 600);
  });

  /* ----------- 5. 平滑滚动 ----------- */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const href = a.getAttribute('href');
      if (href === '#' || href === '#top') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        const top = target.getBoundingClientRect().top + window.scrollY - 60;
        window.scrollTo({ top, behavior: 'smooth' });
      }
    });
  });

  /* ----------- 6. 八字排盘 ----------- */
  const baziForm = document.getElementById('baziForm');
  const baziResult = document.getElementById('baziResult');
  if (baziForm && baziResult) {
    document.getElementById('baziSubmit').addEventListener('click', () => {
      const fd = new FormData(baziForm);
      const year = parseInt(fd.get('year'), 10);
      const month = parseInt(fd.get('month'), 10);
      const day = parseInt(fd.get('day'), 10);
      const hour = parseInt(fd.get('hour'), 10);
      const gender = parseInt(fd.get('gender'), 10);
      if (!year || !month || !day || isNaN(hour)) {
        baziResult.innerHTML = '<div class="pan-empty">请 输 入 完 整 的 生 辰 信 息</div>';
        return;
      }
      const r = window.TJMystic.bazi.buildBazi(year, month, day, hour, gender);
      renderBazi(r);
    });
  }
  function renderBazi(r) {
    const solar = solarFromResult();
    // 计算依据：由站内引擎给出逐步推导（不另写一套算法）
    const ex = window.TJMystic.bazi.explain(solar[0], solar[1], solar[2], solar[3]);
    const pillars = r.四柱;
    const labels = { '年柱': '年', '月柱': '月', '日柱': '日', '时柱': '时' };
    const shensha = computeShenSha(r);
    r._shensha = shensha; // 缓存供 PDF 用
    const shenshaHtml = shensha.length === 0
      ? '<div style="color: var(--ink-3); text-align: center; padding: 16px;">此 命 未 见 明 显 神 煞</div>'
      : `<div class="shensha-grid">${shensha.map(s => {
          const c = s.color || 'gold';
          return `<div class="shensha-tag ${c}">
            <div class="shensha-name">${s.name}</div>
            <div class="shensha-branch">${s.branch} 位</div>
            <div class="shensha-desc">${s.desc}</div>
          </div>`;
        }).join('')}</div>`;
    const pillarHtml = ['年柱','月柱','日柱','时柱'].map(k => {
      const gz = pillars[k];
      const pos = labels[k];
      const tg = gz[0], dz = gz[1];
      const tgSs = r.十神[`${pos}干`] ? r.十神[`${pos}干`][1] : '';
      const cangArr = r.十神[`${pos}支`] ? r.十神[`${pos}支`][1] : [];
      const cangText = Array.isArray(cangArr) ? cangArr.join('·') : '';
      return `<div class="bazi-pillar">
        <div class="bazi-pillar-label">${labels[k]} 柱</div>
        <div class="bazi-pillar-gz">${tg}<br/>${dz}</div>
        <div class="bazi-pillar-ss">${tgSs}</div>
        <div class="bazi-pillar-cang">${cangText}</div>
      </div>`;
    }).join('');

    // 五行旺衰 → 进度条
    const maxWx = Math.max(...Object.values(r.五行旺衰).map(v => isNaN(v) ? 0 : v), 1);
    const wxOrder = ['木','火','土','金','水'];
    const wxBars = wxOrder.map(wx => {
      const v = r.五行旺衰[wx] || 0;
      const pct = Math.max(0, (v / maxWx) * 100);
      return `<div class="bazi-wx-row">
        <div class="bazi-wx-name">${wx}</div>
        <div class="bazi-wx-bar"><div class="bazi-wx-fill" style="width: ${pct}%"></div></div>
        <div class="bazi-wx-val">${(v || 0).toFixed(1)}</div>
      </div>`;
    }).join('');

    // 大运
    const dayunHtml = r.大运.map(d =>
      `<div class="bazi-dayun"><div class="bazi-dayun-gz">${d.大运}</div><div class="bazi-dayun-age">${d.年龄}</div></div>`
    ).join('');

    // 交易解读
    const t = r.交易解读;
    const tradeHtml = `<div class="bazi-trade">
      <div class="bazi-trade-row"><span>命 格 等 级</span><span>${t.命格}</span></div>
      <div class="bazi-trade-row"><span>财 星</span><span>${t.财星}</span></div>
      <div class="bazi-trade-row"><span>官 杀</span><span>${t.官杀}</span></div>
      <div class="bazi-trade-row"><span>食 伤</span><span>${t.食伤}</span></div>
    </div>`;

    baziResult.innerHTML = `
      <div class="bazi-summary">${pillarHtml}</div>
      <div class="bazi-meta">
        <div class="bazi-meta-item">日主<b>${r.日主}</b>·${r.日主五行}(${r.日主阴阳})</div>
        <div class="bazi-meta-item">身<b>${r.日主力量}</b></div>
        <div class="bazi-meta-item">用神<b>${r.用神}</b>·喜神<b>${r.喜神}</b>·忌神<b>${r.忌神}</b></div>
        <div class="bazi-meta-item">流年<b>${r.流年}</b></div>
      </div>
      ${buildBaziBasis(ex)}
      <div class="bazi-block">
        <div class="bazi-block-title">五 行 旺 衰</div>
        <div class="bazi-wx-bars">${wxBars}</div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">大 运 走 势</div>
        <div class="bazi-dayun-grid">${dayunHtml}</div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">神 煞 系 统</div>
        ${shenshaHtml}
      </div>
      ${tradeHtml}
      <div style="text-align:center; margin-top: 20px; display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        <button class="pdf-btn" id="findNextLucky">🔮 查 找 下 次 吉 时</button>
        <button class="pdf-btn" id="baziPdfBtn">📄 生 成 PDF 报 告</button>
      </div>
      <div id="nextLuckyResult"></div>
    `;
    const findNextLuckyBtn = document.getElementById('findNextLucky');
    if (findNextLuckyBtn) {
      findNextLuckyBtn.addEventListener('click', () => {
        const target = document.getElementById('nextLuckyResult');
        if (target) target.innerHTML = '<div class="pan-empty" style="padding: 20px;">查 找 中 · 最 长 扫 描 30 天 …</div>';
        setTimeout(() => {
          const result = findNextLuckyTime(r, 30);
          if (target) target.innerHTML = result;
        }, 100);
      });
    }
  }

  /* ----------- 下次吉时 ----------- */
  function findNextLuckyTime(b, maxDays) {
    const WUXING = { '木':'木','火':'火','土':'土','金':'金','水':'水',
      '甲':'木','乙':'木','丙':'火','丁':'火','戊':'土','己':'土','庚':'金','辛':'金','壬':'水','癸':'水',
      '子':'水','丑':'土','寅':'木','卯':'木','辰':'土','巳':'火','午':'火','未':'土','申':'金','酉':'金','戌':'土','亥':'水' };
    const WUXING_SHENG = { '木':'火', '火':'土', '土':'金', '金':'水', '水':'木' };
    const yongShen = b.用神;
    const xiShen = b.喜神;
    const jiShen = b.忌神;
    const now = new Date();
    now.setMinutes(0, 0, 0); // 对齐到整点
    const candidates = [];
    // 每 2 小时一个候选
    for (let h = 0; h < maxDays * 12; h++) {
      const t = new Date(now.getTime() + h * 2 * 3600 * 1000);
      const yy = t.getFullYear(), mm = t.getMonth() + 1, dd = t.getDate(), hh = t.getHours();
      // 跳过 23-01 跨天的情况，已经在循环里覆盖
      try {
        const rb = window.TJMystic.bazi.buildBazi(yy, mm, dd, hh, 1);
        const shiGan = rb.四柱.时柱[0];
        const shiZhi = rb.四柱.时柱[1];
        const riGan = rb.四柱.日柱[0];
        const wxShiGan = WUXING[shiGan];
        const wxShiZhi = WUXING[shiZhi];
        // 评分：时干/支 包含用神或喜神 = +30
        let score = 0;
        let reason = [];
        if (wxShiGan === yongShen) { score += 30; reason.push(`时干${shiGan}（${wxShiGan}）=用神`); }
        else if (wxShiGan === xiShen) { score += 20; reason.push(`时干${shiGan}（${wxShiGan}）=喜神`); }
        else if (wxShiGan === jiShen) { score -= 30; reason.push(`时干${shiGan}（${wxShiGan}）=忌神`); }
        if (wxShiZhi === yongShen) { score += 25; reason.push(`时支${shiZhi}（${wxShiZhi}）=用神`); }
        else if (wxShiZhi === xiShen) { score += 15; reason.push(`时支${shiZhi}（${wxShiZhi}）=喜神`); }
        else if (wxShiZhi === jiShen) { score -= 25; reason.push(`时支${shiZhi}（${wxShiZhi}）=忌神`); }
        // 日干生时干 = +5
        if (WUXING_SHENG[WUXING[riGan]] === wxShiGan) { score += 5; reason.push('日生时'); }
        // 必须是正向
        if (score >= 30) {
          candidates.push({ t, rb, score, reason, hh });
        }
      } catch (e) {
        // ignore
      }
    }
    if (candidates.length === 0) {
      return `<div class="bazi-block" style="margin-top: 20px;">
        <div class="bazi-block-title">下 次 吉 时（未 找 到）</div>
        <div style="padding: 20px; color: var(--ink-2); text-align: center;">
          未 在 ${maxDays} 天 内 找 到 完 全 契 合 用 神 的 时 段。可 适 当 放 宽 或 参 考 喜 神 时 段。
        </div>
      </div>`;
    }
    // 取前 3 个
    const top = candidates.slice(0, 3);
    const items = top.map((c, i) => {
      const t = c.t;
      const days = ['日','一','二','三','四','五','六'][t.getDay()];
      const pad = (n) => String(n).padStart(2, '0');
      const timeStr = `${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())} 周${days} ${pad(t.getHours())}:00`;
      return `<div class="lucky-time-item">
        <div class="lucky-time-rank">${i + 1}</div>
        <div class="lucky-time-info">
          <div class="lucky-time-when">${timeStr}</div>
          <div class="lucky-time-pillar">时 柱：${c.rb.四柱.时柱[0]}${c.rb.四柱.时柱[1]} · 日 柱：${c.rb.四柱.日柱[0]}${c.rb.四柱.日柱[1]}</div>
          <div class="lucky-time-reason">${c.reason.join(' · ')}</div>
        </div>
        <div class="lucky-time-score">${c.score}</div>
      </div>`;
    }).join('');
    return `<div class="bazi-block" style="margin-top: 20px;">
      <div class="bazi-block-title">下 次 吉 时（30 天 内 Top ${top.length}）</div>
      <div style="padding: 6px 0 0;">
        ${items}
      </div>
    </div>`;
  }
  function solarFromResult() {
    // 公历取自当前表单（比从四柱反推更准）；年 / 月 / 日 / 时
    const fd = new FormData(document.getElementById('baziForm'));
    return [
      parseInt(fd.get('year'), 10), parseInt(fd.get('month'), 10),
      parseInt(fd.get('day'), 10), parseInt(fd.get('hour'), 10)
    ];
  }
  /** 站内农历表覆盖范围（引擎在范围外返回 null，不予编造） */
  function lunarRangeNote() {
    const r = window.TJMystic && window.TJMystic.lunar && window.TJMystic.lunar.范围;
    return r ? `站内农历表覆盖 ${r.起始公历} 至 ${r.结束公历}` : '站内农历表覆盖范围未知';
  }
  /**
   * 「计 算 依 据」区块：把四柱的来历摊开给用户看。
   * 数据全部来自站内引擎 TJMystic.bazi.explain()，前端不做任何二次推算。
   */
  function buildBaziBasis(ex) {
    if (!ex) {
      return `<div class="bazi-block basis">
        <div class="bazi-block-title">计 算 依 据</div>
        <p class="basis-note">※ 此生辰超出站内农历表覆盖范围（${lunarRangeNote()}），暂无推算依据可展示。</p>
      </div>`;
    }
    const item = (k, v, d) => `<div class="basis-item">
        <div><span class="basis-k">${k}</span><span class="basis-v">${v}</span></div>
        <div class="basis-d">${d}</div>
      </div>`;
    return `<div class="bazi-block basis">
      <div class="bazi-block-title">计 算 依 据 · 每 一 步 都 写 得 出 来</div>
      <div class="basis-row"><span class="basis-k">公 历</span><span class="basis-v2">${ex.公历.文本}</span></div>
      <div class="basis-row"><span class="basis-k">农 历</span><span class="basis-v2">${ex.农历.文本}</span></div>
      <div class="basis-sep">四 柱 如 何 得 来</div>
      ${item('年 柱', ex.年柱.干支, ex.年柱.天干推导 + '　｜　' + ex.年柱.地支推导)}
      ${item('月 柱', ex.月柱.干支, ex.月柱.月支推导 + '<br/>' + ex.月柱.月干推导)}
      ${item('日 柱', ex.日柱.干支, ex.日柱.序号推导 + '<br/>' + ex.日柱.锚点)}
      ${item('时 柱', ex.时柱.干支, ex.时柱.时支推导 + '<br/>' + ex.时柱.时干推导)}
      <p class="basis-note">${ex.口径.map((x) => '※ ' + x).join('<br/>')}</p>
    </div>`;
  }

  /* ----------- 神煞计算 ----------- */
  // 纳音五行（按 60甲子索引 mod 30）
  function nayinOf(tgIdx, dzIdx) {
    // 60甲子索引 n = (6*tg - 5*dz + 60) % 60
    const n = (6 * tgIdx - 5 * dzIdx + 60) % 60;
    const NAYIN_TABLE = ['金','金','火','火','木','木','土','土','金','金','火','火','水','水','土','土','金','金','木','木','水','水','土','土','火','火','木','木','水','水'];
    return NAYIN_TABLE[n % 30];
  }
  function computeShenSha(b) {
    const yearZhi = b.四柱.年柱[1];
    const monthZhi = b.四柱.月柱[1];
    const dayZhi = b.四柱.日柱[1];
    const dayGan = b.四柱.日柱[0];
    const yearGan = b.四柱.年柱[0];
    const allGan = [b.四柱.年柱[0], b.四柱.月柱[0], b.四柱.日柱[0], b.四柱.时柱[0]];
    const allZhi = [b.四柱.年柱[1], b.四柱.月柱[1], b.四柱.日柱[1], b.四柱.时柱[1]];
    const zhiIdx = { '子':0,'丑':1,'寅':2,'卯':3,'辰':4,'巳':5,'午':6,'未':7,'申':8,'酉':9,'戌':10,'亥':11 };
    const ZHI_NAMES = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    const found = [];

    // 1. 天乙贵人（以日干查）
    const tianyi = { '甲':['丑','未'],'戊':['丑','未'],'庚':['丑','未'],'乙':['子','申'],'己':['子','申'],'丙':['亥','酉'],'丁':['亥','酉'],'壬':['巳','卯'],'癸':['巳','卯'],'辛':['午','寅'] };
    (tianyi[dayGan] || []).forEach(z => { if (allZhi.includes(z)) found.push({ name: '天乙贵人', branch: z, desc: '逢 难 呈 祥、贵 人 扶 持', color: 'gold' }); });

    // 2. 太极贵人（以日干查）
    const taiji = { '甲':['子','午'],'乙':['子','午'],'丙':['卯','酉'],'丁':['卯','酉'],'戊':['辰','戌','丑','未'],'己':['辰','戌','丑','未'],'庚':['寅','亥'],'辛':['寅','亥'],'壬':['巳','申'],'癸':['巳','申'] };
    (taiji[dayGan] || []).forEach(z => { if (allZhi.includes(z)) found.push({ name: '太 极', branch: z, desc: '聪 明 好 学、钻 研 精 进', color: 'gold' }); });

    // 3. 天德贵人（以月支查，干支均可）
    const tiandeMap = { 2:'丁', 3:'申', 4:'壬', 5:'辛', 6:'亥', 7:'甲', 8:'癸', 9:'寅', 10:'丙', 11:'乙', 0:'巳', 1:'庚' };
    // monthZhi 索引: 子=0, 丑=1, 寅=2, ..., 亥=11
    const monthZhiIdx = zhiIdx[monthZhi];
    const tdTarget = tiandeMap[monthZhiIdx];
    if (tdTarget) {
      // 判断是干还是支
      if (window.TJMystic.bazi.TIANGAN.includes(tdTarget)) {
        if (allGan.includes(tdTarget)) found.push({ name: '天 德', branch: tdTarget, desc: '仁 厚 慈 祥、化 险 为 夷', color: 'gold' });
      } else {
        if (allZhi.includes(tdTarget)) found.push({ name: '天 德', branch: tdTarget, desc: '仁 厚 慈 祥、化 险 为 夷', color: 'gold' });
      }
    }

    // 4. 月德贵人（以月支查，仅看天干）
    const yuede = { 2:'丙', 6:'丙', 10:'丙', 8:'壬', 0:'壬', 4:'壬', 11:'甲', 3:'甲', 7:'甲', 5:'庚', 9:'庚', 1:'庚' };
    // 寅午戌 = 2,6,10 → 丙; 申子辰 = 8,0,4 → 壬; 亥卯未 = 11,3,7 → 甲; 巳酉丑 = 5,9,1 → 庚
    const ydTarget = yuede[monthZhiIdx];
    if (ydTarget && allGan.includes(ydTarget)) {
      found.push({ name: '月 德', branch: ydTarget, desc: '明 敏 果 决、待 人 至 诚', color: 'gold' });
    }

    // 5. 学堂（以年柱纳音五行查）
    const ygIdx = { '甲':0,'乙':1,'丙':2,'丁':3,'戊':4,'己':5,'庚':6,'辛':7,'壬':8,'癸':9 }[yearGan] || 0;
    const yzIdx = zhiIdx[yearZhi] || 0;
    const ny = nayinOf(ygIdx, yzIdx);
    const xuetang = { '金':'辛巳', '木':'己亥', '水':'甲申', '火':'丙寅', '土':'戊申' };
    const xt = xuetang[ny];
    if (xt && allZhi.includes(xt[1])) {
      found.push({ name: '学 堂', branch: xt, desc: '学 业 精 进、科 甲 有 望', color: 'gold' });
    }

    // 6. 福星（以日干查）
    const fuxing = { '甲':['寅','子'],'丙':['寅','子'],'乙':['卯','丑'],'癸':['卯','丑'],'戊':'申','己':'未','丁':'亥','庚':'午','辛':'巳','壬':'辰' };
    const fx = fuxing[dayGan] || [];
    const fxList = Array.isArray(fx) ? fx : [fx];
    fxList.forEach(z => { if (allZhi.includes(z)) found.push({ name: '福 星', branch: z, desc: '福 禄 无 缺、寿 康 平 安', color: 'gold' }); });

    // 7. 羊刃（以日干查）
    const yangren = { '甲':'卯','乙':'寅','丙':'午','戊':'午','丁':'巳','己':'巳','庚':'酉','辛':'申','壬':'子','癸':'亥' };
    const yr = yangren[dayGan];
    if (yr && allZhi.includes(yr)) found.push({ name: '羊 刃', branch: yr, desc: '刚 烈 果 决、武 将 之 质', color: 'muted' });

    // 8. 劫煞（以年支查，三合局第三位下一位）
    const jiesha = { '申':'巳','子':'巳','辰':'巳', '寅':'亥','午':'亥','戌':'亥', '巳':'寅','酉':'寅','丑':'寅', '亥':'申','卯':'申','未':'申' };
    const js = jiesha[yearZhi];
    if (js && allZhi.includes(js)) found.push({ name: '劫 煞', branch: js, desc: '竞 争 上 进、敢 于 担 当', color: 'muted' });

    // 9. 驿马（以年支查）
    const yima = { '申':'寅','子':'寅','辰':'寅', '寅':'申','午':'申','戌':'申', '巳':'亥','酉':'亥','丑':'亥', '亥':'巳','卯':'巳','未':'巳' };
    const ym = yima[yearZhi];
    if (ym && allZhi.includes(ym)) found.push({ name: '驿 马', branch: ym, desc: '迁 动 升 迁、出 行 有 利', color: 'purple' });

    // 10. 桃花（以年支查）
    const taohua = { '申':'酉','子':'酉','辰':'酉', '寅':'卯','午':'卯','戌':'卯', '巳':'午','酉':'午','丑':'午', '亥':'子','卯':'子','未':'子' };
    const th = taohua[yearZhi];
    if (th && allZhi.includes(th)) found.push({ name: '桃 花', branch: th, desc: '感 情 婚 姻、魅 力 人 缘', color: 'pink' });

    // 11. 华盖（以年支查）
    const huagai = { '申':'辰','子':'辰','辰':'辰', '寅':'戌','午':'戌','戌':'戌', '巳':'丑','酉':'丑','丑':'丑', '亥':'未','卯':'未','未':'未' };
    const hg = huagai[yearZhi];
    if (hg && allZhi.includes(hg)) found.push({ name: '华 盖', branch: hg, desc: '艺 术 智 慧、孤 芳 自 赏', color: 'purple' });

    // 12. 将星（以年支查）
    const jiangxing = { '申':'子','子':'子','辰':'子', '寅':'午','午':'午','戌':'午', '巳':'酉','酉':'酉','丑':'酉', '亥':'卯','卯':'卯','未':'卯' };
    const jx = jiangxing[yearZhi];
    if (jx && allZhi.includes(jx)) found.push({ name: '将 星', branch: jx, desc: '领 导 力、贵 气 临 身', color: 'gold' });

    // 13. 文昌（以日干查）
    const wenchang = { '甲':'巳','乙':'午','丙':'申','丁':'酉','戊':'申','己':'酉','庚':'亥','辛':'子','壬':'寅','癸':'卯' };
    const wc = wenchang[dayGan];
    if (wc && allZhi.includes(wc)) found.push({ name: '文 昌', branch: wc, desc: '文 思 泉 涌、考 试 有 利', color: 'gold' });

    // 14. 红艳（以日干查）
    const hongyan = { '甲':'午','乙':'午','丙':'寅','丁':'未','戊':'辰','己':'辰','庚':'戌','辛':'酉','壬':'子','癸':'申' };
    const hy = hongyan[dayGan];
    if (hy && allZhi.includes(hy)) found.push({ name: '红 艳', branch: hy, desc: '魅 力 强、感 情 多 姿', color: 'pink' });

    // 15. 红鸾（以年支查，索引 (15 - yearZhiIdx) % 12）
    const hongluan = ZHI_NAMES[(15 - zhiIdx[yearZhi] + 12) % 12];
    if (allZhi.includes(hongluan)) found.push({ name: '红 鸾', branch: hongluan, desc: '婚 姻 喜 庆、良 缘 临 门', color: 'pink' });

    // 16. 天喜（以年支查，索引 (9 - yearZhiIdx) % 12）
    const tianxi = ZHI_NAMES[(9 - zhiIdx[yearZhi] + 12) % 12];
    if (allZhi.includes(tianxi)) found.push({ name: '天 喜', branch: tianxi, desc: '喜 庆 盈 门、好 事 将 至', color: 'pink' });

    // 17. 孤辰（以年支查）
    const guqin = { '亥':'寅','子':'寅','丑':'寅', '寅':'巳','卯':'巳','辰':'巳', '巳':'申','午':'申','未':'申', '申':'亥','酉':'亥','戌':'亥' };
    const gq = guqin[yearZhi];
    if (gq && allZhi.includes(gq)) found.push({ name: '孤 辰', branch: gq, desc: '性 喜 独 处、宜 哲 思 创 作', color: 'muted' });

    // 18. 寡宿（以年支查）
    const guasou = { '亥':'巳','子':'巳','丑':'巳', '寅':'申','卯':'申','辰':'申', '巳':'亥','午':'亥','未':'亥', '申':'寅','酉':'寅','戌':'寅' };
    const gs = guasou[yearZhi];
    if (gs && allZhi.includes(gs)) found.push({ name: '寡 宿', branch: gs, desc: '内 敛 深 沉、智 慧 早 熟', color: 'muted' });

    // 19. 空亡（以日柱所在旬查）
    // 60甲子分 6 旬: 甲子~癸酉(空亡戌亥), 甲戌~癸未(申酉), 甲申~癸巳(午未), 甲午~癸卯(辰巳), 甲辰~癸丑(寅卯), 甲寅~癸亥(子丑)
    const dayTgIdx = ygIdx; // 不对，应该是日干
    const tgAll = { '甲':0,'乙':1,'丙':2,'丁':3,'戊':4,'己':5,'庚':6,'辛':7,'壬':8,'癸':9 };
    const realDayTgIdx = tgAll[dayGan] || 0;
    const realDayDzIdx = zhiIdx[dayZhi] || 0;
    const xunIdx = Math.floor((6 * realDayTgIdx - 5 * realDayDzIdx + 60) % 60 / 10);
    // xunIdx: 0=甲子, 1=甲戌, 2=甲申, 3=甲午, 4=甲辰, 5=甲寅
    const kongwangPairs = [['戌','亥'], ['申','酉'], ['午','未'], ['辰','巳'], ['寅','卯'], ['子','丑']];
    const kw = kongwangPairs[xunIdx] || [];
    kw.forEach(z => { if (allZhi.includes(z)) found.push({ name: '空 亡', branch: z, desc: '虚 幻 飘 渺、勿 强 求', color: 'muted' }); });

    return found;
  }

  /* ----------- 7. 紫微排盘 ----------- */
  const zweiForm = document.getElementById('zweiForm');
  const zweiResult = document.getElementById('zweiResult');
  if (zweiForm && zweiResult) {
    document.getElementById('zweiSubmit').addEventListener('click', () => {
      const fd = new FormData(zweiForm);
      const year = parseInt(fd.get('year'), 10);
      const month = parseInt(fd.get('month'), 10);
      const day = parseInt(fd.get('day'), 10);
      const hour = parseInt(fd.get('hour'), 10);
      const gender = parseInt(fd.get('gender'), 10);
      if (!year || !month || !day || isNaN(hour)) {
        zweiResult.innerHTML = '<div class="pan-empty">请 输 入 完 整 的 生 辰 信 息</div>';
        return;
      }
      const r = window.TJMystic.zwei.buildChart(year, month, day, hour, gender);
      if (!r) {
        // 紫微以农历月 + 时支推导命宫，农历表外无据可依
        zweiResult.innerHTML =
          `<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无推算结果。</div>`;
        return;
      }
      renderZwei(r);
    });
  }
  function renderZwei(r) {
    const headHtml = `
      <div class="zwei-head-item"><div class="zwei-head-label">公 历</div><div class="zwei-head-val">${r.公历}</div></div>
      <div class="zwei-head-item"><div class="zwei-head-label">农 历</div><div class="zwei-head-val">${r.农历}</div></div>
      <div class="zwei-head-item"><div class="zwei-head-label">命 宫</div><div class="zwei-head-val">${r.命宫天干}${r.命宫地支}</div></div>
      <div class="zwei-head-item"><div class="zwei-head-label">五 行 局</div><div class="zwei-head-val">${r.五行局}</div></div>
    `;
    // 十二宫
    const palaceOrder = ['命宫','兄弟宫','夫妻宫','子女宫','财帛宫','疾厄宫','迁移宫','交友宫','官禄宫','田宅宫','福德宫','父母宫'];
    const palacesHtml = palaceOrder.map(name => {
      const stars = r.星曜[name] || [];
      const sihuas = r.四化[name] || [];
      const isMing = name === '命宫';
      const starsHtml = stars.length === 0
        ? '<span style="color: var(--ink-3)">空宫</span>'
        : stars.map(s => {
            const h = sihuas.find(h => h.startsWith(s));
            if (h) {
              const hua = h.slice(s.length);
              return `<span class="hua">${s}<small>${hua}</small></span> `;
            }
            return s + ' ';
          }).join('');
      return `<div class="zwei-palace${isMing ? ' ming' : ''}">
        <div class="zwei-palace-name">${name}</div>
        <div class="zwei-palace-stars">${starsHtml}</div>
      </div>`;
    }).join('');

    // 交易风格
    const styles = r.交易风格;
    const stylesHtml = Object.entries(styles).map(([k, v]) => {
      const pct = Math.max(0, Math.min(100, v));
      return `<div class="zwei-style-row">
        <div class="zwei-style-name">${k}</div>
        <div class="zwei-style-bar"><div class="zwei-style-fill" style="width: ${pct}%"></div></div>
        <div class="zwei-style-val">${v}</div>
      </div>`;
    }).join('');

    // 格局
    const patternsHtml = r.格局.length === 0
      ? '<div style="color: var(--ink-3); text-align: center; padding: 20px;">此 命 未 见 特 殊 格 局</div>'
      : `<ul class="zwei-patterns">${r.格局.map(p => `<li>${p}</li>`).join('')}</ul>`;

    // 大限（详细解读）
    const daiyanDetailedHtml = r.大限.map(d => {
      const starsInPal = r.星曜[d.宫] || [];
      const siHuaInPal = r.四化[d.宫] || [];
      const main = starsInPal[0] || '空 宫';
      const theme = palaceReading(d.宫, starsInPal, 'day');
      const miao = starsInPal.length > 0 ? starMiaowang(starsInPal[0], d.宫 === '命宫' ? '' : '') : '平';
      return `<details class="daiyan-detail" style="margin-bottom: 8px; border: 1px solid var(--line); border-radius: 8px; background: rgba(7,2,26,0.4);">
        <summary style="padding: 14px 18px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; list-style: none;">
          <span style="font-size: 14px; color: var(--gold-2); letter-spacing: 0.2em;">${d.起始年龄}-${d.结束年龄} 岁</span>
          <span style="font-size: 12px; color: var(--ink-1);">${d.宫} · ${main}${starsInPal.length > 1 ? ' · ' + starsInPal.slice(1).join('、') : ''}</span>
        </summary>
        <div style="padding: 0 18px 16px; font-size: 13px; color: var(--ink-1); line-height: 1.8; border-top: 1px dashed var(--line); padding-top: 12px;">
          ${theme.split('\n\n').map(p => `<p style="margin-bottom: 8px;">${p}</p>`).join('')}
        </div>
      </details>`;
    }).join('');

    zweiResult.innerHTML = `
      <div class="zwei-head">${headHtml}</div>
      <div class="bazi-block">
        <div class="bazi-block-title">十 二 宫 星 曜</div>
        <div class="zwei-palaces">${palacesHtml}</div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">交 易 风 格 评 分</div>
        <div class="zwei-styles">${stylesHtml}</div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">大 限 走 势 · 详 解（点 击 展 开）</div>
        ${daiyanDetailedHtml}
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">格 局 显 现</div>
        ${patternsHtml}
      </div>
      <div style="text-align:center; margin-top: 20px;">
        <button class="pdf-btn" id="zweiPdfBtn">📄 生 成 PDF 报 告</button>
      </div>
    `;
    // 缓存 + 显示时间维度 tabs
    zweiCached = r;
    if (zweiTimeTabs) zweiTimeTabs.style.display = 'flex';
  }

  /* ----------- 8. 奇门遁甲（当前时盘） ----------- */
  const qimenResult = document.getElementById('qimenResult');
  const qimenNow = document.getElementById('qimenNow');
  function renderQimen() {
    if (!qimenResult || !window.TJMystic) return;
    const r = window.TJMystic.qimen.qimenMasterPan(new Date());
    if (qimenNow) qimenNow.textContent = `${r.timestamp} · ${r.节气} · ${r.阴阳}${r.局数}局 · 日 ${r.日干支} · 时 ${r.时干支}（${r.时辰}时）`;

    // 九宫顺序：巽(3) 离(8) 坤(1) / 震(2) 中(4) 兑(6) / 艮(7) 坎(0) 乾(5)
    // 奇门九宫格的标准绘制：左上-中上-右上 / 左中-中-右中 / 左下-中下-右下
    // 顺序按 (4-左, 9-中, 2-右) 上 (3-上左, 5-中, 7-上右) 中 (8-下左, 1-中下, 6-下右) 下
    // 即洛书顺序：戴九履一，左三右七，二四为肩，六八为足，五居中央
    const gridPos = [
      { g: '巽', row: 0, col: 0 }, { g: '离', row: 0, col: 1 }, { g: '坤', row: 0, col: 2 },
      { g: '震', row: 1, col: 0 }, { g: '中', row: 1, col: 1 }, { g: '兑', row: 1, col: 2 },
      { g: '艮', row: 2, col: 0 }, { g: '坎', row: 2, col: 1 }, { g: '乾', row: 2, col: 2 }
    ];
    // 上右下左顺序的宫位映射到洛书
    const luoshu = { '巽': 3, '离': 9, '坤': 1, '震': 8, '中': 5, '兑': 7, '艮': 2, '坎': 1, '乾': 6 };
    // 重新映射正确洛书数：巽4(东南)/离9(南)/坤2(西南) -- 但洛书原始: 戴九履一，左三右七，二四为肩，六八为足
    // 数到位置：4-巽(左上)/9-离(上中)/2-坤(右上)/3-震(左中)/5-中(中)/7-兑(右中)/8-艮(左下)/1-坎(下中)/6-乾(右下)
    const panMap = { '巽':4,'离':9,'坤':2,'震':3,'中':5,'兑':7,'艮':8,'坎':1,'乾':6 };
    const g9 = r.九宫;
    // 找到值符落宫（zhifu 落宫）
    const zhifuGong = r.值符落宫;
    const cells = gridPos.map(({g, row, col}) => {
      const gd = g9[g];
      const num = panMap[g];
      const isZhifu = g === zhifuGong && g !== '中';
      const shenClass = gd.shen === '白虎' ? 'ji' : (gd.shen === '玄武' ? 'xuan' : (gd.shen === '值符' ? 'zhifu' : ''));
      return `<div class="qg${g === '中' ? ' center' : ''}${isZhifu ? ' zhifu' : ''}" style="grid-row: ${row+1}; grid-column: ${col+1};">
        <div class="qg-pos">${num}·${gd.fangwei}</div>
        <div class="qg-gua">${gd.gua}</div>
        <div class="qg-tian">${gd.tian || '·'}</div>
        <div class="qg-di">${gd.di || '·'}</div>
        <div class="qg-ren">${gd.ren === '死' && g === '中' ? '·' : gd.ren}</div>
        <div class="qg-shen ${shenClass}">${gd.shen}</div>
      </div>`;
    }).join('');

    // 用神
    const ys = r.用神;
    const ysHtml = Object.entries(ys).map(([k, v]) => {
      return `<div style="margin-bottom: 12px;">
        <div style="color: var(--gold-2); font-size: 12px; letter-spacing: 0.2em; margin-bottom: 6px;">${k} · ${v.宫位}宫</div>
        <div class="qimen-ys-row"><span class="ys-k">八 门</span><span class="ys-v">${v.八门}</span></div>
        <div class="qimen-ys-row"><span class="ys-k">九 星</span><span class="ys-v">${v.九星}</span></div>
        <div class="qimen-ys-row"><span class="ys-k">八 神</span><span class="ys-v">${v.八神}</span></div>
        <div class="qimen-ys-row"><span class="ys-k">地 盘</span><span class="ys-v">${v.地盘干}</span></div>
      </div>`;
    }).join('');

    // 格局
    const patHtml = r.格局.length === 0
      ? '<div style="color: var(--ink-3); text-align: center; padding: 20px;">此 时 未 见 明 显 格 局</div>'
      : r.格局.map(p => {
          let cls = 'warn';
          if (p.吉凶.includes('吉') || p.吉凶 === '大吉') cls = 'ji';
          else if (p.吉凶 === '凶' || p.吉凶.includes('凶')) cls = 'xiong';
          return `<div class="qimen-pat-row">
            <span class="pat-dot ${cls}"></span>
            <span class="pat-gua">${p.宫}</span>
            <span class="pat-text">${p.格}</span>
            <span class="pat-tag ${cls}">${p.吉凶}</span>
          </div>`;
        }).join('');

    // 建议
    const notesHtml = r.细节.map(n => `<li>${n}</li>`).join('');

    qimenResult.innerHTML = `
      <div class="qimen-pan-9">${cells}</div>
      <div class="qimen-side">
        <div class="qimen-verdict">
          <div class="qimen-score">${r.评分}</div>
          <div class="qimen-score-label">SIGNAL · SCORE</div>
          <div class="qimen-advice">${r.建议}</div>
          <div class="qimen-direction">方 向 · ${r.方向}</div>
          <ul class="qimen-notes">${notesHtml || '<li>—</li>'}</ul>
        </div>
        <div class="qimen-yongshen">
          <div class="qimen-yongshen-title">用 神 分 析</div>
          ${ysHtml}
        </div>
        <div class="qimen-patterns">
          <div class="qimen-yongshen-title">格 局 显 现</div>
          ${patHtml}
        </div>
      </div>
    `;
  }
  renderQimen();
  setInterval(renderQimen, 60 * 1000); // 每分钟刷新
  const qimenRefresh = document.getElementById('qimenRefresh');
  if (qimenRefresh) qimenRefresh.addEventListener('click', renderQimen);

  /* ----------- 9. 塔罗牌阵抽取 ----------- */
  let currentSpread = 'single';
  document.querySelectorAll('.spread-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.spread-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSpread = btn.dataset.spread;
    });
  });
  const tarotDraw = document.getElementById('tarotDraw');
  const tarotDrawArea = document.getElementById('tarotDrawArea');
  if (tarotDraw && tarotDrawArea && window.TJTarot) {
    tarotDraw.addEventListener('click', () => {
      const result = window.TJTarot.drawSpread(currentSpread);
      const cardsHtml = result.cards.map((c, i) => {
        const pos = result.spread.positions[i];
        return `<div class="tarot-pos">
          <div class="tarot-pos-label">${i + 1} · ${pos.label}</div>
          <div class="tarot-pos-hint">${pos.hint}</div>
          <div class="tarot-card-large${c.reversed ? ' reversed' : ''}">
            <div class="tc-num">${c.num}</div>
            ${c.suit ? `<div class="tc-suit">${c.symbol} · ${c.element}</div>` : ''}
            <div class="tc-cn">${c.cn}</div>
            <div class="tc-en">${c.en}</div>
            <div class="tc-state">${c.reversed ? '逆 位' : '正 位'}</div>
            <div class="tc-kw">${c.kwEffective}</div>
            <div class="tc-desc">${c.descEffective}</div>
          </div>
        </div>`;
      }).join('');
      const spreadName = result.spread.name;
      const spreadDesc = result.spread.desc;
      tarotDrawArea.innerHTML = `
        <div style="text-align:center; margin-bottom: 24px;">
          <div style="font-size: 14px; letter-spacing: 0.4em; color: var(--gold-2); margin-bottom: 6px;">${spreadName}</div>
          <div style="font-size: 12px; letter-spacing: 0.3em; color: var(--ink-3);">${spreadDesc}</div>
        </div>
        <div class="tarot-spread ${currentSpread}">${cardsHtml}</div>
        <div style="text-align:center; margin-top: 24px;">
          <button class="pdf-btn" id="tarotPdfBtn">📄 生 成 PDF 报 告</button>
        </div>
      `;
      const pdfBtn = document.getElementById('tarotPdfBtn');
      if (pdfBtn) pdfBtn.addEventListener('click', () => openReportWindow('tarot', { spread: result.spread, cards: result.cards }));
    });
    const tarotArchive = document.getElementById('tarotArchive');
    if (tarotArchive) {
      tarotArchive.innerHTML = `<summary>查 看 全 部 ${window.TJTarot.ALL.length} 张 牌 库（点击展开）</summary>
        <div class="tarot-grid">${window.TJTarot.ALL.map(c => `
          <div class="tarot-mini" title="${c.cn}（${c.kw}）">
            <div class="tm-num">${c.num}</div>
            ${c.suit ? `<div class="tm-suit">${c.symbol}</div>` : ''}
            <div class="tm-cn">${c.cn}</div>
          </div>`).join('')}</div>`;
    }
  }

  /* ----------- 10. 紫微流日/流月/流时 ----------- */
  let zweiCached = null;
  let zweiMingPos = 0;
  const zweiTimeTabs = document.getElementById('zweiTimeTabs');
  function setZweiMode(mode) {
    if (!zweiCached) return;
    const pal = zweiCached.星曜;
    const sih = zweiCached.四化;
    const now = new Date();
    const gongNames = ['命宫','兄弟宫','夫妻宫','子女宫','财帛宫','疾厄宫','迁移宫','交友宫','官禄宫','田宅宫','福德宫','父母宫'];
    const shichenList = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    let activeGong = null, label = '', extraHtml = '';
    if (mode === 'natal') {
      activeGong = null;
      label = '本 命 盘（出 生 时 的 12 宫）';
    } else if (mode === 'hour') {
      const h = now.getHours();
      const idx = (h >= 23 || h < 1) ? 0 : Math.floor((h + 1) / 2) % 12;
      activeGong = idx;
      label = `流 时 · 当 下 ${shichenList[idx]} 时（影 响 当 下 数 小 时）`;
    } else if (mode === 'day') {
      const d = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
      activeGong = d % 12;
      label = `流 日 · ${now.getMonth() + 1} 月 ${now.getDate()} 日（影 响 当 日）`;
    } else if (mode === 'month') {
      activeGong = (now.getMonth()) % 12;
      label = `流 月 · ${now.getMonth() + 1} 月（影 响 当 月）`;
    } else if (mode === 'year') {
      // 流年：当前年天干 + 流年命宫
      const yGan = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'][((now.getFullYear() - 4) % 10 + 10) % 10];
      const yZhi = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][((now.getFullYear() - 4) % 12 + 12) % 12];
      // 流年命宫 = 本命 命宫 + (当前年 - 出生年) % 12
      const birthYear = parseInt(new FormData(document.getElementById('zweiForm')).get('year'), 10);
      const yearDiff = (now.getFullYear() - birthYear) % 12;
      activeGong = yearDiff;
      label = `流 年 · ${yGan}${yZhi} 年（影 响 全 年）`;
      // 流年四化（基于年干）
      const liuNianSihua = {
        '甲': { '廉贞':'化禄','破军':'化权','武曲':'化科','太阳':'化忌' },
        '乙': { '天机':'化禄','天梁':'化权','紫微':'化科','太阴':'化忌' },
        '丙': { '天同':'化禄','天机':'化权','文昌':'化科','廉贞':'化忌' },
        '丁': { '太阴':'化禄','天同':'化权','天机':'化科','巨门':'化忌' },
        '戊': { '贪狼':'化禄','太阴':'化权','右弼':'化科','天机':'化忌' },
        '己': { '武曲':'化禄','贪狼':'化权','天梁':'化科','文曲':'化忌' },
        '庚': { '太阳':'化禄','武曲':'化权','天同':'化科','天相':'化忌' },
        '辛': { '巨门':'化禄','太阳':'化权','文曲':'化科','文昌':'化忌' },
        '壬': { '天梁':'化禄','紫微':'化权','左辅':'化科','武曲':'化忌' },
        '癸': { '破军':'化禄','巨门':'化权','太阴':'化科','贪狼':'化忌' }
      };
      const lnSh = liuNianSihua[yGan] || {};
      const lnShList = Object.entries(lnSh).map(([k, v]) => `${k}${v}`).join('、');
      // 找流年四化落入哪个宫
      const lnShInPalaces = [];
      for (const gname of gongNames) {
        const stars = pal[gname] || [];
        for (const [star, hua] of Object.entries(lnSh)) {
          if (stars.includes(star)) lnShInPalaces.push({ gong: gname, hua: `${star}${hua}` });
        }
      }
      // 流年命宫（不只是走 N 步,而是按"流年命宫"公式：命宫地支 + (当前年 - 出生年) 步）
      const liuNianMingGong = gongNames[yearDiff];
      extraHtml = `
        <div style="margin-top: 16px; padding: 16px; background: rgba(139,92,246,0.1); border: 1px solid var(--line-2); border-radius: 10px; text-align: left;">
          <div style="font-size: 12px; color: var(--purple-3); letter-spacing: 0.3em; margin-bottom: 8px;">流 年 命 宫：${liuNianMingGong}</div>
          <div style="font-size: 12px; color: var(--purple-3); letter-spacing: 0.3em; margin-bottom: 8px;">流 年 四 化（${yGan} 年）</div>
          <div style="font-size: 14px; color: var(--ink-1); letter-spacing: 0.1em; line-height: 1.8; margin-bottom: 10px;">${lnShList || '—'}</div>
          ${lnShInPalaces.length > 0 ? `<div style="font-size: 12px; color: var(--ink-2); letter-spacing: 0.05em;">落 宫：${lnShInPalaces.map(p => `${p.gong}（${p.hua}）`).join('，')}</div>` : ''}
          <div style="margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line); font-size: 11px; color: var(--ink-3); line-height: 1.7;">
            本 命 命 宫 在 ${gongNames[0]}，流 年 命 宫 顺 走 ${yearDiff} 步 至 ${liuNianMingGong}。流 年 重 心 看 此 宫 所 主 领 域。
          </div>
        </div>
      `;
    }
    const target = document.getElementById('zweiResult');
    if (!target) return;
    const existing = target.querySelector('[data-ztt-insert]');
    if (existing) existing.remove();
    if (activeGong === null) return;
    const targetGong = gongNames[(zweiMingPos + activeGong) % 12];
    const stars = pal[targetGong] || [];
    const sihuas = sih[targetGong] || [];
    const starsHtml = stars.length === 0
      ? '<span style="color: var(--ink-3)">空 宫</span>'
      : stars.map(s => {
          const h = sihuas.find(h => h.startsWith(s));
          return h ? `<span class="hua">${s}<small>${h.slice(s.length)}</small></span> ` : s + ' ';
        }).join('');
    // 庙旺利陷标注
    const miaoHtml = stars.length > 0 ? stars.map(s => {
      const mw = starMiaowang(s, '');
      const colorMap = { '庙': '#fbbf24', '旺': '#4ade80', '利': '#60a5fa', '平': '#a3a3a3', '陷': '#f87171' };
      return `<span style="display:inline-block; margin: 0 4px; padding: 1px 8px; border-radius: 8px; font-size: 10px; background: ${colorMap[mw] || '#a3a3a3'}22; color: ${colorMap[mw] || '#a3a3a3'}; border: 1px solid ${colorMap[mw] || '#a3a3a3'};">${s} · ${mw}</span>`;
    }).join('') : '';
    const div = document.createElement('div');
    div.setAttribute('data-ztt-insert', mode);
    div.innerHTML = `
      <div class="bazi-block" style="margin-bottom: 24px;">
        <div class="bazi-block-title">${label}</div>
        <div style="padding: 24px; background: linear-gradient(135deg, rgba(212,175,55,0.15), rgba(139,92,246,0.08)); border: 1px solid var(--gold-1); border-radius: 12px; text-align: center;">
          <div style="font-size: 28px; letter-spacing: 0.3em; color: var(--gold-3); margin-bottom: 12px;">今 宫 · ${targetGong}</div>
          <div style="font-size: 16px; color: var(--ink-1); letter-spacing: 0.1em; line-height: 1.8; margin-bottom: 12px;">${starsHtml}</div>
          <div style="margin-bottom: 16px;">${miaoHtml}</div>
          <div style="padding-top: 12px; border-top: 1px solid var(--line); font-size: 12px; color: var(--ink-2); letter-spacing: 0.05em; line-height: 1.8; text-align: left;">
            ${palaceReading(targetGong, stars, mode).split('\n\n').map(p => `<p style="margin-bottom: 6px;">${p}</p>`).join('')}
          </div>
          ${extraHtml}
        </div>
      </div>`;
    target.insertBefore(div, target.firstChild);
  }
  // 14 主星 庙 旺 利 陷 表（紫微斗数 标准）
  const ZW_MIAO_WANG = {
    '紫微': { miao: '午', wang: '寅申', li: '辰戌丑未', ping: '子卯巳酉亥', xian: '—' },
    '天机': { miao: '寅', wang: '子辰', li: '卯未亥巳', ping: '申酉午戌丑', xian: '—' },
    '太阳': { miao: '午戌巳', wang: '寅卯辰巳', li: '未申', ping: '子丑', xian: '酉亥' },
    '武曲': { miao: '戌', wang: '子寅巳午', li: '卯辰', ping: '未申酉丑', xian: '亥' },
    '天同': { miao: '戌亥', wang: '子寅', li: '巳午未', ping: '卯辰申酉丑', xian: '—' },
    '廉贞': { miao: '寅午戌', wang: '—', li: '巳亥申', ping: '子辰未酉丑卯', xian: '—' },
    '天府': { miao: '—', wang: '辰巳午未申戌', li: '寅卯酉亥', ping: '子丑', xian: '—' },
    '太阴': { miao: '亥子', wang: '戌酉申', li: '未午巳', ping: '辰卯寅丑', xian: '—' },
    '贪狼': { miao: '寅午戌', wang: '辰申子', li: '—', ping: '亥卯未', xian: '巳酉丑' },
    '巨门': { miao: '午戌', wang: '寅申', li: '子辰', ping: '巳未酉亥丑卯', xian: '—' },
    '天相': { miao: '戌亥子', wang: '巳午未申', li: '辰酉', ping: '寅卯丑', xian: '—' },
    '天梁': { miao: '午戌', wang: '寅申', li: '辰未', ping: '子巳酉丑亥卯', xian: '—' },
    '七杀': { miao: '午戌', wang: '寅申子辰', li: '—', ping: '丑卯巳未', xian: '亥酉' },
    '破军': { miao: '子辰', wang: '午戌寅申', li: '—', ping: '丑卯巳未', xian: '亥酉' }
  };
  function starMiaowang(star, positionZhi) {
    const s = ZW_MIAO_WANG[star];
    if (!s) return '平';
    if (s.miao && s.miao.includes(positionZhi)) return '庙';
    if (s.wang && s.wang.includes(positionZhi)) return '旺';
    if (s.li && s.li.includes(positionZhi)) return '利';
    if (s.xian && s.xian.includes(positionZhi)) return '陷';
    return '平';
  }
  function palaceReading(gong, stars, mode) {
    if (stars.length === 0) return `${gong} 为 空 宫，需 借 对 宫 飞 星 推 断。空 宫 主 虚 灵 与 开 放 · 利 于 接 收 外 来 能 量 · 但 也 暗 示 主 人 在 该 领 域 缺 乏 自 我 主 张 · 需 借 助 对 宫 飞 星 的 主 星 来 填 补。`;
    const main = stars[0];
    // 12 宫 详细 主题 解读
    const palaceThemes = {
      '命宫': '命 宫 主 一 生 禀 赋 · 个 性 倾 向 · 行 为 模 式 · 此 宫 飞 星 主 导 一 生 主 旋 律',
      '兄弟宫': '兄 弟 宫 主 同 辈 关 系 · 兄 弟 姐 妹 · 朋 友 团 队 · 合 伙 事 业 · 此 宫 飞 星 显 示 与 同 辈 互 动 模 式',
      '夫妻宫': '夫 妻 宫 主 婚 姻 状 况 · 配 偶 性 格 · 感 情 模 式 · 此 宫 飞 星 决 定 婚 姻 质 量',
      '子女宫': '子 女 宫 主 子 女 缘 份 · 创 作 才 华 · 投 资 收 益 · 此 宫 飞 星 显 示 与 下 一 代 的 关 系',
      '财帛宫': '财 帛 宫 主 财 运 · 收 入 来 源 · 理 财 能 力 · 此 宫 飞 星 决 定 财 富 的 增 减 与 流 转',
      '疾厄宫': '疾 厄 宫 主 健 康 状 况 · 体 质 强 弱 · 疾 病 类 型 · 此 宫 飞 星 关 系 到 身 体 健 康',
      '迁移宫': '迁 移 宫 主 出 行 · 迁 居 · 离 乡 发 展 · 外 部 机 遇 · 此 宫 飞 星 显 示 在 外 的 发 展',
      '交友宫': '交 友 宫 · 又 称 奴 仆 宫 · 主 下 属 · 员 工 · 朋 友 关 系 · 此 宫 飞 星 显 示 社 交 圈 子',
      '官禄宫': '官 禄 宫 · 又 称 事业 宫 · 主 事 业 · 职 场 · 社 会 地 位 · 此 宫 飞 星 决 定 事 业 升 降',
      '田宅宫': '田 宅 宫 主 不 动 产 · 家 庭 · 居 住 环 境 · 此 宫 飞 星 关 系 到 物 质 基 础',
      '福德宫': '福 德 宫 主 精 神 世 界 · 兴 趣 爱 好 · 潜 意 识 · 此 宫 飞 星 显 示 内 心 状 态',
      '父母宫': '父 母 宫 主 与 父 母 的 关 系 · 长 辈 缘 份 · 此 宫 飞 星 显 示 家 庭 背 景 与 教 育'
    };
    const tips = {
      '紫微': '尊 贵 之 星 坐 守，主 事 自 成 章 法，具 领 袖 气 质，稳 重 而 有 威 严。',
      '天府': '稳 重 守 成，适 合 稳 健 之 策，主 财 库 与 物 质 保 障。',
      '太阳': '光 辉 普 照，宜 主 动 出 击，主 公 开 场 合 与 名 声 显 达。',
      '太阴': '柔 和 内 敛，宜 静 观 其 变，主 财 富 积 累 与 母 性 滋 养。',
      '贪狼': '欲 望 之 星，主 事 多 变，宜 把 握 方 向 不 为 外 物 所 诱。',
      '巨门': '口 舌 是 非，宜 谨 言 慎 行，主 沟 通 与 辩 论 才 能。',
      '天相': '调 和 印 星，宜 借 力 使 力，主 衣 食 印 绶 与 辅 助 力 量。',
      '天梁': '老 成 荫 星，主 事 有 长 辈 助 力，主 逢 凶 化 吉 与 庇 护。',
      '七杀': '将 星 独 坐，宜 大 开 大 合，主 武 权 与 领 导 力，需 果 断 决 策。',
      '破军': '破 旧 立 新，宜 变 中 求 进，主 改 革 与 颠 覆，不 畏 创 新。',
      '武曲': '财 星 独 坐，宜 务 实 行 动，主 财 务 与 实 务 能 力，注 重 效 率。',
      '廉贞': '次 桃 花 星，主 事 需 防 感 情 干 扰，主 礼 仪 与 规 则。',
      '天同': '福 星 照 临，宜 顺 其 自 然，主 享 受 与 滋 养，心 性 温 和。',
      '天机': '智 星 化 气，主 事 需 筹 谋，主 智 慧 与 谋 划，善 于 思 考。'
    };
    const t = tips[main] || `${main} 坐 守 需 细 察 辅 星 配 合 与 庙 旺 状 况`;
    const theme = palaceThemes[gong] || '';
    let modeNote = '';
    if (mode === 'hour') {
      modeNote = '【流 时】本 时 段 影 响 短 暂（约 2 小 时），立 即 见 效 — 注 意 突 发 事 件 与 临 时 决 策';
    } else if (mode === 'day') {
      modeNote = '【流 日】本 日 内 影 响 主 导（约 1 天），关 注 此 宫 对 应 领 域 的 日 常 表 现';
    } else if (mode === 'month') {
      modeNote = '【流 月】本 月 内 影 响 主 导（约 30 天），长 线 布 局，关 注 该 领 域 的 月 度 趋 势';
    } else if (mode === 'year') {
      modeNote = '【流 年】本 年 内 影 响 主 导（约 365 天），关 注 该 领 域 的 年 度 大 事 与 趋 势 变 化';
    } else {
      modeNote = '【本 命 盘】出 生 时 间 的 12 宫 静 态 · 一 生 基 础 布 局';
    }
    return `${theme}\n\n${t}\n\n${modeNote}`;
  }
  if (zweiTimeTabs) {
    zweiTimeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.ztt');
      if (!btn) return;
      document.querySelectorAll('.ztt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      setZweiMode(btn.dataset.mode);
    });
  }

  /* ----------- 11. 八字合婚 ----------- */
  function readForm(form) {
    const fd = new FormData(form);
    return {
      year: parseInt(fd.get('year'), 10),
      month: parseInt(fd.get('month'), 10),
      day: parseInt(fd.get('day'), 10),
      hour: parseInt(fd.get('hour'), 10),
      gender: parseInt(fd.get('gender'), 10)
    };
  }
  const matchSubmit = document.getElementById('matchSubmit');
  const matchResult = document.getElementById('matchResult');
  if (matchSubmit && matchResult) {
    matchSubmit.addEventListener('click', () => {
      const a = readForm(document.getElementById('matchFormA'));
      const b = readForm(document.getElementById('matchFormB'));
      if (!a.year || !b.year) {
        matchResult.innerHTML = '<div class="pan-empty">请 输 入 完 整 的 两 人 生 辰</div>';
        return;
      }
      renderMatch(a, b);
    });
  }
  function renderMatch(a, b) {
    const ba = window.TJMystic.bazi.buildBazi(a.year, a.month, a.day, a.hour, a.gender);
    const bb = window.TJMystic.bazi.buildBazi(b.year, b.month, b.day, b.hour, b.gender);
    const liuhe = [['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']];
    const sanhe = [['申','子','辰'],['亥','卯','未'],['寅','午','戌'],['巳','酉','丑']];
    const liuchong = [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']];
    const yearBranchA = ba.四柱.年柱[1], yearBranchB = bb.四柱.年柱[1];
    const isLiuhe = liuhe.some(p => p.includes(yearBranchA) && p.includes(yearBranchB));
    const isSanhe = sanhe.some(p => p.includes(yearBranchA) && p.includes(yearBranchB));
    const isChong = liuchong.some(p => p.includes(yearBranchA) && p.includes(yearBranchB));
    let dim1Score = 60, dim1Text = '年 支 中 平';
    if (isLiuhe) { dim1Score = 95; dim1Text = '年 支 六 合（最 佳 配 对）'; }
    else if (isSanhe) { dim1Score = 85; dim1Text = '年 支 三 合（吉 配）'; }
    else if (isChong) { dim1Score = 30; dim1Text = '年 支 六 冲（需 多 调 和）'; }

    const dayGanA = ba.四柱.日柱[0], dayGanB = bb.四柱.日柱[0];
    // 天干五合：甲己 / 乙庚 / 丙辛 / 丁壬 / 戊癸（双向互配，十天干全覆盖）
    const heMap = { '甲':'己','己':'甲','乙':'庚','庚':'乙','丙':'辛','辛':'丙','丁':'壬','壬':'丁','戊':'癸','癸':'戊' };
    const dim2Score = heMap[dayGanA] === dayGanB ? 95 : 50;
    const dim2Text = dim2Score > 80 ? '日 干 天 干 合 化（婚 姻 上 吉）' : '日 干 无 合（中 性）';

    const dayBranchA = ba.四柱.日柱[1], dayBranchB = bb.四柱.日柱[1];
    const isDayLiuhe = liuhe.some(p => p.includes(dayBranchA) && p.includes(dayBranchB));
    const isDaySanhe = sanhe.some(p => p.includes(dayBranchA) && p.includes(dayBranchB));
    const isDayChong = liuchong.some(p => p.includes(dayBranchA) && p.includes(dayBranchB));
    let dim3Score = 60, dim3Text = '日 支 中 平';
    if (isDayLiuhe) { dim3Score = 95; dim3Text = '日 支 六 合（夫 妻 之 缘）'; }
    else if (isDaySanhe) { dim3Score = 85; dim3Text = '日 支 三 合（家 和 兴 旺）'; }
    else if (isDayChong) { dim3Score = 30; dim3Text = '日 支 六 冲（多 争 执 需 忍）'; }

    const wxA = ba.用神, wxB = bb.用神;
    const wuxingSheng = { '木':'火','火':'土','土':'金','金':'水','水':'木' };
    const dim4Score = (wuxingSheng[wxA] === wxB || wuxingSheng[wxB] === wxA) ? 90 : 60;
    const dim4Text = dim4Score > 80 ? '五 行 互 相 生 助' : '五 行 互 不 相 助（中 性）';

    const wuxingKe = { '木':'土','土':'水','水':'火','火':'金','金':'木' };
    const isConflict = (wuxingKe[wxA] === wxB || wuxingKe[wxB] === wxA);
    const dim5Score = isConflict ? 35 : 75;
    const dim5Text = isConflict ? '用 神 相 冲（需 多 沟 通）' : '用 神 不 相 害（吉）';

    const total = Math.round(dim1Score * 0.2 + dim2Score * 0.25 + dim3Score * 0.25 + dim4Score * 0.15 + dim5Score * 0.15);
    let evalText, evalDesc;
    if (total >= 85) { evalText = '天 作 之 合'; evalDesc = '缘 分 极 深，多 见 婚 姻 长 久、相 互 成 全。'; }
    else if (total >= 70) { evalText = '良 缘 可 期'; evalDesc = '缘 分 较 深，三 观 大 体 一 致，需 共 同 经 营。'; }
    else if (total >= 55) { evalText = '中 缘 平 常'; evalDesc = '有 缘 无 份 皆 有，靠 后 天 沟 通 与 忍 让 维 系。'; }
    else { evalText = '缘 浅 需 慎'; evalDesc = '配 对 有 较 强 摩 擦，建 议 多 沟 通 或 寻 求 专 业 婚 姻 咨 询。'; }

    const dims = [
      { name: '年 支', score: dim1Score, text: dim1Text },
      { name: '日 干', score: dim2Score, text: dim2Text },
      { name: '日 支', score: dim3Score, text: dim3Text },
      { name: '五 行', score: dim4Score, text: dim4Text },
      { name: '用 神', score: dim5Score, text: dim5Text }
    ];
    const dimsHtml = dims.map(d => `<div class="match-dim">
      <div class="match-dim-name">${d.name}</div>
      <div class="match-dim-bar"><div class="match-dim-fill" style="width: ${d.score}%"></div></div>
      <div class="match-dim-val">${d.score}</div>
    </div>`).join('');

    matchResult.innerHTML = `
      <div class="match-result-row">
        <div class="match-side">
          <div class="match-side-title">甲 方 · ${ba.日主五行}${ba.日主阴阳}</div>
          <div class="match-side-gz">${ba.四柱.年柱} ${ba.四柱.月柱} ${ba.四柱.日柱} ${ba.四柱.时柱}</div>
        </div>
        <div class="match-vs">VS</div>
        <div class="match-side">
          <div class="match-side-title">乙 方 · ${bb.日主五行}${bb.日主阴阳}</div>
          <div class="match-side-gz">${bb.四柱.年柱} ${bb.四柱.月柱} ${bb.四柱.日柱} ${bb.四柱.时柱}</div>
        </div>
      </div>
      <div class="match-score">
        <div class="match-score-num">${total}</div>
        <div class="match-score-label">MATCH · SCORE</div>
        <div class="match-score-eval">${evalText}</div>
        <div class="match-score-desc">${evalDesc}</div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">五 维 详 解</div>
        <div class="match-dims">${dimsHtml}</div>
      </div>
      <div class="match-tips">
        <li>${dim1Text}</li>
        <li>${dim2Text}</li>
        <li>${dim3Text}</li>
        <li>${dim4Text}</li>
        <li>${dim5Text}</li>
        <li style="color: var(--ink-3); font-size: 12px;">※ 八 字 合 婚 仅 供 文 化 参 考，婚 姻 根 基 在 于 三 观 与 相 处。</li>
      </div>
      <div style="text-align:center; margin-top: 20px;">
        <button class="pdf-btn" id="matchPdfBtn">📄 生 成 合 婚 PDF 报 告</button>
      </div>
    `;
    const matchPdfBtn = document.getElementById('matchPdfBtn');
    if (matchPdfBtn) matchPdfBtn.addEventListener('click', () => openReportWindow('match', { a: ba, b: bb, score: total, eval: evalText, dims }));
  }

  /* ----------- 12. 八字择日 ----------- */
  const datePicker = document.getElementById('datePicker');
  if (datePicker && !datePicker.value) {
    const today = new Date();
    datePicker.value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  }
  const dateSubmit = document.getElementById('dateSubmit');
  const dateResult = document.getElementById('dateResult');
  if (dateSubmit && dateResult) {
    dateSubmit.addEventListener('click', () => {
      const dateVal = datePicker.value;
      if (!dateVal) { dateResult.innerHTML = '<div class="pan-empty">请 选 择 日 期</div>'; return; }
      const [y, m, d] = dateVal.split('-').map(n => parseInt(n, 10));
      const hour = parseInt(document.getElementById('hourSelect').value, 10);
      const eventType = document.querySelector('#dateForm select[name="event"]').value;
      renderDate(y, m, d, hour, eventType);
    });
  }
  function renderDate(y, m, d, hour, eventType) {
    const b = window.TJMystic.bazi.buildBazi(y, m, d, hour, 1);
    const l = window.TJMystic.lunar.solarToLunar(y, m, d);
    if (!l) {
      // 超出站内农历表覆盖范围：引擎返回 null，不予编造农历
      document.getElementById('dateResult').innerHTML =
        `<div class="pan-empty">该 日 期 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无推算结果。</div>`;
      return;
    }
    const dayGan = b.四柱.日柱[0];
    const yiJiMap = {
      '甲': { yi: ['祭祀','祈福','出行','入宅','安床'], ji: ['动土','破土','安葬'] },
      '乙': { yi: ['交易','纳财','开业','嫁娶'], ji: ['诉讼','出行','安葬'] },
      '丙': { yi: ['祭祀','祈福','入宅','安床'], ji: ['嫁娶','动土'] },
      '丁': { yi: ['纳财','开业','交易','嫁娶'], ji: ['出行','诉讼'] },
      '戊': { yi: ['祭祀','动土','修造','出行'], ji: ['嫁娶','开市'] },
      '己': { yi: ['纳财','开业','嫁娶','安床'], ji: ['出行','安葬'] },
      '庚': { yi: ['祈福','祭祀','出行','动土'], ji: ['嫁娶','开市'] },
      '辛': { yi: ['纳财','交易','开业','修造'], ji: ['出行','诉讼'] },
      '壬': { yi: ['祭祀','祈福','嫁娶','出行'], ji: ['动土','安葬'] },
      '癸': { yi: ['纳财','开业','嫁娶','修造'], ji: ['诉讼','动土'] }
    };
    const eventExtra = {
      marriage: { yi: ['嫁娶','纳采','问名'], ji: ['安葬','动土'] },
      business: { yi: ['开市','交易','纳财','挂匾'], ji: ['诉讼','安葬'] },
      travel: { yi: ['出行','赴任','移徙'], ji: ['安葬','动土'] },
      move: { yi: ['入宅','安床','移徙','修造'], ji: ['安葬','祭祀'] },
      general: { yi: [], ji: [] }
    };
    const base = yiJiMap[dayGan] || { yi: [], ji: [] };
    const extra = eventExtra[eventType] || { yi: [], ji: [] };
    const yiSet = [...new Set([...base.yi, ...extra.yi])];
    const jiSet = [...new Set([...base.ji, ...extra.ji])];
    const shiZhi = b.四柱.时柱[1];
    const shiNote = `${shiZhi}时（${['23-01','01-03','03-05','05-07','07-09','09-11','11-13','13-15','15-17','17-19','19-21','21-23'][['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'].indexOf(shiZhi)]}）`;

    dateResult.innerHTML = `
      <div class="bazi-block">
        <div class="bazi-block-title">所 选 日 期 · 八 字</div>
        <div class="date-pillars">
          <div class="bazi-pillar"><div class="bazi-pillar-label">年 柱</div><div class="bazi-pillar-gz">${b.四柱.年柱[0]}<br/>${b.四柱.年柱[1]}</div><div class="bazi-pillar-cang">${l.year}年</div></div>
          <div class="bazi-pillar"><div class="bazi-pillar-label">月 柱</div><div class="bazi-pillar-gz">${b.四柱.月柱[0]}<br/>${b.四柱.月柱[1]}</div><div class="bazi-pillar-cang">${l.month}月</div></div>
          <div class="bazi-pillar"><div class="bazi-pillar-label">日 柱</div><div class="bazi-pillar-gz">${b.四柱.日柱[0]}<br/>${b.四柱.日柱[1]}</div><div class="bazi-pillar-cang">${l.day}日</div></div>
          <div class="bazi-pillar"><div class="bazi-pillar-label">时 柱</div><div class="bazi-pillar-gz">${b.四柱.时柱[0]}<br/>${b.四柱.时柱[1]}</div><div class="bazi-pillar-cang">${shiNote}</div></div>
        </div>
      </div>
      <div class="date-yi-ji">
        <ul class="date-yi">
          <div class="date-yi-title">宜</div>
          ${yiSet.map(s => `<li>${s}</li>`).join('') || '<li>（无 特 别 宜 事）</li>'}
        </ul>
        <ul class="date-ji">
          <div class="date-ji-title">忌</div>
          ${jiSet.map(s => `<li>${s}</li>`).join('') || '<li>（无 特 别 忌 事）</li>'}
        </ul>
      </div>
      <div class="date-dayun-mini">
        <strong>日 主 ${b.日主}（${b.日主五行}），身 ${b.日主力量}。</strong><br/>
        用 神 ${b.用神}，喜 神 ${b.喜神}。<br/>
        该 日 农 历：${l.year} 年 ${l.month} 月 ${l.day} 日（${l.zodiac} 年 · ${l.ganzhi} 年）
      </div>
    `;
  }

  /* ----------- 13. PDF 报告生成器 ----------- */
  function openReportWindow(type, data) {
    const html = buildReportHTML(type, data);
    const w = window.open('', '_blank');
    if (!w) { alert('请 允 许 弹 出 窗 口 以 生 成 报 告'); return; }
    w.document.open();
    w.document.write(html);
    w.document.close();
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) { console.error(e); } }, 600);
  }
  function buildReportHTML(type, d) {
    const today = new Date().toLocaleString('zh-CN');
    let body = '';

    // SVG 生成器
    function buildWuxingSVG(wxData) {
      const order = ['木','火','土','金','水'];
      const colors = { '木':'#4ade80', '火':'#f87171', '土':'#fbbf24', '金':'#c0c0c0', '水':'#60a5fa' };
      const max = Math.max(...order.map(w => wxData[w] || 0), 1);
      const cx = 100, cy = 100, r = 80;
      let arcs = '';
      order.forEach((wx, i) => {
        const v = wxData[wx] || 0;
        const ratio = v / max;
        const angle = (ratio * 360) - 90; // start from top
        const startAngle = -90;
        const endAngle = startAngle + ratio * 360;
        const x1 = cx + r * Math.cos(startAngle * Math.PI / 180);
        const y1 = cy + r * Math.sin(startAngle * Math.PI / 180);
        const x2 = cx + r * Math.cos(endAngle * Math.PI / 180);
        const y2 = cy + r * Math.sin(endAngle * Math.PI / 180);
        const largeArc = ratio > 0.5 ? 1 : 0;
        if (ratio > 0) {
          arcs += `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${colors[wx]}" stroke="#fff" stroke-width="1" opacity="0.85"/>`;
        }
        // 标签
        const labelAngle = startAngle + (ratio * 360) / 2;
        const lx = cx + (r * 0.6) * Math.cos(labelAngle * Math.PI / 180);
        const ly = cy + (r * 0.6) * Math.sin(labelAngle * Math.PI / 180);
        if (ratio > 0.05) {
          arcs += `<text x="${lx}" y="${ly}" text-anchor="middle" fill="#1a0e3a" font-size="13" font-weight="bold">${wx}</text>`;
          arcs += `<text x="${lx}" y="${ly + 14}" text-anchor="middle" fill="#1a0e3a" font-size="10">${v.toFixed(1)}</text>`;
        }
      });
      // Legend
      let legend = '';
      order.forEach((wx, i) => {
        legend += `<rect x="10" y="${10 + i * 22}" width="14" height="14" fill="${colors[wx]}"/>`;
        legend += `<text x="30" y="${22 + i * 22}" fill="#1a0e3a" font-size="12">${wx}：${(wxData[wx] || 0).toFixed(1)}</text>`;
      });
      return `<svg viewBox="0 0 280 200" width="280" height="200" xmlns="http://www.w3.org/2000/svg">${arcs}${legend}</svg>`;
    }
    function buildZweiSVG(chart) {
      const gongNames = ['命宫','兄弟宫','夫妻宫','子女宫','财帛宫','疾厄宫','迁移宫','交友宫','官禄宫','田宅宫','福德宫','父母宫'];
      const cellW = 95, cellH = 75;
      const w = cellW * 4, h = cellH * 3;
      // 紫微盘位 4×3 布局: 命宫永远在 0, 顺时针
      const layout = [
        [0, 1, 2, 3],   // 命宫 兄弟宫 夫妻宫 子女宫
        [11, -1, 4, 5], // 父母宫 [中] 财帛宫 疾厄宫
        [10, 9, 8, 7]   // 福德宫 田宅宫 官禄宫 交友宫
      ];
      // 计算每个宫位的中心点 (用于画飞化线)
      const cellCenter = {};
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          const idx = layout[r][c];
          if (idx === -1) continue;
          cellCenter[idx] = { x: c * cellW + cellW / 2, y: r * cellH + cellH / 2 };
        }
      }
      let cells = '';
      // 1. 画 三方四正 连线 (命宫 + 其相关 6 宫)
      const mingGuanIdx = 0;
      // 三方: 命宫的对宫 (迁移宫=6) + 三合 (财帛=4, 官禄=8)
      // 四正: 加上 兄弟=1, 夫妻=2, 子女=3 (顺数 1-3) - 命宫附近
      // 简化：命宫 + 6 宫: 0(命), 1(兄弟), 2(夫妻), 3(子女), 4(财帛), 6(迁移), 8(官禄)
      const sanFang = [0, 6, 4, 8];
      const related = new Set([...sanFang, 1, 2, 3]);
      // 画命宫为中心的虚线圆
      const mingC = cellCenter[0];
      if (mingC) {
        cells += `<circle cx="${mingC.x}" cy="${mingC.y}" r="125" fill="none" stroke="#d4af37" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.5"/>`;
        cells += `<text x="${mingC.x + 130}" y="${mingC.y - 120}" font-size="9" fill="#8a7738">三 方 四 正</text>`;
      }
      // 2. 画飞化路径线 (基于四化)
      const huaColors = { '化禄': '#fbbf24', '化权': '#8b5cf6', '化科': '#60a5fa', '化忌': '#f87171' };
      const huaPaths = [];
      for (let g = 0; g < 12; g++) {
        const stars = chart.星曜[gongNames[g]] || [];
        const sih = chart.四化[gongNames[g]] || [];
        sih.forEach(h => {
          // h 形如 "太阳化禄"
          const m = h.match(/^(.+)(化禄|化权|化科|化忌)$/);
          if (!m) return;
          const [_, star, hua] = m;
          // 找这颗星在哪个宫
          // 简化: 这颗四化在 source 宫(g), 但其影响在 三方四正
          // 找它的 三方四正
          const sanFangSet = [g, (g + 4) % 12, (g + 8) % 12]; // 本宫 + 4 对 + 8 对
          sanFangSet.forEach(target => {
            if (target === g) return;
            if (!cellCenter[g] || !cellCenter[target]) return;
            const c1 = cellCenter[g];
            const c2 = cellCenter[target];
            huaPaths.push({ x1: c1.x, y1: c1.y, x2: c2.x, y2: c2.y, color: huaColors[hua] || '#999', label: `${star}${hua}`, source: g, target });
          });
        });
      }
      // 渲染飞化线
      huaPaths.forEach(p => {
        const mx = (p.x1 + p.x2) / 2;
        const my = (p.y1 + p.y2) / 2;
        cells += `<line x1="${p.x1}" y1="${p.y1}" x2="${p.x2}" y2="${p.y2}" stroke="${p.color}" stroke-width="1.5" opacity="0.55" marker-end="url(#arrow-${p.color.replace('#','')})"/>`;
      });
      // SVG defs (箭头)
      let defs = '<defs>';
      Object.entries(huaColors).forEach(([k, c]) => {
        const cid = `arrow-${c.replace('#','')}`;
        defs += `<marker id="${cid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="${c}"/></marker>`;
      });
      defs += '</defs>';
      // 3. 画宫位格
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          const idx = layout[r][c];
          if (idx === -1) continue;
          const name = gongNames[idx];
          const stars = chart.星曜[name] || [];
          const sih = chart.四化[name] || [];
          const x = c * cellW, y = r * cellH;
          const isMing = name === '命宫';
          const isRelated = related.has(idx);
          const fillColor = isMing ? '#fef9e7' : (isRelated ? '#fffef8' : '#faf5e8');
          cells += `<g><rect x="${x}" y="${y}" width="${cellW-2}" height="${cellH-2}" fill="${fillColor}" stroke="${isMing ? '#d4af37' : '#c0a060'}" stroke-width="${isMing ? 2 : 1}"/>`;
          cells += `<text x="${x + cellW/2}" y="${y + 14}" text-anchor="middle" font-size="11" fill="#5b4520" font-weight="bold">${name}</text>`;
          let starText = '';
          stars.forEach(s => {
            const h = sih.find(h => h.startsWith(s));
            if (h) {
              const hua = h.slice(s.length);
              const color = huaColors[hua] || '#8b5cf6';
              starText += `<tspan fill="${color}" font-weight="bold">${s}${hua}</tspan> `;
            } else {
              starText += s + ' ';
            }
          });
          cells += `<text x="${x + cellW/2}" y="${y + 32}" text-anchor="middle" font-size="9" fill="#1a0e3a">${starText || '空宫'}</text>`;
          cells += `</g>`;
        }
      }
      return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${defs}${cells}</svg>`;
    }
    if (type === 'bazi') {
      const b = d;
      const pillarsHtml = ['年柱','月柱','日柱','时柱'].map(k => {
        const gz = b.四柱[k];
        return `<td style="text-align:center; padding: 14px; border: 1px solid #d4af37;">
          <div style="font-size: 12px; color: #8a7738; margin-bottom: 6px;">${k}</div>
          <div style="font-size: 30px; color: #5b4520; font-weight: bold;">${gz}</div>
        </td>`;
      }).join('');
      body = `
        <h1>八 字 命 盘 报 告</h1>
        <p>生 成 时 间：${today}</p>
        <h2>一 · 四 柱 八 字</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;"><tr>${pillarsHtml}</tr></table>
        <h2>二 · 五 行 分 布</h2>
        <div style="text-align:center; margin: 16px 0;">${buildWuxingSVG(b.五行旺衰)}</div>
        <h2>三 · 日 主 与 用 神</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr><td style="padding:8px; border:1px solid #d4af37; width:30%;">日 主</td><td style="padding:8px; border:1px solid #d4af37;">${b.日主}（${b.日主五行}，${b.日主阴阳}）</td></tr>
          <tr><td style="padding:8px; border:1px solid #d4af37;">身 强 弱</td><td style="padding:8px; border:1px solid #d4af37;">${b.日主力量}</td></tr>
          <tr><td style="padding:8px; border:1px solid #d4af37;">用 神</td><td style="padding:8px; border:1px solid #d4af37;">${b.用神}</td></tr>
          <tr><td style="padding:8px; border:1px solid #d4af37;">喜 神</td><td style="padding:8px; border:1px solid #d4af37;">${b.喜神}</td></tr>
          <tr><td style="padding:8px; border:1px solid #d4af37;">忌 神</td><td style="padding:8px; border:1px solid #d4af37;">${b.忌神}</td></tr>
          <tr><td style="padding:8px; border:1px solid #d4af37;">当 前 流 年</td><td style="padding:8px; border:1px solid #d4af37;">${b.流年}</td></tr>
        </table>
        <h2>四 · 五 行 旺 衰（数 值 表）</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          ${Object.entries(b.五行旺衰).map(([wx, v]) => `<tr>
            <td style="padding:6px; border:1px solid #d4af37; width:15%;">${wx}</td>
            <td style="padding:6px; border:1px solid #d4af37; font-family: monospace;">${'█'.repeat(Math.round((v||0)*4))}${'░'.repeat(Math.max(0,20-Math.round((v||0)*4)))} ${(v||0).toFixed(1)}</td>
          </tr>`).join('')}
        </table>
        <h2>五 · 大 运 走 势</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          ${b.大运.map(d => `<tr>
            <td style="padding:6px; border:1px solid #d4af37; width:30%;">${d.年龄}</td>
            <td style="padding:6px; border:1px solid #d4af37; font-size: 20px;">${d.大运}</td>
          </tr>`).join('')}
        </table>
        <h2>六 · 交 易 命 格</h2>
        <p>${b.交易解读.命格}。${b.交易解读.财星}；${b.交易解读.官杀}；${b.交易解读.食伤}。</p>
        ${(b._shensha && b._shensha.length) ? `<h2>七 · 神 煞 系 统</h2><p>${b._shensha.map(s => `${s.name}（${s.branch}位）— ${s.desc}`).join('；')}</p>` : ''}
      `;
    } else if (type === 'zwei') {
      const z = d;
      const gongNames = ['命宫','兄弟宫','夫妻宫','子女宫','财帛宫','疾厄宫','迁移宫','交友宫','官禄宫','田宅宫','福德宫','父母宫'];
      const palacesHtml = gongNames.map(n => {
        const stars = z.星曜[n] || [];
        const sih = z.四化[n] || [];
        return `<tr>
          <td style="padding:6px; border:1px solid #d4af37; width:15%;">${n}</td>
          <td style="padding:6px; border:1px solid #d4af37;">${stars.join('  ') || '空宫'}</td>
          <td style="padding:6px; border:1px solid #d4af37; width:20%;">${sih.join('，') || '—'}</td>
        </tr>`;
      }).join('');
      body = `
        <h1>紫 微 斗 数 命 盘 报 告</h1>
        <p>生 成 时 间：${today}</p>
        <h2>一 · 基 本 信 息</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr><td style="padding:6px; border:1px solid #d4af37; width:20%;">公 历</td><td style="padding:6px; border:1px solid #d4af37;">${z.公历}</td></tr>
          <tr><td style="padding:6px; border:1px solid #d4af37;">农 历</td><td style="padding:6px; border:1px solid #d4af37;">${z.农历}</td></tr>
          <tr><td style="padding:6px; border:1px solid #d4af37;">命 宫</td><td style="padding:6px; border:1px solid #d4af37;">${z.命宫天干}${z.命宫地支}</td></tr>
          <tr><td style="padding:6px; border:1px solid #d4af37;">五 行 局</td><td style="padding:6px; border:1px solid #d4af37;">${z.五行局}</td></tr>
          <tr><td style="padding:6px; border:1px solid #d4af37;">紫 微 星</td><td style="padding:6px; border:1px solid #d4af37;">在 ${z.紫微星} 宫</td></tr>
        </table>
        <h2>二 · 紫 微 命 盘 图</h2>
        <div style="text-align:center; margin: 16px 0;">${buildZweiSVG(z)}</div>
        <h2>三 · 十 二 宫 星 曜 与 四 化</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">${palacesHtml}</table>
        <h2>四 · 格 局 显 现</h2>
        <ul>${(z.格局 || []).map(p => `<li>${p}</li>`).join('') || '<li>无</li>'}</ul>
        <h2>五 · 交 易 风 格 评 分</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          ${Object.entries(z.交易风格).map(([k, v]) => `<tr>
            <td style="padding:6px; border:1px solid #d4af37; width:20%;">${k}</td>
            <td style="padding:6px; border:1px solid #d4af37;">${v}/100</td>
          </tr>`).join('')}
        </table>
        <h2>六 · 大 限 走 势</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          ${z.大限.map(d => `<tr>
            <td style="padding:6px; border:1px solid #d4af37; width:30%;">${d.起始年龄}-${d.结束年龄}岁</td>
            <td style="padding:6px; border:1px solid #d4af37;">${d.宫}</td>
          </tr>`).join('')}
        </table>
      `;
    } else if (type === 'match') {
      const m = d;
      body = `
        <h1>八 字 合 婚 报 告</h1>
        <p>生 成 时 间：${today}</p>
        <h2>一 · 两 命 八 字</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          <tr><td style="padding:6px; border:1px solid #d4af37; width:15%;">甲 方</td><td style="padding:6px; border:1px solid #d4af37; font-size: 18px;">${m.a.四柱.年柱} ${m.a.四柱.月柱} ${m.a.四柱.日柱} ${m.a.四柱.时柱}</td></tr>
          <tr><td style="padding:6px; border:1px solid #d4af37;">乙 方</td><td style="padding:6px; border:1px solid #d4af37; font-size: 18px;">${m.b.四柱.年柱} ${m.b.四柱.月柱} ${m.b.四柱.日柱} ${m.b.四柱.时柱}</td></tr>
        </table>
        <h2>二 · 合 婚 总 分</h2>
        <p style="font-size: 48px; color: #5b4520; text-align: center; font-weight: bold; margin: 20px 0;">${m.score} / 100</p>
        <p style="text-align: center; font-size: 20px; letter-spacing: 0.3em; color: #5b4520;">${m.eval}</p>
        <h2>三 · 详 细 评 分</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">
          ${m.dims.map(d => `<tr>
            <td style="padding:6px; border:1px solid #d4af37; width:15%;">${d.name}</td>
            <td style="padding:6px; border:1px solid #d4af37; width:15%;">${d.score}/100</td>
            <td style="padding:6px; border:1px solid #d4af37;">${d.text}</td>
          </tr>`).join('')}
        </table>
      `;
    } else if (type === 'tarot') {
      const t = d;
      const cardsHtml = t.cards.map((c, i) => {
        const pos = t.spread.positions[i];
        return `<tr>
          <td style="padding:8px; border:1px solid #d4af37; width:20%;">${pos.label}</td>
          <td style="padding:8px; border:1px solid #d4af37; font-size: 18px;">${c.cn}（${c.reversed ? '逆位' : '正位'}）</td>
          <td style="padding:8px; border:1px solid #d4af37;">${c.kwEffective}</td>
        </tr>`;
      }).join('');
      body = `
        <h1>塔 罗 牌 阵 报 告</h1>
        <p>生 成 时 间：${today}</p>
        <h2>牌 阵</h2>
        <p style="font-size: 18px; color: #5b4520;">${t.spread.name} · ${t.spread.desc}</p>
        <h2>抽 牌 结 果</h2>
        <table style="width:100%; border-collapse: collapse; margin-bottom: 24px;">${cardsHtml}</table>
        <h2>详 细 解 读</h2>
        ${t.cards.map((c, i) => {
          const pos = t.spread.positions[i];
          return `<h3 style="color: #5b4520; font-size: 14px; margin-top: 16px;">${i+1} · ${pos.label}（${pos.hint}）</h3>
            <p>${c.cn}（${c.reversed ? '逆位' : '正位'}） — ${c.descEffective}</p>`;
        }).join('')}
      `;
    }
    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>天 机 阁 · 命 盘 报 告</title>
<style>
  body { font-family: "Noto Serif SC", "SimSun", serif; max-width: 800px; margin: 40px auto; padding: 40px; color: #1a0e3a; background: #fffef8; }
  h1 { text-align: center; color: #5b4520; font-size: 32px; letter-spacing: 0.3em; border-bottom: 2px solid #d4af37; padding-bottom: 16px; }
  h2 { color: #5b4520; font-size: 18px; letter-spacing: 0.2em; margin-top: 30px; padding-left: 12px; border-left: 4px solid #d4af37; }
  table { font-size: 13px; }
  p { line-height: 1.8; font-size: 13px; }
  ul, ol { padding-left: 20px; }
  li { font-size: 13px; line-height: 1.9; }
  @media print { body { margin: 0; padding: 20px; } }
</style>
</head>
<body>
${body}
<hr style="margin-top: 40px; border: none; border-top: 1px dashed #d4af37;">
<p style="text-align: center; font-size: 11px; color: #8a7738; margin-top: 20px;">
  天 机 阁 · 三 术 合 参 · 本 报 告 仅 供 文 化 参 考，重 要 抉 择 请 以 现 实 为 准。
</p>
</body>
</html>`;
  }
  window.TJReport = { openReportWindow, buildReportHTML };

  /* ============================================================
   * 47 模块补全 · 第二批: 命理补足
   * ============================================================ */

  /* ----- 11. 大运流年 ----- */
  const dayunSubmit = document.getElementById('dayunSubmit');
  if (dayunSubmit) dayunSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('dayunForm'));
    const a = readFormWithFd(fd);
    const b = window.TJMystic.bazi.buildBazi(a.year, a.month, a.day, a.hour, a.gender);
    const l = window.TJMystic.lunar.solarToLunar(a.year, a.month, a.day);
    if (!l) {
      document.getElementById('dayunResult').innerHTML =
        `<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无推算结果。</div>`;
      return;
    }
    const now = new Date();
    const cy = now.getFullYear();
    const dayunHtml = b.大运.map(d => `<div class="bazi-dayun"><div class="bazi-dayun-gz">${d.大运}</div><div class="bazi-dayun-age">${d.年龄}</div></div>`).join('');
    // 流年表（10 年）
    const liunianHtml = Array.from({length: 10}, (_, i) => {
      const y = cy - 5 + i;
      const tg = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'][((y-4)%10+10)%10];
      const dz = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][((y-4)%12+12)%12];
      const isNow = y === cy;
      return `<div class="bazi-dayun" style="${isNow ? 'border-color: var(--gold-1); background: linear-gradient(135deg, rgba(212,175,55,0.15), rgba(139,92,246,0.05));' : ''}">
        <div class="bazi-dayun-gz">${tg}${dz}</div>
        <div class="bazi-dayun-age">${y}${isNow ? ' · 今' : ''}</div>
      </div>`;
    }).join('');
    // 流月（12 月）
    const monthNames = ['正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
    const liuyueHtml = monthNames.map((m, i) => `<div style="padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; font-size: 12px;">
      <span style="color: var(--gold-2);">${m}</span> <span style="color: var(--ink-2);">· ${m} ${i+1} 月</span>
    </div>`).join('');
    document.getElementById('dayunResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">四柱<b>${b.四柱.年柱} ${b.四柱.月柱} ${b.四柱.日柱} ${b.四柱.时柱}</b></div>
        <div class="bazi-meta-item">农历<b>${l.year}年${l.month}月${l.day}日</b></div>
        <div class="bazi-meta-item">起运<b>${b.大运[0].年龄}</b></div>
      </div>
      <div class="bazi-block"><div class="bazi-block-title">八 步 大 运</div><div class="bazi-dayun-grid">${dayunHtml}</div></div>
      <div class="bazi-block"><div class="bazi-block-title">流 年（近 10 年）</div><div class="bazi-dayun-grid">${liunianHtml}</div></div>
      <div class="bazi-block"><div class="bazi-block-title">流 月 速 查</div><div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px;">${liuyueHtml}</div></div>
    `;
  });
  function readFormWithFd(fd) {
    return {
      year: parseInt(fd.get('year'), 10),
      month: parseInt(fd.get('month'), 10),
      day: parseInt(fd.get('day'), 10),
      hour: parseInt(fd.get('hour'), 10),
      gender: parseInt(fd.get('gender') || '1', 10)
    };
  }

  /* ----- 12. 八字反推 ----- */
  const baziReverseSubmit = document.getElementById('baziReverseSubmit');
  if (baziReverseSubmit) baziReverseSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('baziReverseForm'));
    const yP = (fd.get('year') || '').trim();
    const mP = (fd.get('month') || '').trim();
    const dP = (fd.get('day') || '').trim();
    if (yP.length !== 2 || mP.length !== 2 || dP.length !== 2) {
      document.getElementById('baziReverseResult').innerHTML = '<div class="pan-empty">请 输 入 完 整 的 年 / 月 / 日 三 柱（每柱 2 字）</div>';
      return;
    }
    const TG = '甲乙丙丁戊己庚辛壬癸';
    const DZ = '子丑寅卯辰巳午未申酉戌亥';
    if (!TG.includes(yP[0]) || !DZ.includes(yP[1]) || !TG.includes(mP[0]) || !DZ.includes(mP[1]) || !TG.includes(dP[0]) || !DZ.includes(dP[1])) {
      document.getElementById('baziReverseResult').innerHTML = '<div class="pan-empty">请 输 入 合 法 的 天 干 地 支</div>';
      return;
    }
    // 12 个时辰对应不同的小时范围
    const shichens = ['子(23-01)','丑(01-03)','寅(03-05)','卯(05-07)','辰(07-09)','巳(09-11)','午(11-13)','未(13-15)','申(15-17)','酉(17-19)','戌(19-21)','亥(21-23)'];
    const items = shichens.map((s, i) => {
      const hour = i === 0 ? 0 : (i * 2);
      // 用日干推算时干（5鼠遁）
      const wushu = {0:0,1:2,2:4,3:6,4:8,5:0,6:2,7:4,8:6,9:8};
      const dayTgIdx = TG.indexOf(dP[0]);
      const shiTgIdx = (wushu[dayTgIdx] + i) % 10;
      const shiZhi = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][i];
      const shiGan = TG[shiTgIdx];
      return `<div class="bazi-dayun"><div class="bazi-dayun-gz">${shiGan}${shiZhi}</div><div class="bazi-dayun-age">${s}</div></div>`;
    }).join('');
    document.getElementById('baziReverseResult').innerHTML = `
      <div class="bazi-meta"><div class="bazi-meta-item">已 知<b>${yP} ${mP} ${dP}</b></div></div>
      <div class="bazi-block">
        <div class="bazi-block-title">12 时 辰 候 选 · 给 定 日 干 ${dP[0]}，由 5 鼠 遁 推 时 干</div>
        <div class="bazi-dayun-grid">${items}</div>
      </div>
    `;
  });

  /* ----- 13. 紫微运限（汇总） ----- */
  const yunxianSubmit = document.getElementById('yunxianSubmit');
  if (yunxianSubmit) yunxianSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('yunxianForm'));
    const a = readFormWithFd(fd);
    const z = window.TJMystic.zwei.buildChart(a.year, a.month, a.day, a.hour, a.gender);
    if (!z) {
      document.getElementById('yunxianResult').innerHTML =
        `<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无推算结果。</div>`;
      return;
    }
    const daiyanHtml = z.大限.slice(0, 6).map(d => `<div class="bazi-dayun"><div class="bazi-dayun-gz">${d.宫}</div><div class="bazi-dayun-age">${d.起始年龄}-${d.结束年龄}岁</div></div>`).join('');
    const stars = z.星曜;
    const palaceStars = Object.entries(stars).map(([n, s]) => `<div style="padding: 6px 8px; border: 1px solid var(--line); border-radius: 6px; font-size: 11px;"><span style="color: var(--gold-2);">${n}</span>: <span style="color: var(--ink-2);">${(s||[]).join(' ') || '空'}</span></div>`).join('');
    document.getElementById('yunxianResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">命宫<b>${z.命宫天干}${z.命宫地支}</b></div>
        <div class="bazi-meta-item">五行局<b>${z.五行局}</b></div>
        <div class="bazi-meta-item">紫微在<b>${z.紫微星} 宫</b></div>
      </div>
      <div class="bazi-block"><div class="bazi-block-title">大 限 走 势（前 6 限）</div><div class="bazi-dayun-grid">${daiyanHtml}</div></div>
      <div class="bazi-block"><div class="bazi-block-title">十 二 宫 星 曜</div><div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">${palaceStars}</div></div>
    `;
  });

  /* ----- 14. 紫微飞星（重） ----- */
  const feixingSubmit = document.getElementById('feixingSubmit');
  if (feixingSubmit) feixingSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('feixingForm'));
    const a = readFormWithFd(fd);
    const z = window.TJMystic.zwei.buildChart(a.year, a.month, a.day, a.hour, a.gender);
    if (!z) {
      document.getElementById('feixingResult').innerHTML =
        `<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无推算结果。</div>`;
      return;
    }
    const svgHtml = buildZweiSVG(z);
    document.getElementById('feixingResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">命宫<b>${z.命宫天干}${z.命宫地支}</b></div>
        <div class="bazi-meta-item">紫微<b>${z.紫微星} 宫</b></div>
      </div>
      <div style="text-align:center; margin: 24px 0;">${svgHtml}</div>
      <div style="font-size: 12px; color: var(--ink-2); line-height: 1.8; text-align: center; letter-spacing: 0.1em;">
        虚 线 圆 = 三 方 四 正 · 箭 头 = 飞 化 路 径（<span style="color:#fbbf24">化禄金</span> / <span style="color:#8b5cf6">化权紫</span> / <span style="color:#60a5fa">化科蓝</span> / <span style="color:#f87171">化忌红</span>）
      </div>
    `;
  });

  /* ----- 15. 称骨算命（袁天罡古法 · 真实骨重表） ----- */
  const CHENGGU_DZ = '子丑寅卯辰巳午未申酉戌亥';
  let chengguLibPromise = null;
  /** 称骨四表 + 男 52 / 女 51 首歌诀按需载入（116KB，不进首屏） */
  function loadChengGuLib() {
    if (window.ChengGu) return Promise.resolve(window.ChengGu);
    if (!chengguLibPromise) {
      chengguLibPromise = new Promise((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = 'assets/data/chenggu.js?v=1';
        tag.onload = () => (window.ChengGu ? resolve(window.ChengGu) : reject(new Error('称骨歌诀表未载入')));
        tag.onerror = () => reject(new Error('称骨歌诀表加载失败'));
        document.body.appendChild(tag);
      });
    }
    return chengguLibPromise;
  }
  const chengguSubmit = document.getElementById('chengguSubmit');
  if (chengguSubmit) chengguSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('chengguForm'));
    const a = readFormWithFd(fd);
    const box = document.getElementById('chengguResult');
    const say = (html) => { box.innerHTML = html; };
    if (![a.year, a.month, a.day, a.hour].every(Number.isFinite)
        || a.month < 1 || a.month > 12 || a.day < 1 || a.day > 31 || a.hour < 0 || a.hour > 23) {
      say('<div class="pan-empty">请 输 入 有 效 的 年 / 月 / 日 / 时（时 0-23）</div>');
      return;
    }
    say('<div class="pan-empty">正 在 加 载 称 骨 歌 诀…</div>');
    loadChengGuLib().then((CG) => {
      // 农历年月日（称骨以农历为准）
      const l = window.TJMystic.lunar.solarToLunar(a.year, a.month, a.day);
      if (!l) {
        say(`<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂 无 法 计 算 骨 重。</div>`);
        return;
      }
      // 时辰序：复用八字引擎排出的时柱地支（0 = 子），不另造一套
      const b = window.TJMystic.bazi.buildBazi(a.year, a.month, a.day, a.hour, a.gender);
      const shichenIdx = CHENGGU_DZ.indexOf(b.四柱.时柱[1]);
      // 年柱：农历年干支在六十甲子中的序数（1-based，1 = 甲子）
      const ganzhiIdx = ((l.year - 4) % 60 + 60) % 60 + 1;
      const r = CG.chenggu(ganzhiIdx, l.month, l.day, shichenIdx, a.gender === 1 ? 'man' : 'woman');
      const p = r.parts;
      say(`
        <div class="match-score">
          <div class="match-score-num">${r.liang} 两 ${r.qian} 钱</div>
          <div class="match-score-label">骨 重</div>
          <div class="match-score-eval">袁 天 罡 称 骨 法</div>
          <div class="match-score-desc">${r.key}</div>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">歌 诀</div>
          <p style="line-height: 2.1; font-size: 14px; color: var(--gold-1); letter-spacing: 0.04em;">${r.poem || '本 站 收 录 范 围 内 无 对 应 歌 诀'}</p>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">详 解</div>
          <p style="line-height: 1.95; font-size: 12px; color: var(--ink-2); white-space: normal;">${r.detail || '—'}</p>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">计 算 过 程</div>
          <p style="line-height: 2; font-size: 13px; color: var(--ink-1);">
            公 历 ${a.year}-${String(a.month).padStart(2, '0')}-${String(a.day).padStart(2, '0')} ${String(a.hour).padStart(2, '0')} 时
            → 农 历 <b>${l.ganzhi}</b> 年${l.leap ? '（闰）' : ''}<b>${l.month}</b> 月<b>${l.day}</b> 日 <b>${CHENGGU_DZ[shichenIdx]}</b> 时
          </p>
          <p style="line-height: 2; font-size: 13px; color: var(--ink-1);">
            年 重 <b>${p.year}</b> 钱（${l.ganzhi} · 六十甲子第 ${ganzhiIdx} 位）
            + 月 重 <b>${p.month}</b> 钱
            + 日 重 <b>${p.day}</b> 钱
            + 时 重 <b>${p.hour}</b> 钱
            = <b style="color: var(--gold-2);">${r.total}</b> 钱
            = <b style="color: var(--gold-2);">${r.liang} 两 ${r.qian} 钱</b>
          </p>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">口 径 说 明</div>
          <p style="font-size: 11px; color: var(--ink-3); line-height: 1.9;">
            ※ 月 / 日 / 时 一 律 取 农 历；年 柱 按 农 历 年 干 支 在 六 十 甲 子 中 的 序 数 查 年 重 表。
            闰 月 按 同 名 月 计。时 辰 按 所 填 时 刻 直 接 取 用，未 做 真 太 阳 时 校 正。
            男 / 女 分 歌 诀，两 性 之 间 不 互 相 折 算。
            骨 重 是 象 征 性 计 量，与 体 重、健 康、个 人 遭 遇 无 关，仅 作 民 俗 文 化 参 考。
          </p>
        </div>
      `);
    }).catch(() => {
      say('<div class="pan-empty">称 骨 歌 诀 表 暂 未 载 入，请 刷 新 页 面 重 试</div>');
    });
  });

  /* ----- 16. 达摩一掌经 ----- */
  const yizhangSubmit = document.getElementById('yizhangSubmit');
  if (yizhangSubmit) yizhangSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('yizhangForm'));
    const a = readFormWithFd(fd);
    // 一掌经：12 宫轮转 = 天贵→天厄→天权→天破→天奸→天刑→天贪→天灾→天福→天寿→天孤→天寡
    const gong = ['天贵','天厄','天权','天破','天奸','天刑','天贪','天灾','天福','天寿','天孤','天寡'];
    const desc = {
      '天贵': '天乙贵人临身，主聪明过人、贵气天成。',
      '天厄': '灾难频仍之宫，需修善积德以化解。',
      '天权': '权力之星，主掌权势、领导力强。',
      '天破': '破财败业之兆，需慎理财、防小人。',
      '天奸': '奸诈暗昧之宫，主口舌是非、防暗算。',
      '天刑': '刑克伤害之宫，需修身养性避刑伤。',
      '天贪': '贪欲过盛，主物欲强、需懂节制。',
      '天灾': '灾厄临身，防意外病痛、多行善事。',
      '天福': '福禄临门，一生福气满满。',
      '天寿': '长寿健康之宫，主身心康泰、寿元绵长。',
      '天孤': '孤高独立之命，主早年离亲、中年宜守。',
      '天寡': '独居之命，婚姻易迟、需重精神修养。'
    };
    // 起宫：根据年干支定起点
    // 简化：以年干查天贵所在
    const yearTg = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'][((a.year - 4) % 10 + 10) % 10];
    const tianGuiStart = { '甲':0, '戊':0, '庚':0, '乙':1, '己':1, '丙':2, '丁':2, '壬':3, '癸':3, '辛':4 }[yearTg] ?? 0;
    // 月日时顺加
    const startIdx = (tianGuiStart + (a.month - 1) + (a.day - 1) + Math.floor(a.hour / 2)) % 12;
    const items = gong.map((g, i) => {
      const idx = (startIdx + i) % 12;
      const isStart = i === 0;
      return `<div class="bazi-dayun" style="${isStart ? 'border-color: var(--gold-1); background: linear-gradient(135deg, rgba(212,175,55,0.15), rgba(139,92,246,0.05));' : ''}">
        <div class="bazi-dayun-gz">${gong[idx]}</div>
        <div class="bazi-dayun-age">${i === 0 ? '命 宫 · 起' : '第 ' + (i+1) + ' 宫'}</div>
      </div>`;
    }).join('');
    const descHtml = gong.map((g, i) => {
      const idx = (startIdx + i) % 12;
      return `<div style="padding: 12px 16px; border: 1px solid var(--line); border-radius: 8px; background: rgba(7,2,26,0.4);">
        <div style="font-size: 14px; color: var(--gold-2); letter-spacing: 0.2em; margin-bottom: 6px;">${i+1}. ${gong[idx]}</div>
        <div style="font-size: 12px; color: var(--ink-2); line-height: 1.7;">${desc[gong[idx]]}</div>
      </div>`;
    }).join('');
    document.getElementById('yizhangResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">年干<b>${yearTg}</b></div>
        <div class="bazi-meta-item">起始宫<b>${gong[startIdx]}</b></div>
        <div class="bazi-meta-item">起宫时<b>${a.hour}时</b></div>
      </div>
      <div class="bazi-block"><div class="bazi-block-title">十 二 宫 轮 转</div><div class="bazi-dayun-grid">${items}</div></div>
      <div class="bazi-block"><div class="bazi-block-title">各 宫 释 义</div><div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">${descHtml}</div></div>
    `;
  });

  /* ----- 17. MBTI ----- */
  const mbtiStart = document.getElementById('mbtiStart');
  if (mbtiStart && window.MBTI_QUESTIONS) {
    let mbtiState = { idx: 0, scores: { E:0, I:0, S:0, N:0, T:0, F:0, J:0, P:0 } };
    function showMbtiQuestion() {
      const q = window.MBTI_QUESTIONS[mbtiState.idx];
      if (!q) { showMbtiResult(); return; }
      const result = document.getElementById('mbtiResult');
      // 数据结构：{ question, choice_a: {value, text}, choice_b: {value, text} }
      const opts = [q.choice_a, q.choice_b].filter(o => o && o.value);
      if (!opts.length) { mbtiState.idx++; showMbtiQuestion(); return; }
      result.innerHTML = `
        <div class="mbti-progress">
          <div class="mbti-progress-bar"><div class="mbti-progress-fill" style="width: ${(mbtiState.idx / window.MBTI_QUESTIONS.length * 100).toFixed(1)}%"></div></div>
          <div class="mbti-progress-text">${mbtiState.idx + 1} / ${window.MBTI_QUESTIONS.length}</div>
        </div>
        <div class="mbti-question">${q.question || ''}</div>
        <div class="mbti-options">
          ${opts.map((opt, i) => `<button class="mbti-option" data-idx="${i}">${opt.text || ''}</button>`).join('')}
        </div>
      `;
      result.querySelectorAll('.mbti-option').forEach(btn => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.dataset.idx, 10);
          const opt = opts[i];
          // 计分：按选项自带的 value 字母（E/I/S/N/T/F/J/P）累加，文字只用于显示
          const letter = opt && opt.value;
          if (letter && Object.prototype.hasOwnProperty.call(mbtiState.scores, letter)) {
            mbtiState.scores[letter] += 1;
          }
          mbtiState.idx++;
          showMbtiQuestion();
        });
      });
    }
    function showMbtiResult() {
      const s = mbtiState.scores;
      const code = (s.E > s.I ? 'E' : 'I') + (s.S > s.N ? 'S' : 'N') + (s.T > s.F ? 'T' : 'F') + (s.J > s.P ? 'J' : 'P');
      const mbtiTypes = {
        'ISTJ': '物 主 务 实 · 守 序 勤 勉',
        'ISFJ': '守 护 慈 爱 · 细 致 尽 责',
        'INFJ': '通 达 洞 见 · 理 想 坚 守',
        'INTJ': '独 立 战 略 · 深 谋 远 虑',
        'ISTP': '冷 静 工 匠 · 探 索 实 操',
        'ISFP': '温 和 艺 术 · 当 下 感 受',
        'INFP': '理 想 主 义 · 内 心 价 值',
        'INTP': '思 辨 逻 辑 · 求 知 探 索',
        'ESTP': '果 断 行 动 · 当 下 解 决',
        'ESFP': '热 情 渲 染 · 即 时 享 乐',
        'ENFP': '热 情 创 想 · 多 种 可 能',
        'ENTP': '机 智 辩 驳 · 思 想 激 荡',
        'ESTJ': '果 断 管 理 · 执 行 力 强',
        'ESFJ': '热 情 协 调 · 群 体 凝 聚',
        'ENFJ': '同 理 领 袖 · 群 体 引 导',
        'ENTJ': '果 断 领 导 · 长 远 战 略'
      };
      const t = mbtiTypes[code] || '';
      const funs = {
        'I': '内 倾 · 自 省 深 思', 'E': '外 倾 · 社 交 能 量',
        'S': '感 知 · 注 重 现 实', 'N': '直 觉 · 追 求 可 能',
        'T': '思 考 · 逻 辑 决 策', 'F': '情 感 · 价 值 导 向',
        'J': '判 断 · 计 划 有 序', 'P': '感 知 · 灵 活 弹 性'
      };
      const dim1 = `${s.E > s.I ? 'E' : 'I'} (${funs[s.E > s.I ? 'E' : 'I']})`,
            dim2 = `${s.S > s.N ? 'S' : 'N'} (${funs[s.S > s.N ? 'S' : 'N']})`,
            dim3 = `${s.T > s.F ? 'T' : 'F'} (${funs[s.T > s.F ? 'T' : 'F']})`,
            dim4 = `${s.J > s.P ? 'J' : 'P'} (${funs[s.J > s.P ? 'J' : 'P']})`;
      document.getElementById('mbtiResult').innerHTML = `
        <div class="match-score">
          <div class="match-score-num">${code}</div>
          <div class="match-score-label">MBTI · 16 型 人 格</div>
          <div class="match-score-eval">${t}</div>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">四 维 度 倾 向</div>
          <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px;">
            <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; text-align: center;">
              <div style="font-size: 24px; color: var(--gold-2); margin-bottom: 6px;">${dim1}</div>
              <div style="font-size: 12px; color: var(--ink-3);">能 量 来 源</div>
            </div>
            <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; text-align: center;">
              <div style="font-size: 24px; color: var(--gold-2); margin-bottom: 6px;">${dim2}</div>
              <div style="font-size: 12px; color: var(--ink-3);">信 息 接 收</div>
            </div>
            <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; text-align: center;">
              <div style="font-size: 24px; color: var(--gold-2); margin-bottom: 6px;">${dim3}</div>
              <div style="font-size: 12px; color: var(--ink-3);">决 策 方 式</div>
            </div>
            <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; text-align: center;">
              <div style="font-size: 24px; color: var(--gold-2); margin-bottom: 6px;">${dim4}</div>
              <div style="font-size: 12px; color: var(--ink-3);">生 活 态 度</div>
            </div>
          </div>
        </div>
        <div style="text-align:center; margin-top: 20px;">
          <button class="pdf-btn" id="mbtiRestart">重 做 测 试</button>
        </div>
      `;
      const restart = document.getElementById('mbtiRestart');
      // 9 栏目 详尽分析（16 型人格 简版）
      const mbti9 = {
        'ISTJ': {
          personality: '沉 静 · 严 谨 · 靠 谱 · 一 丝 不 苟。讲 求 逻 辑 与 事 实 · 重 视 责 任 与 义 务。',
          strengths: '一 诺 千 金 · 注 重 细 节 · 自 律 极 强 · 信 守 承 诺。',
          blindspots: '过 于 僵 硬 · 难 以 变 通 · 容 易 压 抑 情 感 · 对 新 事 物 抗 拒。',
          gifts: '组 织 管 理 · 制 度 建 设 · 财 务 审 计 · 执 行 落 实。',
          career: '会 计 师 · 审 计 师 · 项 目 经 理 · 公 务 员 · 银 行 家 · 法 官 · 工 程 师。',
          relationships: '重 视 义 务 与 承 诺 · 不 擅 长 浪 漫 · 喜 欢 用 行 动 而 非 言 语 表 达 爱。',
          learning: '偏 好 具 体 可 操 作 的 知 识 · 不 喜 欢 理 论 抽 象 的 概 念。',
          growth: '学 会 接 受 不 完 美 · 容 忍 模 糊 性 · 给 自 己 一 些 弹 性 时 间。',
          figures: '沃 伦 · 巴 非 特 · 安 吉 拉 · 默 克 尔 · 乔 治 · 华 盛 顿。'
        },
        'ISFJ': {
          personality: '温 暖 · 体 贴 · 尽 责 · 默 默 付 出。注 重 细 节 · 关 心 他 人 需 要 · 记 忆 力 强。',
          strengths: '忠 诚 奉 献 · 善 于 倾 听 · 耐 心 同 理 · 默 默 守 护。',
          blindspots: '过 度 牺 牲 · 难 以 拒 绝 · 压 抑 自 己 需 要 · 避 免 冲 突。',
          gifts: '护 理 关 怀 · 细 节 把 控 · 服 务 奉 献 · 团 队 凝 聚。',
          career: '护 士 · 教 师 · 社 工 · 咨 询 师 · 档 案 管 理 员 · 客 服 经 理。',
          relationships: '记 忆 重 要 日 子 · 主 动 照 顾 伴 侣 · 用 实 际 行 动 表 达 爱。',
          learning: '习 惯 性 学 习 · 喜 欢 有 步 骤 的 教 学 · 在 服 务 中 学 习 最 佳。',
          growth: '学 会 拒 绝 · 勇 于 表 达 自 己 需 要 · 建 立 健 康 边 界。',
          figures: '南 丁 格 尔 · 黛 安 娜 王 妃 · 泰 勒 · 斯 威 夫 特 (母 亲 角 色)。'
        },
        'INFJ': {
          personality: '深 沉 · 理 想 主 义 · 直 觉 强 烈 · 富 有 同 理 心。追 求 意 义 与 深 度 连 结。',
          strengths: '洞 察 力 强 · 富 同 情 心 · 坚 持 原 则 · 富 创 造 力。',
          blindspots: '过 度 理 想 · 容 易 情 绪 化 · 难 以 处 理 琐 事 · 走 极 端。',
          gifts: '心 理 咨 询 · 战 略 规 划 · 创 作 写 作 · 灵 性 指 引。',
          career: '心 理 咨 询 师 · 作 家 · 导 演 · 战 略 顾 问 · HR 高 管 · 灵 性 导 师。',
          relationships: '追 求 灵 魂 伴 侣 · 重 视 深 度 沟 通 · 一 旦 决 定 投 入 就 会 全 力 以 赴。',
          learning: '喜 欢 象 征 性 · 抽 象 性 的 知 识 · 在 沉 思 与 反 思 中 学 习。',
          growth: '学 会 接 纳 不 完 美 · 给 自 己 留 一 些 弹 性 · 不 要 过 度 完 美 主 义。',
          figures: '马 丁 · 路 德 · 金 · 特 蕾 莎 修 女 · 柏 拉 图 (形 而 上)。'
        },
        'INTJ': {
          personality: '理 性 · 战 略 · 独 立 · 深 谋 远 虑。追 求 知 识 与 体 系 · 拒 绝 肤 浅。',
          strengths: '长 远 规 划 · 逻 辑 严 密 · 独 立 思 考 · 坚 持 原 则。',
          blindspots: '过 于 冷 漠 · 不 重 视 情 感 · 难 以 接 受 不 完 美 · 过 度 批 评。',
          gifts: '战 略 思 维 · 系 统 设 计 · 长 远 规 划 · 独 创 思 想。',
          career: '企 业 家 · 战 略 顾 问 · 工 程 师 · 科 学 家 · 投 资 分 析 师 · 高 管。',
          relationships: '不 擅 长 浪 漫 · 需 要 智 慧 上 的 伙 伴 · 关 系 中 重 视 个 人 空 间。',
          learning: '喜 欢 理 论 性 · 概 念 性 知 识 · 独 立 学 习 · 在 深 度 研 究 中 成 长。',
          growth: '学 会 处 理 情 感 · 培 养 同 理 心 · 接 受 世 界 的 模 糊 性。',
          figures: '马 克 · 扎 克 伯 格 · 牛 顿 · 弗 洛 伊 德 · 尼 采。'
        },
        'ISTP': {
          personality: '冷 静 · 理 性 · 动 手 强 · 独 立 解 决 问 题。喜 欢 探 索 与 实 操。',
          strengths: '应 急 能 力 强 · 动 手 能 力 强 · 客 观 理 性 · 适 应 力 强。',
          blindspots: '过 于 冷 漠 · 不 擅 长 情 感 · 容 易 冲 动 · 不 愿 承 诺。',
          gifts: '技 术 解 决 · 紧 急 应 变 · 工 具 使 用 · 逻 辑 分 析。',
          career: '工 程 师 · 程 序 员 · 机 修 工 · 侦 探 · 外 科 医 生 · 投 资 者。',
          relationships: '不 喜 欢 被 束 缚 · 需 要 个 人 空 间 · 用 行 动 而 非 言 语 表 达 爱。',
          learning: '偏 好 实 操 性 学 习 · 动 手 探 索 · 试 错 学 习。',
          growth: '学 会 长 期 承 诺 · 培 养 情 感 智 商 · 对 未 来 有 长 期 规 划。',
          figures: '乔 布 斯 · 迈 尔 斯 · 戴 勒 (李 彦 宏) · 特 斯 拉。'
        },
        'ISFP': {
          personality: '温 和 · 敏 感 · 艺 术 · 当 下 感 受。追 求 美 与 自 由。',
          strengths: '审 美 独 到 · 同 理 心 强 · 温 和 谦 逊 · 忠 于 内 心。',
          blindspots: '过 于 敏 感 · 难 以 做 决 定 · 避 免 冲 突 · 容 易 受 伤。',
          gifts: '艺 术 创 作 · 美 学 鉴 赏 · 当 下 体 验 · 情 感 共 鸣。',
          career: '艺 术 家 · 设 计 师 · 摄 影 师 · 音 乐 家 · 厨 师 · 园 艺 师。',
          relationships: '温 柔 体 贴 · 重 视 当 下 · 不 善 于 冲 突 · 用 行 动 表 达 爱。',
          learning: '通 过 体 验 学 习 · 喜 欢 美 感 性 的 知 识 · 在 自 由 环 境 中 学 习。',
          growth: '学 会 做 决 定 · 建 立 自 我 边 界 · 培 养 长 期 规 划 能 力。',
          figures: '奥 地 拉 · 王 菲 · 弗 兰 克 · 奥 斯 卡 · 鲍 德 温。'
        },
        'INFP': {
          personality: '理 想 · 浪 漫 · 内 省 · 价 值 导 向。追 求 真 我 与 意 义。',
          strengths: '富 同 情 心 · 创 作 丰 富 · 忠 于 价 值 · 强 烈 内 心。',
          blindspots: '过 于 理 想 · 容 易 情 绪 化 · 难 以 处 理 现 实 · 走 极 端。',
          gifts: '文 学 创 作 · 创 作 灵 感 · 价 值 思 考 · 心 理 治 疗。',
          career: '作 家 · 心 理 咨 询 师 · 教 师 · 艺 术 家 · 灵 性 工 作 者。',
          relationships: '追 求 灵 魂 伴 侣 · 重 视 情 感 深 度 · 一 旦 投 入 就 会 全 心 全 意。',
          learning: '通 过 阅 读 与 反 思 学 习 · 喜 欢 意 义 性 的 知 识。',
          growth: '学 会 处 理 现 实 · 培 养 行 动 力 · 减 少 过 度 理 想 主 义。',
          figures: '托 尔 斯 泰 · 卓 别 林 · 甘 地 · 戴 安 娜 王 妃。'
        },
        'INTP': {
          personality: '理 性 · 思 辨 · 求 知 · 创 新。追 求 知 识 与 真 理。',
          strengths: '逻 辑 思 维 · 创 新 能 力 · 客 观 分 析 · 知 识 渊 博。',
          blindspots: '过 于 理 性 · 难 以 行 动 · 忽 视 情 感 · 容 易 走 神。',
          gifts: '理 论 研 究 · 系 统 设 计 · 概 念 思 考 · 解 决 难 题。',
          career: '科 学 家 · 哲 学 家 · 程 序 员 · 研 究 员 · 战 略 分 析 师。',
          relationships: '需 要 思 想 上 的 伙 伴 · 不 擅 长 情 感 · 有 时 显 得 疏 离。',
          learning: '深 度 研 究 · 理 论 体 系 · 独 立 思 考 · 喜 欢 抽 象 概 念。',
          growth: '学 会 行 动 · 处 理 情 感 · 与 人 沟 通 · 落 地 应 用。',
          figures: '爱 因 斯 坦 · 牛 顿 · 达 尔 文 · 比 尔 · 盖 茨。'
        },
        'ESTP': {
          personality: '大 胆 · 直 接 · 务 实 · 当 下 解 决。喜 欢 行 动 与 冒 险。',
          strengths: '应 变 能 力 强 · 谈 判 强 · 决 断 果 速 · 充 满 活 力。',
          blindspots: '过 于 冒 险 · 不 耐 烦 · 难 以 长 期 规 划 · 鲁 莽。',
          gifts: '谈 判 协 商 · 紧 急 应 变 · 商 业 嗅 觉 · 冒 险 决 策。',
          career: '企 业 家 · 销 售 · 律 师 · 投 资 者 · 创 业 者 · 执 法 人 员。',
          relationships: '直 接 大 方 · 不 拘 小 节 · 用 行 动 而 非 言 语 表 达 爱。',
          learning: '动 手 实 操 · 解 决 问 题 · 不 喜 欢 理 论 灌 注。',
          growth: '学 会 长 期 规 划 · 控 制 冒 险 冲 动 · 培 养 耐 心。',
          figures: '特 朗 普 · 乔 布 斯 (中 前 期) · 梅 根 · 马 尔 克。'
        },
        'ESFP': {
          personality: '热 情 · 活 泼 · 当 下 享 受 · 富 感 染 力。天 生 表 演 者。',
          strengths: '热 情 澎 湃 · 沟 通 强 · 适 应 力 强 · 富 同 理 心。',
          blindspots: '注 重 当 下 · 难 以 规 划 · 冲 动 消 费 · 不 喜 束 缚。',
          gifts: '公 关 演 艺 · 团 队 凝 聚 · 当 下 享 受 · 情 感 共 鸣。',
          career: '演 员 · 销 售 · 公 关 · 导 游 · 活 动 主 持 · 时 尚 界。',
          relationships: '热 情 浪 漫 · 注 重 当 下 · 用 实 际 行 动 表 达 爱。',
          learning: '通 过 体 验 学 习 · 喜 欢 互 动 性 教 学 · 不 耐 烦 纯 理 论。',
          growth: '学 会 长 期 规 划 · 控 制 冲 动 · 培 养 财 务 意 识。',
          figures: '梅 丽 尔 · 斯 特 里 普 · 泰 勒 · 斯 威 夫 特 · 莱 昂 纳 多 · 迪 卡 普 里 奥。'
        },
        'ENFP': {
          personality: '热 情 · 创 想 · 社 交 · 多 种 可 能。充 满 创 意 与 热 情。',
          strengths: '创 意 丰 富 · 热 情 澎 湃 · 善 于 沟 通 · 强 烈 同 理 心。',
          blindspots: '容 易 分 心 · 难 以 坚 持 · 情 绪 波 动 · 不 重 细 节。',
          gifts: '创 意 构 想 · 激 励 他 人 · 沟 通 演 讲 · 跨 界 整 合。',
          career: '创 意 总 监 · 市 场 营 销 · 教 育 · 培 训 师 · 创 业 者 · 心 理 咨 询。',
          relationships: '热 情 浪 漫 · 善 于 表 达 · 重 视 灵 魂 连 结。',
          learning: '通 过 探 索 与 讨 论 学 习 · 喜 欢 意 义 性 与 创 意 性 知 识。',
          growth: '学 会 坚 持 · 培 养 耐 心 · 处 理 琐 碎 事 务。',
          figures: '罗 宾 · 威 廉 姆 斯 · 威 尔 · 史 密 斯 · 奥 普 拉 · 温 弗 莱。'
        },
        'ENTP': {
          personality: '机 智 · 辩 驳 · 创 新 · 思 想 激 荡。喜 欢 思 考 与 讨 论。',
          strengths: '思 维 敏 捷 · 创 意 独 到 · 善 于 辩 论 · 知 识 广 博。',
          blindspots: '容 易 争 论 · 不 重 细 节 · 喜 新 厌 旧 · 难 以 专 注。',
          gifts: '创 新 思 维 · 辩 论 说 服 · 战 略 思 维 · 概 念 整 合。',
          career: '创 业 者 · 律 师 · 发 明 家 · 战 略 顾 问 · 投 资 人 · 营 销 策 划。',
          relationships: '智 慧 上 的 伙 伴 · 不 喜 欢 重 复 · 需 要 思 想 上 的 刺 激。',
          learning: '通 过 讨 论 与 思 考 学 习 · 喜 欢 思 想 交 锋 · 创 意 解 决 问 题。',
          growth: '学 会 倾 听 · 坚 持 执 行 · 处 理 细 节 · 减 少 争 论。',
          figures: '马 克 · 吐 温 · 莱 昂 纳 多 · 达 · 芬 奇 · 乔 治 · 伯 纳 德 · 肖。'
        },
        'ESTJ': {
          personality: '果 断 · 管 理 · 务 实 · 负 责 任。注 重 效 率 与 规 范。',
          strengths: '组 织 能 力 强 · 执 行 力 强 · 务 实 高 效 · 敢 于 担 当。',
          blindspots: '过 于 刚 硬 · 不 善 变 通 · 强 势 · 容 易 批 评。',
          gifts: '组 织 管 理 · 战 略 执 行 · 规 范 建 设 · 团 队 领 导。',
          career: '高 管 · 军 官 · 项 目 经 理 · 行 政 主 管 · 律 师 · 会 计 师。',
          relationships: '直 接 大 方 · 负 责 任 · 不 擅 长 浪 漫 · 用 行 动 表 达 爱。',
          learning: '结 构 化 学 习 · 实 用 知 识 · 在 领 导 角 色 中 学 习。',
          growth: '学 会 倾 听 · 容 忍 模 糊 · 处 理 情 感 · 增 加 灵 活 性。',
          figures: '希 拉 里 · 克 林 顿 · 玛 格 利 特 · 撒 切 尔 · 约 翰 · 亚 当 斯。'
        },
        'ESFJ': {
          personality: '热 情 · 协 调 · 群 体 · 服 务。注 重 他 人 需 要 与 和 谐。',
          strengths: '善 于 沟 通 · 同 理 心 强 · 服 务 意 识 · 团 队 凝 聚。',
          blindspots: '过 度 关 心 他 人 · 难 以 拒 绝 · 在 意 评 价 · 情 绪 受 他 人 影 响。',
          gifts: '沟 通 协 调 · 服 务 群 体 · 情 感 支 持 · 团 队 建 设。',
          career: '教 师 · 护 士 · 销 售 · HR · 公 关 · 客 服 经 理 · 社 工。',
          relationships: '热 情 投 入 · 记 忆 重 要 日 子 · 用 行 动 表 达 爱 与 关 心。',
          learning: '在 群 体 中 学 习 · 喜 欢 互 动 性 教 学 · 关 注 实 际 应 用。',
          growth: '学 会 设 立 边 界 · 减 少 对 评 价 的 在 意 · 培 养 自 我 价 值 感。',
          figures: '泰 勒 · 斯 威 夫 特 (公 开 形 象) · 詹 妮 弗 · 洛 佩 兹。'
        },
        'ENFJ': {
          personality: '同 理 · 领 袖 · 群 体 · 引 导。注 重 他 人 成 长 与 和 谐。',
          strengths: '沟 通 强 · 同 理 心 强 · 激 励 他 人 · 战 略 思 维。',
          blindspots: '过 度 投 入 · 难 以 拒 绝 · 情 绪 受 他 人 影 响 · 完 美 主 义。',
          gifts: '领 袖 力 · 沟 通 演 讲 · 培 训 教 育 · 情 感 支 持。',
          career: 'HR · 教 育 · 心 理 咨 询 · 牧 师 · 营 销 · 公 关 · 培 训 师。',
          relationships: '深 度 连 结 · 鼓 励 伴 侣 成 长 · 注 重 情 感 沟 通。',
          learning: '在 群 体 互 动 中 学 习 · 喜 欢 帮 助 他 人 理 解 知 识。',
          growth: '学 会 设 立 边 界 · 处 理 自 己 情 绪 · 不 要 过 度 牺 牲。',
          figures: '奥 巴 马 · 曼 德 拉 · 特 蕾 莎 修 女 (虽 INFJ 也 像)。'
        },
        'ENTJ': {
          personality: '果 断 · 领 导 · 战 略 · 长 远。追 求 效 率 与 愿 景。',
          strengths: '战 略 思 维 · 决 策 果 断 · 领 导 力 强 · 执 行 力 强。',
          blindspots: '过 于 强 势 · 不 耐 烦 · 忽 视 情 感 · 容 易 批 评。',
          gifts: '战 略 规 划 · 团 队 领 导 · 决 策 判 断 · 效 率 执 行。',
          career: '企 业 高 管 · 创 业 者 · 律 师 · 投 资 人 · 战 略 顾 问 · 政 治 家。',
          relationships: '直 接 大 方 · 鼓 励 伴 侣 成 长 · 强 势 但 不 善 表 达 情 感。',
          learning: '战 略 性 学 习 · 知 识 的 应 用 · 在 领 导 角 色 中 成 长。',
          growth: '学 会 倾 听 · 处 理 情 感 · 培 养 耐 心 · 减 少 强 势。',
          figures: '乔 布 斯 (后 期) · 沃 伦 · 巴 非 特 · 杰 克 · 多 西。'
        }
      };
      const t9 = mbti9[code] || {};
      const mbti9Html = `
        <div class="bazi-block"><div class="bazi-block-title">1. 性 格 画 像</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.personality || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">2. 核 心 优 势</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.strengths || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">3. 潜 在 盲 区</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.blindspots || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">4. 天 赋 领 域</div><p style="line-height: 1.9; font-size: 13px; color: var(--gold-2);">${t9.gifts || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">5. 职 业 推 荐</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.career || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">6. 关 系 模 式</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.relationships || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">7. 学 习 风 格</div><p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${t9.learning || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">8. 成 长 建 议</div><p style="line-height: 1.9; font-size: 13px; color: #4ade80;">${t9.growth || ''}</p></div>
        <div class="bazi-block"><div class="bazi-block-title">9. 代 表 人 物</div><p style="line-height: 1.9; font-size: 13px; color: var(--purple-3);">${t9.figures || ''}</p></div>
      `;
      if (restart) restart.addEventListener('click', () => {
        mbtiState = { idx: 0, scores: { E:0, I:0, S:0, N:0, T:0, F:0, J:0, P:0 } };
        showMbtiQuestion();
      });

      // 把 9 栏目 加到 结果 面板
      setTimeout(() => {
        const r = document.getElementById('mbtiResult');
        if (r) {
          const existing = r.querySelector('.mbti-9col');
          if (existing) existing.remove();
          const div = document.createElement('div');
          div.className = 'mbti-9col';
          div.innerHTML = `<div style="margin-top: 20px;">${mbti9Html}</div>`;
          r.appendChild(div);
        }
      }, 0);
    }
    mbtiStart.addEventListener('click', showMbtiQuestion);
  }

  /* ============================================================
   * 完整起卦法：六爻（18 变）+ 梅花易数（体用详细断语）
   * ============================================================ */

  // 64 卦名表（按 二进制值 0-63 排序）
  const HEX64_NAMES = [
    '坤为地','山地剥','水地比','风地观','雷地豫','火地晋','泽地萃','天地否',
    '地山谦','艮为山','水山蹇','风山渐','雷山小过','火山旅','泽山咸','天山遁',
    '地水师','山水蒙','坎为水','风水涣','雷水解','火水未济','泽水困','天水讼',
    '地风升','山风蛊','水风井','巽为风','雷风恒','火风鼎','泽风大过','天风姤',
    '地雷复','山雷颐','水雷屯','风雷益','震为雷','火雷噬嗑','泽雷随','天雷无妄',
    '地火明夷','山火贲','水火既济','风火家人','雷火丰','离为火','泽火革','天火同人',
    '地泽临','山泽损','水泽节','风泽中孚','雷泽归妹','火泽睽','兑为泽','天泽履',
    '地天泰','山天大畜','水天需','风天小畜','雷天大壮','火天大有','泽天夬','乾为天'
  ];

  // 八卦 五行 + 基本属性
  const BAGUA = {
    '乾': { wx: '金', attr: '天 · 刚健 · 父', num: 1 },
    '兑': { wx: '金', attr: '泽 · 喜悦 · 少女', num: 2 },
    '离': { wx: '火', attr: '火 · 光明 · 中女', num: 3 },
    '震': { wx: '木', attr: '雷 · 奋起 · 长男', num: 4 },
    '巽': { wx: '木', attr: '风 · 顺入 · 长女', num: 5 },
    '坎': { wx: '水', attr: '水 · 险陷 · 中男', num: 6 },
    '艮': { wx: '土', attr: '山 · 止静 · 少男', num: 7 },
    '坤': { wx: '土', attr: '地 · 柔顺 · 母', num: 8 }
  };

  // 64 卦基本断语
  const HEX64_JUDGE = {
    '乾为天': '刚 健 之 卦 · 大 吉 · 龙 德 在 天 · 宜 进 取 创 业 · 刚 而 不 柔 难 免 孤 高 · 慎 防 亢 龙 有 悔。',
    '坤为地': '柔 顺 之 卦 · 大 吉 · 地 势 坤 · 厚 德 载 物 · 宜 顺 势 而 为 · 利 守 不 利 攻。',
    '水雷屯': '草 创 之 卦 · 坎 险 在 前 · 元 亨 则 利 贞 · 勿 急 进 · 宜 蓄 力 待 时。',
    '山水蒙': '启 蒙 之 卦 · 蒙 以 养 正 · 童 蒙 求 我 · 宜 求 教 · 利 见 大 人。',
    '水天需': '守 静 待 时 · 需 于 沙 上 · 坎 在 乾 前 · 不 急 进 · 守 之 动 之。',
    '天水讼': '争 辩 之 卦 · 不 利 · 辩 论 是 非 · 终 凶 · 宜 止 讼。',
    '地天泰': '通 泰 之 卦 · 大 吉 · 天 地 交 · 小 往 大 来 · 财 运 亨 通 · 泰 而 不 骄。',
    '天地否': '闭 塞 之 卦 · 不 亨 · 大 往 小 来 · 宜 静 守 · 待 时 而 动。',
    '天火同人': '和 同 之 卦 · 大 吉 · 大 人 与 君 子 · 利 涉 大 川。',
    '火天大有': '丰 盛 之 卦 · 大 吉 · 火 在 天 上 · 元 亨 · 但 满 而 不 溢。',
    '地山谦': '谦 亨 之 卦 · 大 吉 · 山 在 地 下 · 万 物 归 附 · 谦 德 之 光 · 终 吉。',
    '雷地豫': '欢 豫 之 卦 · 顺 以 动 · 利 建 侯 行 师 · 豫 之 溺 人 · 慎 之。',
    '雷水解': '舒 解 之 卦 · 利 涉 大 川 · 赦 过 有 罪 · 急 难 解 决 之 象。',
    '山风蛊': '振 兴 之 卦 · 事 蛊 终 济 · 革 故 鼎 新。',
    '地泽临': '事 业 之 卦 · 大 吉 · 泽 上 于 地 · 教 思 无 穷。',
    '风地观': '观 望 之 卦 · 盥 而 不 荐 · 观 我 生 · 宜 仰 观 俯 察。',
    '火雷噬嗑': '咬 合 之 卦 · 利 艰 贞 · 排 除 障 碍 之 象。',
    '山火贲': '文 饰 之 卦 · 小 吉 · 山 下 有 火 · 文 质 彬 彬。',
    '山地剥': '剥 落 之 卦 · 不 顺 · 阴 盛 阳 衰 · 顺 而 止 之。',
    '地雷复': '复 兴 之 卦 · 大 吉 · 一 阳 来 复 · 否 极 泰 来。',
    '天雷无妄': '真 实 之 卦 · 大 吉 · 天 雷 无 妄 · 不 存 妄 想 自 然 吉。',
    '山天大畜': '大 蓄 之 卦 · 大 吉 · 山 上 有 天 · 多 识 前 闻 · 蓄 势 待 发。',
    '山雷颐': '颐 养 之 卦 · 观 颐 · 自 求 口 实 · 君 子 以 慎 言 节 食。',
    '泽风大过': '大 过 之 卦 · 栋 桡 · 阴 阳 失 衡 · 慎 防 崩 溃。',
    '坎为水': '坎 险 之 卦 · 习 坎 · 重 险 · 行 有 信 · 习 而 不 息。',
    '离为火': '光 明 之 卦 · 大 吉 · 明 两 作 · 利 文 书 官 场。',
    '泽山咸': '咸 感 之 卦 · 大 吉 · 山 泽 通 气 · 利 取 娶 女。',
    '雷风恒': '恒 久 之 卦 · 亨 · 雷 风 相 与 · 立 不 易 方 · 持 之 以 恒。',
    '天山遁': '退 避 之 卦 · 亨 · 天 山 遁 · 君 子 以 远 小 人 · 嘉 遁 贞 吉。',
    '雷天大壮': '大 壮 之 卦 · 阳 气 壮 盛 · 利 贞 · 雷 在 天 上 · 慎 防 刚 决 过 刚。',
    '火地晋': '晋 升 之 卦 · 大 吉 · 火 地 晋 · 锡 马 蕃 庶 · 昼 日 三 接。',
    '地火明夷': '晦 暗 之 卦 · 不 利 · 地 火 明 夷 · 韬 光 养 晦。',
    '风火家人': '家 庭 之 卦 · 利 女贞 · 风 火 动 · 言 有 物 · 行 有 恒。',
    '火泽睽': '睽 违 之 卦 · 小 事 吉 · 火 泽 睽 · 求 同 存 异。',
    '水山蹇': '蹇 难 之 卦 · 不 利 · 山 上 有 水 · 反 身 修 德 · 难 中 求 进。',
    '山泽损': '损 下 益 上 之 卦 · 损 而 不 失 · 山 泽 损。',
    '风雷益': '损 上 益 下 之 卦 · 大 吉 · 风 雷 益 · 见 善 则 迁。',
    '泽天夬': '决 断 之 卦 · 扬 于 王 庭 · 泽 上 于 天 · 刚 决 柔。',
    '天风姤': '阴 长 阳 消 · 姤 之 时 义 大 矣 · 天 下 有 风。',
    '泽地萃': '聚 合 之 卦 · 大 吉 · 泽 地 萃 · 聚 人 聚 财。',
    '地风升': '上 升 之 卦 · 大 吉 · 地 风 升 · 柔 顺 而 上 行。',
    '泽水困': '穷 困 之 卦 · 亨 · 泽 无 水 · 致 命 遂 志。',
    '水风井': '井 养 之 卦 · 大 吉 · 木 上 有 水 · 修 德 养 民。',
    '泽火革': '变 革 之 卦 · 大 吉 · 泽 火 革 · 革 故 鼎 新。',
    '火风鼎': '稳 固 之 卦 · 大 吉 · 木 火 鼎 · 立 信 稳 固。',
    '震为雷': '震 动 之 卦 · 亨 · 洊 雷 震 · 警 醒 之 意。',
    '艮为山': '止 静 之 卦 · 艮 其 背 · 止 而 不 动。',
    '风山渐': '渐 进 之 卦 · 大 吉 · 山 上 有 木 · 步 步 高 升。',
    '雷泽归妹': '嫁 娶 之 卦 · 雷 泽 归 妹 · 宜 嫁 娶。',
    '雷火丰': '丰 大 之 卦 · 大 吉 · 雷 火 丰 · 宜 审 判 决 策。',
    '火山旅': '行 旅 之 卦 · 小 亨 · 山 上 有 火 · 在 外 漂 泊。',
    '巽为风': '顺 入 之 卦 · 小 亨 · 随 风 巽 · 柔 而 有 刚。',
    '兑为泽': '喜 悦 之 卦 · 亨 · 丽 泽 兑 · 和 悦 沟 通。',
    '风水涣': '涣 散 之 卦 · 亨 · 风 行 水 上 · 凝 聚 人 心。',
    '水泽节': '节 制 之 卦 · 亨 · 水 泽 节 · 节 而 不 苦。',
    '风泽中孚': '中 孚 之 卦 · 大 吉 · 泽 上 有 风 · 信 而 有 果。',
    '雷山小过': '小 过 之 卦 · 亨 · 雷 在 山 上 · 谨 慎 而 行。',
    '水火既济': '事 已 成 之 卦 · 大 吉 · 水 火 相 交 · 慎 防 守 成。',
    '火水未济': '事 未 成 之 卦 · 亨 · 火 水 相 离 · 仍 需 努 力。'
  };

  /* ---------- 卦画编码工具 ----------
   * 与 assets/data/hexagrams.js 的 code 字段完全一致：
   *   三位卦画 bit2 = 该卦最下一爻、bit1 = 中爻、bit0 = 最上一爻（乾=111、坤=000）
   *   HEX64_NAMES 下标 = 下卦卦画 * 8 + 上卦卦画
   */
  function trigramBin(name) {
    const t = BAGUA[name];
    return t ? 8 - t.num : 0;          // 坤=0 … 乾=7
  }
  function hexIndexOfYao(yao) {        // yao[0]=初爻 … yao[5]=上爻，1=阳
    const lower = ((yao[0] & 1) << 2) | ((yao[1] & 1) << 1) | (yao[2] & 1);
    const upper = ((yao[3] & 1) << 2) | ((yao[4] & 1) << 1) | (yao[5] & 1);
    return lower * 8 + upper;
  }
  function yaoOfHex(index) {           // HEX64_NAMES 下标 → 六爻（初爻→上爻，1=阳）
    const lower = Math.floor(index / 8), upper = index % 8;
    const yao = [];
    for (let i = 0; i < 3; i++) yao.push((lower >> (2 - i)) & 1);
    for (let i = 0; i < 3; i++) yao.push((upper >> (2 - i)) & 1);
    return yao;
  }
  function trigramCode(bin) { return bin.toString(2).padStart(3, '0'); }

  /* ----- 18. 完整六爻起卦法（18 变）----- */
  const liuyaoStart = document.getElementById('liuyaoStart');
  if (liuyaoStart) liuyaoStart.addEventListener('click', () => {
    // 1. 投 3 枚铜钱 6 次
    const yaoList = [];
    for (let i = 0; i < 6; i++) {
      const c1 = Math.random() < 0.5 ? 0 : 1;
      const c2 = Math.random() < 0.5 ? 0 : 1;
      const c3 = Math.random() < 0.5 ? 0 : 1;
      const sum = c1 + c2 + c3;
      const valMap = {0:6, 1:8, 2:7, 3:9};
      const val = valMap[sum];
      let yao, change = false;
      if (val === 6) { yao = '阴'; change = true; }
      else if (val === 7) { yao = '阳'; }
      else if (val === 8) { yao = '阴'; }
      else if (val === 9) { yao = '阳'; change = true; }
      yaoList.unshift({ val, yao, change });
    }
    function yaoToHex(yaoArr) {
      // 位序须与 HEX64_NAMES 一致：bit5=初爻 … bit0=上爻
      let val = 0;
      for (let i = 0; i < 6; i++) if (yaoArr[i].yao === '阳') val += (1 << (5 - i));
      return val;
    }
    const benVal = yaoToHex(yaoList);
    const bianYaoList = yaoList.map(y => y.change ? { ...y, yao: y.yao === '阳' ? '阴' : '阳' } : y);
    const bianVal = yaoToHex(bianYaoList);
    const huYaoList = [yaoList[1], yaoList[2], yaoList[3], yaoList[2], yaoList[3], yaoList[4]];
    const huVal = yaoToHex(huYaoList);
    const cuoYaoList = yaoList.map(y => ({ ...y, yao: y.yao === '阳' ? '阴' : '阳' }));
    const cuoVal = yaoToHex(cuoYaoList);
    const zongYaoList = yaoList.slice().reverse();
    const zongVal = yaoToHex(zongYaoList);

    const benGua = HEX64_NAMES[benVal];
    const bianGua = HEX64_NAMES[bianVal];
    const huGua = HEX64_NAMES[huVal];
    const cuoGua = HEX64_NAMES[cuoVal];
    const zongGua = HEX64_NAMES[zongVal];

    const dongCount = yaoList.filter(y => y.change).length;
    const dongYaoNames = yaoList.map((y, i) => y.change ? ['初爻','二爻','三爻','四爻','五爻','上爻'][i] : null).filter(Boolean).join('、') || '无';

    const hexDisplay = yaoList.map((h, i) => {
      const yaoName = ['初爻','二爻','三爻','四爻','五爻','上爻'][i];
      const mark = h.change ? (h.yao === '阳' ? '○ 老阳动' : '× 老阴动') : yaoName;
      const line = h.yao === '阳' ? '━━━━━━━' : '━ ━ ━';
      return `<div class="liuyao-line ${h.change ? 'use' : ''}"><div class="liuyao-line-text">${mark}</div><div class="liuyao-line-bars">${line}</div></div>`;
    }).join('');

    let bianExplain = '';
    if (dongCount === 0) bianExplain = '本 卦 无 动 爻 · 静 卦 · 主 事 情 暂 时 停 滞 · 宜 静 观 其 变。';
    else if (dongCount === 1) bianExplain = '一 变 卦 · 主 事 情 有 一 个 转 折 点 · 动 爻 位 置 即 问 题 所 在。';
    else if (dongCount === 2) bianExplain = '二 变 卦 · 变 化 之 中 · 二 动 爻 互 相 牵 连 · 需 全 面 考 虑。';
    else if (dongCount === 3) bianExplain = '三 变 卦 · 变 化 较 大 · 卦 象 已 含 未 来 趋 势 · 需 借 助 变 卦 与 互 卦 综 合 判 断。';
    else if (dongCount === 4) bianExplain = '四 变 卦 · 局 面 复 杂 · 老 阴 老 阳 之 爻 多 · 需 慎 重 抉 择。';
    else if (dongCount === 5) bianExplain = '五 变 卦 · 即 将 全 变 · 动 爻 几 乎 覆 盖 全 卦 · 事 情 处 在 剧 变 前 夜。';
    else if (dongCount === 6) bianExplain = '六 变 · 本 卦 完 全 转 化 为 变 卦 · 主 事 情 将 彻 底 翻 篇。';

    const wuGuaExplain = `本 卦 <b style="color: var(--gold-2);">${benGua}</b>（事 物 本 质）· 互 卦 <b style="color: var(--purple-3);">${huGua}</b>（发 展 过 程）· 变 卦 <b style="color: #4ade80;">${bianGua}</b>（最 终 结 果）· 错 卦 <b style="color: var(--ink-2);">${cuoGua}</b>（反 面）· 综 卦 <b style="color: #fbbf24;">${zongGua}</b>（综 合 视 角）`;

    const benJudge = HEX64_JUDGE[benGua] || '此 卦 主 象 待 解 析 · 综 合 五 卦 推 断。';

    // 六神装卦（按日干）
    const now = new Date();
    const riGanIdx = (now.getDate() + now.getHours()) % 10;
    const liuShenList = ['青龙','朱雀','勾陈','螣蛇','白虎','玄武'];
    const liuShenStart = [0,0,1,1,2,3,4,4,5,5][riGanIdx];
    const yaoWithShen = yaoList.map((y, i) => {
      const shen = liuShenList[(liuShenStart + i) % 6];
      return `<div class="liuyao-line"><div class="liuyao-line-text" style="min-width:110px;">${['初爻','二爻','三爻','四爻','五爻','上爻'][i]}<br><small style="color: var(--gold-2);">${shen}</small></div><div class="liuyao-line-bars">${y.yao === '阳' ? '━━━━━━━' : '━ ━ ━'}${y.change ? ' <span style="color: #f87171;">' + (y.yao === '阳' ? '○' : '×') + '</span>' : ''}</div></div>`;
    }).join('');

    document.getElementById('liuyaoResult').innerHTML = `
      <div class="liuyao-display">
        <div class="liuyao-hex">${hexDisplay}</div>
        <div style="text-align:center; margin-top: 14px; font-size: 12px; color: var(--ink-3); letter-spacing: 0.2em;">${yaoList.map(h => h.change ? (h.yao === '阳' ? '○' : '×') : (h.yao === '阳' ? '━' : '·')).reverse().join('')}</div>
      </div>
      <div class="bazi-meta">
        <div class="bazi-meta-item">本卦<b>${benGua}</b></div>
        <div class="bazi-meta-item">动爻<b>${dongYaoNames}</b></div>
        <div class="bazi-meta-item">动爻数<b>${dongCount}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">18 变 概 念</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${bianExplain}<br><br>本 卦 动 爻 即 为 "变" 之 源 · 18 变 概 念 涵 盖 1-6 动 爻 之 全 部 可 能 · 动 爻 数 越 多 · 变 化 越 剧。</p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">五 卦 合 参</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${wuGuaExplain}</p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">本 卦 断 语 · ${benGua}</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--gold-2);">${benJudge}</p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">六 神 装 卦（青 龙 · 朱 雀 · 勾 陈 · 螣 蛇 · 白 虎 · 玄 武）</div>
        ${yaoWithShen}
      </div>
      <div style="text-align:center; margin-top: 20px;">
        <button class="pdf-btn" id="liuyaoAgain">再 摇 一 卦</button>
      </div>
    `;
    const again = document.getElementById('liuyaoAgain');
    if (again) again.addEventListener('click', () => document.getElementById('liuyaoStart').click());
  });

  /* ----- 19. 梅花易数（体用详细）----- */
  function meihuaGua(y, m, d, h) {
    // 梅花时间起卦法：上卦 =（年+月+日）÷ 8 余数（余 0 作 8），下卦 =（年+月+日+时）÷ 8，
    // 动爻 =（年+月+日+时）÷ 6（余 0 作 6）
    const XIAN_ORDER = ['坤','乾','兑','离','震','巽','坎','艮'];  // 余 0 → 坤(8)，余 1…7 → 乾…艮
    const shangRem = (y + m + d) % 8;
    const xiaRem = (y + m + d + h) % 8;
    const dongRem = (y + m + d + h) % 6;
    const shangG = XIAN_ORDER[shangRem];
    const xiaG = XIAN_ORDER[xiaRem];
    // 卦画（不是先天序数）：乾=111 … 坤=000
    const shangBin = trigramBin(shangG);
    const xiaBin = trigramBin(xiaG);
    // 本卦：下卦为内卦、上卦为外卦 → HEX64_NAMES 下标 = 下卦卦画 * 8 + 上卦卦画
    const benVal = xiaBin * 8 + shangBin;
    const benGuaName = HEX64_NAMES[benVal] || '';
    const benYaos = yaoOfHex(benVal);
    // 互卦：二三四爻为下卦、三四五爻为上卦
    const huYaos = [benYaos[1], benYaos[2], benYaos[3], benYaos[2], benYaos[3], benYaos[4]];
    const huGuaName = HEX64_NAMES[hexIndexOfYao(huYaos)] || '';
    // 动爻：余 0 作 6（即上爻）
    const dongYao = dongRem === 0 ? 5 : dongRem - 1;   // 0=初爻 … 5=上爻
    const bianYaos = benYaos.slice();
    bianYaos[dongYao] = bianYaos[dongYao] === 1 ? 0 : 1;
    const bianGuaName = HEX64_NAMES[hexIndexOfYao(bianYaos)] || '';
    // 错卦：六爻全变；综卦：六爻倒置
    const cuoYaos = benYaos.map(v => v === 1 ? 0 : 1);
    const cuoGuaName = HEX64_NAMES[hexIndexOfYao(cuoYaos)] || '';
    const zongYaos = benYaos.slice().reverse();
    const zongGuaName = HEX64_NAMES[hexIndexOfYao(zongYaos)] || '';
    return {
      shang: shangRem, xia: xiaRem, dongYao,
      dongYaoName: ['初爻','二爻','三爻','四爻','五爻','上爻'][dongYao],
      shangG, xiaG, shangGDesc: BAGUA[shangG].attr, xiaGDesc: BAGUA[xiaG].attr,
      shangWx: BAGUA[shangG].wx, xiaWx: BAGUA[xiaG].wx,
      shangCode: trigramCode(shangBin), xiaCode: trigramCode(xiaBin),
      benCode: trigramCode(xiaBin) + trigramCode(shangBin),
      benGua: benGuaName, huGua: huGuaName, bianGua: bianGuaName, cuoGua: cuoGuaName, zongGua: zongGuaName
    };
  }
  function meihuaFull(m) {
    const tiG = m.shangG, yongG = m.xiaG;
    const tiWx = m.shangWx, yongWx = m.xiaWx;
    const sheng = { '木':'火','火':'土','土':'金','金':'水','水':'木' };
    const ke = { '木':'土','土':'水','水':'火','火':'金','金':'木' };
    let tiYongJie = '';
    let jiXiong = '';
    let jiXiongLevel = '';
    if (sheng[yongWx] === tiWx) {
      tiYongJie = `${yongWx}（用）生 ${tiWx}（体）`;
      jiXiong = '用 生 体 · 大 吉 之 象 · 问 事 可 成 · 借 力 而 行 · 有 贵 人 助 · 顺 势 而 为';
      jiXiongLevel = '大吉';
    } else if (sheng[tiWx] === yongWx) {
      tiYongJie = `${tiWx}（体）生 ${yongWx}（用）`;
      jiXiong = '体 生 用 · 泄 力 之 象 · 问 事 费 力 但 仍 有 望 · 宜 多 投 入 资 源';
      jiXiongLevel = '小凶（耗泄）';
    } else if (ke[yongWx] === tiWx) {
      tiYongJie = `${yongWx}（用）克 ${tiWx}（体）`;
      jiXiong = '用 克 体 · 大 凶 · 问 事 多 阻 · 慎 之 慎 之 · 避 之 为 上';
      jiXiongLevel = '凶';
    } else if (ke[tiWx] === yongWx) {
      tiYongJie = `${tiWx}（体）克 ${yongWx}（用）`;
      jiXiong = '体 克 用 · 小 吉 · 主 动 出 击 · 掌 控 力 强 · 但 耗 力 气 · 宜 速 战 速 决';
      jiXiongLevel = '小吉';
    } else {
      tiYongJie = `${tiWx}（体）比 和 ${yongWx}（用）`;
      jiXiong = '体 用 比 和 · 中 平 · 同 类 相 助 · 顺 势 而 为 · 不 急 不 缓';
      jiXiongLevel = '中平';
    }
    const yingQiMap = {
      1: '1 日 内 应 验 · 事 速',
      2: '1 月 内 应 验',
      3: '1 季 内 应 验',
      4: '1 年 内 应 验',
      5: '5 年 内 应 验 · 远 期',
      6: '事 缓 · 长 远 之 兆'
    };
    const yingQi = yingQiMap[m.dongYao + 1] || '1 季 内';
    const fangwei = { '木':'东', '火':'南', '土':'中', '金':'西', '水':'北' }[yongWx];
    const leiXiang = {
      '乾': '金 属 · 圆 形 物 · 高 大 物 · 父 亲 · 领 导',
      '兑': '金 属 · 乐 器 · 杯 碗 · 少 女 · 口 才',
      '离': '火 · 文 书 · 灯 火 · 美 丽 女 性',
      '震': '木 · 雷 · 车 · 长 男 · 决 策',
      '巽': '木 · 风 · 绳 · 长 女 · 犹 豫',
      '坎': '水 · 沟 渠 · 黑 色 · 中 男 · 险 阻',
      '艮': '土 · 山 · 门 · 少 男 · 止 静',
      '坤': '土 · 大 地 · 母 亲 · 柔 顺 · 包 容'
    }[yongG] || '';
    const benJudge = HEX64_JUDGE[m.benGua] || '';
    return `<div class="bazi-meta">
        <div class="bazi-meta-item">本卦<b>${m.benGua}</b></div>
        <div class="bazi-meta-item">卦画<b>${m.benCode}</b></div>
        <div class="bazi-meta-item">上卦<b>${m.shangG} · ${m.shangGDesc}（${m.shangCode}）</b></div>
        <div class="bazi-meta-item">下卦<b>${m.xiaG} · ${m.xiaGDesc}（${m.xiaCode}）</b></div>
        <div class="bazi-meta-item">动爻<b>${m.dongYaoName}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">五 卦 合 参</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">
          <b style="color: var(--gold-2);">本卦 ${m.benGua}</b>（事 物 本 质 与 当 前 状 态）<br>
          <b style="color: var(--purple-3);">互卦 ${m.huGua}</b>（事 物 发 展 过 程 与 内 在 因 果）<br>
          <b style="color: #4ade80;">变卦 ${m.bianGua}</b>（事 物 最 终 结 果 与 走 向）<br>
          <b style="color: var(--ink-2);">错卦 ${m.cuoGua}</b>（问 题 的 另 一 面 / 反 面 / 失 败 情 景）<br>
          <b style="color: #fbbf24;">综卦 ${m.zongGua}</b>（换 位 思 考 · 综 合 视 角）
        </p>
        <p style="font-size: 11px; color: var(--ink-3); margin-top: 10px;">※ 卦 名 按 卦 画（0–63 二 进 制 卦 爻 序）取，与 上 卦 / 下 卦 及 体 用 五 行 同 源；时 刻 起 卦 以 公 历 年 月 日 时 计 数。</p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">体 用 详 断 · <b style="color: var(--gold-2);">${jiXiongLevel}</b></div>
        <p style="line-height: 1.9; font-size: 14px; color: var(--gold-2); letter-spacing: 0.1em; margin-bottom: 8px;">${tiYongJie}</p>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${jiXiong}</p>
        <p style="line-height: 1.8; font-size: 12px; color: var(--ink-2); margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--line);">
          📅 应 期：<b style="color: var(--gold-2);">${yingQi}</b><br>
          🧭 方 位：<b style="color: var(--gold-2);">${fangwei}</b> 方（事 件 发 生 或 寻 找 之 所 向）<br>
          🎁 应 验 物：<b style="color: var(--gold-2);">${leiXiang}</b>
        </p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">本 卦 断 语 · ${m.benGua}</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${benJudge}</p>
      </div>
      <div style="text-align:center; margin-top: 16px;">
        <button class="pdf-btn" id="meihuaAgain">再 起 一 卦</button>
      </div>`;
  }
  function doMeihuaNow() {
    const now = new Date();
    const m = meihuaGua(now.getFullYear(), now.getMonth()+1, now.getDate(), now.getHours());
    document.getElementById('meihuaResult').innerHTML = meihuaFull(m);
    const again = document.getElementById('meihuaAgain');
    if (again) again.addEventListener('click', doMeihuaNow);
  }
  const meihuaNowBtn = document.getElementById('meihuaNow');
  if (meihuaNowBtn) meihuaNowBtn.addEventListener('click', doMeihuaNow);
  const meihuaByNumBtn = document.getElementById('meihuaByNum');
  if (meihuaByNumBtn) meihuaByNumBtn.addEventListener('click', () => {
    const v = (document.getElementById('meihuaInput').value || '').trim();
    if (!/^\d{3}$/.test(v)) {
      alert('请 输 入 3 位 数 字'); return;
    }
    const a = parseInt(v[0]), b = parseInt(v[1]), c = parseInt(v[2]);
    const m = meihuaGua(a, b, c, 0);
    document.getElementById('meihuaResult').innerHTML = meihuaFull(m);
    const again = document.getElementById('meihuaAgain');
    if (again) again.addEventListener('click', () => meihuaByNumBtn.click());
  });

  /* ----- 20. 小六壬 ----- */
  const x6renSubmit = document.getElementById('x6renSubmit');
  if (x6renSubmit) x6renSubmit.addEventListener('click', () => {
    const fd = new FormData(document.getElementById('x6renForm'));
    const event = fd.get('event');
    // 6 宫起课
    const liuShen = ['大安','留连','速喜','赤口','小吉','空亡'];
    // 六宫掌诀在 window.X6REN_INFO.palaces（每宫两条释义），宫位转运断语在 window.X6REN_ZHUANSHI
    const palaces = (window.X6REN_INFO && window.X6REN_INFO.palaces) || null;
    const zhuan = window.X6REN_ZHUANSHI || null;
    if (!palaces) {
      document.getElementById('x6renResult').innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
      return;
    }
    const startIdx = (new Date().getMonth() + new Date().getDate()) % 6;
    const eventGuides = {
      '感情': '感情 婚 姻 · 看 速 喜 / 小 吉 为 顺 缘 · 大 安 为 稳 定 · 空 亡 防 失',
      '事业': '事 业 谋 职 · 大 安 稳 · 速 喜 进 · 留 连 缓 · 赤 口 争 · 小 吉 利 · 空 亡 慎',
      '财运': '财 运 求 财 · 大 安 守 · 速 喜 进 · 小 吉 偏 · 赤 口 损 · 空 亡 散',
      '健康': '健 康 疾 病 · 大 安 复 · 小 吉 顺 · 留 连 拖 · 赤 口 急',
      '失物': '失 物 寻 物 · 速 喜 在 近 · 小 吉 可 寻 · 空 亡 难 寻'
    };
    const EVENT_KEY = { '感情': 'love', '事业': 'career', '财运': 'wealth', '健康': 'health', '失物': 'good_for' };
    const items = liuShen.map((g, i) => {
      const idx = (startIdx + i) % 6;
      const gong = liuShen[idx];
      const pal = palaces[gong] || [];
      const brief = (pal[0] || '').substring(0, 20);
      return `<div class="bazi-dayun" style="${i === 0 ? 'border-color: var(--gold-1); background: linear-gradient(135deg, rgba(212,175,55,0.15), rgba(139,92,246,0.05));' : ''}">
        <div class="bazi-dayun-gz">${gong}</div>
        <div class="bazi-dayun-age">${i === 0 ? '起 宫' : '第 ' + (i+1) + ' 宫'}</div>
        <div style="font-size: 10px; color: var(--ink-3); margin-top: 4px; line-height: 1.5;">${brief}</div>
      </div>`;
    }).join('');
    const startGong = liuShen[startIdx];
    const pal = palaces[startGong] || [];
    const startDesc = pal.length ? pal.join(' ') : '起 宫 之 象 · 请 结 合 所 占 之 事 断 语';
    const zs = zhuan ? (zhuan[startGong] || null) : null;
    const judgeByEvent = (zs && EVENT_KEY[event] && zs[EVENT_KEY[event]]) || '';
    const levelText = (zs && zs.level) ? `${zs.level}` : '';
    const goodFor = (zs && zs.good_for && zs.good_for.length) ? zs.good_for.join('、') : '';
    document.getElementById('x6renResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">起宫<b>${startGong}</b></div>
        <div class="bazi-meta-item">占事<b>${event}</b></div>
        ${levelText ? `<div class="bazi-meta-item">宫位<b>${levelText}</b></div>` : ''}
      </div>
      <div class="bazi-block"><div class="bazi-block-title">六 宫 顺 序</div><div class="bazi-dayun-grid">${items}</div></div>
      <div class="bazi-block">
        <div class="bazi-block-title">${startGong} 释 义</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${startDesc}</p>
        ${goodFor ? `<p style="font-size: 12px; color: var(--gold-2); margin-top: 8px;">宜：${goodFor}</p>` : ''}
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">事 项 断 语 · ${event}</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--gold-2);">${eventGuides[event] || ''}</p>
        ${judgeByEvent ? `<p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); margin-top: 8px;">${judgeByEvent}</p>` : ''}
      </div>
    `;
  });

  /* ----- 21. 大六壬（简化四课三传） ----- */
  const d6renStart = document.getElementById('d6renStart');
  if (d6renStart) d6renStart.addEventListener('click', () => {
    const now = new Date();
    const year = now.getFullYear(), month = now.getMonth()+1, day = now.getDate(), hour = now.getHours();
    // 简化：用当前时辰为 天地盘
    const b = window.TJMystic.bazi.buildBazi(year, month, day, hour, 1);
    const shiGan = b.四柱.时柱[0], shiZhi = b.四柱.时柱[1];
    const riGan = b.四柱.日柱[0];
    // 12 天将
    const tianJiang = ['贵人','腾蛇','朱雀','六合','勾陈','青龙','天空','白虎','太常','玄武','太阴','天后'];
    const jiangDesc = {
      '贵人': '贵 人 扶 持 · 主 顺 利', '腾蛇': '虚 惊 怪 异 · 主 惊 恐', '朱雀': '口 舌 是 非 · 主 争 吵',
      '六合': '和 合 顺 畅 · 主 合 作', '勾陈': '迟 滞 留 难 · 主 拖 延', '青龙': '喜 庆 财 喜 · 主 吉 庆',
      '天空': '虚 诈 不 实 · 主 落 空', '白虎': '凶 猛 伤 害 · 主 危 险', '太常': '平 常 平 稳 · 主 守 常',
      '玄武': '盗 窃 暗 昧 · 主 隐 私', '太阴': '阴 柔 隐 蔽 · 主 暗 中', '天后': '阴 柔 后 助 · 主 扶 持'
    };
    // 用贵人起法（以日干查）
    const guiRen = {'甲':['丑','未'],'戊':['丑','未'],'庚':['丑','未'],'乙':['子','申'],'己':['子','申'],'丙':['亥','酉'],'丁':['亥','酉'],'壬':['巳','卯'],'癸':['巳','卯'],'辛':['午','寅']}[riGan];
    const guiStart = guiRen[0] || '丑';
    // 简化版四课
    const ke1 = `${riGan}${shiZhi}`;
    const ke2 = `${shiGan}${shiZhi}`;
    const ke3 = `${riGan}${guiStart}`;
    const ke4 = `${shiGan}${guiStart}`;
    // 三传（简化：初传=时干上神,中传=初传干上神,末传=中传干上神）
    const jiangIdx = tianJiang.indexOf('贵人');
    const items = tianJiang.map((j, i) => {
      const d = jiangDesc[j] || '';
      const isStart = i === 0;
      return `<div style="padding: 12px; border: 1px solid var(--line); border-radius: 8px; ${isStart ? 'background: linear-gradient(135deg, rgba(212,175,55,0.12), rgba(139,92,246,0.05)); border-color: var(--gold-1);' : ''}">
        <div style="font-size: 14px; color: var(--gold-2); margin-bottom: 4px; letter-spacing: 0.2em;">${j}</div>
        <div style="font-size: 11px; color: var(--ink-2); line-height: 1.5;">${d}</div>
      </div>`;
    }).join('');
    document.getElementById('d6renResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">时<b>${b.四柱.时柱}</b></div>
        <div class="bazi-meta-item">日<b>${b.四柱.日柱}</b></div>
        <div class="bazi-meta-item">贵人<b>${guiStart}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">四 课</div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; font-size: 14px;">
          <div style="padding: 14px; border: 1px solid var(--line); border-radius: 8px; text-align: center;"><div style="color: var(--gold-2);">第 一 课</div><div>${ke1}</div></div>
          <div style="padding: 14px; border: 1px solid var(--line); border-radius: 8px; text-align: center;"><div style="color: var(--gold-2);">第 二 课</div><div>${ke2}</div></div>
          <div style="padding: 14px; border: 1px solid var(--line); border-radius: 8px; text-align: center;"><div style="color: var(--gold-2);">第 三 课</div><div>${ke3}</div></div>
          <div style="padding: 14px; border: 1px solid var(--line); border-radius: 8px; text-align: center;"><div style="color: var(--gold-2);">第 四 课</div><div>${ke4}</div></div>
        </div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">十 二 天 将</div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">${items}</div>
      </div>
    `;
  });

  /* ----- 22. 太乙（简化九宫） ----- */
  const taiyiStart = document.getElementById('taiyiStart');
  if (taiyiStart) taiyiStart.addEventListener('click', () => {
    // 太乙九宫
    const nineStar = ['一白贪狼','二黑巨门','三碧禄存','四绿文曲','五黄廉贞','六白武曲','七赤破军','八白辅弼','九紫右弼'];
    const guaNames = ['坎','坤','震','巽','中','乾','兑','艮','离'];
    // 当前时辰飞泊（简化排法：时辰序顺移落宫）
    const now = new Date();
    const h = now.getHours();
    const hourIdx = (h >= 23) ? 0 : Math.floor((h + 1) / 2);   // 时辰序：子=0 … 亥=11
    const hourGua = hourIdx % 9;                                 // 落宫（与页头「时宫」一致）
    const hourLabel = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][hourIdx];
    const items = [];
    for (let i = 0; i < 9; i++) {
      const starIdx = (i + hourGua) % 9;
      const isHourGua = i === hourGua;   // 高亮的就是当前时辰落宫
      items.push(`<div style="padding: 12px; border: 1px solid var(--line); border-radius: 8px; ${isHourGua ? 'background: linear-gradient(135deg, rgba(212,175,55,0.15), rgba(139,92,246,0.05)); border-color: var(--gold-1);' : ''}">
        <div style="font-size: 12px; color: var(--ink-3);">${guaNames[i]} 宫</div>
        <div style="font-size: 14px; color: var(--gold-2); margin: 4px 0;">${nineStar[starIdx]}</div>
        <div style="font-size: 11px; color: var(--ink-2);">${isHourGua ? '· 当 前 时 辰 落 宫' : ''}</div>
      </div>`);
    }
    document.getElementById('taiyiResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">当前时辰<b>${h} 时（${hourLabel} 时）</b></div>
        <div class="bazi-meta-item">时宫<b>${guaNames[hourGua]}</b></div>
        <div class="bazi-meta-item">主星<b>${nineStar[hourGua]}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">太 乙 九 宫 飞 泊</div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">${items.join('')}</div>
        <p style="margin-top: 14px; font-size: 11px; color: var(--ink-2); line-height: 1.8;">
          ※ 简 化 排 法：以 时 辰 序 顺 移 九 宫 得 落 宫 与 主 星；未 起 局 数、未 布 天 神 值 符，仅 作 九 宫 顺 移 示 意。
        </p>
      </div>
    `;
  });

  /* ----- 23. 金口诀 ----- */
  const jinkouStart = document.getElementById('jinkouStart');
  if (jinkouStart) jinkouStart.addEventListener('click', () => {
    const now = new Date();
    const b = window.TJMystic.bazi.buildBazi(now.getFullYear(), now.getMonth()+1, now.getDate(), now.getHours(), 1);
    const shiGan = b.四柱.时柱[0], shiZhi = b.四柱.时柱[1];
    const riGan = b.四柱.日柱[0], riZhi = b.四柱.日柱[1];
    // 金口诀四象：地分·月将·贵神·人元
    document.getElementById('jinkouResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">时柱<b>${b.四柱.时柱}</b></div>
        <div class="bazi-meta-item">日柱<b>${b.四柱.日柱}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">四 象 立 课</div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; font-size: 14px;">
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 8px; text-align: center; background: rgba(212,175,55,0.05);">
            <div style="font-size: 11px; color: var(--ink-3); letter-spacing: 0.3em; margin-bottom: 6px;">地 分</div>
            <div style="font-size: 22px; color: var(--gold-2);">${shiZhi}</div>
            <div style="font-size: 11px; color: var(--ink-2); margin-top: 4px;">所 立 之 地</div>
          </div>
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 8px; text-align: center; background: rgba(139,92,246,0.05);">
            <div style="font-size: 11px; color: var(--ink-3); letter-spacing: 0.3em; margin-bottom: 6px;">月 将</div>
            <div style="font-size: 22px; color: var(--purple-3);">${riZhi}</div>
            <div style="font-size: 11px; color: var(--ink-2); margin-top: 4px;">太 月 所 临</div>
          </div>
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 8px; text-align: center; background: rgba(74,222,128,0.05);">
            <div style="font-size: 11px; color: var(--ink-3); letter-spacing: 0.3em; margin-bottom: 6px;">贵 神</div>
            <div style="font-size: 22px; color: #4ade80;">${riGan}</div>
            <div style="font-size: 11px; color: var(--ink-2); margin-top: 4px;">贵 人 临 身</div>
          </div>
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 8px; text-align: center; background: rgba(251,191,36,0.05);">
            <div style="font-size: 11px; color: var(--ink-3); letter-spacing: 0.3em; margin-bottom: 6px;">人 元</div>
            <div style="font-size: 22px; color: #fbbf24;">${shiGan}</div>
            <div style="font-size: 11px; color: var(--ink-2); margin-top: 4px;">所 求 之 人</div>
          </div>
        </div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">金 口 诀 简 断</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">
          ${riGan}（日干）为 体，${shiGan}（时干）为 用，体 用 相 较 决 吉 凶。
          体 生 用 / 用 生 体 / 体 克 用 / 用 克 体，循 此 生 克 断 课。
        </p>
      </div>
    `;
  });

  /* ----- 24. 每日黄历 ----- */
  function renderAlmanac() {
    const now = new Date();
    const b = window.TJMystic.bazi.buildBazi(now.getFullYear(), now.getMonth()+1, now.getDate(), now.getHours(), 1);
    const l = window.TJMystic.lunar.solarToLunar(now.getFullYear(), now.getMonth()+1, now.getDate());
    // 今天必在表内；表范围若变动则必须明说，不能静默出错
    if (!l) {
      document.getElementById('almanacResult').innerHTML =
        `<div class="pan-empty">今 日 已 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}）。</div>`;
      return;
    }
    // 冲煞
    const chongMap = {'子':'午','丑':'未','寅':'申','卯':'酉','辰':'戌','巳':'亥','午':'子','未':'丑','申':'寅','酉':'卯','戌':'辰','亥':'巳'};
    const shenMap = {'子':'鼠','丑':'牛','寅':'虎','卯':'兔','辰':'龙','巳':'蛇','午':'马','未':'羊','申':'猴','酉':'鸡','戌':'狗','亥':'猪'};
    const todayZhi = b.四柱.日柱[1];
    const todayGan = b.四柱.日柱[0];
    const chongZhi = chongMap[todayZhi];
    const chongShen = shenMap[chongZhi];
    // 彭祖百忌：传统干支歌诀（依日干支取，非占位）
    const PENGZU_GAN = {
      '甲':'甲 不 开 仓 · 财 物 耗 散','乙':'乙 不 栽 植 · 千 株 不 长','丙':'丙 不 修 灶 · 见 灾 不 利',
      '丁':'丁 不 剃 头 · 头 生 疮','戊':'戊 不 受 田 · 田 主 不 利','己':'己 不 破 券 · 二 比 并 亡',
      '庚':'庚 不 经 络 · 织 机 虚 张','辛':'辛 不 合 酱 · 主 人 不 尝','壬':'壬 不 汲 水 · 更 提 入 灶',
      '癸':'癸 不 词 讼 · 自 解 是 非'
    };
    const PENGZU_ZHI = {
      '子':'子 不 问 卜 · 自 惹 祸 殃','丑':'丑 不 冠 带 · 主 不 还 乡','寅':'寅 不 祭 祀 · 神 鬼 不 尝',
      '卯':'卯 不 穿 井 · 水 泉 不 香','辰':'辰 不 哭 泣 · 必 主 重 丧','巳':'巳 不 远 行 · 财 物 伏 藏',
      '午':'午 不 苫 盖 · 屋 主 更 张','未':'未 不 服 药 · 毒 气 入 肠','申':'申 不 安 床 · 鬼 祟 入 房',
      '酉':'酉 不 会 客 · 醉 坐 颠 狂','戌':'戌 不 吃 犬 · 作 怪 上 床','亥':'亥 不 嫁 娶 · 不 利 新 郎'
    };
    // 煞方：日支三合局所冲之煞位（申子辰煞巳、巳酉丑煞亥、寅午戌煞申、亥卯未煞寅）
    const SHA_FANG = {
      '申':'西 南（申 位 · 寅 午 戌 局）','子':'东 南（巳 位 · 申 子 辰 局）','辰':'东 南（巳 位 · 申 子 辰 局）',
      '巳':'西 北（亥 位 · 巳 酉 丑 局）','酉':'西 北（亥 位 · 巳 酉 丑 局）','丑':'西 北（亥 位 · 巳 酉 丑 局）',
      '寅':'东 北（寅 位 · 亥 卯 未 局）','午':'西 南（申 位 · 寅 午 戌 局）','戌':'西 南（申 位 · 寅 午 戌 局）',
      '卯':'东 北（寅 位 · 亥 卯 未 局）','未':'东 北（寅 位 · 亥 卯 未 局）','亥':'东 北（寅 位 · 亥 卯 未 局）'
    };
    const shaFang = SHA_FANG[todayZhi] || '—';
    const pengzuGan = PENGZU_GAN[todayGan] || '—';
    const pengzuZhi = PENGZU_ZHI[todayZhi] || '—';
    document.getElementById('almanacResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">公历<b>${now.getFullYear()}年${now.getMonth()+1}月${now.getDate()}日</b></div>
        <div class="bazi-meta-item">农历<b>${l.year}年${l.month}月${l.day}日（${l.zodiac}年）</b></div>
        <div class="bazi-meta-item">日干支<b>${b.四柱.日柱}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">冲 煞 · 彭 祖 百 忌</div>
        <p style="line-height: 1.9; font-size: 14px; color: var(--ink-1); letter-spacing: 0.1em;">
          冲 <b style="color: var(--gold-2);">${chongZhi}</b>（${chongShen}）· 煞 <b style="color: #f87171;">${shaFang}</b>
        </p>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); margin-top: 10px;">
          彭 祖 百 忌 · <b style="color: var(--gold-2);">${pengzuGan}</b> · <b style="color: var(--gold-2);">${pengzuZhi}</b>
        </p>
        <p style="font-size: 11px; color: var(--ink-3); margin-top: 10px;">※ 煞 方 按 日 支 三 合 局 煞 位 推 算；彭 祖 百 忌 依 传 统 干 支 歌 诀 取。</p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">日 柱 简 评</div>
        <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">
          今 日 日 主 <b style="color: var(--gold-2);">${b.日主}</b>（${b.日主五行}），${b.日主力量}，宜 ${b.用神} 方 事。
        </p>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">宜 忌 · 数 据 说 明</div>
        <p style="line-height: 1.9; font-size: 12px; color: var(--ink-2);">
          本 站 未 收 录 择 日 神 煞 与 建 除 十 二 神 库，宜 忌 一 时 无 法 按 古 法 逐 项 推 算，故 此 处 只 列 冲 煞 与 彭 祖 百 忌，不 作 虚 断。
        </p>
      </div>
    `;
  }
  renderAlmanac();
  // 每小时更新
  setInterval(renderAlmanac, 60 * 60 * 1000);

  /* ----- 25. 万年历 ----- */
  const calSubmit = document.getElementById('calSubmit');
  if (calSubmit) calSubmit.addEventListener('click', () => {
    const y = parseInt(document.getElementById('calYear').value, 10);
    const m = parseInt(document.getElementById('calMonth').value, 10);
    if (!y || !m) return;
    const daysInMonth = new Date(y, m, 0).getDate();
    const rows = [];
    for (let d = 1; d <= daysInMonth; d++) {
      try {
        const b = window.TJMystic.bazi.buildBazi(y, m, d, 12, 1);
        const l = window.TJMystic.lunar.solarToLunar(y, m, d);
        // 超出站内农历表覆盖范围时引擎返回 null：明说「超出范围」，不留空白格
        let lunarCell;
        if (!l) {
          lunarCell = '超出范围';
        } else {
          lunarCell = `${l.month}月${l.day}日`;
        }
        const isWeekend = [0,6].includes(new Date(y, m-1, d).getDay());
        rows.push(`<tr style="${isWeekend ? 'background: rgba(139,92,246,0.06);' : ''}">
          <td style="padding:6px; border:1px solid #d4af37;">${d}</td>
          <td style="padding:6px; border:1px solid #d4af37;">${b.四柱.日柱}</td>
          <td style="padding:6px; border:1px solid #d4af37;">${lunarCell}</td>
        </tr>`);
      } catch (e) {}
    }
    document.getElementById('calResult').innerHTML = `
      <h3 style="color: #5b4520; letter-spacing: 0.2em; margin-bottom: 12px;">${y} 年 ${m} 月 · 整 月 干 支</h3>
      <table style="width:100%; border-collapse: collapse; font-size: 13px;">
        <tr style="background: rgba(212,175,55,0.1);">
          <th style="padding:8px; border:1px solid #d4af37; color: #5b4520;">日</th>
          <th style="padding:8px; border:1px solid #d4af37; color: #5b4520;">日 干 支</th>
          <th style="padding:8px; border:1px solid #d4af37; color: #5b4520;">农 历</th>
        </tr>
        ${rows.join('')}
      </table>
    `;
  });

  /* ----- 26. 数字吉凶 ----- */
  const numSubmit = document.getElementById('numSubmit');
  if (numSubmit) {
    // window.WUGE 只有 {calc, strokeCount}，没有按数字索引的数理表；
    // 号码分组吉凶的真数据在 window.SJ.analyze（两位一组取延年/天医/生气/六煞/五鬼/祸害/绝命）
    let numIsMan = true;
    const renderNumLuck = () => {
      const box = document.getElementById('numResult');
      if (!box) return;
      const v = (document.getElementById('numInput').value || '').trim();
      if (!/^\d+$/.test(v)) {
        box.innerHTML = '<div class="pan-empty">请 输 入 数 字</div>';
        return;
      }
      if (!window.SJ || typeof window.SJ.analyze !== 'function') {
        box.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
        return;
      }
      const digits = v.split('').map(Number);
      const sum = digits.reduce((a, b) => a + b, 0);
      const wuxing = {'1':'金','2':'土','3':'火','4':'木','5':'土','6':'金','7':'火','8':'木','9':'火','0':'水'};
      let r = null;
      try { r = window.SJ.analyze(v, numIsMan); } catch (e) { r = null; }
      if (!r) {
        box.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
        return;
      }
      const stars = digits.map(d => {
        const wx = wuxing[d] || '—';
        return `<div style="padding: 12px 8px; border: 1px solid var(--line); border-radius: 8px; text-align: center; min-width: 60px;">
          <div style="font-size: 24px; color: var(--gold-2); font-weight: bold;">${d}</div>
          <div style="font-size: 10px; color: var(--ink-3); margin-top: 4px;">${wx}</div>
        </div>`;
      }).join('');
      const JI_STARS = ['延年','天医','生气'];
      const XIONG_STARS = ['六煞','五鬼','祸害','绝命'];
      const groupHtml = (r.groups || []).map((g, i) => {
        const st = (r.groupStars || [])[i] || '';
        const jx = JI_STARS.indexOf(st) >= 0 ? '吉' : (XIONG_STARS.indexOf(st) >= 0 ? '凶' : '');
        const color = jx === '吉' ? 'var(--gold-2)' : (jx === '凶' ? '#ff7070' : 'var(--ink-3)');
        return `<div style="padding: 10px 8px; border: 1px solid var(--line); border-radius: 8px; text-align: center; min-width: 64px;">
          <div style="font-size: 16px; color: var(--ink-0); letter-spacing: 0.1em;">${g}</div>
          <div style="font-size: 11px; color: var(--gold-2); margin-top: 4px;">${st || '—'}</div>
          <div style="font-size: 10px; color: ${color}; margin-top: 2px;">${jx}</div>
        </div>`;
      }).join('');
      const jiangHtml = (r.results || []).map((arr, i) => {
        const star = (r.resultsStars || [])[i] || '';
        const jx = (r.resultsJX || [])[i] || '';
        const type = (r.resultsType || [])[i] || '';
        const color = jx === '吉' ? 'var(--gold-2)' : (jx === '凶' ? '#ff7070' : 'var(--ink-1)');
        return `<div class="bazi-block">
          <div class="bazi-block-title">${star} · ${type} · <span style="color: ${color};">${jx}</span></div>
          <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">
            ${(arr || []).map(line => `<div style="margin-bottom: 4px;">· ${line}</div>`).join('')}
          </p>
        </div>`;
      }).join('');
      const countHtml = Object.keys(r.count || {}).map(k => `${k} × ${r.count[k]}`).join('　·　');
      const tailHtml = ((r.tail || []).concat(r.midTianyi || [], r.midYannian || []))
        .map(t => `<div style="margin-bottom: 4px;">· ${t}</div>`).join('');
      box.innerHTML = `
        <div class="bazi-meta">
          <div class="bazi-meta-item">数字串<b>${v}</b></div>
          <div class="bazi-meta-item">数位和<b>${sum}</b></div>
          <div class="bazi-meta-item">总五行<b>${wuxing[String(sum % 10)] || '—'}</b></div>
          <div class="bazi-meta-item">起数法<b>${numIsMan ? '男（5 作 2）' : '女（5 作 8）'}</b></div>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">逐 位 五 行</div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">${stars}</div>
        </div>
        <div class="bazi-block">
          <div class="bazi-block-title">两 位 一 组 · 取 星</div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">${groupHtml || '<div class="pan-empty">无 可 用 分 组</div>'}</div>
          ${countHtml ? `<p style="font-size: 12px; color: var(--ink-2); margin-top: 12px;">星 数 统 计：${countHtml}</p>` : ''}
        </div>
        ${jiangHtml || '<div class="bazi-block"><div class="bazi-block-title">断 语</div><div class="pan-empty">此 数 无 标 准 解 释 · 建 议 参 考 81 数 理 总 表</div></div>'}
        ${tailHtml ? `<div class="bazi-block">
          <div class="bazi-block-title">补 零 与 伏 位 提 示</div>
          <p style="line-height: 1.9; font-size: 12px; color: var(--ink-2);">${tailHtml}</p>
        </div>` : ''}
        <div style="text-align:center; margin-top: 6px;">
          <button class="pf-submit pf-submit-sm" data-numgender="1" style="width:auto; padding: 8px 20px;">按 男 数 起 数</button>
          <button class="pf-submit pf-submit-sm" data-numgender="0" style="width:auto; padding: 8px 20px;">按 女 数 起 数</button>
        </div>
        <p style="margin-top: 12px; font-size: 11px; color: var(--ink-3); line-height: 1.7;">
          ※ 号 码 分 组 取 星 沿 用 八 星 数 字 磁 场 旧 法（男 取 5 作 2、女 取 5 作 8），属 文 化 参 考 范 畴，非 实 测 结 果。
        </p>
      `;
      box.querySelectorAll('[data-numgender]').forEach(btn => {
        btn.addEventListener('click', () => {
          numIsMan = btn.dataset.numgender === '1';
          renderNumLuck();
        });
      });
    };
    numSubmit.addEventListener('click', renderNumLuck);
  }

  /* ----- 27. 十二生肖速查 ----- */
  const shengxiaoGrid = document.getElementById('shengxiaoGrid');
  if (shengxiaoGrid && window.SHENGXIAO) {
    const zhiList = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    const items = zhiList.map(zhi => {
      const sheng = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪'][['', '子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'].indexOf(zhi)];
      const d = window.SHENGXIAO[sheng];
      if (!d) return '';
      return `<div class="zodiac shengxiao-item" data-sheng="${sheng}">
        <span class="z-glyph">${sheng}</span>
        <b>${sheng}（${d.en}）</b>
        <small>${d.wuxing} · ${d.color}</small>
        <div class="shengxiao-detail" style="display:none;">${d.xingge}</div>
        <div class="shengxiao-tags" style="display:none;">
          <span>六合：${d.liuhe}</span>
          <span>三合：${d.sanhe}</span>
          <span>相冲：${d.chong}</span>
        </div>
      </div>`;
    }).join('');
    shengxiaoGrid.innerHTML = items + `<div id="shengxiaoDetail" style="grid-column: 1/-1; margin-top: 20px; padding: 24px; background: var(--glass); border: 1px solid var(--gold-1); border-radius: 14px; display: none;"></div>`;
    shengxiaoGrid.querySelectorAll('.shengxiao-item').forEach(item => {
      item.addEventListener('click', () => {
        const sheng = item.dataset.sheng;
        const d = window.SHENGXIAO[sheng];
        const detail = document.getElementById('shengxiaoDetail');
        detail.innerHTML = `<div style="text-align:center; margin-bottom: 16px;">
          <span style="font-size: 36px; color: var(--gold-2); letter-spacing: 0.3em;">${sheng}（${d.en}）</span>
        </div>
        <p style="line-height: 1.9; font-size: 14px; color: var(--ink-1); margin-bottom: 12px;">${d.xingge}</p>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-top: 16px;">
          <div style="padding: 12px; background: rgba(74,222,128,0.08); border-radius: 8px; text-align: center;"><div style="color: #4ade80; font-size: 12px; letter-spacing: 0.3em;">六 合</div><div style="color: var(--ink-0); margin-top: 4px;">${d.liuhe}</div></div>
          <div style="padding: 12px; background: rgba(139,92,246,0.08); border-radius: 8px; text-align: center;"><div style="color: var(--purple-3); font-size: 12px; letter-spacing: 0.3em;">三 合</div><div style="color: var(--ink-0); margin-top: 4px;">${d.sanhe}</div></div>
          <div style="padding: 12px; background: rgba(248,113,113,0.08); border-radius: 8px; text-align: center;"><div style="color: #f87171; font-size: 12px; letter-spacing: 0.3em;">相 冲</div><div style="color: var(--ink-0); margin-top: 4px;">${d.chong}</div></div>
        </div>
        <p style="margin-top: 16px; font-size: 12px; color: var(--ink-3);">本 命 年：${d.anime} · 五 行：${d.wuxing} · 开 运 色：${d.color} · 方 位：${d.direction}</p>
        `;
        detail.style.display = 'block';
      });
    });
  }

  /* ----- 28. 五格姓名学（康熙笔画版）----- */
  const wugeSubmit = document.getElementById('wugeSubmit');
  if (wugeSubmit) wugeSubmit.addEventListener('click', () => {
    const last = (document.getElementById('wugeLast').value || '').trim();
    const first = (document.getElementById('wugeFirst').value || '').trim();
    if (!last || !first) {
      document.getElementById('wugeResult').innerHTML = '<div class="pan-empty">请 输 入 姓 与 名</div>';
      return;
    }
    // 用康熙笔画（自动处理简繁）
    const getS = window.getStroke || ((c) => 1);
    const lastChars = Array.from(last);
    const firstChars = Array.from(first);
    const lStrokesArr = lastChars.map(getS);
    const fStrokesArr = firstChars.map(getS);
    const lStrokes = lStrokesArr.reduce((a, b) => a + b, 0);
    const fStrokes = fStrokesArr.reduce((a, b) => a + b, 0);
    // 五格：考虑单姓/复姓、单名/复名
    const isCompoundSurname = lastChars.length >= 2;
    const isSingleGiven = firstChars.length === 1;
    // 天格 = 姓总画+1（单姓）/姓总画（复姓）
    const tianGe = isCompoundSurname ? lStrokes : lStrokes + 1;
    // 人格 = 姓末+名首
    const renGe = (lStrokesArr[lStrokesArr.length - 1] || 0) + (fStrokesArr[0] || 0);
    // 地格 = 名总画+1（单名）/名总画（复名）
    const diGe = isSingleGiven ? fStrokes + 1 : fStrokes;
    // 外格 = 天+地-人
    const waiGe = tianGe + diGe - renGe;
    // 总格 = 姓+名总画
    const zongGe = lStrokes + fStrokes;
    // 各字笔画详情
    const lDetail = lastChars.map((c, i) => `${c}<sub>${lStrokesArr[i]}</sub>`).join('');
    const fDetail = firstChars.map((c, i) => `${c}<sub>${fStrokesArr[i]}</sub>`).join('');
    const geArr = [
      { name: '天 格', val: tianGe, desc: '先 天 禀 赋 · 祖 业 · 与 双 亲 缘 分' },
      { name: '人 格', val: renGe, desc: '个 性 中 心 · 主 运 · 33 岁 后 个 性 走 向' },
      { name: '地 格', val: diGe, desc: '基 础 运 · 33 岁 前 · 前 半 生 基 础' },
      { name: '外 格', val: waiGe < 1 ? 2 : waiGe, desc: '外 部 环 境 · 交 际 · 社 会 关 系' },
      { name: '总 格', val: zongGe, desc: '后 天 总 运 · 33 岁 后 · 晚 年 走 向' }
    ];
    // 81 数理（用 GRID/UNLUCKY 表判断吉凶）
    const GRID = {1:'大吉',3:'大吉',5:'大吉',6:'大吉',7:'吉',8:'吉',11:'大吉',13:'大吉',15:'大吉',16:'大吉',17:'吉',18:'吉',21:'大吉',23:'大吉',24:'大吉',25:'吉',29:'吉',31:'大吉',32:'大吉',33:'大吉',35:'吉',37:'吉',39:'吉',41:'大吉',45:'大吉'};
    const UNLUCKY = new Set([2,4,9,10,12,14,19,20,22,26,27,28,30,34,36,38,40,42,43,44,46]);
    // 81 数理简要解释（精选常用数）
    const DESCRIPTIONS = {
      1:'万 事 始 终 · 纯 阳 之 数 · 独 立 权 威 · 领 导 之 才',
      2:'阴 阳 不 和 · 失 意 难 通 · 困 难 重 重 · 难 逃 挫 折',
      3:'阳 春 瑞 草 · 进 取 乐 观 · 坚 强 果 断 · 大 吉 之 数',
      4:'凶 变 破 坏 · 万 事 不 顺 · 四 运 不 顺 · 不 宜 用 之',
      5:'阴 阳 和 合 · 温 和 雅 量 · 福 寿 安 宁 · 幸 福 之 数',
      6:'万 宝 朝 元 · 安 稳 兴 隆 · 大 富 大 贵 · 大 吉 之 数',
      7:'独 立 果 断 · 刚 强 之 数 · 志 向 坚 定 · 吉 而 带 凶',
      8:'坚 刚 志 强 · 意 志 坚 定 · 能 克 难 关 · 晚 景 隆 昌',
      9:'穷 尽 末 尽 · 大 不 祥 之 数 · 不 宜 用 之 · 谨 慎 避 之',
      10:'万 物 终 尽 · 终 成 败 局 · 不 宜 用 之 · 凶 象 显 现',
      11:'旱 苗 逢 雨 · 阳 德 滋 养 · 万 事 顺 畅 · 大 吉 之 数',
      12:'掘 井 无 水 · 意 欲 不 成 · 命 运 乖 蹇 · 不 宜 用 之',
      13:'春 阳 盛 达 · 智 略 卓 越 · 大 富 大 贵 · 大 吉 之 数',
      14:'沦 落 天 涯 · 失 意 困 顿 · 多 遭 灾 难 · 不 宜 用 之',
      15:'福 寿 之 数 · 温 和 雅 量 · 长 寿 之 数 · 大 吉 之 数',
      16:'厚 德 载 物 · 化 凶 成 吉 · 领 导 之 才 · 大 吉 之 数',
      17:'刚 强 之 数 · 突 破 万 难 · 权 力 显 赫 · 但 刚 强 过 极',
      18:'铁 镜 重 磨 · 志 存 远 大 · 虽 有 阻 难 · 终 能 成 功',
      19:'多 难 失 意 · 虽 智 略 卓 越 · 但 多 遭 灾 难 · 不 宜 用 之',
      20:'屋 下 藏 屋 · 劳 而 无 成 · 灾 难 重 重 · 不 宜 用 之',
      21:'明 月 照 临 · 权 望 显 达 · 文 昌 之 数 · 大 吉 之 数',
      22:'秋 草 逢 霜 · 虽 抱 鸿 志 · 但 难 达 愿 · 凶 中 带 吉',
      23:'壮 丽 宏 伟 · 旭 日 东 升 · 大 富 大 贵 · 大 吉 之 数',
      24:'掘 藏 得 金 · 门 庭 显 达 · 财 源 广 进 · 大 吉 之 数',
      25:'桃 花 逢 雨 · 温 雅 俊 秀 · 出 外 大 吉 · 智 略 卓 越',
      26:'变 怪 异 端 · 豪 杰 之 义 · 但 难 逃 挫 折 · 凶 多 吉 少',
      27:'多 欲 不 足 · 失 意 困 难 · 不 守 信 义 · 不 宜 用 之',
      28:'阔 水 浮 萍 · 遭 难 不 绝 · 难 逃 败 局 · 不 宜 用 之',
      29:'智 略 卓 越 · 忍 耐 力 强 · 中 年 成 功 · 但 晚 景 不 佳',
      30:'沉 浮 不 定 · 凶 祸 频 繁 · 多 遭 灾 难 · 不 宜 用 之',
      31:'智 勇 兼 备 · 意 志 坚 定 · 大 富 大 贵 · 大 吉 之 数',
      32:'阴 德 滋 养 · 豪 迈 之 数 · 大 富 大 贵 · 大 吉 之 数',
      33:'旭 日 升 天 · 阳 刚 之 数 · 权 威 显 达 · 大 吉 之 数',
      34:'破 财 败 家 · 难 守 财 库 · 不 宜 用 之 · 凶 象 显 现',
      35:'温 和 文 雅 · 端 庄 秀 美 · 中 年 大 吉 · 隆 昌 之 数',
      36:'波 澜 重 叠 · 常 陷 穷 困 · 不 宜 用 之 · 难 逃 挫 折',
      37:'独 立 权 威 · 领 导 之 才 · 但 性 刚 强 · 难 免 孤 立',
      38:'薄 舟 渡 海 · 险 难 重 重 · 难 逃 挫 折 · 不 宜 用 之',
      39:'刚 强 之 数 · 意 志 坚 定 · 但 刚 强 过 极 · 容 易 受 挫',
      40:'退 守 之 数 · 难 守 财 库 · 不 宜 用 之 · 凶 象 显 现',
      41:'有 德 之 数 · 智 略 卓 越 · 大 富 大 贵 · 大 吉 之 数',
      42:'多 欲 不 足 · 失 意 难 达 · 不 守 信 义 · 不 宜 用 之',
      43:'散 财 破 败 · 难 守 财 库 · 不 宜 用 之 · 凶 象 显 现',
      44:'难 望 幸 福 · 多 遭 灾 难 · 不 宜 用 之 · 凶 象 显 现',
      45:'古 树 逢 春 · 旭 日 升 天 · 大 富 大 贵 · 大 吉 之 数',
      46:'阴 阳 不 和 · 多 遭 灾 难 · 不 宜 用 之 · 凶 象 显 现'
    };
    const lookupWuGe = (n) => {
      const v = n < 1 ? 2 : n;
      const jx = GRID[v] || (UNLUCKY.has(v) ? '凶' : '中吉');
      return { jx, jj: DESCRIPTIONS[v] || '查 81 数 理 总 表 详 解' };
    };
    const items = geArr.map(g => {
      const w = lookupWuGe(g.val);
      const ji = (w.jx || '').indexOf('吉') >= 0 ? 'var(--gold-2)' : ((w.jx || '').indexOf('凶') >= 0 ? '#ff7070' : 'var(--ink-1)');
      return `<div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: rgba(7,2,26,0.4);">
        <div style="display:flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <div style="font-size: 14px; color: var(--gold-2); letter-spacing: 0.3em;">${g.name}</div>
          <div style="font-size: 22px; color: ${ji};">${g.val}</div>
        </div>
        <div style="font-size: 12px; color: var(--ink-3); margin-bottom: 6px;">${g.desc}</div>
        <div style="font-size: 13px; color: ${ji}; margin-bottom: 6px; letter-spacing: 0.2em;">${w.jx || ''}</div>
        <div style="font-size: 11px; color: var(--ink-2); line-height: 1.7;">${w.jj || ''}</div>
      </div>`;
    }).join('');
    // 五行分析（按姓+名总笔画数主五行）
    const wuxingTable = {1:'金',2:'土',3:'火',4:'木',5:'土',6:'金',7:'火',8:'木',9:'火',0:'水'};
    const wxLast = wuxingTable[String(tianGe).slice(-1)] || '—';
    const wxRen = wuxingTable[String(renGe).slice(-1)] || '—';
    const wxDi = wuxingTable[String(diGe).slice(-1)] || '—';
    const wxZong = wuxingTable[String(zongGe).slice(-1)] || '—';
    document.getElementById('wugeResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">姓<b>${lDetail}</b></div>
        <div class="bazi-meta-item">名<b>${fDetail}</b></div>
        <div class="bazi-meta-item">姓画<b>${lStrokes}</b></div>
        <div class="bazi-meta-item">名画<b>${fStrokes}</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">五 格 剖 象 · 康 熙 笔 画 精 算</div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">${items}</div>
      </div>
      <div class="bazi-block" style="margin-top: 18px;">
        <div class="bazi-block-title">五 行 分 布</div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; font-size: 12px;">
          <div style="text-align:center; padding: 10px; background: rgba(7,2,26,0.4); border-radius: 6px;"><div style="color: var(--gold-2); font-size: 18px;">${wxLast}</div><div style="color: var(--ink-3); margin-top: 4px;">天 格 主 五 行</div></div>
          <div style="text-align:center; padding: 10px; background: rgba(7,2,26,0.4); border-radius: 6px;"><div style="color: var(--gold-2); font-size: 18px;">${wxRen}</div><div style="color: var(--ink-3); margin-top: 4px;">人 格 主 五 行</div></div>
          <div style="text-align:center; padding: 10px; background: rgba(7,2,26,0.4); border-radius: 6px;"><div style="color: var(--gold-2); font-size: 18px;">${wxDi}</div><div style="color: var(--ink-3); margin-top: 4px;">地 格 主 五 行</div></div>
          <div style="text-align:center; padding: 10px; background: rgba(7,2,26,0.4); border-radius: 6px;"><div style="color: var(--gold-2); font-size: 18px;">${wxZong}</div><div style="color: var(--ink-3); margin-top: 4px;">总 格 主 五 行</div></div>
        </div>
      </div>
      <p style="margin-top: 16px; font-size: 11px; color: var(--ink-3); line-height: 1.7;">
        ※ 笔 画 采 用 《 康 熙 字 典 》 原 字 笔 画 · 简 体 字 自 动 映 射 到 繁 体 后 查 表 · 数 理 吉 凶 采 用 81 数 理 总 表 · 五 行 以 数 字 尾 数 对 应 · 仅 供 文 化 参 考
      </p>
    `;
  });

  /* ----- 29. 吠陀星宿 ----- */
  const vedicDate = document.getElementById('vedicDate');
  if (vedicDate) {
    const today = new Date();
    vedicDate.value = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  }
  const vedicSubmit = document.getElementById('vedicSubmit');
  if (vedicSubmit) vedicSubmit.addEventListener('click', () => {
    const v = (document.getElementById('vedicDate').value || '').trim();
    const box = document.getElementById('vedicResult');
    if (!box) return;
    if (!v) {
      box.innerHTML = '<div class="pan-empty">请 先 选 择 出 生 日 期</div>';
      return;
    }
    // window.VEDIC 是模块对象（calc / nakshatras / tithis），
    // 星宿要用 calc() 取，不能拿 Object.keys 当星宿名
    if (!window.VEDIC || typeof window.VEDIC.calc !== 'function') {
      box.innerHTML = '<div class="pan-empty">星 宿 数 据 未 加 载</div>';
      return;
    }
    const r = window.VEDIC.calc(v);
    if (!r || !r.nak || !r.nak.length) {
      box.innerHTML = '<div class="pan-empty">日 期 无 效，请 重 新 选 择</div>';
      return;
    }
    const nakEn = r.nak[0], nakCn = r.nak[1], nakLord = r.nak[2];
    box.innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">日期<b>${v}</b></div>
        <div class="bazi-meta-item">月宿序<b>第 ${r.nak_idx} / 27 宿</b></div>
        <div class="bazi-meta-item">太阴日序<b>第 ${r.tithi_idx} / 30 日</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">印 度 占 星 · Nakshatra</div>
        <div style="font-size: 26px; color: var(--gold-2); margin-bottom: 10px;">${nakCn}<span style="font-size: 14px; color: var(--ink-2); margin-left: 10px;">${nakEn}</span></div>
        <div style="line-height: 2; font-size: 13px; color: var(--ink-1);">
          · 主 宰 星 曜：${nakLord}<br>
          · 太 阴 日 宿：${r.tithi}<br>
          · 太 阳 星 座：${r.sun}
        </div>
      </div>
      <div style="margin-top: 14px; font-size: 11px; color: var(--ink-2); line-height: 1.8;">
        月宿与太阴日按传统日程日数近似推算（27 日一宿 / 30 日一朔望日），非真实恒星天文实测，仅供文化参考。
      </div>
    `;
  });

  /* ----- 30. 玄空飞星 ----- */
  const xuankongStart = document.getElementById('xuankongStart');
  if (xuankongStart) xuankongStart.addEventListener('click', () => {
    const now = new Date();
    const y = now.getFullYear();
    const month = now.getMonth() + 1;
    const h = now.getHours();
    // 紫白九星
    const zibai = ['一白','二黑','三碧','四绿','五黄','六白','七赤','八白','九紫'];
    // 年紫白：公元 1864（甲子）起一白，每年顺推一位
    const yearNum = ((y - 1864) % 9 + 9) % 9 + 1;
    const yearStar = zibai[yearNum - 1];
    // 月紫白：由年星按九星序列逐月顺推一位
    const monthNum = ((yearNum - 1 + (month - 1)) % 9 + 9) % 9 + 1;
    const monthStar = zibai[monthNum - 1];
    // 九宫
    const luoShu = [
      { num: 1, name: '坎', pos: '中' },
      { num: 8, name: '艮', pos: '东北' },
      { num: 3, name: '震', pos: '东' },
      { num: 4, name: '巽', pos: '东南' },
      { num: 9, name: '离', pos: '南' },
      { num: 2, name: '坤', pos: '西南' },
      { num: 7, name: '兑', pos: '西' },
      { num: 6, name: '乾', pos: '西北' },
      { num: 5, name: '中', pos: '中宫' }
    ];
    const items = luoShu.map(g => {
      const star = zibai[(g.num - 1) % 9];
      return `<div style="padding: 14px; border: 1px solid var(--line); border-radius: 8px; text-align: center; background: rgba(7,2,26,0.4);">
        <div style="font-size: 11px; color: var(--ink-3);">${g.pos}</div>
        <div style="font-size: 16px; color: var(--gold-2); margin: 4px 0;">${g.num} · ${g.name}</div>
        <div style="font-size: 12px; color: var(--ink-1);">${star}</div>
      </div>`;
    }).join('');
    document.getElementById('xuankongResult').innerHTML = `
      <div class="bazi-meta">
        <div class="bazi-meta-item">年紫白<b>${yearStar}</b></div>
        <div class="bazi-meta-item">月紫白<b>${monthStar}</b></div>
        <div class="bazi-meta-item">当前<b>${y}年${month}月</b></div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">玄 空 飞 星 · 九 宫 飞 布</div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px;">${items}</div>
      </div>
      <p style="margin-top: 16px; font-size: 12px; color: var(--ink-2); line-height: 1.8;">
        紫 白 九 星 · 当 前 年 月 飞 布 状 态 · 参 考 玄 空 风 水 理 气 之 用
      </p>
      <p style="margin-top: 8px; font-size: 11px; color: var(--ink-3); line-height: 1.8;">
        ※ 简 化 排 法：年 紫 白 自 1864 年（甲 子）起 一 白 逐 年 顺 推；月 紫 白 由 年 星 按 九 星 序 列 逐 月 顺 推。未 按 上 中 下 元 与 阴 阳 遁 分 别 排 紫 白，勿 与 三 元 玄 空 全 盘 混 用。
      </p>
    `;
  });

  /* ----- 31. 六十四卦详解 ----- */
  // 数据源：assets/data/hexagrams.js → window.HEXA.HEXAGRAMS（64 项数组：name/code/upperTrigram/lowerTrigram/element/nature）
  const HEX_LIST = (window.HEXA && Array.isArray(window.HEXA.HEXAGRAMS)) ? window.HEXA.HEXAGRAMS : null;
  const YAO_POS = ['初爻','二爻','三爻','四爻','五爻','上爻'];
  function hexShortName(name) {
    // 「乾为天」→ 乾；「风天小畜」→ 小畜（去掉前面两个卦名）
    if (!name) return '';
    return name.indexOf('为') > 0 ? name.slice(0, name.indexOf('为')) : name.slice(2);
  }
  {
    const hexSearch = document.getElementById('hexSearch');
    const hexResult = document.getElementById('hexagramsResult');
    if (!hexResult) {
      // 无容器则不渲染
    } else if (!HEX_LIST) {
      hexResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
    } else {
      function renderHexagrams(filter) {
        const f = (filter || '').trim();
        const filtered = f ? HEX_LIST.filter(h =>
          (h.name || '').indexOf(f) >= 0 ||
          (h.upperTrigram || '').indexOf(f) >= 0 ||
          (h.lowerTrigram || '').indexOf(f) >= 0 ||
          (h.element || '').indexOf(f) >= 0 ||
          (h.nature || '').indexOf(f) >= 0 ||
          (h.code || '').indexOf(f) >= 0
        ) : HEX_LIST;
        const items = filtered.map(h => `<div class="hex-card" data-code="${h.code}">
          <div class="hex-name">${h.name}</div>
          <div class="hex-lines">${h.upperTrigram} 上 · ${h.lowerTrigram} 下 · ${h.element} · ${h.nature}</div>
        </div>`).join('');
        hexResult.innerHTML = `
          <div class="hex-grid">${items || '<div class="pan-empty">未 找 到 匹 配 的 卦</div>'}</div>
          <div id="hexDetail" style="margin-top: 20px; display: none;"></div>
        `;
        hexResult.querySelectorAll('.hex-card').forEach(card => {
          card.addEventListener('click', () => {
            const code = card.dataset.code;
            const h = HEX_LIST.find(x => x.code === code);
            if (!h) return;
            const detail = document.getElementById('hexDetail');
            // code 自初爻至上爻，1 = 阳
            const yao = h.code.split('').map((c, i) => ({ pos: YAO_POS[i], yang: c === '1' })).reverse();
            detail.style.display = 'block';
            detail.innerHTML = `<div class="bazi-block">
              <div class="bazi-block-title">${h.name}</div>
              <div class="bazi-meta">
                <div class="bazi-meta-item">上卦<b>${h.upperTrigram}</b></div>
                <div class="bazi-meta-item">下卦<b>${h.lowerTrigram}</b></div>
                <div class="bazi-meta-item">卦画<b>${h.code}</b></div>
                <div class="bazi-meta-item">卦性<b>${h.nature}</b></div>
                <div class="bazi-meta-item">五行<b>${h.element}</b></div>
              </div>
              <div style="margin-top: 12px; font-size: 13px; color: var(--ink-1); line-height: 2;">
                ${yao.map(y => `<div>${y.pos} · ${y.yang ? '阳 ━━━━━━' : '阴 ━ ━ ━'}</div>`).join('')}
              </div>
              <p style="margin-top: 12px; font-size: 11px; color: var(--ink-3); line-height: 1.8;">
                ※ 本 站 收 录 的 六 十 四 卦 数 据 仅 含 卦 名、卦 画、上下 卦、五 行 与 卦 性；卦 辞、象 辞、爻 辞 原 文 及 白 话 译 义 尚 未 收 录，故 此 处 不 作 拼 凑。
              </p>
            </div>`;
            detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        });
      }
      if (hexSearch) hexSearch.addEventListener('input', () => renderHexagrams(hexSearch.value));
      renderHexagrams('');
    }
  }

  /* ----- 32. 64卦现代详解（lite） ----- */
  const hexModernList = document.getElementById('hexModernList');
  const hexModernResult = document.getElementById('hexModernResult');
  if (hexModernList) hexModernList.addEventListener('click', () => {
    if (!hexModernResult) return;
    if (!HEX_LIST) { hexModernResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; return; }
    const names = HEX_LIST;
    // 64 卦现代要义（基础版）
    const modernDesc = {
      '乾': '自 强 不 息 · 天 行 健 · 君 子 以 奋 斗',
      '坤': '厚 德 载 物 · 地 势 坤 · 君 子 以 厚 生',
      '屯': '草 创 艰 难 · 动 而 险 · 守 正 待 时',
      '蒙': '启 蒙 教 化 · 蒙 以 养 正 · 童 蒙 求 我',
      '需': '守 静 待 时 · 云 上 于 天 · 需 而 不 进',
      '讼': '争 辩 是 非 · 上 刚 下 险 · 慎 争 止 讼',
      '师': '军 众 出 征 · 贞 · 丈 人 吉 · 出 师 以 律',
      '比': '亲 辅 互 比 · 比 之 自 内 · 诚 信 为 本',
      '小畜': '以 柔 畜 刚 · 密 云 不 雨 · 小 有所 畜',
      '履': '如 履 薄 冰 · 履 道 坦 坦 · 礼 贤 下 士',
      '泰': '天 地 交 而 万 物 通 · 小 往 大 来 · 吉 亨',
      '否': '天 地 不 交 · 大 往 小 来 · 俭 德 辟 难',
      '同人': '和 同 于 人 · 野 战 · 大 人 与 君 子',
      '大有': '火 丽 乎 天 · 大 车 以 载 · 遏 恶 扬 善',
      '谦': '谦 谦 君 子 · 满 而 益 之 · 谦 德 之 光',
      '豫': '雷 地 奋 豫 · 顺 以 动 · 利 建 侯 行 师',
      '随': '随 时 之 义 · 泽 中 有 雷 · 向 明 而 治',
      '蛊': '振 民 育 德 · 先 甲 三 日 · 后 甲 三 日',
      '临': '泽 上 于 地 · 教 思 无 穷 · 君 子 以 教',
      '观': '观 天之神 道 · 观 其 生 也 · 观 民 观 己',
      '噬嗑': '咬 合 阻 碍 · 雷 电 合 而 章 · 明 罚 敕 法',
      '贲': '文 饰 之 美 · 山 下 有 火 · 君 子 以 明 庶 政',
      '剥': '阴 盛 阳 衰 · 顺 而 止 之 · 不 乱 群 动',
      '复': '一 阳 来 复 · 复 其 见 天 地 之 心',
      '无妄': '真 实 无 妄 · 天 雷 无 妄 · 大 亨 以 正',
      '大畜': '大 畜 厚 积 · 山 上 有 天 · 多 识 前 闻',
      '颐': '颐 养 天 年 · 山 下 有 雷 · 慎 言 节 食',
      '大过': '过 涉 灭 顶 · 独 阴 独 阳 · 栋 挠 之 时',
      '坎': '习 坎 · 重 险 · 行 有 信 · 君 子 以 常 德',
      '离': '明 两 作 · 大 人 以 继 明 照 于 四 方',
      '咸': '山 泽 通 气 · 男 女 感 情 · 君 子 以 虚 受 人',
      '恒': '天 地 之 道 · 恒 久 不 已 · 君 子 以 立 不 易 方',
      '遁': '远 避 退 守 · 天 山 遁 · 君 子 以 远 小 人',
      '大壮': '阳 气 壮 盛 · 雷 在 天 上 · 君 子 以 非 礼 弗 履',
      '晋': '自 昭 明 德 · 火 地 晋 · 康 侯 用 锡 马 蕃 庶',
      '明夷': '韬 光 养 晦 · 地 火 明 夷 · 君 子 以 莅 众 用 晦 而 明',
      '家人': '正 家 而 天 下 定 · 风 火 动 于 上 · 君 子 以 言 有 物',
      '睽': '求 同 存 异 · 上 火 下 泽 · 君 子 以 同 而 异',
      '蹇': '外 难 内 止 · 山 上 有 水 · 反 身 修 德',
      '解': '舒 解 缓 和 · 雷 水 作 · 赦 过 有 罪',
      '损': '损 下 益 上 · 山 泽 损 · 君 子 以 惩 忿 窒 欲',
      '益': '损 上 益 下 · 风 雷 益 · 君 子 以 见 善 则 迁',
      '夬': '决 断 果 决 · 泽 上 于 天 · 君 子 以 施 禄 及 下',
      '姤': '阴 生 阳 遇 · 天 下 有 风 · 君 子 以 施 命 诰 四 方',
      '萃': '聚 合 群 众 · 泽 地 萃 · 君 子 以 除 戎 器 戒 不 虞',
      '升': '柔 顺 而 上 行 · 地 风 升 · 君 子 以 顺 德 积 小 以 高 大',
      '困': '穷 则 思 变 · 泽 无 水 · 君 子 以 致 命 遂 志',
      '井': '井 养 而 不 穷 · 木 上 有 水 · 君 子 以 劳 民 劝 相',
      '革': '变 革 鼎 新 · 泽 火 革 · 君 子 以 治 明 时 晦',
      '鼎': '稳 固 立 信 · 木 火 鼎 · 君 子 以 正 位 凝 命',
      '震': '震 动 奋 起 · 洊 雷 震 · 君 子 以 恐 惧 修 省',
      '艮': '止 静 笃 实 · 兼 山 艮 · 君 子 以 思 不 出 其 位',
      '渐': '循 序 渐 进 · 山 上 有 木 · 君 子 以 居 贤 德 善 俗',
      '归妹': '女 归 吉 · 雷 泽 归 妹 · 君 子 以 永 终 知 敝',
      '丰': '丰 大 盛 满 · 雷 火 丰 · 君 子 以 折 狱 致 刑',
      '旅': '行 旅 寄 居 · 山 上 有 火 · 君 子 以 明 慎 用 刑',
      '巽': '柔 顺 入 物 · 随 风 巽 · 君 子 以 申 命 行 事',
      '兑': '喜 悦 和 悦 · 丽 泽 兑 · 君 子 以 朋 友 讲 习',
      '涣': '散 而 复 聚 · 风 行 水 上 · 先 王 以 享 于 帝 立 庙',
      '节': '节 制 有 度 · 水 泽 节 · 君 子 以 制 数 度 议 德 行',
      '中孚': '中 心 诚 信 · 泽 上 有 风 · 君 子 以 议 狱 缓 死',
      '小过': '小 事 略 过 · 雷 在 山 上 · 君 子 以 行 过 乎 恭',
      '既济': '事 已 成 就 · 水 火 相 交 · 君 子 以 思 患 而 豫 防',
      '未济': '事 未 完 成 · 火 水 相 离 · 君 子 以 慎 辨 物 居 方'
    };
    const items = names.map(h => {
      const short = hexShortName(h.name);
      const d = modernDesc[short] || modernDesc[short.replace('遯', '遁')] || '现 代 详 解 需 参 考 64 卦 现 代 应 用 文 献';
      return `<div class="hex-card" data-code="${h.code}">
        <div class="hex-name">${h.name}</div>
        <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${d}</div>
      </div>`;
    }).join('');
    hexModernResult.innerHTML = `<div class="hex-grid">${items}</div>
      <div id="hexModernDetail" style="margin-top: 20px; display: none;"></div>`;
    hexModernResult.querySelectorAll('.hex-card').forEach(card => {
      card.addEventListener('click', () => {
        const h = HEX_LIST.find(x => x.code === card.dataset.code);
        if (!h) return;
        const short = hexShortName(h.name);
        const d = modernDesc[short] || modernDesc[short.replace('遯', '遁')] || '现 代 详 解 需 参 考 64 卦 现 代 应 用 文 献';
        const detail = document.getElementById('hexModernDetail');
        detail.style.display = 'block';
        detail.innerHTML = `<div class="bazi-block">
          <div class="bazi-block-title">${h.name} · 现 代 要 义</div>
          <div class="bazi-meta">
            <div class="bazi-meta-item">上卦<b>${h.upperTrigram}</b></div>
            <div class="bazi-meta-item">下卦<b>${h.lowerTrigram}</b></div>
            <div class="bazi-meta-item">卦画<b>${h.code}</b></div>
            <div class="bazi-meta-item">卦性<b>${h.nature}</b></div>
          </div>
          <p style="line-height: 2; font-size: 14px; color: var(--gold-2); margin-top: 12px; letter-spacing: 0.1em;">${d}</p>
          <p style="margin-top: 12px; font-size: 11px; color: var(--ink-3); line-height: 1.8;">
            ※ 本 条 为 卦 名 + 象 义 要 义 提 要；事 业、感 情、决 策 等 现 代 场 景 化 详 解 尚 未 收 录 完 整 文 本，故 只 呈 要 义，不 作 扩 写。
          </p>
        </div>`;
        detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  });

  /* ----- 33. 周公解梦 ----- */
  // 数据源：assets/data/dream.js → window.DREAMS（数组，每项 {k:[梦象别名], z:解梦, p:心理解读}）
  const DREAM_LIST = Array.isArray(window.DREAMS) ? window.DREAMS : null;
  {
    const dreamSearch = document.getElementById('dreamSearch');
    const dreamResult = document.getElementById('dreamResult');
    if (!dreamResult) {
      // 无容器则不渲染
    } else if (!DREAM_LIST) {
      dreamResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
    } else {
      function renderDreams(filter) {
        const f = (filter || '').trim();
        const filtered = f ? DREAM_LIST.map((d, i) => ({ d, i })).filter(({ d }) => {
          const kw = Array.isArray(d.k) ? d.k.join('') : String(d.k || '');
          return kw.indexOf(f) >= 0 || (d.z || '').indexOf(f) >= 0 || (d.p || '').indexOf(f) >= 0;
        }) : DREAM_LIST.map((d, i) => ({ d, i }));
        const items = filtered.map(({ d, i }) => {
          const kw = Array.isArray(d.k) ? d.k : [d.k];
          const name = kw.filter(Boolean).join(' · ');
          const z = typeof d.z === 'string' ? d.z : '';
          const brief = z.substring(0, 46) + (z.length > 46 ? '...' : '');
          return `<div class="hex-card" data-idx="${i}">
            <div class="hex-name">${name}</div>
            <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${brief || '查 看'}</div>
          </div>`;
        }).join('');
        dreamResult.innerHTML = `<div class="hex-grid">${items || '<div class="pan-empty">未 找 到 匹 配 的 梦 象</div>'}</div>
        <div id="dreamDetail" style="margin-top: 20px; display: none;"></div>`;
        dreamResult.querySelectorAll('.hex-card').forEach(card => {
          card.addEventListener('click', () => {
            const d = DREAM_LIST[parseInt(card.dataset.idx, 10)];
            if (!d) return;
            const kw = Array.isArray(d.k) ? d.k : [d.k];
            const detail = document.getElementById('dreamDetail');
            detail.style.display = 'block';
            detail.innerHTML = `<div class="bazi-block">
              <div class="bazi-block-title">${kw.filter(Boolean).join(' · ')}</div>
              <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${d.z || ''}</p>
              ${d.p ? `<p style="line-height: 1.9; font-size: 12px; color: var(--ink-2); margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line);">心 理 视 角：${d.p}</p>` : ''}
            </div>`;
            detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        });
      }
      if (dreamSearch) dreamSearch.addEventListener('input', () => renderDreams(dreamSearch.value));
      renderDreams('');
    }
  }

  /* ----- 34. 十神详解 ----- */
  // 数据源：assets/data/shishishen.js → window.SHISHEN（十神条目字典）。
  // 该文件此前未在页面中引入，这里按需补载一次（静态资源，无构建、无新依赖）。
  {
    const shishenResult = document.getElementById('shishenResult');
    const renderShishen = () => {
      const box = document.getElementById('shishenResult');
      if (!box) return;
      if (!window.SHISHEN || typeof window.SHISHEN !== 'object') {
        box.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
        return;
      }
      const keys = Object.keys(window.SHISHEN);
      const items = keys.map(k => {
        const val = typeof window.SHISHEN[k] === 'string' ? window.SHISHEN[k] : '';
        const short = val.substring(0, 90) + (val.length > 90 ? '...' : '');
        return `<div class="hex-card" data-key="${k}">
          <div class="hex-name">${k}</div>
          <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${short}</div>
        </div>`;
      }).join('');
      box.innerHTML = `<div class="hex-grid">${items || '<div class="pan-empty">该模块数据未加载</div>'}</div>
        <div id="shishenDetail" style="margin-top: 20px; display: none;"></div>`;
      box.querySelectorAll('.hex-card').forEach(card => {
        card.addEventListener('click', () => {
          const k = card.dataset.key;
          const detail = document.getElementById('shishenDetail');
          detail.style.display = 'block';
          detail.innerHTML = `<div class="bazi-block">
            <div class="bazi-block-title">十 神 · ${k}</div>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${window.SHISHEN[k] || ''}</p>
          </div>`;
          detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });
    };
    if (!shishenResult) {
      // 无容器则不渲染
    } else if (window.SHISHEN) {
      renderShishen();
    } else {
      shishenResult.innerHTML = '<div class="pan-empty">正 在 加 载 十 神 数 据...</div>';
      const tag = document.createElement('script');
      tag.src = 'assets/data/shishishen.js';
      tag.onload = renderShishen;
      tag.onerror = () => { shishenResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; };
      document.head.appendChild(tag);
    }
  }

  /* ----- 35. 神煞详解 ----- */
  if (window.SHENSHA) {
    const sel = document.getElementById('shenshaSelect');
    const detail = document.getElementById('shenshaDetailResult');
    if (sel) {
      const keys = Object.keys(window.SHENSHA);
      sel.innerHTML = '<option value="">— 选 择 查 询 神 煞 —</option>' + keys.map(k => `<option value="${k}">${k}</option>`).join('');
      sel.addEventListener('change', () => {
        const k = sel.value;
        if (!k) { detail.innerHTML = ''; return; }
        const val = window.SHENSHA[k];
        detail.innerHTML = `<div class="bazi-block">
          <div class="bazi-block-title">神 煞 · ${k}</div>
          <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${val}</p>
        </div>`;
      });
    }
  }

  /* ----- 36. 面相（带 SVG 头脸图）----- */
  if (window.XIANGSHU) {
    const result = document.getElementById('miansiangResult');
    if (result) {
      // SVG 头脸图（带交互区域）
      const faceSvg = `<svg viewBox="0 0 400 500" width="100%" style="max-width: 400px; display: block; margin: 0 auto;" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="faceGlow" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stop-color="#fdf6e3" stop-opacity="0.3"/>
            <stop offset="100%" stop-color="#d4af37" stop-opacity="0.1"/>
          </radialGradient>
        </defs>
        <!-- 头型 -->
        <ellipse cx="200" cy="240" rx="120" ry="170" fill="url(#faceGlow)" stroke="#d4af37" stroke-width="2"/>
        <!-- 发际线 -->
        <path d="M 100 130 Q 200 80 300 130" fill="none" stroke="#8a7738" stroke-width="2"/>
        <!-- 额（天庭） -->
        <ellipse cx="200" cy="150" rx="80" ry="40" fill="none" stroke="#d4af37" stroke-width="1.5" stroke-dasharray="4 3" data-region="天庭" class="face-region"/>
        <!-- 眉 -->
        <path d="M 140 200 Q 165 195 185 200" fill="none" stroke="#5b4520" stroke-width="2.5" data-region="兄弟宫" class="face-region"/>
        <path d="M 215 200 Q 235 195 260 200" fill="none" stroke="#5b4520" stroke-width="2.5" data-region="交友宫" class="face-region"/>
        <!-- 眼 -->
        <ellipse cx="160" cy="225" rx="20" ry="10" fill="none" stroke="#5b4520" stroke-width="2" data-region="田宅宫" class="face-region"/>
        <ellipse cx="240" cy="225" rx="20" ry="10" fill="none" stroke="#5b4520" stroke-width="2" data-region="田宅宫" class="face-region"/>
        <circle cx="160" cy="225" r="3" fill="#5b4520"/>
        <circle cx="240" cy="225" r="3" fill="#5b4520"/>
        <!-- 鼻（疾厄宫） -->
        <path d="M 200 240 L 190 290 Q 200 305 210 290 L 200 240" fill="none" stroke="#d4af37" stroke-width="2" data-region="疾厄宫" class="face-region"/>
        <!-- 鼻翼 -->
        <ellipse cx="195" cy="295" rx="5" ry="4" fill="none" stroke="#d4af37" stroke-width="1.5"/>
        <ellipse cx="205" cy="295" rx="5" ry="4" fill="none" stroke="#d4af37" stroke-width="1.5"/>
        <!-- 嘴 -->
        <path d="M 180 320 Q 200 335 220 320" fill="none" stroke="#c23a3a" stroke-width="2.5" data-region="口（言语）" class="face-region"/>
        <!-- 下巴 -->
        <ellipse cx="200" cy="370" rx="40" ry="20" fill="none" stroke="#d4af37" stroke-width="1.5" stroke-dasharray="4 3" data-region="地阁" class="face-region"/>
        <!-- 颧骨（命门） -->
        <ellipse cx="130" cy="270" rx="15" ry="25" fill="none" stroke="#d4af37" stroke-width="1" data-region="命门" class="face-region"/>
        <ellipse cx="270" cy="270" rx="15" ry="25" fill="none" stroke="#d4af37" stroke-width="1" data-region="命门" class="face-region"/>
        <!-- 耳（采听） -->
        <ellipse cx="85" cy="270" rx="15" ry="30" fill="none" stroke="#d4af37" stroke-width="1.5" data-region="耳" class="face-region"/>
        <ellipse cx="315" cy="270" rx="15" ry="30" fill="none" stroke="#d4af37" stroke-width="1.5" data-region="耳" class="face-region"/>
        <!-- 12 宫位标注 -->
        <text x="200" y="430" text-anchor="middle" font-size="11" fill="#8a7738" letter-spacing="2">12 宫 位 · 点 击 查 看</text>
        <text x="200" y="450" text-anchor="middle" font-size="9" fill="#5b4520" letter-spacing="1">天庭 · 眉 · 目 · 鼻 · 颧 · 耳 · 口 · 地阁</text>
      </svg>`;

      const faceRegions = {
        '天庭': '天 庭 · 上 停 · 主 父 母 缘 份 · 早 年 运 · 智 慧 与 祖 业 · 额 头 宽 阔 光 润 为 吉 · 凹 陷 暗 滞 为 凶。',
        '兄弟宫': '兄 弟 宫 · 眉 · 主 兄 弟 姐 妹 与 同 辈 关 系 · 眉 形 秀 长 为 吉 · 散 乱 短 促 为 凶 · 眉 头 有 痣 主 异 性 缘 佳。',
        '交友宫': '交 友 宫 · 眉 尾 · 主 朋 友 与 晚 辈 缘 份 · 眉 尾 散 乱 主 难 交 知 己 · 眉 尾 收 敛 则 友 情 稳 定。',
        '田宅宫': '田 宅 宫 · 眼 · 主 家 宅 财 产 与 居 住 环 境 · 眼 睛 明 亮 有 神 为 吉 · 暗 淡 无 神 为 凶。',
        '疾厄宫': '疾 厄 宫 · 鼻 · 主 健 康 状 况 · 鼻 准 丰 隆 为 吉 · 尖 薄 偏 斜 为 凶 · 鼻 有 痣 主 肠 胃 问 题。',
        '口（言语）': '口 · 言语 宫 · 主 言 语 与 才 华 · 唇 红 齿 白 为 吉 · 嘴 唇 薄 者 言 语 锋 利 但 易 招 嫌。',
        '地阁': '地 阁 · 下 停 · 主 晚 年 运 与 子 孙 缘 份 · 下 巴 丰 圆 为 吉 · 尖 削 为 凶。',
        '命门': '命 门 · 颧 骨 · 主 权 势 与 社 会 地 位 · 颧 骨 有 力 主 有 领 导 力 · 软 弱 无 力 则 难 掌 权。',
        '耳': '耳 · 采 听 宫 · 主 听 力 与 肾 脏 · 耳 廓 丰 满 · 色 白 润 泽 为 吉 · 尖 小 薄 削 为 凶。'
      };

      // SVG 手相图
      const handSvg = `<svg viewBox="0 0 300 500" width="100%" style="max-width: 300px; display: block; margin: 0 auto;" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="handGlow" cx="50%" cy="40%">
            <stop offset="0%" stop-color="#fdf6e3"/>
            <stop offset="100%" stop-color="#e8c889"/>
          </radialGradient>
        </defs>
        <!-- 手掌轮廓 -->
        <path d="M 150 30 Q 130 40 125 80 L 90 200 Q 80 280 90 350 Q 100 420 150 470 Q 200 480 220 460 Q 250 420 240 350 L 230 200 Q 240 150 230 100 Q 220 50 200 30 Q 175 20 150 30 Z"
              fill="url(#handGlow)" stroke="#d4af37" stroke-width="2"/>
        <!-- 拇指 -->
        <ellipse cx="95" cy="180" rx="20" ry="60" fill="url(#handGlow)" stroke="#d4af37" stroke-width="2"/>
        <!-- 食指 -->
        <ellipse cx="135" cy="100" rx="15" ry="80" fill="url(#handGlow)" stroke="#d4af37" stroke-width="2" transform="rotate(-5 135 100)"/>
        <!-- 中指 -->
        <ellipse cx="170" cy="80" rx="15" ry="90" fill="url(#handGlow)" stroke="#d4af37" stroke-width="2"/>
        <!-- 无名指 -->
        <ellipse cx="205" cy="95" rx="15" ry="80" fill="url(#handGlow)" stroke="#d4af37" stroke-width="2" transform="rotate(5 205 95)"/>
        <!-- 小指 -->
        <ellipse cx="235" cy="130" rx="13" ry="65" fill="url(#handGlow)" stroke="#d4af37" stroke-width="2" transform="rotate(10 235 130)"/>
        <!-- 生命线（拇指球到腕部） -->
        <path d="M 100 200 Q 90 280 110 380" fill="none" stroke="#c23a3a" stroke-width="2.5" data-region="生命线" class="hand-region"/>
        <!-- 智慧线（横向） -->
        <path d="M 100 230 Q 170 240 240 220" fill="none" stroke="#8b5cf6" stroke-width="2.5" data-region="智慧线" class="hand-region"/>
        <!-- 感情线（小指下到食指） -->
        <path d="M 80 250 Q 170 235 260 250" fill="none" stroke="#f472b6" stroke-width="2.5" data-region="感情线" class="hand-region"/>
        <!-- 命运线（掌中央竖向） -->
        <path d="M 165 100 Q 160 200 170 350" fill="none" stroke="#60a5fa" stroke-width="2" stroke-dasharray="5 3" data-region="命运线" class="hand-region"/>
        <!-- 掌丘区域 -->
        <ellipse cx="95" cy="180" rx="20" ry="20" fill="rgba(212,175,55,0.1)" stroke="#d4af37" stroke-width="1" data-region="金星丘" class="hand-region"/>
        <ellipse cx="135" cy="100" rx="15" ry="15" fill="rgba(139,92,246,0.1)" stroke="#8b5cf6" stroke-width="1" data-region="木星丘" class="hand-region"/>
        <ellipse cx="170" cy="80" rx="15" ry="15" fill="rgba(139,92,246,0.1)" stroke="#8b5cf6" stroke-width="1" data-region="土星丘" class="hand-region"/>
        <ellipse cx="205" cy="95" rx="15" ry="15" fill="rgba(251,191,36,0.1)" stroke="#fbbf24" stroke-width="1" data-region="太阳丘" class="hand-region"/>
        <ellipse cx="235" cy="130" rx="15" ry="15" fill="rgba(74,222,128,0.1)" stroke="#4ade80" stroke-width="1" data-region="水星丘" class="hand-region"/>
        <ellipse cx="160" cy="220" rx="20" ry="20" fill="rgba(248,113,113,0.08)" stroke="#f87171" stroke-width="1" data-region="月丘" class="hand-region"/>
        <text x="150" y="495" text-anchor="middle" font-size="11" fill="#8a7738" letter-spacing="2">手 相 · 点 击 区 域 查 看</text>
      </svg>`;

      const handRegions = {
        '生命线': '生 命 线 · 主 体 魄 力 · 健 康 寿 命 · 弯 度 大 则 体 魄 强 · 短 则 体 质 弱 · 中 断 主 疾 病 · 叉 纹 主 转 机。',
        '智慧线': '智 慧 线 · 主 思 考 · 创 意 · 决 策 · 长 显 思 维 敏 捷 · 短 则 思 路 局 限 · 中 断 显 转 折 · 弯 显 想 象 力。',
        '感情线': '感 情 线 · 主 爱 情 婚 姻 · 弯 向 食 指 显 情 深 · 平 直 则 情 稳 · 分 叉 显 情 路 转 折 · 岛 纹 显 婚 姻 障 碍。',
        '命运线': '命 运 线 · 主 一 生 运 势 · 起 源 太 阴 丘 显 有 贵 人 · 早 现 显 少 年 得 志 · 断 续 显 命 运 起 伏 · 岛 纹 显 灾 难。',
        '金星丘': '金 星 丘 · 主 爱 情 情 欲 · 丰 满 显 情 感 丰 富 · 凹 陷 则 情 感 薄 弱 · 纹 路 乱 则 情 感 纠 结。',
        '木星丘': '木 星 丘 · 主 权 势 欲 望 · 丰 满 显 领 导 欲 强 · 凹 陷 则 缺 乏 抱 负 · 纹 乱 主 欲 望 无 度。',
        '土星丘': '土 星 丘 · 主 智 慧 沉 稳 · 丰 满 显 智 慧 过 人 · 凹 陷 则 思 考 浅 薄 · 纹 路 显 内 心 世 界。',
        '太阳丘': '太 阳 丘 · 主 艺 术 审 美 · 丰 满 显 艺 术 才 华 · 凹 陷 则 缺 乏 审 美 · 纹 路 显 创 意 灵 感。',
        '水星丘': '水 星 丘 · 主 商 业 健 康 · 丰 满 显 经 商 才 能 · 凹 陷 则 健 康 欠 佳 · 纹 显 消 化 状 况。',
        '月丘': '月 丘 · 主 想 象 浪 漫 · 丰 满 显 浪 漫 情 怀 · 凹 陷 则 缺 乏 想 象 · 纹 显 情 感 丰 富 度。'
      };

      result.innerHTML = `
        <div class="miansiang-tabs" style="display:flex; gap:10px; justify-content:center; margin-bottom: 30px;">
          <button class="spread-tab active" data-mstype="face">面 相 头 脸 图</button>
          <button class="spread-tab" data-mstype="hand">手 相 掌 纹 图</button>
          <button class="spread-tab" data-mstype="text">面 相 文 字 速 查</button>
        </div>
        <div id="miansiangDisplay"></div>
        <div id="miansiangDetailPanel" style="margin-top: 20px;"></div>
      `;
      const display = document.getElementById('miansiangDisplay');
      const detail = document.getElementById('miansiangDetailPanel');
      let currentType = 'face';
      function showFace() {
        currentType = 'face';
        display.innerHTML = faceSvg;
        detail.innerHTML = '';
        display.querySelectorAll('.face-region').forEach(el => {
          el.style.cursor = 'pointer';
          el.addEventListener('click', () => {
            const r = el.dataset.region;
            detail.innerHTML = `<div class="bazi-block">
              <div class="bazi-block-title">面 相 · ${r}</div>
              <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${faceRegions[r] || ''}</p>
            </div>`;
            detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
          el.addEventListener('mouseover', () => el.style.opacity = '0.6');
          el.addEventListener('mouseout', () => el.style.opacity = '1');
        });
      }
      function showHand() {
        currentType = 'hand';
        display.innerHTML = handSvg;
        detail.innerHTML = '';
        display.querySelectorAll('.hand-region').forEach(el => {
          el.style.cursor = 'pointer';
          el.addEventListener('click', () => {
            const r = el.dataset.region;
            detail.innerHTML = `<div class="bazi-block">
              <div class="bazi-block-title">手 相 · ${r}</div>
              <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${handRegions[r] || ''}</p>
            </div>`;
          });
          el.addEventListener('mouseover', () => el.style.opacity = '0.6');
          el.addEventListener('mouseout', () => el.style.opacity = '1');
        });
      }
      function showText() {
        currentType = 'text';
        // window.XIANGSHU = { FACE_GROUPS: [{title, items:[{k:[], t}]}], PALM_GROUPS: [...] }
        const groups = []
          .concat((window.XIANGSHU && window.XIANGSHU.FACE_GROUPS) || [])
          .concat((window.XIANGSHU && window.XIANGSHU.PALM_GROUPS) || []);
        if (!groups.length) {
          display.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
          detail.innerHTML = '';
          return;
        }
        const sections = groups.map((g, gi) => {
          const items = (g.items || []).map((it, ii) => {
            const kw = Array.isArray(it.k) ? it.k : [it.k];
            const name = kw.filter(Boolean).join(' · ');
            const t = it.t || '';
            const short = t.substring(0, 80) + (t.length > 80 ? '...' : '');
            return `<div class="hex-card" data-g="${gi}" data-i="${ii}">
              <div class="hex-name">${name}</div>
              <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${short}</div>
            </div>`;
          }).join('');
          return `<div style="margin-bottom: 18px;">
            <div class="bazi-block-title" style="margin-bottom: 10px;">${g.title || ''}</div>
            <div class="hex-grid">${items}</div>
          </div>`;
        }).join('');
        display.innerHTML = sections;
        detail.innerHTML = '';
        display.querySelectorAll('.hex-card').forEach(card => {
          card.addEventListener('click', () => {
            const g = groups[parseInt(card.dataset.g, 10)];
            const it = g && (g.items || [])[parseInt(card.dataset.i, 10)];
            if (!it) return;
            const kw = Array.isArray(it.k) ? it.k : [it.k];
            detail.innerHTML = `<div class="bazi-block">
              <div class="bazi-block-title">${g.title || ''} · ${kw.filter(Boolean).join(' · ')}</div>
              <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${it.t || ''}</p>
            </div>`;
          });
        });
      }
      showFace();
      result.querySelectorAll('[data-mstype]').forEach(btn => {
        btn.addEventListener('click', () => {
          result.querySelectorAll('[data-mstype]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          if (btn.dataset.mstype === 'face') showFace();
          else if (btn.dataset.mstype === 'hand') showHand();
          else showText();
        });
      });
    }
  }

  /* ----- 37. 手相 ----- */
  const shouxiangResult = document.getElementById('shouxiangResult');
  if (shouxiangResult) {
    shouxiangResult.innerHTML = `
      <div class="bazi-block">
        <div class="bazi-block-title">手 相 · 三 大 主 线</div>
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;">
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: rgba(7,2,26,0.4);">
            <div style="font-size: 14px; color: var(--gold-2); margin-bottom: 8px;">生 命 线</div>
            <p style="line-height: 1.7; font-size: 12px; color: var(--ink-2);">起 源 于 虎 口 · 环 绕 拇 指 丘 · 主 体 魄 力 · 健 康 寿 命 · 长 短 深 浅 显 体 质 强 弱 · 顺 利 与 否 显 生 命 历 程。</p>
          </div>
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: rgba(7,2,26,0.4);">
            <div style="font-size: 14px; color: var(--gold-2); margin-bottom: 8px;">智 慧 线</div>
            <p style="line-height: 1.7; font-size: 12px; color: var(--ink-2);">横 贯 掌 中 · 主 思 考 · 创 意 · 决 策 · 长 度 显 思 维 敏 捷 · 分 叉 显 多 元 思 考 · 中 断 显 思 维 转 折。</p>
          </div>
          <div style="padding: 16px; border: 1px solid var(--line); border-radius: 10px; background: rgba(7,2,26,0.4);">
            <div style="font-size: 14px; color: var(--gold-2); margin-bottom: 8px;">感 情 线</div>
            <p style="line-height: 1.7; font-size: 12px; color: var(--ink-2);">起 于 小 指 侧 · 弯 向 食 指 · 主 爱 情 婚 姻 · 长 度 显 情 感 浓 淡 · 深 浅 显 情 感 强 弱 · 分 叉 显 情 路 转 折。</p>
          </div>
        </div>
      </div>
      <div class="bazi-block">
        <div class="bazi-block-title">八 掌 丘 含 义</div>
        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; font-size: 12px;">
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">木 星 丘</b><br>食指根·主 权 势 欲 望</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">土 星 丘</b><br>中指根·主 智 慧 沉 稳</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">太 阳 丘</b><br>无名指根·主 艺 术 审 美</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">水 星 丘</b><br>小指根·主 商 业 健 康</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">金 星 丘</b><br>拇指掌侧·主 爱 情 情 欲</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">下 弦 丘</b><br>拇指根·主 意 志 力</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">月 丘</b><br>小指对侧·主 想 象 浪 漫</div>
          <div style="padding: 10px; border: 1px solid var(--line); border-radius: 6px; text-align: center;"><b style="color: var(--gold-2);">火 星 丘</b><br>上下两区·主 勇 气 斗 志</div>
        </div>
      </div>
    `;
  }

  /* ----- 38. 基础知识宝典 ----- */
  // window.BASICS = { GROUPS: [{title, items:[{k:[词条], t:释义}]}] }
  {
    const basicsResult = document.getElementById('basicsResult');
    if (!basicsResult) {
      // 无容器则不渲染
    } else if (!window.BASICS || !Array.isArray(window.BASICS.GROUPS)) {
      basicsResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
    } else {
      const groups = window.BASICS.GROUPS;
      const sections = groups.map((g, gi) => {
        const items = (g.items || []).map((it, ii) => {
          const kw = Array.isArray(it.k) ? it.k : [it.k];
          const name = kw.filter(Boolean).join(' · ');
          const t = it.t || '';
          const short = t.substring(0, 100) + (t.length > 100 ? '...' : '');
          return `<div class="hex-card" data-g="${gi}" data-i="${ii}">
            <div class="hex-name">${name}</div>
            <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${short}</div>
          </div>`;
        }).join('');
        return `<div style="margin-bottom: 18px;">
          <div class="bazi-block-title" style="margin-bottom: 10px;">${g.title || ''}</div>
          <div class="hex-grid">${items}</div>
        </div>`;
      }).join('');
      basicsResult.innerHTML = `${sections}
        <div id="basicsDetail" style="margin-top: 20px; display: none;"></div>`;
      basicsResult.querySelectorAll('.hex-card').forEach(card => {
        card.addEventListener('click', () => {
          const g = groups[parseInt(card.dataset.g, 10)];
          const it = g && (g.items || [])[parseInt(card.dataset.i, 10)];
          if (!it) return;
          const kw = Array.isArray(it.k) ? it.k : [it.k];
          const detail = document.getElementById('basicsDetail');
          detail.style.display = 'block';
          detail.innerHTML = `<div class="bazi-block">
            <div class="bazi-block-title">${g.title || ''} · ${kw.filter(Boolean).join(' · ')}</div>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${it.t || ''}</p>
          </div>`;
          detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      });
    }
  }

  /* ----- 39-42. 奇门深库 ----- */
  // 数据源：assets/data/qimenjibing.js → window.QIMEN_JIBING
  //   { 八卦: {宫: {干: {干+干: 释义}}}, 八门: {名: 文}, 九星: {名: 文}, 八神: {名: 文}, 疾病参考: {名: 文} }
  // 数据源：assets/data/qimenkown.js → window.QIMEN_KNOW { GROUPS: [{title, items:[{k:[], t}]}] }
  function qimenFlatGroup(obj, label) {
    const src = obj || {};
    return {
      title: label,
      cards: Object.keys(src).map(k => {
        const v = typeof src[k] === 'string' ? src[k] : '';
        return {
          name: k,
          text: v.substring(0, 90) + (v.length > 90 ? '...' : ''),
          detail: `<div class="bazi-block-title">${label} · ${k}</div>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${v}</p>`
        };
      })
    };
  }
  function showQimenDeep(type) {
    const result = document.getElementById('qimenDeepResult');
    if (!result) return;
    const jb = window.QIMEN_JIBING || null;
    const qk = window.QIMEN_KNOW || null;
    let title = '';
    const groups = [];
    const bagua = jb ? (jb['八卦'] || null) : null;
    if (type === 'pattern') {
      title = '奇 门 格 局 要 览';
      if (!bagua) { result.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; return; }
      groups.push({
        title: '八 宫 · 十 干 象 意',
        cards: Object.keys(bagua).map(gong => {
          const ganMap = bagua[gong] || {};
          const ganKeys = Object.keys(ganMap);
          const body = ganKeys.map(gan => {
            const combos = ganMap[gan] || {};
            const lines = Object.keys(combos).map(k =>
              `<div style="margin-bottom: 4px;">· <b style="color: var(--gold-2);">${k}</b>　${combos[k]}</div>`).join('');
            return `<div style="margin-bottom: 12px;">
              <div style="font-size: 13px; color: var(--gold-2); margin-bottom: 4px;">${gan}（落 ${gong} 宫）</div>
              <p style="line-height: 1.8; font-size: 12px; color: var(--ink-1);">${lines}</p>
            </div>`;
          }).join('');
          return {
            name: gong + ' 宫',
            text: '十 干：' + ganKeys.join(' '),
            detail: `<div class="bazi-block-title">${gong} 宫 · 十 干 象 意</div>${body}`
          };
        })
      });
    } else if (type === 'xing') {
      title = '奇 门 星 门 神 全 解';
      if (jb) {
        groups.push(qimenFlatGroup(jb['八门'], '八 门'));
        groups.push(qimenFlatGroup(jb['九星'], '九 星'));
        groups.push(qimenFlatGroup(jb['八神'], '八 神'));
      }
      if (qk && Array.isArray(qk.GROUPS)) {
        const cards = [];
        qk.GROUPS.forEach(g => {
          (g.items || []).forEach(it => {
            const kw = Array.isArray(it.k) ? it.k : [it.k];
            const t = it.t || '';
            cards.push({
              name: kw.filter(Boolean).join(' · '),
              text: t.substring(0, 90) + (t.length > 90 ? '...' : ''),
              detail: `<div class="bazi-block-title">${g.title || '奇 门 基 础'} · ${kw.filter(Boolean).join(' · ')}</div>
                <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${t}</p>`
            });
          });
        });
        groups.push({ title: '奇 门 基 础', cards });
      }
      if (!groups.length) { result.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; return; }
    } else if (type === 'kang') {
      title = '奇 门 十 干 克 应';
      if (!bagua) { result.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; return; }
      const gongKeys = Object.keys(bagua);
      const ganKeys = gongKeys.length ? Object.keys(bagua[gongKeys[0]] || {}) : [];
      groups.push({
        title: '按 干 查 八 宫',
        cards: ganKeys.map(gan => {
          const body = gongKeys.map(gong => {
            const combos = (bagua[gong] || {})[gan];
            if (!combos) return '';
            const lines = Object.keys(combos).map(k =>
              `<div style="margin-bottom: 3px;">· <b style="color: var(--gold-2);">${k}</b>　${combos[k]}</div>`).join('');
            return `<div style="margin-bottom: 10px;">
              <div style="font-size: 12px; color: var(--gold-2);">${gong} 宫</div>
              <p style="line-height: 1.8; font-size: 12px; color: var(--ink-1);">${lines}</p>
            </div>`;
          }).join('');
          return {
            name: gan,
            text: '八 宫 合 应',
            detail: `<div class="bazi-block-title">${gan} · 八 宫 合 应</div>${body}`
          };
        })
      });
    } else if (type === 'disease') {
      title = '奇 门 疾 病 参 考';
      if (!jb || !jb['疾病参考']) { result.innerHTML = '<div class="pan-empty">该模块数据未加载</div>'; return; }
      groups.push(qimenFlatGroup(jb['疾病参考'], '疾 病 参 考'));
    } else {
      return;
    }
    const cardsHtml = groups.map((g, gi) => `<div style="margin-bottom: 18px;">
        <div class="bazi-block-title" style="margin-bottom: 10px;">${g.title}</div>
        <div class="hex-grid">${g.cards.map((c, i) => `<div class="hex-card" data-g="${gi}" data-i="${i}">
          <div class="hex-name">${c.name}</div>
          <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${c.text}</div>
        </div>`).join('')}</div>
      </div>`).join('');
    result.innerHTML = `<div class="bazi-block">
      <div class="bazi-block-title">${title}</div>
      ${cardsHtml}
    </div>
    <div id="qimenDeepDetail" style="margin-top: 20px; display: none;"></div>`;
    result.querySelectorAll('.hex-card').forEach(card => {
      card.addEventListener('click', () => {
        const g = groups[parseInt(card.dataset.g, 10)];
        const c = g && g.cards[parseInt(card.dataset.i, 10)];
        if (!c) return;
        const detail = document.getElementById('qimenDeepDetail');
        detail.style.display = 'block';
        detail.innerHTML = `<div class="bazi-block">${c.detail}</div>`;
        detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  }
  const qimenChishiBtn = document.getElementById('qimenChishiBtn');
  if (qimenChishiBtn) qimenChishiBtn.addEventListener('click', () => {
    const chishiData = {
      '乾': '世 6 · 应 3', '坤': '世 6 · 应 3', '屯': '世 1 · 应 4', '蒙': '世 2 · 应 5',
      '需': '世 5 · 应 2', '讼': '世 2 · 应 5', '师': '世 5 · 应 2', '比': '世 4 · 应 1',
      '小畜': '世 5 · 应 2', '履': '世 3 · 应 6', '泰': '世 1 · 应 4', '否': '世 1 · 应 4',
      '同人': '世 2 · 应 5', '大有': '世 1 · 应 4', '谦': '世 3 · 应 6', '豫': '世 1 · 应 4',
      '随': '世 2 · 应 5', '蛊': '世 1 · 应 4', '临': '世 2 · 应 5', '观': '世 1 · 应 4',
      '噬嗑': '世 2 · 应 5', '贲': '世 2 · 应 5', '剥': '世 1 · 应 4', '复': '世 1 · 应 4',
      '无妄': '世 1 · 应 4', '大畜': '世 1 · 应 4', '颐': '世 2 · 应 5', '大过': '世 2 · 应 5',
      '坎': '世 2 · 应 5', '离': '世 2 · 应 5', '咸': '世 2 · 应 5', '恒': '世 2 · 应 5',
      '遁': '世 1 · 应 4', '大壮': '世 1 · 应 4', '晋': '世 1 · 应 4', '明夷': '世 2 · 应 5',
      '家人': '世 2 · 应 5', '睽': '世 1 · 应 4', '蹇': '世 2 · 应 5', '解': '世 2 · 应 5',
      '损': '世 2 · 应 5', '益': '世 2 · 应 5', '夬': '世 1 · 应 4', '姤': '世 1 · 应 4',
      '萃': '世 1 · 应 4', '升': '世 2 · 应 5', '困': '世 2 · 应 5', '井': '世 1 · 应 4',
      '革': '世 1 · 应 4', '鼎': '世 2 · 应 5', '震': '世 1 · 应 4', '艮': '世 1 · 应 4',
      '渐': '世 1 · 应 4', '归妹': '世 1 · 应 4', '丰': '世 2 · 应 5', '旅': '世 1 · 应 4',
      '巽': '世 1 · 应 4', '兑': '世 1 · 应 4', '涣': '世 1 · 应 4', '节': '世 1 · 应 4',
      '中孚': '世 2 · 应 5', '小过': '世 1 · 应 4', '既济': '世 1 · 应 4', '未济': '世 1 · 应 4'
    };
    const items = Object.entries(chishiData).map(([gua, pos]) => `<tr>
      <td style="padding:6px; border:1px solid var(--line); color: var(--gold-2);">${gua}</td>
      <td style="padding:6px; border:1px solid var(--line); color: var(--ink-1);">${pos}</td>
    </tr>`).join('');
    document.getElementById('qimenDeepResult').innerHTML = `<div class="bazi-block">
      <div class="bazi-block-title">六 爻 持 世 详 解 · 64 卦 世 应 位 置</div>
      <p style="line-height: 1.9; font-size: 12px; color: var(--ink-2); margin-bottom: 12px;">世 爻 持 卦 · 主 卦 主 体 状 况 · 应 爻 应 事 物 之 客 体 · 用 爻 则 为 所 问 之 事</p>
      <table style="width:100%; border-collapse: collapse; font-size: 12px;">
        <tr style="background: rgba(212,175,55,0.1);">
          <th style="padding:8px; border:1px solid var(--line); color: var(--gold-2);">卦 名</th>
          <th style="padding:8px; border:1px solid var(--line); color: var(--gold-2);">世 / 应</th>
        </tr>
        ${items}
      </table>
    </div>`;
  });
  const qimenPatternBtn = document.getElementById('qimenPatternBtn');
  if (qimenPatternBtn) qimenPatternBtn.addEventListener('click', () => showQimenDeep('pattern'));
  const qimenXingBtn = document.getElementById('qimenXingBtn');
  if (qimenXingBtn) qimenXingBtn.addEventListener('click', () => showQimenDeep('xing'));
  const qimenKangBtn = document.getElementById('qimenKangBtn');
  if (qimenKangBtn) qimenKangBtn.addEventListener('click', () => showQimenDeep('kang'));
  const qimenDiseaseBtn = document.getElementById('qimenDiseaseBtn');
  if (qimenDiseaseBtn) qimenDiseaseBtn.addEventListener('click', () => showQimenDeep('disease'));

  /* ----- 43. 小六壬详解 ----- */
  // window.X6REN_INFO = { palaces:{宫:[文,文]}, gods:{名:文}, stars:{名:文}, liuqins:{名:文} }
  {
    const result = document.getElementById('x6renDetailResult');
    if (!result) {
      // 无容器则不渲染
    } else if (!window.X6REN_INFO) {
      result.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
    } else {
      const info = window.X6REN_INFO;
      const groups = [
        { title: '六 宫 掌 诀', src: info.palaces },
        { title: '六 神', src: info.gods },
        { title: '六 星', src: info.stars },
        { title: '六 亲', src: info.liuqins }
      ].filter(g => g.src && typeof g.src === 'object');
      const sections = groups.map((g, gi) => {
        const items = Object.keys(g.src).map((k, i) => {
          const v = g.src[k];
          const text = Array.isArray(v) ? v.join(' ') : (typeof v === 'string' ? v : '');
          const short = text.substring(0, 90) + (text.length > 90 ? '...' : '');
          return `<div class="hex-card" data-g="${gi}" data-i="${i}">
            <div class="hex-name">${k}</div>
            <div class="hex-lines" style="font-size: 11px; line-height: 1.6;">${short}</div>
          </div>`;
        }).join('');
        return `<div style="margin-bottom: 18px;">
          <div class="bazi-block-title" style="margin-bottom: 10px;">${g.title}</div>
          <div class="hex-grid">${items}</div>
        </div>`;
      }).join('');
      result.innerHTML = `${sections}
        <div id="x6renDeepDetail" style="margin-top: 20px; display: none;"></div>`;
      result.querySelectorAll('.hex-card').forEach(card => {
        card.addEventListener('click', () => {
          const g = groups[parseInt(card.dataset.g, 10)];
          if (!g) return;
          const k = Object.keys(g.src)[parseInt(card.dataset.i, 10)];
          const v = g.src[k];
          const text = Array.isArray(v) ? v.join('\n') : (typeof v === 'string' ? v : '');
          const detail = document.getElementById('x6renDeepDetail');
          detail.style.display = 'block';
          detail.innerHTML = `<div class="bazi-block">
            <div class="bazi-block-title">${g.title} · ${k}</div>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${text}</p>
          </div>`;
        });
      });
    }
  }

  /* ----- 44. 塔罗牌典（直接搜索已有的 78 张）----- */
  if (window.TJTarot) {
    const tarotSearch = document.getElementById('tarotSearch');
    const tarotClassicResult = document.getElementById('tarotClassicResult');
    function renderTarotClassic(filter) {
      const all = window.TJTarot.ALL;
      const filtered = filter ? all.filter(c => c.cn.includes(filter) || c.en.toLowerCase().includes(filter.toLowerCase()) || (c.kw && c.kw.includes(filter))) : all;
      const items = filtered.map(c => `
        <div class="hex-card" data-id="${c.id}">
          <div class="hex-name">${c.cn}</div>
          <div class="hex-lines" style="font-size: 11px;">${c.en} · ${c.kw || ''}</div>
        </div>
      `).join('');
      tarotClassicResult.innerHTML = `<div class="hex-grid">${items}</div>
        <div id="tarotClassicDetail" style="margin-top: 20px; display: none;"></div>`;
      tarotClassicResult.querySelectorAll('.hex-card').forEach(card => {
        card.addEventListener('click', () => {
          const id = parseInt(card.dataset.id, 10);
          const c = all.find(x => x.id === id);
          const detail = document.getElementById('tarotClassicDetail');
          detail.style.display = 'block';
          detail.innerHTML = `<div class="bazi-block">
            <div class="bazi-block-title">${c.cn}（${c.en}）</div>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); margin-bottom: 12px;"><b style="color: var(--gold-2);">正 位：</b>${c.descUp || c.desc}</p>
            <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);"><b style="color: #f87171;">逆 位：</b>${c.descRev || c.rev}</p>
          </div>`;
        });
      });
    }
    if (tarotSearch) {
      tarotSearch.addEventListener('input', () => renderTarotClassic(tarotSearch.value.trim()));
      renderTarotClassic('');
    }
  }

  /* ----- 45. 黑哥命理精要 ----- */
  // 数据源：assets/data/heige_duanyu.js → window.HEIGE_DUANYU（分类 → 断语条目数组 {t,s,src,tip}）
  {
    const heigeResult = document.getElementById('heigeResult');
    if (!heigeResult) {
      // 无容器则不渲染
    } else if (!window.HEIGE_DUANYU) {
      heigeResult.innerHTML = '<div class="pan-empty">该模块数据未加载</div>';
    } else {
      const data = window.HEIGE_DUANYU;
      const keys = Object.keys(data);
      const renderHeige = (k) => {
        const list = Array.isArray(data[k]) ? data[k] : [];
        const items = list.map(it => `<div class="bazi-block" style="margin-top: 14px;">
          <div class="bazi-block-title">${it.t || ''}</div>
          <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1);">${it.s || ''}</p>
          ${it.tip ? `<p style="line-height: 1.8; font-size: 12px; color: var(--ink-2); margin-top: 8px;">推 断 要 点：${it.tip}</p>` : ''}
          ${it.src ? `<p style="font-size: 11px; color: var(--ink-3); margin-top: 6px;">出 处：${it.src}</p>` : ''}
        </div>`).join('');
        return items || '<div class="pan-empty">该 分 类 暂 无 条 目</div>';
      };
      const tabs = keys.map((k, i) => `<button class="spread-tab ${i===0?'active':''}" data-heige="${k}">${k}</button>`).join('');
      heigeResult.innerHTML = `<div class="spread-tabs" style="justify-content: center; margin: 20px 0;">${tabs}</div>
        <div id="heigeContent">${renderHeige(keys[0])}</div>`;
      heigeResult.querySelectorAll('[data-heige]').forEach(btn => {
        btn.addEventListener('click', () => {
          heigeResult.querySelectorAll('[data-heige]').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          const k = btn.dataset.heige;
          const box = document.getElementById('heigeContent');
          if (box) box.innerHTML = renderHeige(k);
        });
      });
    }
  }

  /* ----- 46. 紫微古赋 ----- */
  const zweiAncientResult = document.getElementById('zweiAncientResult');
  if (zweiAncientResult) {
    const classics = [
      { name: '紫微斗数骨髓赋', lines: [
        '斗数至玄至微，理弗精不能用其灵。',
        '数主命也，命者性也，性者心也，心者情也。',
        '七星分命位，五星安命宫，十二宫各有所主。',
        '紫微帝座，在十二宫中，各有所主之吉凶。',
        '天府为臣，能制紫微之偏颇。',
        '七杀有将相之权，破军有开辟之功。',
        '贪狼主欲望，巨门主口舌。',
        '太阳主贵显，太阴主财富。',
        '凡观命宫，当先观主星，次观四化。',
        '化禄主缘起，化权主执掌，化科主名声，化忌主阻碍。'
      ]},
      { name: '太微赋', lines: [
        '紫微帝座，十二宫中各有所主。',
        '科权禄拱，方为吉格；忌煞冲临，必是凶星。',
        '火铃相遇，立见灾危；铃贪合命，禄千锺。',
        '昌曲夹命，聪明过人；左右扶持，权贵显达。',
        '魁钺同宫，文章盖世；擎羊陀罗，刑克之宿。',
        '禄存守垣，终身富足；耗劫同居，先富后贫。',
        '凡观格局，先观星情；次看四化，再审宫位。',
        '吉星得地，凶曜失势，方为美命。'
      ]},
      { name: '女命骨髓赋', lines: [
        '女命以夫星为重，以子星为基。',
        '太阳太阳坐夫宫，贵显之妇。',
        '太阴天同，贤淑之命。',
        '贪狼在福德，主多淫欲。',
        '破军独坐，为人刚强。',
        '七杀朝斗，独掌家业。',
        '紫微天府，旺夫益子。',
        '武曲贪狼，理财能手。',
        '凡看女命，先观福德，次看夫妻。'
      ]}
    ];
    const items = classics.map(c => `<div class="bazi-block">
      <div class="bazi-block-title">${c.name}</div>
      <div style="line-height: 1.9; font-size: 14px; color: var(--ink-1);">${c.lines.map(l => `<div style="margin-bottom: 6px; padding-left: 12px; border-left: 2px solid var(--gold-1);">${l}</div>`).join('')}</div>
    </div>`).join('');
    zweiAncientResult.innerHTML = items;
  }

  /* ----- 47. 命理古籍集 ----- */
  const ancientResult = document.getElementById('ancientResult');
  if (ancientResult) {
    const classics = [
      { name: '《三命通会》· 精选', content: '三命通会 乃 命 理 集 大 成 之 作 · 论 述 命 局 之 干 支 · 五 行 · 神 煞 · 大 运 · 流 年 · 等 皆 有 详 细 解 析。\n\n凡 命 之 造 化 贵 乎 顺 · 顺 则 生 · 逆 则 克 · 此 书 之 精 华 在 于 平 衡 五 行 · 调 和 阴 阳。' },
      { name: '《滴天髓》· 精选', content: '滴 天 髓 · 阐 述 命 理 之 精 微 · 强 调 "顺 势 而 为" · 认 为 命 之 强 弱 不 在 表 面 · 而 在 用 神 之 得 失。\n\n"何 知 其 人 富 · 财 气 通 门 户" · "何 知 其 人 贵 · 官 印 有 根 基" · 此 即 滴 天 髓 核 心 思 想。' },
      { name: '《穷通宝鉴》· 精选', content: '穷 通 宝 鉴 · 专 论 调 候 用 神 · 认 为 十 干 各 有 喜 忌 · 须 依 月 令 调 候 方 成 贵 格。\n\n例 如：甲 木 生 于 冬 月 需 丙 火 · 生 于 夏 月 需 癸 水 · 此 即 调 候 之 道。' },
      { name: '《神峰通考》· 精选', content: '神 峰 通 考 · 张 神 峰 所 著 · 强 调 "病 药 之 说" · 以 用 神 为 药 · 以 忌 神 为 病。\n\n有 病 方 有 药 · 药 到 病 除 则 命 局 完 满 · 此 书 以 临 床 断 命 之 思 路 而 著 名。' },
      { name: '《千里命稿》· 精选', content: '千 里 命 稿 · 民 国 命 理 大 师 韦 千 里 所 著 · 综 合 各 家 之 说 · 形 成 完 整 之 命 理 体 系。' },
      { name: '《子平真诠》· 精选', content: '子 平 真 诠 · 清 代 沈 孝 瞻 所 著 · 专 论 子 平 命 学 · 重 视 旺 衰 强 弱 之 分 析 · 以 财 官 印 食 为 四 大 良 药。' },
      { name: '《渊海子平》· 精选', content: '渊 海 子 平 · 命 理 学 之 根 源 · 集 前 人 之 大 成 · 论 述 子 命 平 格 之 法 则 · 为 后 世 命 学 之 准 绳。' },
      { name: '《命理探源》· 精选', content: '命 理 探 源 · 袁 树 珊 所 著 · 集 古 今 命 理 之 大 成 · 条 理 清 晰 · 适 合 初 学 者 入 门。' },
      { name: '《星平会海》· 精选', content: '星 平 会 海 · 汇 集 子 平 与 果 老 星 宗 两 大 体 系 · 是 命 理 学 之 综 合 性 著 作。' },
      { name: '《兰台妙选》· 精选', content: '兰 台 妙 选 · 专 论 神 煞 · 集 各 家 神 煞 之 说 · 详 细 论 述 各 神 煞 之 吉 凶 与 应 用。' }
    ];
    const items = classics.map(c => `<div class="bazi-block">
      <div class="bazi-block-title">${c.name}</div>
      <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${c.content}</p>
    </div>`).join('');
    ancientResult.innerHTML = items;
  }

  /* ----- 48. 占卜古籍 ----- */
  const divinationBooksResult = document.getElementById('divinationBooksResult');
  if (divinationBooksResult) {
    const divBooks = [
      { name: '《卜筮正宗》· 精选', content: '卜 筮 正 宗 · 清 代 王 洪 绪 删 定 · 集 前 人 之 大 成 · 论 述 六 爻 装 卦 、 世 应 配 卦 、 用 神 配 卦 之 法。\n\n"占 病 卦 中 官 鬼 旺 · 主 沉 疴" · "占 财 卦 中 子 孙 动 · 必 有 喜 事" · 此 即 六 爻 之 核 心 断 卦 法 则。' },
      { name: '《增删卜易》· 精选', content: '增 删 卜 易 · 清 代 李 文 辉 所 著 · 删 繁 就 简 · 论 述 六 爻 简 易 断 法 · 强 调 "用 神 配 卦" 之 思 路。\n\n本 书 被 誉 为 六 爻 简 易 之 圭 臬 · 适 合 初 学 者 入 门 断 卦。' },
      { name: '《梅花易数》· 精选', content: '梅 花 易 数 · 北 宋 邵 雍 所 创 · 以 时 刻 / 报 数 起 卦 · 体 用 生 克 决 吉 凶。\n\n"不 离 不 断 · 变 通 之 谓" · 此 即 梅 花 之 精 髓。' },
      { name: '《断易天机》· 精选', content: '断 易 天 机 · 集 古 今 断 易 之 大 成 · 论 述 六 爻 断 卦 之 各 种 细 节 · 含 装 卦 、 用 神 、 世 应 、 动 变 等。' },
      { name: '《六壬大全》· 精选', content: '六 壬 大 全 · 大 六 壬 之 集 大 成 · 论 述 四 课 三 传 、 天 盘 地 盘 、 十 二 天 将 · 为 大 六 壬 之 准 绳。' },
      { name: '《大六壬探源》· 精选', content: '大 六 壬 探 源 · 阐 述 大 六 壬 之 源 流 · 包 括 月 将 、 贵 人 、 天 乙 之 推 算 方 法。' },
      { name: '《奇门遁甲》· 精选', content: '奇 门 遁 甲 · 融 合 天 文 、 兵 法 、 术 数 · 局 局 有 三 奇 八 门 · 为 古 代 兵 家 之 必 修。' },
      { name: '《太乙金华宗旨》· 精选', content: '太 乙 金 华 宗 旨 · 融 合 道 家 内 丹 与 太 乙 神 数 · 论 述 "性 命 双 修" 之 道。' }
    ];
    divinationBooksResult.innerHTML = divBooks.map(b => `<div class="bazi-block">
      <div class="bazi-block-title">${b.name}</div>
      <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${b.content}</p>
    </div>`).join('');
  }

  /* ----- 49. 风水古籍 ----- */
  const fengshuiBooksResult = document.getElementById('fengshuiBooksResult');
  if (fengshuiBooksResult) {
    const fsBooks = [
      { name: '《阳宅十书》· 精选', content: '阳 宅 十 书 · 明 代 选 录 · 论 述 阳 宅 风 水 之 基 本 法 则 · 强 调 "门 堂 之 气" 与 "宅 命 相 配"。' },
      { name: '《撼龙经》· 精选', content: '撼 龙 经 · 唐 代 杨 筠 松 所 著 · 峦 头 派 风 水 之 圣 经 · 论 龙 脉 、 穴 场 、 砂 水 之 辩 证。' },
      { name: '《催官篇》· 精选', content: '催 官 篇 · 宋 代 赖 文 俊 所 著 · 专 论 阴 宅 龙 穴 · 主 张 "催 官 发 贵" 之 风 水 催 助 之 道。' },
      { name: '《雪心赋》· 精选', content: '雪 心 赋 · 唐 代 卜 则 巍 所 著 · 阐 述 阴 阳 二 气 交 感 之 理 · 强 调 风 水 之 "气" 与 "形" 之 统 一。' },
      { name: '《青囊经》· 精选', content: '青 囊 经 · 秦 汉 时 期 · 風 水 学 之 源 头 · 论 述 天 地 人 三 才 合 一 之 理。' },
      { name: '《葬经》· 精选', content: '葬 经 · 郭 璞 所 著 · 论 述 阴 宅 葬 礼 之 风 水 选 址 · 主 张 "乘 生 气" 之 核 心 思 想。' },
      { name: '《青鸟序》· 精选', content: '青 鸟 序 · 古 代 风 水 名 著 · 强 调 形 势 与 理 气 并 重 · 兼 顾 天 文 与 地 理。' },
      { name: '《博山篇》· 精选', content: '博 山 篇 · 阐 述 阴 阳 二 气 之 交 感 · 论 述 砂 水 、 主 客 、 朝 迎 之 法 则。' },
      { name: '《天玉经》· 精选', content: '天 玉 经 · 江 湖 派 风 水 之 圣 经 · 论 述 三 合 风 水 之 法 则 · 主 张 "生 旺 休 囚" 之 运 用。' },
      { name: '《玄空经》· 精选', content: '玄 空 经 · 玄 空 飞 星 风 水 之 源 · 论 紫 白 九 星 之 飞 布 与 吉 凶 判 断。' }
    ];
    fengshuiBooksResult.innerHTML = fsBooks.map(b => `<div class="bazi-block">
      <div class="bazi-block-title">${b.name}</div>
      <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${b.content}</p>
    </div>`).join('');
  }

  /* ----- 50. 相学古籍 ----- */
  const physiognomyBooksResult = document.getElementById('physiognomyBooksResult');
  if (physiognomyBooksResult) {
    const pxBooks = [
      { name: '《麻衣神相》· 精选', content: '麻 衣 神 相 · 相 学 之 圣 经 · 论 述 面 相 三 停 五 岳 、 十 二 宫 位 · 后 世 相 术 之 根 源。' },
      { name: '《柳庄神相》· 精选', content: '柳 庄 神 相 · 明 代 袁 柳 庄 所 著 · 强 调 "心 性 之 相 较 形 貌 之 相 更 重 要" · 兼 顾 外 在 与 内 在。' },
      { name: '《神相全编》· 精选', content: '神 相 全 编 · 集 古 今 相 学 之 大 成 · 含 面 相 、 手 相 、 骨 相 、 气 色 等 多 种 相 法。' },
      { name: '《冰鉴》· 精选', content: '冰 鉴 · 清 代 曾 国 藩 所 著 · 重 在 "以 神 取 人" · 论 述 识 人 之 道 · 含 面 、 目 、 须 、 语 、 声 等 多 维 度。' },
      { name: '《相理衡真》· 精选', content: '相 理 衡 真 · 论 述 面 相 与 五 行 八 卦 之 关 系 · 主 张 相 不 离 理 · 理 不 离 相。' },
      { name: '《人伦大统赋》· 精选', content: '人 伦 大 统 赋 · 阐 述 识 人 用 人 之 道 · 强 调 "德 兼 才 备" · 兼 顾 外 貌 与 内 涵。' }
    ];
    physiognomyBooksResult.innerHTML = pxBooks.map(b => `<div class="bazi-block">
      <div class="bazi-block-title">${b.name}</div>
      <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${b.content}</p>
    </div>`).join('');
  }

  /* ----- 51. 经典哲思 ----- */
  const philosophyResult = document.getElementById('philosophyResult');
  if (philosophyResult) {
    const phil = [
      { name: '《道德经》· 精选', content: '道 德 经 · 春 秋 老 子 所 著 · 道 家 哲 学 之 源 · "道 可 道 非 常 道" · "上 善 若 水" · "无 为 而 治" 等 名 句 千 古 流 传。\n\n此 经 涵 盖 宇 宙 观 、 人 生 观 、 政 治 观 · 影 响 中 国 数 千 年 之 思 想 文 化。' },
      { name: '《了凡四训》· 精选', content: '了 凡 四 训 · 明 代 袁 了 凡 所 著 · 融 合 命 理 与 佛 家 思 想 · 强 调 "命 由 我 作 · 福 自 求" · 后 被 收 入《了 凡 四 训 · 改 命 之 道》。\n\n"人 之 所 以 不 能 改 命 · 因 为 不 知 命" · 命 运 之 改 变 在 于 自 身 之 修 持。' },
      { name: '《淮南子》· 精选', content: '淮 南 子 · 西 汉 刘 安 等 编 著 · 融 合 道 、 儒 、 法 、 阴 阳 五 行 之 思 想 · 涵 盖 天 文 、 地 理 、 人 事 、 养 生 等 多 个 领 域。' },
      { name: '《周易》· 64 卦要义', content: '周 易 · 中 国 群 经 之 首 · 64 卦 384 爻 · 卦 辞 、 象 辞 、 爻 辞 构 成 完 整 之 哲 学 体 系。\n\n"天 行 健 · 君 子 以 自 强 不 息" · 周 易 之 核 心 思 想 乃 "变 易 、 不 易 、 简 易" 三 易 之 道。' },
      { name: '《阴符经》· 精选', content: '阴 符 经 · 道 家 经 典 · 论 述 天 地 人 三 才 之 道 · "观 天 之 道 · 执 天 之 行" · 强 调 顺 应 自 然 之 道。' },
      { name: '《菜根谭》· 精选', content: '菜 根 谭 · 明 代 洪 应 明 所 著 · 融 合 儒 释 道 三 家 思 想 · 论 处 世 之 道 。\n\n"宠 辱 不 惊 · 闲 看 庭 前 花 开 花 落" · 修 身 齐 家 之 经 典 智 慧。' }
    ];
    philosophyResult.innerHTML = phil.map(b => `<div class="bazi-block">
      <div class="bazi-block-title">${b.name}</div>
      <p style="line-height: 1.9; font-size: 13px; color: var(--ink-1); white-space: pre-line;">${b.content}</p>
    </div>`).join('');
  }

  /* ----- 占卜古籍/风水古籍/相学古籍/经典哲思 合并在 47 块下作为补充 ----- */
  // 已经塞在 47 之中，若有空间可继续扩展
  // 修改 renderBazi：渲染完结果后附加 PDF 按钮
  // 用事件代理：监听点击 PDF 按钮
  document.addEventListener('click', (e) => {
    if (e.target.id === 'baziPdfBtn') {
      // 从当前激活的 bazi 表单取数据
      const fd = new FormData(document.getElementById('baziForm'));
      const data = window.TJMystic.bazi.buildBazi(
        parseInt(fd.get('year'),10), parseInt(fd.get('month'),10),
        parseInt(fd.get('day'),10), parseInt(fd.get('hour'),10),
        parseInt(fd.get('gender'),10)
      );
      openReportWindow('bazi', data);
    }
    if (e.target.id === 'zweiPdfBtn') {
      const fd = new FormData(document.getElementById('zweiForm'));
      const data = window.TJMystic.zwei.buildChart(
        parseInt(fd.get('year'),10), parseInt(fd.get('month'),10),
        parseInt(fd.get('day'),10), parseInt(fd.get('hour'),10),
        parseInt(fd.get('gender'),10)
      );
      if (!data) {
        const el = document.getElementById('zweiResult');
        if (el) el.innerHTML =
          `<div class="pan-empty">该 生 辰 超 出 站 内 农 历 表 覆 盖 范 围（${lunarRangeNote()}），暂无报告可生成。</div>`;
        return;
      }
      openReportWindow('zwei', data);
    }
  });
})();
