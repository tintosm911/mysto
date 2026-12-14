/* =============================================================================
 * 天机阁 · 神兽签库（神兽抽签 / 每日运势 / 社交徽章）
 * -----------------------------------------------------------------------------
 * 每个神兽都是一条完整的签：签号 / 意象 / 签诗 / 解曰 / 宜忌 / 四维运势 / 批语。
 *
 * 设计原则：
 *   1. 签诗是「引子」不是「答案」——真正的落点在解曰与批语，符合玄学产品心理
 *   2. 宜忌比吉凶更有行动感（用户要的是「我该干什么」）
 *   3. 运势四维（事业/财运/感情/健康）用星级，不用百分数——星级不制造虚假的精确感
 *   4. 每只神兽绑一张素材卡（card id）→ 素材库 forSocial / forInteraction 取用
 *
 * 消费方：
 *   shenshou.html      抽签页（独立，可先跑通再并入主站）
 *   未来：每日运势卡 / 社交分享卡 / chat panel 的角色分支
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TJShenshou = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* 素材卡 id → 与素材库对应 */
  /* family 字段：风格分族（图鉴页分组显示，也是「同族同图」的美术线索）
     cold  冷蓝 3D 渲染线（Blender 质感）
     myth  仙侠海报线（厚涂国漫，带书法题名）
     codex 东方图鉴线（做旧纸 + 解剖图版式）
     folk  民俗线（年画 / 造像摄影）            */
  var SHENSHOU = [
    {
      id: 'qilin',
      name: '青焰麒麟',
      en: 'The Azure Flame Qilin',
      card: 'card_shenshou_qilin',
      family: 'cold',
      color: '#4a8fb0',
      element: '木火',
      rank: '上上',
      title: '守成之器',
      imagery: ['镇守', '权柄', '贵人', '开拓'],
      verse: ['火鬃踏云来，麟阁启金扉。', '近前无险阻，执戟可当威。'],
      reading: '麒麟主守成之器，仁兽也。火鬃照夜，明照暗处。得此签者，眼下所阻非阻于外，而阻于自守之心。',
      good: '进取 · 掌权 · 承责',
      bad: '犹疑 · 争锋 · 轻信',
      stars: { career: 4, wealth: 4, love: 3, health: 4 },
      verdict: '你等的那个位置，是要你自己走上去的。'
    },
    {
      id: 'ninetail',
      name: '星尾九尾狐',
      en: 'The Nine-Tailed Fox Immortal',
      card: 'card_shenshou_ninefox',
      family: 'cold',
      color: '#6b8fd6',
      element: '水金',
      rank: '上吉',
      title: '歧路之问',
      imagery: ['选择', '情感', '迷障', '试探'],
      verse: ['九尾分星宿，一心系一人。', '路岐三处是，尽处自相亲。'],
      reading: '九尾者，歧也。选择多而心不定于其位。三处之岐，非祸，乃问也——问自己究竟要哪一个。',
      good: '定心 · 表白 · 断舍',
      bad: '拖延 · 三心 · 旁听',
      stars: { career: 3, wealth: 3, love: 5, health: 3 },
      verdict: '选择多不是问题，怕的是你把九条尾巴都用来看别人。'
    },
    {
      id: 'dragon',
      name: '玄鳞龙君',
      en: 'The Dark-Scale Dragon',
      card: 'card_shenshou_dragon',
      family: 'cold',
      color: '#5a7fa0',
      element: '土水',
      rank: '上上',
      title: '格局之变',
      imagery: ['破局', '掌舵', '远略', '振翅'],
      verse: ['玄鳞潜九渊，一跃上云端。', '旧法随龙去，新局自天宽。'],
      reading: '龙能潜亦能显。潜时是蛰伏，显时是振翅。此签主格局之变——旧路已到尽头，新路要自己开。',
      good: '破局 · 掌舵 · 远行',
      bad: '恋旧 · 争小利 · 畏变',
      stars: { career: 5, wealth: 4, love: 3, health: 4 },
      verdict: '你守的那套打法，已经赢完了上一个局。'
    },
    {
      id: 'dragonhead',
      name: '龙首镇守',
      en: 'The Dragon Warden',
      card: 'card_shenshou_dragonhead',
      family: 'cold',
      color: '#3f6b85',
      element: '土金',
      rank: '中吉',
      title: '不动之守',
      imagery: ['固本', '护财', '止损', '挡煞'],
      verse: ['龙首镇门前，煞气不相侵。', '守住旧时业，胜过造新名。'],
      reading: '镇守之兽，不求出，只主守。此签不主进取，主你守得住。守不是不动，是知道什么值得不动。',
      good: '守成 · 止损 · 固本',
      bad: '扩张 · 冒进 · 换道',
      stars: { career: 3, wealth: 4, love: 4, health: 5 },
      verdict: '现在不是冲的时候，是扎稳的时候。'
    },
    {
      id: 'caishen',
      name: '财帛星君',
      en: 'The God of Wealth',
      card: 'card_caishen_wucai',
      family: 'folk',
      color: '#c0392b',
      element: '金火',
      title: '聚水之池',
      imagery: ['招财', '进宝', '整合', '结缘'],
      rank: '上吉',
      verse: ['五路财神到，招财进宝时。', '莫嫌来路小，聚处便是池。'],
      reading: '五路财神聚于一堂，主财气辐辏。此签主「合」——多个不起眼的小进项，聚成大池。贪多路窄，聚水成渊。',
      good: '广纳 · 整合 · 结缘',
      bad: '独揽 · 贪快 · 散财',
      stars: { career: 4, wealth: 5, love: 3, health: 4 },
      verdict: '你的财不在远处，在那些你看不上眼的地方。'
    },
    {
      id: 'guanyin',
      name: '观音大士',
      en: 'The Bodhisattva of Compassion',
      card: 'char_guanyin_calm',
      family: 'folk',
      color: '#e8e4d8',
      element: '水木',
      title: '止念之指',
      imagery: ['疗愈', '慈悲', '转圜', '宽和'],
      rank: '吉',
      verse: ['观音垂一指，众生得解时。', '心火如尘拂，念起即慈悲。'],
      reading: '大士手势为「止」。此签主事情本有解，只需你停下来。此签不带吉凶，只带一个动作——静。',
      good: '静心 · 宽和 · 缓行',
      bad: '强求 · 决断 · 追问',
      stars: { career: 3, wealth: 3, love: 4, health: 5 },
      verdict: '这件事不用你现在回答。'
    },
    {
      id: 'medallion',
      name: '青铜龙纹牌',
      en: 'The Bronze Dragon Seal',
      card: 'card_shenshou_medallion',
      family: 'cold',
      color: '#4a7a6a',
      element: '金土',
      title: '本命之符',
      imagery: ['图腾', '身份', '归属', '记号'],
      rank: '符',
      verse: ['龙纹环中坐，此身是本色。', '你的图腾，不必去寻。'],
      reading: '龙纹牌非签，是本命之符。主你有一个属于自己的标识，跟别人像，却不一样。它不预言什么，它只是认出你。',
      good: '认领 · 展示 · 留存',
      bad: '攀比 · 盲从 · 换皮',
      stars: { career: 3, wealth: 3, love: 3, health: 4 },
      verdict: '不用变成谁，你本来就有记号。'
    },

    /* ==================== 仙侠海报线（山海经 / 洪荒） ==================== */
    {
      id: 'jiaoren',
      name: '鲛人',
      en: 'The Siren of the Deep',
      card: 'card_shenshou_jiaoren',
      family: 'myth',
      color: '#7fa8c9',
      element: '水金',
      rank: '上吉',
      title: '泣珠之约',
      imagery: ['许愿', '缠绵', '代价', '眼泪'],
      verse: ['鲛人泣珠织绡衣，碧海无风浪自起。', '一曲终时心事了，劝君莫听第三回。'],
      reading: '鲛人泣血成珠，织绡为衣。得此签者主「以情换物」——你许的愿不是白许的，它会从别处扣回来。此签不主吉凶，主的是代价。',
      good: '坦诚 · 守诺 · 断舍',
      bad: '沉溺 · 反复 · 空许',
      stars: { career: 3, wealth: 2, love: 5, health: 3 },
      verdict: '眼泪是最贵的一种货币。'
    },
    {
      id: 'yingzhao',
      name: '英招',
      en: 'Yingzhao, the Winged Tiger',
      card: 'card_shenshou_yingzhao',
      family: 'myth',
      color: '#c08a4a',
      element: '木土',
      rank: '上吉',
      title: '振翼之机',
      imagery: ['跃迁', '速度', '守门', '志向'],
      verse: ['英招人面虎身翼，一振双翼过云关。', '莫问门内何处好，先问羽上几分闲。'],
      reading: '英招其状如虎而人面，有翼能驱驰万里。得此签者主「速度与离开」——你真正要的从来不是守住，是走出去。此签提醒：跃迁之前先想清楚，跳出去之后回不回得来。',
      good: '决断 · 出发 · 争先',
      bad: '恋栈 · 拖沓 · 畏飞',
      stars: { career: 5, wealth: 3, love: 3, health: 4 },
      verdict: '你不是缺机会，你是缺一次起飞。'
    },
    {
      id: 'zhulong',
      name: '烛龙',
      en: 'Zhulong, the Torch Dragon',
      card: 'card_shenshou_zhulong',
      family: 'myth',
      color: '#a8452e',
      element: '火水',
      rank: '上上',
      title: '睁眼为昼',
      imagery: ['宏愿', '昼夜', '极境', '烛照'],
      verse: ['烛龙衔烛西不寝，睁眼即为天明时。', '人间苦短不足惧，怕的是无人肯持灯。'],
      reading: '烛龙衔烛，睁眼为昼，闭眼为夜。得此签者主「极境与担当」——你盯着的那件事大到没有现成答案。此签不给方法，只给你一句：既然是你在做，那就只能你来扛。',
      good: '承担 · 远志 · 照人',
      bad: '动摇 · 推诿 · 求快',
      stars: { career: 5, wealth: 3, love: 3, health: 2 },
      verdict: '你手里的灯，只能你自己举着。'
    },
    {
      id: 'qilinjin',
      name: '鎏金麒麟',
      en: 'The Gilded Qilin',
      card: 'card_shenshou_qilinjin',
      family: 'myth',
      color: '#c9a227',
      element: '金木',
      rank: '上上',
      title: '祥瑞临门',
      imagery: ['荣光', '门第', '恩宠', '归位'],
      verse: ['鎏金麒麟踏云归，玉阶九级待君衣。', '瑞气不迎庸碌客，只向功成者手里飞。'],
      reading: '麒麟为瑞兽，非有德不现。得此签者主「荣光与门槛」——好运会来，但它挑人。此签提醒：门已经开了，进不进得去，看你这些年做成了什么。',
      good: '守功 · 受任 · 结缘',
      bad: '侥幸 · 攀附 · 轻浮',
      stars: { career: 5, wealth: 4, love: 3, health: 4 },
      verdict: '好运认人，不认愿望。'
    },
    {
      id: 'hun',
      name: '讙',
      en: 'Hun, the One-Eyed Cat',
      card: 'card_shenshou_hun',
      family: 'myth',
      color: '#6a8fa8',
      element: '水木',
      rank: '中吉',
      title: '独目之见',
      imagery: ['洞察', '独见', '夜行', '隐秘'],
      verse: ['讙目独开碧色瞳，夜行三过不闻声。', '人间多少真话在，独见之人才敢听。'],
      reading: '讙三目而人止其声，告之凶吉。得此签者主「知情」——你听到的消息多半是真的，但知道真话是要付代价的。此签主看穿，不主说破。',
      good: '洞察 · 谨慎 · 保密',
      bad: '多嘴 · 直白 · 惊动',
      stars: { career: 4, wealth: 3, love: 3, health: 4 },
      verdict: '看穿，不等于要说破。'
    },
    {
      id: 'luwu',
      name: '陆吾',
      en: 'Luwu, the Tiger Warden',
      card: 'card_shenshou_luwu',
      family: 'myth',
      color: '#b5793a',
      element: '土金',
      rank: '上吉',
      title: '守门之责',
      imagery: ['秩序', '护宅', '边界', '责任'],
      verse: ['陆吾虎首守昆仑，天门石阙不曾扃。', '守得住不算本事，守得住还肯守才是。'],
      reading: '陆吾为昆仑之神，掌天门之锁。得此签者主「边界与秩序」——你最近在考虑要不要守住什么。此签说的是：守住，并且守住得体面。',
      good: '立规 · 守界 · 担当',
      bad: '越界 · 争权 · 松懈',
      stars: { career: 4, wealth: 4, love: 4, health: 5 },
      verdict: '守住不是不动，是知道自己为什么不动。'
    },
    {
      id: 'xiangliu',
      name: '相柳',
      en: 'Xiangliu, the Nine-Headed Serpent',
      card: 'card_shenshou_xiangliu',
      family: 'myth',
      color: '#4f8f7a',
      element: '木水',
      rank: '中吉',
      title: '九首之惑',
      imagery: ['纠葛', '多头', '情债', '择一'],
      verse: ['相柳九首共一身，青碧毒泽陷凡人。', '多头皆说是为你好，须知择一才有生路。'],
      reading: '相柳九首，居南山大泽，出入必为所毒。得此签者主「多头之争」——你同时在做太多件都说得通的事。此签给的动作只有一个：砍到只剩一个。',
      good: '取舍 · 专注 · 断念',
      bad: '贪多 · 摇摆 · 兼收',
      stars: { career: 3, wealth: 2, love: 3, health: 3 },
      verdict: '九个头只会一起把你拖进沼里。'
    },
    {
      id: 'pixiu',
      name: '貔貅',
      en: 'Pixiu, the Gold Devourer',
      card: 'card_shenshou_pixiu',
      family: 'myth',
      color: '#c9a227',
      element: '金土',
      rank: '上上',
      title: '吞金之腹',
      imagery: ['招财', '进宝', '守财', '不出'],
      verse: ['貔貅吞金尾不出，四方来财入我家。', '莫问财从何来路，只问来后你还剩啥。'],
      reading: '貔貅纳四方之财而不外泄。得此签者主「进项与守成」——此签最利求财，但附一条硬规矩：进来的要能留住，出去了要有名目。',
      good: '开源 · 理财 · 守成',
      bad: '散财 · 攀比 · 借债',
      stars: { career: 4, wealth: 5, love: 3, health: 4 },
      verdict: '财进来容易，出去的时候记得慢一点。'
    },
    {
      id: 'xuanwu',
      name: '玄龟负蛇',
      en: 'The Obsidian Tortoise',
      card: 'card_shenshou_xuanwu',
      family: 'myth',
      color: '#3f5f7a',
      element: '水土',
      rank: '中吉',
      title: '负甲之重',
      imagery: ['承载', '隐忍', '长寿', '复合'],
      verse: ['玄龟负甲蛇衔尾，水火相济不相违。', '能扛事的人不必说话，扛得住的时候别开口。'],
      reading: '玄龟者负重者也，蛇者秉权也。得此签者主「承载」——你正替着不止一头的重量。此签不说累不累，只说一句：扛得住，但别一个人扛。',
      good: '稳承 · 兼济 · 养身',
      bad: '硬撑 · 独揽 · 透支',
      stars: { career: 4, wealth: 3, love: 4, health: 5 },
      verdict: '甲是别人给的，别当成自己的力气。'
    },
    {
      id: 'hundun',
      name: '混沌',
      en: 'Hun Dun, the Faceless Chaos',
      card: 'card_shenshou_hundun',
      family: 'myth',
      color: '#b8563a',
      element: '土火',
      rank: '符',
      title: '无面之相',
      imagery: ['混沌', '本原', '无名', '归元'],
      verse: ['混沌如囊无面分，四肢六翼本无形。', '道生一气生万物，万物未生时无名。'],
      reading: '混沌者，天地未分。此签不主吉凶——它主「还没成形」。得此签者当下处在一团说不清的阶段，不必急着给它命名。',
      good: '归零 · 留白 · 蓄势',
      bad: '强名 · 速成 · 定论',
      stars: { career: 3, wealth: 3, love: 3, health: 4 },
      verdict: '现在给它起名字，太早了。'
    },

    /* ==================== 东方图鉴线（四象 · 孟章监兵陵光执明） ==================== */
    {
      id: 'qinglong',
      name: '青龙·孟章',
      en: 'Qinglong, the Azure Warden',
      card: 'card_codex_qinglong',
      family: 'codex',
      color: '#4a8f6a',
      element: '木',
      rank: '上上',
      title: '东方生发',
      imagery: ['生长', '开端', '正东', '甲乙'],
      verse: ['孟章青龙腾碧海，东方甲乙木初生。', '春雷未至先知雨，事在头前已定形。'],
      reading: '青龙为四象之东方，主生发。得此签者主「开始」——你正处在一件事真正启动的当口。此签只说一句：先动，再谈赢。',
      good: '开创 · 生发 · 破局',
      bad: '守旧 · 拖泥 · 自疑',
      stars: { career: 5, wealth: 4, love: 3, health: 4 },
      verdict: '你已经站在春天起头的地方了，别站在门口不动。'
    },
    {
      id: 'baihu',
      name: '白虎·监兵',
      en: 'Baihu, the White Warden',
      card: 'card_codex_baihu',
      family: 'codex',
      color: '#c8c4bc',
      element: '金',
      rank: '上吉',
      title: '西方肃杀',
      imagery: ['决断', '肃杀', '断舍', '肃清'],
      verse: ['监兵白虎啸西风，庚辛金锐不相容。', '该断不断成病，断得干净才是真肃清。'],
      reading: '白虎主西方金，主肃杀决断。得此签者主「切割」——有一件事你已经知道该结束了。此签催你别再拖，拖下去伤的是留下来的自己。',
      good: '断舍 · 决断 · 肃清',
      bad: '拖延 · 心软 · 留患',
      stars: { career: 4, wealth: 4, love: 2, health: 4 },
      verdict: '你知道该断的那件事，别再开会讨论了。'
    },
    {
      id: 'zhuque',
      name: '朱雀·陵光',
      en: 'Zhuque, the Crimson Phoenix',
      card: 'card_codex_zhuque',
      family: 'codex',
      color: '#c0392b',
      element: '火',
      rank: '上上',
      title: '南方重生',
      imagery: ['重生', '扬名', '烈焰', '浴火'],
      verse: ['陵光朱雀燃南天，丙丁火起照人间。', '旧身尽化灰中烬，方是新羽出云间。'],
      reading: '朱雀主南方火，主声名与重生。得此签者主「脱胎」——你要放弃一个旧身份，换一个还没人认得的。此签说：值。',
      good: '蜕变 · 扬名 · 浴火',
      bad: '恋旧 · 求稳 · 怕失',
      stars: { career: 5, wealth: 4, love: 4, health: 3 },
      verdict: '烧掉的那个你，别人早就不指望了。'
    },
    {
      id: 'zhiming',
      name: '玄武·执明',
      en: 'Xuanwu, the Northern Warden',
      card: 'card_codex_xuanwu',
      family: 'codex',
      color: '#41597a',
      element: '水',
      rank: '上吉',
      title: '北方守静',
      imagery: ['守静', '长寿', '蓄势', '收藏'],
      verse: ['执明玄武镇北方，癸亥水沉不争强。', '冬者藏也非怠弱，藏到春来一起放。'],
      reading: '玄武主北方水，主收藏与长寿。得此签者主「藏」——现在不是出手的时候。此签提醒：收敛不是失败，是在等一个更值得的时机。',
      good: '静藏 · 蓄养 · 守身',
      bad: '躁进 · 出手 · 透支',
      stars: { career: 3, wealth: 4, love: 4, health: 5 },
      verdict: '现在最好的动作，是不动。'
    }
  ];

  /* ------------------------------------------------------------------ */

  function byId(id) {
    for (var i = 0; i < SHENSHOU.length; i++) if (SHENSHOU[i].id === id) return SHENSHOU[i];
    return null;
  }

  /** 稳定哈希（同一输入永远同一结果）—— 标准 FNV-1a 32 位
   *  必须与 shenshou-card.js 的 hash() 逐位一致；必须用 Math.imul，
   *  float64 乘法会丢精度、结果与标准 FNV-1a 不符。
   */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  /**
   * 抽签。
   * @param {string} seed  用户标识（生日+姓名等），留空则纯随机
   * @param {boolean} daily true = 今日一签（同 seed 同一天固定）
   */
  function draw(seed, daily) {
    var s = String(seed || '');
    if (daily) {
      var d = new Date();
      s += '|' + d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }
    var pool = SHENSHOU;
    var idx = hash(s) % pool.length;
    return pool[idx];
  }

  /** 每日运势：抽到的神兽 + 由 seed 派生的四维微调 */
  function dailyFortune(seed) {
    var s = draw(seed, true);
    var h = hash(String(seed || '') + 'fortune');
    function wobble(base, off) {
      var v = base + (((h >> off) & 3) - 1);
      return Math.max(1, Math.min(5, v));
    }
    return {
      shenshou: s,
      stars: {
        career: wobble(s.stars.career, 0),
        wealth: wobble(s.stars.wealth, 4),
        love: wobble(s.stars.love, 8),
        health: wobble(s.stars.health, 12)
      },
      lucky: {
        color: ['紫', '青', '金', '朱', '白'][h % 5],
        number: String((h % 9) + 1),
        direction: ['东', '南', '西', '北', '东南', '西南', '东北', '西北'][(h >> 4) % 8]
      }
    };
  }

  /** 神兽图鉴列表（按品级排序：上上 > 上吉 > 吉 > 中吉 > 符） */
  function codex() {
    var order = { '上上': 0, '上吉': 1, '吉': 2, '中吉': 3, '符': 4 };
    return SHENSHOU.slice().sort(function (a, b) { return order[a.rank] - order[b.rank]; });
  }

  /* 风格分族（图鉴页分组） */
  var FAMILY_NAMES = {
    cold: '冷蓝神兽',
    myth: '山海异兽',
    codex: '四象图鉴',
    folk: '民俗正神'
  };
  var FAMILY_ORDER = ['codex', 'myth', 'cold', 'folk'];

  function familyName(f) {
    return FAMILY_NAMES[f] || '其他';
  }

  /** 图鉴按风格分族返回：[{ key, name, items: [...] }] */
  function codexByFamily() {
    var groups = {};
    codex().forEach(function (sh) {
      var k = sh.family || 'folk';
      if (!groups[k]) groups[k] = [];
      groups[k].push(sh);
    });
    return FAMILY_ORDER.filter(function (k) { return groups[k]; })
      .map(function (k) { return { key: k, name: FAMILY_NAMES[k], items: groups[k] }; });
  }

  function stars(n) {
    var s = '';
    for (var i = 1; i <= 5; i++) s += (i <= n ? '★' : '☆');
    return s;
  }

  return {
    SHENSHOU: SHENSHOU,
    byId: byId,
    draw: draw,
    dailyFortune: dailyFortune,
    codex: codex,
    codexByFamily: codexByFamily,
    familyName: familyName,
    stars: stars,
    hash: hash
  };
});
