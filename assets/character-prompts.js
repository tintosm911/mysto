/* =============================================================================
 * 天机阁 · 道长漫画 AI 资产 Prompt 库
 * -----------------------------------------------------------------------------
 * 用途：为 MiniMax-H3 视频生成 + Matrix 图像生成，产出「角色卡 / 动作片 / 背景片」
 *       三类素材的官方格式 prompt。
 *
 * 架构要点（详见 docs/AI_VIDEO_PIPELINE.md）：
 *   - AI 视频只做「素材层」，一次性生成、长期复用；
 *   - 用户的个性化在「渲染层」由代码实时合成（命盘数据 / 对白 / 配色）；
 *   - 绝不按用户逐次调用 H3（成本不可承受 + 等待 15 分钟）。
 *
 * 用法（浏览器）：
 *   TJCharPrompts.listAssets()      → 全部待生成资产清单
 *   TJCharPrompts.buildClip(id)     → H3 三段式 prompt（可直接喂 submit_video_generation）
 *   TJCharPrompts.buildSheet(id)    → 角色卡图像 prompt（喂 generate_image）
 *
 * 用法（Node / 批量脚本）：
 *   const P = require('./assets/character-prompts.js');
 *   P.listAssets('action').forEach(a => console.log(a.id, P.buildClip(a.id)));
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TJCharPrompts = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------------------------------------------------------------
   * 0. 风格锚点 —— 所有资产共用，这是全站视觉统一的关键
   *    定位：半写实日系网漫 + 中式道门美术，兼顾「逼真生动」与东方神性
   * ------------------------------------------------------------------- */
  var STYLE = [
    'Cinematic Chinese animation feature-film look in the style of a lush hand-painted donghua:',
    'thick opaque brushwork with visible painterly texture, rich saturated color layering,',
    'deep shadow masses lifted by warm bounce light, dramatic high-contrast chiaroscuro,',
    'strong volumetric light shafts and crisp rim lighting, subtle film grain,',
    'dense detail in silk fabric and facial features, anamorphic depth of field,',
    'deep violet and antique gold and cinnabar color grading, reverent cinematic mood, high-detail master artwork.'
  ].join(' ');

  var MUSIC = {
    serene: 'A low sustained erhu drone with a soft guzheng ostinato, slow tempo, swelling gently toward the end.',
    tense: 'A low pipa tremolo pulse over a sustained erhu drone, the rhythm tightening as the clip progresses.',
    warm: 'A gentle guzheng melody with light xiao bamboo flute counter-line, slow and unhurried.',
    none: 'N/A'
  };

  /* ---------------------------------------------------------------------
   * 1. 角色矩阵 —— 7 位角色，覆盖中日台港东南亚 + 西方玄学受众
   *    sheet  : 角色卡（generate_image 出图，用于后续 reference_images 锁一致性）
   *    actions: 动作片（H3 参考模式生成，4-6 秒无缝循环）
   * ------------------------------------------------------------------- */
  var CHARACTERS = [
    {
      id: 'daoshi',
      name: '天机道长',
      en: 'The Celestial Daoist Master',
      role: 'narrator',
      palette: { primary: '#6b46c1', accent: '#d4af37', secondary: '#c0392b' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the right,',
          'an elderly Chinese Daoist immortal with a long white beard and flowing white brows, calm piercing eyes,',
          'wearing a golden lotus crown (lianhua guan) and layered deep violet Daoist robes edged with antique gold embroidery,',
          'a white horsehair whisk (fuchen) resting in his right hand, jade prayer beads at his wrist,',
          'kind yet awe-inspiring expression, upright still posture,',
          'clean deep violet gradient backdrop, soft key light from the upper left, warm gold rim light on beard and robe edges,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'seal',
          cn: '掐诀起手',
          shot: 'The white-bearded elderly Daoist master from the reference stands three-quarter view in a rain-washed mountain temple courtyard at night, lotus crown and deep violet gold-edged robe, horsehair whisk in his right hand. Slow Push In from a medium shot; rain threads fall through lantern light, incense smoke drifts past the lens, golden talisman motes float in the air. He lowers his gaze, then raises his right hand into a two-finger sealing gesture while his left hand steadies the whisk. Deep violet and gold palette, warm lantern rim light catching the wet strands of his beard, shallow depth of field.',
          sound: 'Steady autumn rain drumming on tile roofs and stone flags, a small temple bell tolling once, faint wind through pine branches, the soft hiss of a whisk sweeping, low rolling thunder far off.'
        },
        {
          key: 'whisk',
          cn: '拂尘轻扫',
          shot: 'The white-bearded elderly Daoist master from the reference, waist-up in a dim temple hall lit by hanging lanterns, deep violet gold-edged robe and lotus crown clearly preserved. Static Shot with a slow Arc Shot to the left; he sweeps the white horsehair whisk in a slow horizontal arc, loose golden motes and incense swirl following the motion, his long beard swaying slightly. Deep violet shadows, antique gold highlights, drifting smoke catching the light.',
          sound: 'The soft rhythmic swish of a horsehair whisk through air, distant rain outside wooden shutters, a hanging bronze lamp chiming faintly, slow measured breathing.'
        },
        {
          key: 'gaze',
          cn: '回眸凝视',
          shot: 'Close-up of the white-bearded elderly Daoist master from the reference, face turned slightly toward camera, lotus crown edge and deep violet gold-edged collar visible at the lower frame. Slow Zoom In; his eyes lift and hold, a faint knowing half-smile forms, lantern bokeh drifting behind him. Warm key light across weathered skin, cool violet shadow on the far side, subtle gold catchlight in both eyes.',
          sound: 'A single low drum beat, very quiet room tone with faint wood creak, the soft crackle of an oil lamp, one slow exhale.'
        }
      ]
    },

    {
      id: 'xiangu',
      name: '仙姑',
      en: 'The Immortal Abbess',
      role: 'love',
      palette: { primary: '#3f7f7a', accent: '#d4af37', secondary: '#e8e4d8' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the left,',
          'an elegant Chinese Daoist female abbess in her thirties, pale flawless skin, refined calm features, dark brows,',
          'hair gathered into a high Taoist topknot held by a jade hairpin, loose side strands falling past the jaw,',
          'wearing layered teal-jade and ivory Daoist robes with subtle antique gold lotus embroidery, a jade pendant at the chest,',
          'hands resting together at the waist in a composed gesture, serene aloof expression,',
          'clean muted jade gradient backdrop, soft diffused light, cool rim light on her hair and shoulder,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'prayer',
          cn: '合十静立',
          shot: 'The elegant Daoist female abbess from the reference stands in a moonlit temple colonnade, teal-jade and ivory layered robes with antique gold lotus embroidery, jade hairpin in her high topknot clearly preserved. Slow Pedestal Up from a full shot to a medium shot; she raises her hands from waist level into a formal palms-together gesture before her chest, moonlight spilling across the stone floor, incense haze drifting through the columns. Cool jade and ivory palette with warm gold accents, deep violet night beyond the colonnade.',
          sound: 'Night wind moving through a wooden colonnade, the faint chime of a small brass censer, silk robes rustling as her arms lift, a distant temple drum.'
        },
        {
          key: 'reveal',
          cn: '拂袖显卦',
          shot: 'The elegant Daoist female abbess from the reference, medium shot in a dim shrine interior, teal-jade and ivory Daoist robes and jade hairpin clearly preserved. Slow Arc Shot to the right; she sweeps her wide sleeve aside and a column of pale golden light with drifting talisman glyphs rises from the offering table, illuminating her face from below. Cool jade shadows, warm gold volumetric beam, incense smoke curling through the light.',
          sound: 'The broad whisper of silk sleeve fabric, a rising shimmer of light accompanied by soft resonant bell tones, brass censer smoke hissing faintly, one calm breath.'
        },
        {
          key: 'gaze',
          cn: '垂眸轻叹',
          shot: 'Close-up of the elegant Daoist female abbess from the reference, face angled downward, jade hairpin and the edge of her teal-jade robe visible. Slow Zoom In; her eyelids lower, a quiet sorrow crosses her features, then she raises her gaze to meet the camera with a faint composed smile. Cool diffused light on her skin, soft ivory highlight along her cheekbone, blurred lantern bokeh behind.',
          sound: 'A single low guqin string plucked, quiet fabric shift, one soft exhale, the distant patter of rain on the shrine roof.'
        }
      ]
    },

    {
      id: 'swordsman',
      name: '少年剑客',
      en: 'The Young Swordsman',
      role: 'career',
      palette: { primary: '#4a7ba7', accent: '#d4af37', secondary: '#e8e4d8' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the right,',
          'a Chinese swordsman in his late teens, sharp determined eyes, dark hair bound in a high topknot with a simple cord,',
          'a few loose strands across the forehead, wearing a fitted slate-blue and off-white short martial robe with antique gold trim,',
          'a leather sword harness across the chest, a straight jian sword held low in one hand, plain cloth boots,',
          'lean athletic build, alert forward-leaning posture, resolute expression,',
          'clean slate-blue gradient backdrop, hard directional light from the right, cool moonlit edge light,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'draw',
          cn: '拔剑出鞘',
          shot: 'The young Chinese swordsman from the reference stands in a windy mountain pass at dawn, slate-blue and off-white martial robe and bound topknot clearly preserved. Slow Push In from a medium shot; he grips the jian hilt, draws the straight blade in one clean motion, and settles into a low guard stance as the blade catches a cold white flash of light. Blue-grey dawn palette with warm gold rim light, wind-blown dust and grit, layered mist between distant peaks.',
          sound: 'A sharp metallic ring of a blade leaving its scabbard, high wind across a pass, grit and pebbles shifting underfoot, a held breath released.'
        },
        {
          key: 'posture',
          cn: '执剑独立',
          shot: 'The young Chinese swordsman from the reference, full shot standing alone on a misty cliff edge at dawn, slate-blue and off-white robe fluttering in the wind, jian held point-down. Static Shot with a slow Truck Right; he shifts his weight, lowers the blade, and looks out over the sea of clouds as the wind pulls his robe and loose hair across his shoulder. Cool blue-grey palette, warm gold sunrise rim light, expansive depth.',
          sound: 'Steady high wind across an exposed cliff, cloth and hair snapping in the gust, the faint ring of a blade vibrating, distant rolling thunder.'
        }
      ]
    },

    {
      id: 'masked',
      name: '面具客',
      en: 'The Masked Stranger',
      role: 'shadow',
      palette: { primary: '#1a1424', accent: '#8e7cc3', secondary: '#c0392b' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the left,',
          'a mysterious figure entirely cloaked in layered matte black and deep violet robes, the hood pulled low,',
          'wearing a smooth pale bone-white fox-shaped ceremonial mask with narrow carved eye slits and faint cinnabar markings,',
          'only the lower jaw and thin lips visible beneath the mask, slender hands folded inside wide sleeves,',
          'a single length of dark red cord hanging from the belt,',
          'clean near-black gradient backdrop, a single hard key light from the upper right carving the mask edge, cold violet rim light,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'unmask',
          cn: '抬手摘面',
          shot: 'The masked stranger from the reference stands in a deserted moonlit shrine, black and deep violet layered robes and the pale bone-white fox mask with cinnabar markings clearly preserved. Slow Push In from a medium shot; a hand rises from the wide sleeve and closes around the mask edge, lifting it a few centimeters while the narrow eye slits stay in shadow, incense smoke drifting between camera and figure. Near-black palette with cold violet and bone-white highlights, hard single key light.',
          sound: 'Dry soft cloth of heavy robes shifting, the faint ceramic scrape of a mask edge lifting, wind through an empty shrine, a low sustained drum tone building.'
        },
        {
          key: 'watch',
          cn: '负手而立',
          shot: 'The masked stranger from the reference, medium shot, black and deep violet robes and pale fox mask clearly preserved, standing with hands hidden inside wide sleeves. Static Shot with a slow Arc Shot to the left; the figure stands motionless while a column of dust and light drifts past, robe hems lifting slightly in an unseen draft. Near-black palette, cold violet rim light, single bone-white mask as the focal point.',
          sound: 'Very low room tone, faint cloth movement, a distant hollow temple drum, a slow exhale through a cloth mask.'
        }
      ]
    },

    {
      id: 'foxgirl',
      name: '焰狐灵女',
      en: 'The Crimson Fox Spirit',
      role: 'desire',
      palette: { primary: '#c0392b', accent: '#e67e22', secondary: '#d4af37' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the right,',
          'a striking fox-spirit young woman with long flowing crimson-red hair, sharp amber fox eyes with vertical pupils,',
          'small fox ears emerging through her hair, a mischievous confident smile, pale warm skin,',
          'wearing a short crimson and cinnabar Chinese martial-priestess jacket over a black inner wrap, antique gold clasps,',
          'long black-and-crimson skirt, a slim fox tail curling behind one hip,',
          'clean warm crimson gradient backdrop, warm firelight key light from the lower left, gold rim light on hair and ears,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'foxfire',
          cn: '掌心狐火',
          shot: 'The crimson fox-spirit young woman from the reference stands in a bamboo grove under moonlight, long crimson hair, fox ears, crimson and cinnabar jacket with antique gold clasps clearly preserved. Slow Arc Shot to the right; she opens her palm and a small blue-violet fox-fire blooms above her hand, her hair and jacket hem lifting in the rising heat shimmer, bamboo leaves swirling. Crimson and violet palette with warm gold edge light, moonlight dappling through bamboo.',
          sound: 'A soft crackle of magical flame, bamboo leaves rustling in a gust, the light pop of a paper lantern, soft laughter.'
        },
        {
          key: 'grin',
          cn: '回眸一笑',
          shot: 'Close-up of the crimson fox-spirit young woman from the reference, face turned back toward the camera, fox ears and crimson hair catching warm light, the edge of her cinnabar jacket visible. Slow Zoom In; her amber eyes narrow with a playful grin and one strand of crimson hair falls across her cheek. Warm firelight from below-left, deep violet shadow background, bright gold catchlight in her eyes.',
          sound: 'A light playful laugh, the soft pop of fox-fire, wind through bamboo, a distant wooden flute phrase.'
        }
      ]
    },

    {
      id: 'ninetail',
      name: '九尾狐仙',
      en: 'The Nine-Tailed Fox Immortal',
      role: 'destiny',
      palette: { primary: '#e8e4d8', accent: '#d4af37', secondary: '#8e7cc3' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the left,',
          'an ethereal white fox immortal woman with a delicate human face, pale luminous skin, long silver-white hair bound by a gold hair ribbon,',
          'pointed white fox ears, luminous violet-gold eyes, nine graceful white fox tails fanning behind her shoulders,',
          'wearing flowing ivory and pale silver hanfu-style robes with antique gold cloud embroidery and wide translucent sleeves,',
          'a crescent moon hair ornament, serene otherworldly expression,',
          'clean ivory-to-violet gradient backdrop, soft moonlight key light, luminous gold rim light along hair and tails,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'nine',
          cn: '九尾展开',
          shot: 'The nine-tailed white fox immortal from the reference floats above a still mountain lake at night, ivory and pale silver robes with antique gold cloud embroidery and gold hair ribbon clearly preserved. Slow Pedestal Up and slight Arc Shot; her nine white tails unfurl one after another behind her and fan out in a wide arc, silver hair and wide sleeves drifting, the lake surface reflecting the moon and the pale glow. Ivory, silver and antique gold palette against deep violet night, luminous moonlight.',
          sound: 'A rising harmonic shimmer of layered chimes, wind skimming across a still lake surface, water rippling softly, a low sustained string drone.'
        },
        {
          key: 'bless',
          cn: '拂袖赐福',
          shot: 'The nine-tailed white fox immortal from the reference, medium shot above the still lake, ivory and pale silver robes and gold hair ribbon clearly preserved. Slow Zoom In; she extends one wide sleeve and a column of soft golden light with drifting petal-like motes descends onto the water, raising a ring of ripples. Ivory and antique gold palette, deep violet night, luminous soft light.',
          sound: 'Soft layered chimes and a gentle bowl-bell resonance, water spreading in a wide ripple, a whisper of silk, distant night birds.'
        }
      ]
    },

    {
      id: 'koi',
      name: '锦鲤化灵',
      en: 'The Koi Spirit',
      role: 'fortune',
      palette: { primary: '#e07a3f', accent: '#d4af37', secondary: '#4a7ba7' },
      sheet: {
        aspect_ratio: '9:16',
        resolution: '2K',
        prompt: [
          'Character reference sheet, single character, full upper body, three-quarter view facing slightly to the right,',
          'a young person transformed into a koi spirit, human face with warm gentle features and bright hopeful eyes,',
          'short dark hair wet and slicked back, faint iridescent koi scales glinting along the collarbones and upper arms,',
          'wearing a short vermilion and white shrine-maiden style jacket over a deep blue wrap skirt,',
          'a single vermilion koi scale pendant at the throat, water droplets on the shoulders, calm hopeful expression,',
          'clean vermilion-to-deep-blue gradient backdrop, cool underwater key light from below, warm gold rim light on the scales,',
          'full costume detail visible, no text, no watermark, no extra limbs, hands clearly formed.'
        ].join(' ')
      },
      actions: [
        {
          key: 'leap',
          cn: '锦鲤跃波',
          shot: 'The koi spirit from the reference leaps out of a moonlit shrine pond, vermilion and white jacket and deep blue wrap skirt with iridescent scales clearly preserved. Slow Tracking Shot following the arc; water sheets off the body and breaks into suspended droplets that catch moonlight, the figure rises and turns, hair and skirt trailing the motion. Vermilion, deep blue and silver palette, moonlight, deep violet night.',
          sound: 'A sharp splash breaking the surface of a pond, water streaming and dripping, a bright bell tone, a brief bird call.'
        },
        {
          key: 'wish',
          cn: '托起愿火',
          shot: 'The koi spirit from the reference, medium shot at the edge of a moonlit pond, vermilion and white jacket, deep blue skirt and throat koi-scale pendant clearly preserved. Slow Zoom In; the figure cups both hands and a small warm golden light rises from the palms, droplets falling from the wrists back into the water, a broad smile forming. Vermilion and gold palette against deep blue night, warm light on the face.',
          sound: 'Water dripping steadily from cloth, a soft rising chime, gentle pond lapping, a quiet bright inhale.'
        }
      ]
    }
  ];

  /* ---------------------------------------------------------------------
   * 2. 背景片库 —— 8 段场景，运行时按分镜复用 + 视差合成
   * ------------------------------------------------------------------- */
  var BACKGROUNDS = [
    {
      id: 'bg_temple_rain',
      cn: '夜雨道观',
      shot: 'A Chinese mountain Daoist temple courtyard at night in the rain, viewed head-on from the courtyard gate; wet dark stone flags reflecting warm lantern light, red wooden pillars, a bronze incense burner at the center with a thin column of smoke, tiled roofs with water streaming off the eaves, a single paper lantern swaying. Static Shot with a very slow Push In; rain falls in layers, lantern light flickers and swings, incense smoke rises and bends. Deep violet night, warm gold lantern pools, wet reflections.',
      sound: 'Heavy rain on tiles and stone, water dripping from eaves, the distant ring of a bronze incense bowl, wind moving through the corridor.'
    },
    {
      id: 'bg_cloud_sea',
      cn: '云海仙山',
      shot: 'An endless sea of clouds at dawn seen from a high Chinese mountain peak, distant karst spires rising from the cloud layer, a narrow stone stair and a small pavilion at the cliff edge. Slow Truck Right across the vista; the cloud surface rolls and breathes slowly, the horizon glows from violet to warm amber, mist veils the peaks in sequence. Violet, pearl grey and warm gold dawn palette.',
      sound: 'High thin wind across an open summit, the soft rolling hiss of clouds below, a single distant temple bell.'
    },
    {
      id: 'bg_talisman',
      cn: '符阵结界',
      shot: 'Close view of a floating Daoist talisman array in a dark void: dozens of glowing cinnabar-red paper talismans with black brush strokes suspended in concentric rings around a slowly turning pale gold seal disc, thin luminous threads of energy connecting them. Slow Arc Shot clockwise; the rings rotate at different speeds, the threads pulse and the paper edges flutter. Deep violet void, cinnabar red and antique gold glow, volumetric haze.',
      sound: 'A low pulsing resonance like a struck bowl, the flutter of paper, a rising shimmer of energy threads, a faint electrical hum.'
    },
    {
      id: 'bg_starfield',
      cn: '星河运转',
      shot: 'A vast night sky filled with a luminous river of stars above a dark still lake horizon, a faint purple nebula band and drifting slow-moving star trails. Slow Tilt Up and a gentle Roll Clockwise; stars drift, the nebula band rotates almost imperceptibly, the lake mirrors the star river. Deep violet and indigo palette with cold silver-white star light and faint gold highlights.',
      sound: 'A vast low ambient drone with very slow shimmer, distant wind across a flat plain, one soft chime at the end.'
    },
    {
      id: 'bg_bamboo',
      cn: '月下竹林',
      shot: 'A bamboo grove at night under a bright moon, tall dark bamboo trunks receding into pale mist, a narrow mossy stone path, moonlight making narrow silver shafts between the stalks. Slow Tracking Shot forward along the path; bamboo leaves sway in a slow wave, mist drifts sideways, moonbeams shift across the ground. Deep green-black and silver moonlight palette with faint gold highlights.',
      sound: 'Bamboo knocking gently together, dry leaves rustling, a low sustained flute tone, water dripping somewhere off path.'
    },
    {
      id: 'bg_lantern_hall',
      cn: '灯廊长阶',
      shot: 'A long covered wooden corridor of a Chinese temple at night, rows of hanging red and gold lanterns receding into darkness, polished dark wood pillars, rain visible beyond the railing. Slow Zoom Out; lanterns sway in sequence, their reflections slide across the wet floorboards, darkness deepens toward the far end. Warm gold and cinnabar lantern light against deep violet shadow.',
      sound: 'Rain beyond the railing, the soft creak of hanging lanterns on their hooks, a slow wood groan, distant muffled thunder.'
    },
    {
      id: 'bg_snow_gate',
      cn: '雪夜山门',
      shot: 'A snow-covered mountain gate with two stone lions and a dark tiled gatehouse at night, snow falling steadily, a single red lantern glowing by the doorway, warm light spilling across the snow. Static Shot with a slow Push In; snow falls in layers, drifts on the ground, the lantern glow pulses gently, the stone lions wear snow caps. Deep violet-blue night, warm gold doorway light, pure white snow.',
      sound: 'Fine snow falling with almost no sound, muffled wind across an open slope, the faint creak of a wooden gate, very distant silence.'
    },
    {
      id: 'bg_spirit_tide',
      cn: '灵气潮汐',
      shot: 'An abstract interior void filled with slow luminous spirit-tide: ribbons of pale gold and violet energy flowing like slow underwater currents through darkness, drifting motes rising upward, faint concentric ripples expanding. Slow Push In; the ribbons fold and braid through each other, ripples expand and fade. Deep violet void, pale gold and violet luminous currents, volumetric haze.',
      sound: 'A slow deep breathing resonance, the whisper of moving water far away, soft bell overtones, a shimmering high tone.'
    }
  ];

  /* ---------------------------------------------------------------------
   * 2.1 角色台词库 —— H3 原生音轨对白
   *     格式遵循 H3 官方规范：说话人 ID 与语气在 <d> 之外，
   *     <d> 内只放语言标签 + 原样台词。台词原文不得改写或翻译。
   * ------------------------------------------------------------------- */
  var DIALOGUE_LINES = {
    'act_daoshi_seal': {
      zh: '此局运至三合，你且看那财星动处——说得再准，也须你自己去走。',
      en: 'This chart turns at the three harmonies. Watch where the wealth star moves. Even a perfect reading, you must walk it yourself.'
    },
    'act_daoshi_whisk': {
      zh: '莫慌。乱了的心，扫不干净。',
      en: 'Do not panic. A cluttered heart cannot be swept clean.'
    },
    'act_daoshi_gaze': {
      zh: '你问的这个人，还未走远。',
      en: 'The one you ask about has not gone far.'
    },
    'act_xiangu_prayer': {
      zh: '你所念之人，心中亦有你。',
      en: 'The one you hold in your heart also holds you in theirs.'
    },
    'act_xiangu_reveal': {
      zh: '卦已成形——你问的那一线牵连，未断。',
      en: 'The hexagram is formed. The thread you ask about has not been cut.'
    },
    'act_xiangu_gaze': {
      zh: '命里该来的，不必去催。',
      en: 'What your fate brings needs no rushing.'
    },
    'act_swordsman_draw': {
      zh: '路是自己劈出来的。',
      en: 'The path is cut by your own blade.'
    },
    'act_swordsman_posture': {
      zh: '云开之后，路自会露出来。',
      en: 'When the clouds part, the road shows itself.'
    },
    'act_masked_unmask': {
      zh: '你想知道的那张脸——看了，可就回不去了。',
      en: 'The face you want to know. Once you see it, you cannot go back.'
    },
    'act_masked_watch': {
      zh: '我不说命。我只说选择。',
      en: 'I do not speak of fate. I speak only of choice.'
    },
    'act_foxgirl_foxfire': {
      zh: '想要吗？那就来拿呀——可别后悔。',
      en: 'Want it? Then come and take it. Just do not regret it.'
    },
    'act_foxgirl_grin': {
      zh: '急什么。好东西，都跑不掉的。',
      en: 'Why the rush. The good things never run away.'
    },
    'act_ninetail_nine': {
      zh: '尾巴越多，选择越多。可惜，多数人只敢选一条。',
      en: 'More tails, more choices. Alas, most people dare only one.'
    },
    'act_ninetail_bless': {
      zh: '收下这份福——它不问你配不配。',
      en: 'Accept this blessing. It does not ask if you deserve it.'
    },
    'act_koi_leap': {
      zh: '跃过去，就有你的池子。',
      en: 'Leap, and your own pond is there.'
    },
    'act_koi_wish': {
      zh: '愿望我收下了。剩下的，你自己去许。',
      en: 'I will take your wish. The rest, you must wish for yourself.'
    }
  };

  /* ---------------------------------------------------------------------
   * 3. Prompt 构建器 —— 输出 H3 官方三段式格式
   * ------------------------------------------------------------------- */

  /**
   * 文生视频（T2V）安全化：参考模式（reference_images）的措辞在纯文生模式下
   * 会让模型困惑（"from the reference" 指向不存在的图片），必须剥离。
   * 动作 shot 文本本身已自带完整角色外观描述，剥离后即可独立成立。
   */
  var REF_STRIP = [
    [/\s*from the reference/gi, ''],
    [/\s*,\s*clearly preserved/gi, ''],
    [/\s*clearly preserved/gi, ''],
    [/\s*the character from the reference/gi, 'the character']
  ];

  function toT2V(text) {
    var s = text;
    REF_STRIP.forEach(function (p) { s = s.replace(p[0], p[1]); });
    return s;
  }

  var LANG_TAG = { zh: 'Chinese', en: 'English', ja: 'Japanese', ko: 'Korean', es: 'Spanish' };

  /**
   * 注入对白：说话人 ID 与语气在 <d> 之外，<d> 内只放语言标签 + 原样台词。
   * opts.lang: 'zh' | 'en' | 'ja' | 'ko'；缺省不注入对白。
   */
  function injectDialogue(assetId, shotText, lang, charId) {
    if (!lang) return shotText;
    var line = DIALOGUE_LINES[assetId];
    if (!line) return shotText;
    var text = line[lang] || line.zh;
    if (!text) return shotText;
    var tag = LANG_TAG[lang] || 'Chinese';
    var ch = byId(charId);
    var speaker = ch ? ch.en : 'The speaker';
    return shotText +
      ' ' + speaker + ' (S1) speaks aloud, lips moving clearly and in sync with the words: ' +
      '<d>[' + tag + '] ' + text + '</d>';
  }

  function byId(id) {
    for (var i = 0; i < CHARACTERS.length; i++) {
      if (CHARACTERS[i].id === id) return CHARACTERS[i];
    }
    return null;
  }

  function bgById(id) {
    for (var i = 0; i < BACKGROUNDS.length; i++) {
      if (BACKGROUNDS[i].id === id) return BACKGROUNDS[i];
    }
    return null;
  }

  /** H3 官方格式：integrated_multimodal_description / overall_soundscape / non_diegetic_music */
  function buildClip(assetId, opts) {
    opts = opts || {};
    var music = opts.music || 'serene';
    var musicText = typeof music === 'string' && MUSIC[music] ? MUSIC[music] : music;

    // 形式一：角色动作片
    if (assetId.indexOf('act_') === 0) {
      var parts = assetId.split('_'); // act_<charId>_<actionKey>
      var ch = byId(parts[1]);
      if (!ch) return null;
      var action = null;
      for (var i = 0; i < ch.actions.length; i++) {
        if (ch.actions[i].key === parts[2]) action = ch.actions[i];
      }
      if (!action) return null;
      var shotText = (opts.mode === 't2v') ? toT2V(action.shot) : action.shot;
      shotText = injectDialogue(assetId, shotText, opts.lang, ch.id);
      return [
        'integrated_multimodal_description: [Shot 1] ' + STYLE + ' ' + shotText,
        '',
        'overall_soundscape: ' + action.sound,
        '',
        'non_diegetic_music: ' + musicText
      ].join('\n');
    }

    // 形式二：背景片
    if (assetId.indexOf('bg_') === 0) {
      var bg = bgById(assetId);
      if (!bg) return null;
      return [
        'integrated_multimodal_description: [Shot 1] ' + STYLE + ' ' + bg.shot,
        '',
        'overall_soundscape: ' + bg.sound,
        '',
        'non_diegetic_music: ' + musicText
      ].join('\n');
    }

    // 形式三：独立分镜（多镜头剧情片）
    if (opts.shot) {
      return [
        'integrated_multimodal_description: [Shot 1] ' + STYLE + ' ' + opts.shot,
        '',
        'overall_soundscape: ' + (opts.sound || 'Quiet night ambience with light wind and distant water.'),
        '',
        'non_diegetic_music: ' + musicText
      ].join('\n');
    }

    return null;
  }

  /** 角色卡图像 prompt（喂 generate_image）。统一前置风格锚点，保证 7 张画风一致 */
  function buildSheet(charId) {
    var ch = byId(charId);
    if (!ch) return null;
    return {
      id: 'sheet_' + ch.id,
      charId: ch.id,
      name: ch.name,
      aspect_ratio: ch.sheet.aspect_ratio,
      resolution: ch.sheet.resolution,
      prompt: STYLE + ' ' + ch.sheet.prompt
    };
  }

  /** 全量资产清单：批量生成脚本按这个跑 */
  function listAssets(kind) {
    var out = [];
    CHARACTERS.forEach(function (ch) {
      if (!kind || kind === 'sheet') {
        out.push({
          id: 'sheet_' + ch.id,
          type: 'image',
          charId: ch.id,
          name: ch.name + ' 角色卡',
          aspect_ratio: ch.sheet.aspect_ratio,
          resolution: ch.sheet.resolution,
          prompt: buildSheet(ch.id).prompt,
          needs_sheet_of: null
        });
      }
      if (!kind || kind === 'action') {
        ch.actions.forEach(function (a) {
          out.push({
            id: 'act_' + ch.id + '_' + a.key,
            type: 'video',
            charId: ch.id,
            name: ch.name + ' · ' + a.cn,
            prompt: buildClip('act_' + ch.id + '_' + a.key),
            duration: 6,
            resolution: '768P',
            ratio: '9:16',
            mode: 'reference_images',
            needs_sheet_of: 'sheet_' + ch.id
          });
        });
      }
    });
    if (!kind || kind === 'background') {
      BACKGROUNDS.forEach(function (b) {
        out.push({
          id: b.id,
          type: 'video',
          charId: null,
          name: b.cn,
          prompt: buildClip(b.id),
          duration: 6,
          resolution: '768P',
          ratio: '9:16',
          mode: 'text_to_video',
          needs_sheet_of: null
        });
      });
    }
    return out;
  }

  /** 文生视频资产清单：角色动作片在「尚无角色卡」阶段走 T2V，等角色卡定稿后
   *  再切回 reference_images 参考模式（保证跨镜头一致） */
  function listT2VAssets() {
    var out = [];
    CHARACTERS.forEach(function (ch) {
      ch.actions.forEach(function (a) {
        out.push({
          id: 't2v_' + ch.id + '_' + a.key,
          type: 'video',
          charId: ch.id,
          name: ch.name + ' · ' + a.cn,
          prompt: buildClip('act_' + ch.id + '_' + a.key, { mode: 't2v' }),
          duration: 6,
          resolution: '768P',
          ratio: '9:16',
          mode: 'text_to_video'
        });
      });
    });
    return out;
  }

  return {
    STYLE: STYLE,
    MUSIC: MUSIC,
    CHARACTERS: CHARACTERS,
    BACKGROUNDS: BACKGROUNDS,
    DIALOGUE_LINES: DIALOGUE_LINES,
    injectDialogue: injectDialogue,
    buildClip: buildClip,
    buildSheet: buildSheet,
    listAssets: listAssets,
    listT2VAssets: listT2VAssets,
    toT2V: toT2V,
    byId: byId,
    bgById: bgById
  };
});
