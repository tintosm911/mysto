/* 天机阁 · 吠陀星宿 Nakshatra（迁移自 xuanxue-ai vedic_engine，补充英译主宰行星） */
window.VEDIC = (function () {
  'use strict';
  // [英文名, 中文意象, 主宰(星曜)] —— 主宰星曜为通行吠陀占星常识
  var NAKSHATRAS = [
    ["Ashwini", "马头", "计都(Ketu)"], ["Bharani", "承载", "金星"], ["Krittika", "剃刀", "太阳"], ["Rohini", "红之鹿", "月亮"],
    ["Mrigashira", "鹿头", "火星"], ["Ardra", "星泪", "罗睺(Rahu)"], ["Punarvasu", "复明弓", "木星"], ["Pushya", "莲花滋养", "土星"],
    ["Ashlesha", "卷蛇", "水星"], ["Magha", "王座", "计都(Ketu)"], ["Purva Phalguni", "前绯床", "金星"], ["Uttara Phalguni", "后绯床", "太阳"],
    ["Hasta", "巧手", "月亮"], ["Chitra", "宝珠", "火星"], ["Swati", "珊瑚轻风", "罗睺(Rahu)"], ["Vishakha", "双门", "木星"],
    ["Anuradha", "莲香", "土星"], ["Jyeshtha", "中伞", "水星"], ["Mula", "深根", "计都(Ketu)"], ["Purva Ashadha", "前祭象", "金星"],
    ["Uttara Ashadha", "后祭象", "太阳"], ["Shravana", "听闻之耳", "月亮"], ["Dhanishta", "天鼓", "火星"], ["Shatabhisha", "百医", "罗睺(Rahu)"],
    ["Purva Bhadrapada", "前焚双剑", "木星"], ["Uttara Bhadrapada", "后焚双人", "土星"], ["Revati", "丰鱼", "水星"]
  ];
  var TITHIS = ["Shukla Pratipada", "Shukla Dwitiya", "Shukla Tritiya", "Shukla Chaturthi", "Shukla Panchami", "Shukla Shashthi", "Shukla Saptami", "Shukla Ashtami", "Shukla Navami", "Shukla Dashami", "Shukla Ekadashi", "Shukla Dwadashi", "Shukla Trayodashi", "Shukla Chaturdashi", "Purnima", "Krishna Pratipada", "Krishna Dwitiya", "Krishna Tritiya", "Krishna Chaturthi", "Krishna Panchami", "Krishna Shashthi", "Krishna Saptami", "Krishna Ashtami", "Krishna Navami", "Krishna Dashami", "Krishna Ekadashi", "Krishna Dwadashi", "Krishna Trayodashi", "Krishna Chaturdashi", "Amavasya"];
  var ZODIAC = ["白羊", "金牛", "双子", "巨蟹", "狮子", "处女", "天秤", "天蝎", "射手", "摩羯", "水瓶", "双鱼"];

  // 取生日定位（近似算法，源自 xuanxue-ai；无真实恒星历，仅供文化参考）
  function calc(birth) {
    var b = String(birth || '').split('-').map(Number);
    if (b.length < 3 || !b[0] || !b[1] || !b[2]) return null;
    var total_days = (b[0] - 1900) * 365 + b[1] * 30 + b[2];
    var nak_idx = ((total_days % 27) + 27) % 27;
    var tithi_idx = ((total_days % 30) + 30) % 30;
    var sun_idx = (((b[1] - 1) * 31 + b[2]) % 12 + 12) % 12;
    return {
      nak: NAKSHATRAS[nak_idx], nak_idx: nak_idx + 1,
      tithi: TITHIS[tithi_idx], tithi_idx: tithi_idx + 1,
      sun: ZODIAC[(sun_idx + 1) % 12]
    };
  }
  return { calc: calc, nakshatras: NAKSHATRAS, tithis: TITHIS };
})();