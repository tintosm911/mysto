/* ==========================================================================
 * 天机阁 · 道长漫画 · 角色库
 * 韩漫 webtoon 风格（大眼、扁平色块、深描边）× 中式道袍造型
 * 纯 SVG，零依赖。API: window.TJComic = { CHAR, renderChar, renderDeco }
 * 画布统一 viewBox="0 0 200 330"，脚底 y=330，头顶 y≈50
 * ========================================================================== */
(function (global) {
  'use strict';

  // ---------- 通用描边色 ----------
  const INK = '#1a1030';

  /* ======================================================================
   * 一、天机道长 —— 主 narrating 角色
   * ==================================================================== */
  const DA0ZHANG = `
<g class="tj-c tj-daozhang">
  <defs>
    <linearGradient id="tjdzRobe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3d3470"/><stop offset="55%" stop-color="#2a2350"/><stop offset="100%" stop-color="#191336"/>
    </linearGradient>
    <linearGradient id="tjdzTrim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#f0c75e"/><stop offset="50%" stop-color="#ffe18a"/><stop offset="100%" stop-color="#d4af37"/>
    </linearGradient>
  </defs>
  <!-- 拂尘尾 -->
  <g opacity=".9">
    <path d="M176 118 q22 -26 16 -50" stroke="#e8e2d0" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M192 70 q-16 -8 -20 8 q-4 16 8 22 q-14 4 -12 18 q16 -2 22 -14 q4 10 16 8 q-8 -10 -2 -20 q-8 6 -16 2 q6 -12 -2 -24 z" fill="#f4f1e6" opacity=".92"/>
  </g>
  <!-- 袍身 -->
  <path d="M100 158 q-40 6 -50 42 q-8 30 -10 78 l-14 46 q56 16 118 0 l-14 -46 q-2 -48 -10 -78 q-10 -36 -50 -42 z" fill="url(#tjdzRobe)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <!-- 金边 -->
  <path d="M100 158 q-40 6 -50 42 q-8 30 -10 78 l-14 46 q56 16 118 0 l-14 -46 q-2 -48 -10 -78 q-10 -36 -50 -42 z" fill="none" stroke="url(#tjdzTrim)" stroke-width="2.4" stroke-dasharray="7 6" opacity=".85"/>
  <!-- 交领 -->
  <path d="M78 162 q22 26 44 0 l-8 34 q-14 12 -28 0 z" fill="#f3ecdc" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <!-- 腰带 -->
  <rect x="66" y="228" width="68" height="13" rx="4" fill="url(#tjdzTrim)" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="100" cy="234" r="5" fill="#b8901f" stroke="${INK}" stroke-width="1.8"/>
  <!-- 手 -->
  <ellipse cx="46" cy="222" rx="10" ry="12" fill="#f0d3b4" stroke="${INK}" stroke-width="2.4" transform="rotate(-14 46 222)"/>
  <ellipse cx="156" cy="216" rx="10" ry="12" fill="#f0d3b4" stroke="${INK}" stroke-width="2.4" transform="rotate(12 156 216)"/>
  <!-- 拂尘柄 -->
  <path d="M156 216 L178 128" stroke="#8a5a2b" stroke-width="5" stroke-linecap="round"/>
  <path d="M156 216 L178 128" stroke="#c98d4a" stroke-width="2" stroke-linecap="round" opacity=".7"/>
  <!-- 头 -->
  <ellipse cx="100" cy="116" rx="30" ry="34" fill="#f3d9c0" stroke="${INK}" stroke-width="3"/>
  <!-- 耳 -->
  <ellipse cx="71" cy="120" rx="6" ry="9" fill="#eec7aa" stroke="${INK}" stroke-width="2"/>
  <ellipse cx="129" cy="120" rx="6" ry="9" fill="#eec7aa" stroke="${INK}" stroke-width="2"/>
  <!-- 莲花冠 -->
  <path d="M66 96 q34 -14 68 0 l-4 -22 q-30 -12 -60 0 z" fill="#2a2350" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <g fill="url(#tjdzTrim)" stroke="${INK}" stroke-width="1.8">
    <path d="M100 44 q10 -14 18 -4 q-8 2 -12 8 q-4 -6 -12 -8 q8 -10 18 4 z"/>
    <path d="M74 52 q-8 -12 2 -16 q4 6 8 10 q-5 -1 -10 6 z"/>
    <path d="M126 52 q8 -12 -2 -16 q-4 6 -8 10 q5 -1 10 6 z"/>
  </g>
  <path d="M66 96 q34 -14 68 0" fill="none" stroke="url(#tjdzTrim)" stroke-width="2.6"/>
  <!-- 眉眼（睿智下垂） -->
  <path d="M80 112 q9 -7 18 -1" stroke="#5b4a7a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M120 112 q-9 -7 -18 -1" stroke="#5b4a7a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M82 122 q8 6 16 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <path d="M118 122 q-8 6 -16 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <!-- 髭须 -->
  <path d="M92 132 q8 5 16 0 q-2 12 -8 14 q-6 -2 -8 -14 z" fill="#e9e4d6" stroke="${INK}" stroke-width="1.8"/>
  <!-- 长髯 -->
  <path d="M84 138 q16 10 32 0 q4 44 -10 74 q-6 12 -12 0 q-14 -30 -10 -74 z" fill="#f4f1e6" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M92 152 q8 5 16 0 M91 168 q9 5 18 0 M94 186 q6 4 12 0" stroke="#c9c3b3" stroke-width="1.8" fill="none" stroke-linecap="round"/>
</g>`;

  /* ======================================================================
   * 二、少年剑客 —— 比肩 / 食神 / 劫财 性格
   * ==================================================================== */
  const SWORDSMAN = `
<g class="tj-c tj-swordsman">
  <defs>
    <linearGradient id="tjjsRobe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#faf5e6"/><stop offset="70%" stop-color="#ece3cd"/><stop offset="100%" stop-color="#d8cdb2"/>
    </linearGradient>
  </defs>
  <!-- 剑鞘（背后斜插） -->
  <path d="M52 250 L22 96" stroke="#3b2a1c" stroke-width="11" stroke-linecap="round"/>
  <path d="M52 250 L22 96" stroke="#6b4a2e" stroke-width="5" stroke-linecap="round" opacity=".8"/>
  <path d="M27 112 L18 84" stroke="#d4af37" stroke-width="13" stroke-linecap="round"/>
  <path d="M18 84 L12 66" stroke="#dfe3ea" stroke-width="3" stroke-linecap="round"/>
  <!-- 袍 -->
  <path d="M100 160 q-38 8 -46 46 q-6 28 -8 66 l-12 52 q52 14 112 0 l-12 -52 q-2 -38 -8 -66 q-8 -38 -46 -46 z" fill="url(#tjjsRobe)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <!-- 内衬红 -->
  <path d="M78 164 q22 26 44 0 l-10 32 q-12 10 -24 0 z" fill="#b8332a" stroke="${INK}" stroke-width="2.4"/>
  <path d="M100 196 l0 76" stroke="#c94a3c" stroke-width="2.6" opacity=".55"/>
  <!-- 腰封 -->
  <rect x="64" y="222" width="72" height="15" rx="5" fill="#b8332a" stroke="${INK}" stroke-width="2.6"/>
  <path d="M64 229 q36 8 72 0" stroke="#e2685a" stroke-width="2" fill="none" opacity=".7"/>
  <!-- 飘带 -->
  <path d="M60 240 q-16 26 -8 52 q14 -18 20 -46 z" fill="#c23a2e" stroke="${INK}" stroke-width="2.2"/>
  <!-- 手 -->
  <ellipse cx="50" cy="216" rx="10" ry="12" fill="#f2d3b0" stroke="${INK}" stroke-width="2.4" transform="rotate(-16 50 216)"/>
  <ellipse cx="150" cy="210" rx="10" ry="12" fill="#f2d3b0" stroke="${INK}" stroke-width="2.4" transform="rotate(14 150 210)"/>
  <!-- 头 -->
  <ellipse cx="100" cy="114" rx="31" ry="34" fill="#f4d6b4" stroke="${INK}" stroke-width="3"/>
  <!-- 耳 -->
  <ellipse cx="70" cy="118" rx="5.5" ry="8.5" fill="#ecc5a2" stroke="${INK}" stroke-width="2"/>
  <ellipse cx="130" cy="118" rx="5.5" ry="8.5" fill="#ecc5a2" stroke="${INK}" stroke-width="2"/>
  <!-- 高马尾 -->
  <path d="M128 82 q30 -6 40 16 q-10 -6 -18 -2 q14 10 8 26 q-8 -12 -20 -12 q-12 -2 -14 -14 z" fill="#20192f" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <path d="M120 74 q14 -8 22 4 q-12 -4 -22 2 z" fill="#b8332a" stroke="${INK}" stroke-width="2"/>
  <!-- 发型 -->
  <path d="M68 106 q-4 -38 32 -42 q36 -4 34 42 q-6 -20 -18 -24 q-14 10 -30 6 q-14 -4 -18 18 z" fill="#20192f" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <!-- 挑染红 -->
  <path d="M74 82 q10 -14 26 -12 q-14 8 -18 20 z" fill="#b8332a" opacity=".85"/>
  <!-- 眼（大） -->
  <ellipse cx="88" cy="116" rx="9" ry="11" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="113" cy="116" rx="9" ry="11" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="89" cy="118" r="5.4" fill="#3a2a52"/><circle cx="114" cy="118" r="5.4" fill="#3a2a52"/>
  <circle cx="91" cy="115" r="2" fill="#fff"/><circle cx="116" cy="115" r="2" fill="#fff"/>
  <!-- 眉 -->
  <path d="M80 102 q9 -6 17 -1" stroke="#20192f" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <path d="M121 102 q-9 -6 -17 -1" stroke="#20192f" stroke-width="3.4" fill="none" stroke-linecap="round"/>
  <!-- 笑 -->
  <path d="M91 133 q9 9 19 -1" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
  <!-- 腮红 -->
  <ellipse cx="79" cy="128" rx="6" ry="3.4" fill="#e8927f" opacity=".55"/>
  <ellipse cx="122" cy="128" rx="6" ry="3.4" fill="#e8927f" opacity=".55"/>
</g>`;

  /* ======================================================================
   * 三、面具客 —— 七杀 / 偏印 / 正官 性格
   * ==================================================================== */
  const MASKED = `
<g class="tj-c tj-masked">
  <defs>
    <linearGradient id="tjmjCloak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#241b3f"/><stop offset="60%" stop-color="#171227"/><stop offset="100%" stop-color="#0e0a1b"/>
    </linearGradient>
  </defs>
  <!-- 披风 -->
  <path d="M100 156 q-46 10 -58 52 q-10 34 -12 76 l-10 40 q66 18 140 0 l-10 -40 q-2 -42 -12 -76 q-12 -42 -58 -52 z" fill="url(#tjmjCloak)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <!-- 紫内衬 -->
  <path d="M74 160 q26 30 52 0 l-12 44 q-14 12 -28 0 z" fill="#4a1f7a" stroke="${INK}" stroke-width="2.6"/>
  <path d="M100 204 l0 90" stroke="#6b46c1" stroke-width="2" opacity=".4"/>
  <!-- 高领 -->
  <path d="M72 158 q28 -22 56 0 l-6 -18 q-22 -16 -44 0 z" fill="#0e0a1b" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
  <!-- 手 -->
  <ellipse cx="46" cy="222" rx="9.5" ry="11.5" fill="#d8c3b4" stroke="${INK}" stroke-width="2.4" transform="rotate(-14 46 222)"/>
  <ellipse cx="154" cy="222" rx="9.5" ry="11.5" fill="#d8c3b4" stroke="${INK}" stroke-width="2.4" transform="rotate(14 154 222)"/>
  <!-- 头 -->
  <ellipse cx="100" cy="114" rx="29" ry="33" fill="#d8c3b4" stroke="${INK}" stroke-width="3"/>
  <!-- 银发 -->
  <path d="M70 108 q-2 -40 30 -44 q32 -4 32 44 q-4 -22 -14 -26 q-16 12 -34 8 q-12 -3 -14 18 z" fill="#b9bcc9" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M126 92 q16 8 14 34 q6 -30 -4 -40 z" fill="#9aa0b0" stroke="${INK}" stroke-width="2.2"/>
  <!-- 面具（覆眼鼻） -->
  <path d="M68 104 q32 -12 64 0 l-6 22 q-8 14 -26 14 q-18 0 -26 -14 z" fill="#100c1e" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M70 108 q30 -9 60 0" stroke="#4a1f7a" stroke-width="2" fill="none" opacity=".8"/>
  <!-- 面具上的裂痕 -->
  <path d="M96 102 l4 12 l-6 10 l7 8" stroke="#6b46c1" stroke-width="1.8" fill="none" opacity=".7"/>
  <!-- 面具下露出的嘴 -->
  <path d="M91 146 q9 5 18 0" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
  <!-- 下颌阴影 -->
  <path d="M82 152 q18 12 36 0" stroke="#b09c8f" stroke-width="1.6" fill="none" opacity=".6"/>
</g>`;

  /* ======================================================================
   * 四、红发少女 —— 正财 / 食神 / 桃花 性格
   * ==================================================================== */
  const GIRL = `
<g class="tj-c tj-girl">
  <defs>
    <linearGradient id="tjglTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fbe4ea"/><stop offset="100%" stop-color="#f2c3cf"/>
    </linearGradient>
    <linearGradient id="tjglSkirt" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#e8a8bd"/><stop offset="100%" stop-color="#c9749a"/>
    </linearGradient>
  </defs>
  <!-- 双马尾 -->
  <path d="M74 84 q-26 4 -30 30 q-4 26 12 36 q-6 -18 4 -30 q-12 4 -10 -14 q10 8 22 2 z" fill="#d0563a" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M126 84 q26 4 30 30 q4 26 -12 36 q6 -18 -4 -30 q12 4 10 -14 q-10 8 -22 2 z" fill="#d0563a" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M76 86 q-12 2 -16 12" stroke="#f0c75e" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M124 86 q12 2 16 12" stroke="#f0c75e" stroke-width="5" fill="none" stroke-linecap="round"/>
  <!-- 上襦 -->
  <path d="M100 158 q-36 8 -44 44 q-4 24 -6 50 l62 0 l62 0 q-2 -26 -6 -50 q-8 -36 -44 -44 z" fill="url(#tjglTop)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <!-- 交领 -->
  <path d="M80 162 q20 24 40 0 l-8 28 q-12 10 -24 0 z" fill="#fff6f8" stroke="${INK}" stroke-width="2.4"/>
  <!-- 广袖 -->
  <path d="M58 200 q-18 22 -14 46 q22 -6 34 -26 z" fill="url(#tjglTop)" stroke="${INK}" stroke-width="2.6"/>
  <path d="M142 200 q18 22 14 46 q-22 -6 -34 -26 z" fill="url(#tjglTop)" stroke="${INK}" stroke-width="2.6"/>
  <!-- 裙 -->
  <path d="M50 250 q50 10 100 0 l10 66 q-60 12 -120 0 z" fill="url(#tjglSkirt)" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M62 268 q38 8 76 0 M58 288 q42 8 84 0" stroke="#f7d6e0" stroke-width="2" fill="none" opacity=".55"/>
  <!-- 金腰带 -->
  <rect x="66" y="240" width="68" height="12" rx="4" fill="#f0c75e" stroke="${INK}" stroke-width="2.4"/>
  <!-- 手 -->
  <ellipse cx="54" cy="222" rx="9.5" ry="11" fill="#f6d9bd" stroke="${INK}" stroke-width="2.4" transform="rotate(-14 54 222)"/>
  <ellipse cx="146" cy="222" rx="9.5" ry="11" fill="#f6d9bd" stroke="${INK}" stroke-width="2.4" transform="rotate(14 146 222)"/>
  <!-- 头 -->
  <ellipse cx="100" cy="112" rx="30" ry="33" fill="#f6d9bd" stroke="${INK}" stroke-width="3"/>
  <ellipse cx="70" cy="116" rx="5.5" ry="8" fill="#eec7aa" stroke="${INK}" stroke-width="2"/>
  <ellipse cx="130" cy="116" rx="5.5" ry="8" fill="#eec7aa" stroke="${INK}" stroke-width="2"/>
  <!-- 刘海 -->
  <path d="M70 106 q-2 -38 30 -40 q32 -2 30 40 q-6 -18 -18 -22 q-16 12 -30 8 q-10 -4 -12 14 z" fill="#d0563a" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M84 72 q14 -6 26 2 q-16 -2 -26 6 z" fill="#f08a63" opacity=".7"/>
  <!-- 大眼 -->
  <ellipse cx="88" cy="114" rx="9.5" ry="12" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="113" cy="114" rx="9.5" ry="12" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="89" cy="116" r="6" fill="#7a3b5e"/><circle cx="114" cy="116" r="6" fill="#7a3b5e"/>
  <circle cx="91.5" cy="112" r="2.4" fill="#fff"/><circle cx="116.5" cy="112" r="2.4" fill="#fff"/>
  <circle cx="86" cy="120" r="1.4" fill="#fff"/><circle cx="111" cy="120" r="1.4" fill="#fff"/>
  <!-- 眉 -->
  <path d="M79 99 q9 -6 18 -2" stroke="#a8432c" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <path d="M122 99 q-9 -6 -18 -2" stroke="#a8432c" stroke-width="3.2" fill="none" stroke-linecap="round"/>
  <!-- 笑 -->
  <path d="M90 131 q10 10 21 -2" stroke="${INK}" stroke-width="2.8" fill="none" stroke-linecap="round"/>
  <!-- 腮红 -->
  <ellipse cx="78" cy="126" rx="6.5" ry="3.6" fill="#ef8ba0" opacity=".6"/>
  <ellipse cx="123" cy="126" rx="6.5" ry="3.6" fill="#ef8ba0" opacity=".6"/>
  <!-- 发饰 -->
  <path d="M124 76 q10 -8 16 0 q-8 -3 -16 4 z" fill="#f0c75e" stroke="${INK}" stroke-width="1.6"/>
</g>`;

  /* ======================================================================
   * 五、九尾狐仙 —— 正官 / 正印 性格
   * ==================================================================== */
  const FOX = `
<g class="tj-c tj-fox">
  <defs>
    <radialGradient id="tjfxTail" cx="50%" cy="90%" r="80%">
      <stop offset="0%" stop-color="#fff8ef"/><stop offset="60%" stop-color="#f6e2d0"/><stop offset="100%" stop-color="#e3bfa8"/>
    </radialGradient>
  </defs>
  <!-- 九尾 -->
  <g opacity=".96">
    <path d="M100 268 q-56 6 -74 -34 q-8 -18 4 -34 q10 18 26 22 q-14 -22 -4 -42 q12 18 28 22 q-12 -24 0 -44 q14 20 28 20 q6 -26 22 -38 q0 28 12 44 q14 -20 26 -24 q-8 26 2 44 q16 -12 24 -24 q2 24 -12 42 q18 -6 26 -24 q10 22 -4 42 q-14 32 -66 26 z" fill="url(#tjfxTail)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M56 250 q-14 -16 -10 -34 M78 244 q-8 -22 0 -42 M100 240 q0 -26 8 -44 M122 244 q8 -22 0 -42 M144 250 q14 -16 10 -34" stroke="#d9a98f" stroke-width="2" fill="none" opacity=".8"/>
  </g>
  <!-- 袍 -->
  <path d="M100 156 q-34 8 -42 42 q-4 22 -6 44 l-8 50 q50 14 112 0 l-8 -50 q-2 -22 -6 -44 q-8 -34 -42 -42 z" fill="#fdf6ec" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M80 160 q20 24 40 0 l-8 28 q-12 10 -24 0 z" fill="#c9a227" stroke="${INK}" stroke-width="2.4"/>
  <path d="M100 200 l0 92" stroke="#e0cf9a" stroke-width="2.4" opacity=".7"/>
  <rect x="68" y="238" width="64" height="11" rx="4" fill="#c9a227" stroke="${INK}" stroke-width="2.2"/>
  <!-- 手 -->
  <ellipse cx="54" cy="216" rx="9.5" ry="11" fill="#f8e3cd" stroke="${INK}" stroke-width="2.4" transform="rotate(-14 54 216)"/>
  <ellipse cx="146" cy="216" rx="9.5" ry="11" fill="#f8e3cd" stroke="${INK}" stroke-width="2.4" transform="rotate(14 146 216)"/>
  <!-- 头 -->
  <ellipse cx="100" cy="112" rx="29" ry="31" fill="#fdf7ee" stroke="${INK}" stroke-width="3"/>
  <!-- 狐耳 -->
  <path d="M76 88 q-6 -26 10 -28 q10 -2 12 24 z" fill="#fdf7ee" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M124 88 q6 -26 -10 -28 q-10 -2 -12 24 z" fill="#fdf7ee" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M81 84 q-2 -14 5 -15 q5 0 6 13 z" fill="#e8a9a9" opacity=".8"/>
  <path d="M119 84 q2 -14 -5 -15 q-5 0 -6 13 z" fill="#e8a9a9" opacity=".8"/>
  <!-- 额印 -->
  <path d="M100 84 q6 6 0 12 q-6 -6 0 -12 z" fill="#d4564f" opacity=".9"/>
  <!-- 狐狸眼（媚） -->
  <path d="M80 112 q9 -8 18 -1 q-8 10 -18 1 z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M120 112 q-9 -8 -18 -1 q8 10 18 1 z" fill="#fff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <circle cx="90" cy="112" r="4.6" fill="#c8952e"/><circle cx="110" cy="112" r="4.6" fill="#c8952e"/>
  <circle cx="91.5" cy="110" r="1.6" fill="#fff"/><circle cx="111.5" cy="110" r="1.6" fill="#fff"/>
  <!-- 鼻吻 -->
  <path d="M100 118 l-4 5 l4 4 l4 -4 z" fill="#3a2a3f"/>
  <path d="M92 132 q8 6 16 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <!-- 腮红 -->
  <ellipse cx="80" cy="124" rx="6" ry="3.4" fill="#e8908a" opacity=".55"/>
  <ellipse cx="120" cy="124" rx="6" ry="3.4" fill="#e8908a" opacity=".55"/>
  <!-- 发髻 -->
  <path d="M132 92 q12 -8 16 2 q-10 -4 -16 4 z" fill="#c9a227" stroke="${INK}" stroke-width="1.8"/>
</g>`;

  /* ======================================================================
   * 六、锦鲤化灵 —— 印绶 / 比劫 性格（复用许愿池锦鲤血统）
   * ==================================================================== */
  const KOI = `
<g class="tj-c tj-koi">
  <defs>
    <linearGradient id="tjkoiBody" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#7f1d1d"/><stop offset="38%" stop-color="#dc2626"/>
      <stop offset="56%" stop-color="#fff5f5"/><stop offset="74%" stop-color="#dc2626"/>
      <stop offset="100%" stop-color="#7f1d1d"/>
    </linearGradient>
  </defs>
  <!-- 大尾（化灵飘带） -->
  <path d="M100 262 q-46 12 -66 -14 q-12 -16 -4 -34 q10 18 26 18 q-16 -20 -8 -40 q14 18 30 20 q-8 -22 6 -38 q8 22 24 26 q6 -22 22 -30 q-4 24 6 40 q16 -14 26 -24 q0 24 -12 40 q18 -4 28 -20 q8 22 -4 40 q-16 30 -70 22 z" fill="url(#tjkoiBody)" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round" opacity=".95"/>
  <path d="M60 264 q-14 -12 -12 -30 M84 270 q-10 -20 -4 -38 M108 270 q2 -24 10 -40 M130 264 q12 -14 12 -32" stroke="#ffd9d9" stroke-width="2" fill="none" opacity=".55"/>
  <!-- 人形上身 -->
  <path d="M100 152 q-30 8 -36 38 q-4 20 -4 40 l-6 40 q44 12 92 0 l-6 -40 q0 -20 -4 -40 q-6 -30 -36 -38 z" fill="#221a3d" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M84 156 q16 20 32 0 l-6 24 q-10 8 -20 0 z" fill="#f4ecdc" stroke="${INK}" stroke-width="2.4"/>
  <rect x="72" y="226" width="56" height="10" rx="4" fill="#f0c75e" stroke="${INK}" stroke-width="2.2"/>
  <!-- 手 -->
  <ellipse cx="60" cy="206" rx="8.5" ry="10" fill="#f6dcc2" stroke="${INK}" stroke-width="2.4" transform="rotate(-14 60 206)"/>
  <ellipse cx="140" cy="206" rx="8.5" ry="10" fill="#f6dcc2" stroke="${INK}" stroke-width="2.4" transform="rotate(14 140 206)"/>
  <!-- 鲤鱼头 -->
  <ellipse cx="100" cy="112" rx="31" ry="29" fill="#fdf3ea" stroke="${INK}" stroke-width="3"/>
  <!-- 红斑 -->
  <path d="M76 100 q12 -12 24 -4 q-14 4 -18 14 q-8 -2 -6 -10 z" fill="#dc2626" opacity=".9"/>
  <path d="M108 118 q14 -6 20 6 q-10 -2 -14 4 q-8 -4 -6 -10 z" fill="#dc2626" opacity=".9"/>
  <!-- 鳍 -->
  <path d="M100 84 q10 -14 18 -4 q-8 2 -12 8 q-4 -6 -12 -8 q8 -10 18 4 z" fill="#f0c75e" stroke="${INK}" stroke-width="2"/>
  <path d="M70 106 q-14 4 -14 16 q8 -6 16 -6 z" fill="#f0c75e" stroke="${INK}" stroke-width="1.8"/>
  <path d="M130 106 q14 4 14 16 q-8 -6 -16 -6 z" fill="#f0c75e" stroke="${INK}" stroke-width="1.8"/>
  <!-- 大眼 -->
  <ellipse cx="88" cy="110" rx="10" ry="11" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <ellipse cx="113" cy="110" rx="10" ry="11" fill="#fff" stroke="${INK}" stroke-width="2.4"/>
  <circle cx="89" cy="112" r="6" fill="#3a2a52"/><circle cx="114" cy="112" r="6" fill="#3a2a52"/>
  <circle cx="91.5" cy="108" r="2.4" fill="#fff"/><circle cx="116.5" cy="108" r="2.4" fill="#fff"/>
  <!-- 须 -->
  <path d="M86 128 q-12 8 -14 22 M114 128 q12 8 14 22" stroke="#d4af37" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <!-- 嘴 -->
  <path d="M94 132 q6 5 12 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  <ellipse cx="78" cy="122" rx="5.5" ry="3" fill="#ef8ba0" opacity=".5"/>
  <ellipse cx="123" cy="122" rx="5.5" ry="3" fill="#ef8ba0" opacity=".5"/>
</g>`;

  const CHAR = {
    daozhang:  { name: '天机道长', svg: DA0ZHANG, tone: 'guider',  desc: '执拂尘，掌全局，批点收束' },
    swordsman: { name: '少年剑客', svg: SWORDSMAN, tone: 'bold',    desc: '爽朗果决，行动先于思虑' },
    masked:    { name: '面具客',   svg: MASKED,   tone: 'cold',    desc: '冷峻多思，言少而重' },
    girl:      { name: '红发少女', svg: GIRL,     tone: 'warm',    desc: '细腻感性，善察人心' },
    fox:       { name: '九尾狐仙', svg: FOX,      tone: 'mystic',  desc: '灵动飘忽，一语点破' },
    koi:       { name: '锦鲤化灵', svg: KOI,      tone: 'gentle',  desc: '温和宽厚，指向生机' }
  };

  /* ======================================================================
   * 场景装饰（背景层）
   * ==================================================================== */
  const DECO = {
    clouds: `<g class="tj-deco tj-clouds" opacity=".5">
      <path d="M0 60 q30 -22 62 -6 q26 -18 54 0 q34 -12 56 8 q28 -8 48 8 v-70 h-220 z" fill="#fff" opacity=".16"/>
      <path d="M20 128 q34 -20 68 -4 q30 -16 60 2 q32 -10 52 10 v-50 h-180 z" fill="#fff" opacity=".1"/>
    </g>`,
    moon: `<g class="tj-deco" opacity=".85">
      <circle cx="164" cy="62" r="30" fill="#fff8e0" opacity=".9"/>
      <circle cx="164" cy="62" r="46" fill="#fff8e0" opacity=".12"/>
      <circle cx="176" cy="54" r="24" fill="currentColor" opacity=".12"/>
    </g>`,
    mountains: `<g class="tj-deco" opacity=".6">
      <path d="M-10 330 L52 208 L92 268 L136 190 L206 330 z" fill="currentColor" opacity=".22"/>
      <path d="M60 330 L120 232 L166 288 L206 236 L250 330 z" fill="currentColor" opacity=".16"/>
    </g>`,
    bamboo: `<g class="tj-deco" opacity=".5">
      <g stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".4" fill="none">
        <path d="M34 330 V96 M34 150 h-22 M34 196 h22 M34 246 h-24 M168 330 V120 M168 176 h22 M168 230 h-20"/>
      </g>
    </g>`,
    plum: `<g class="tj-deco" opacity=".65">
      <g fill="currentColor">
        <circle cx="42" cy="52" r="6"/><circle cx="58" cy="40" r="5"/><circle cx="30" cy="34" r="4.5"/>
        <circle cx="166" cy="90" r="5.5"/><circle cx="182" cy="76" r="4.5"/><circle cx="152" cy="68" r="4"/>
        <circle cx="128" cy="42" r="5"/>
      </g>
    </g>`,
    waves: `<g class="tj-deco" opacity=".4">
      <path d="M0 292 q30 -14 60 0 q30 14 60 0 q30 -14 60 0 q30 14 60 0 v40 h-240 z" fill="currentColor" opacity=".3"/>
      <path d="M0 312 q30 -12 60 0 q30 12 60 0 q30 -12 60 0 q30 12 60 0 v20 h-240 z" fill="currentColor" opacity=".22"/>
    </g>`,
    stars: `<g class="tj-deco tj-stars" opacity=".7">
      <g fill="#fff">
        <circle cx="36" cy="42" r="1.8"/><circle cx="86" cy="26" r="1.2"/><circle cx="140" cy="48" r="2"/>
        <circle cx="184" cy="30" r="1.4"/><circle cx="58" cy="88" r="1.3"/><circle cx="196" cy="102" r="1.6"/>
        <circle cx="24" cy="128" r="1.2"/><circle cx="162" cy="132" r="1.3"/>
      </g>
    </g>`,
    sakura: `<g class="tj-deco" opacity=".6">
      <g fill="currentColor">
        <path d="M40 46 q6 -8 12 0 q-6 8 -12 0 z"/><path d="M40 46 q-6 -8 -12 0 q6 8 12 0 z"/>
        <path d="M172 82 q5 -7 10 0 q-5 7 -10 0 z"/><path d="M172 82 q-5 -7 -10 0 q5 7 10 0 z"/>
      </g>
    </g>`
  };

  /* ======================================================================
   * 渲染 API
   * ==================================================================== */
  function renderChar(key, opts) {
    const c = CHAR[key];
    if (!c) return '';
    const o = opts || {};
    const cls = ['tj-char', 'tj-char--' + key];
    if (o.mirror) cls.push('is-mirror');
    if (o.enter) cls.push('tj-char-enter');
    const svg =
      '<svg viewBox="0 0 200 330" xmlns="http://www.w3.org/2000/svg" aria-label="' + c.name + '" role="img">' +
      c.svg + '</svg>';
    // 用 DOMParser 走 SVG 解析上下文，避免 innerHTML 注入时 path 的 d/fill 被 HTML 解析器剥离
    let inner = c.svg;
    if (typeof DOMParser !== 'undefined') {
      try {
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
        const err = doc.querySelector('parsererror');
        if (!err && doc.documentElement) inner = doc.documentElement.innerHTML;
      } catch (e) { /* 回退到原始字符串 */ }
    }
    return '<div class="' + cls.join(' ') + '" data-char="' + key + '" style="--char-delay:' + (o.delay || 0) + 'ms">' +
      '<svg viewBox="0 0 200 330" xmlns="http://www.w3.org/2000/svg" aria-label="' + c.name + '" role="img" preserveAspectRatio="xMidYMax meet">' +
      inner + '</svg></div>';
  }

  function renderDeco(keys, color) {
    if (!keys) return '';
    const list = Array.isArray(keys) ? keys : [keys];
    return `<div class="tj-deco-layer" style="color:${color || '#fff'}">${list.map(k => DECO[k] || '').join('')}</div>`;
  }

  global.TJComic = { CHAR: CHAR, DECO: DECO, renderChar: renderChar, renderDeco: renderDeco };

})(window);
