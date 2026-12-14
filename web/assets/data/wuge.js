/* 天机阁 · 五格剖象姓名学 + 生命数/灵魂数（迁移自 xuanxue-ai numerology_engine） */
window.WUGE = (function () {
  'use strict';
  // 常用字笔画表（未收录之字按 10 画估算，仅文化参考）
  var STROKE = {
    "一": 1, "二": 2, "三": 3, "四": 4, "五": 5, "六": 6, "七": 7, "八": 8, "九": 9, "十": 10,
    "大": 3, "小": 3, "中": 4, "天": 4, "地": 6, "人": 2, "金": 8, "木": 4, "水": 4, "火": 4, "土": 3,
    "明": 8, "华": 14, "国": 11, "家": 10, "德": 15, "才": 4, "文": 4, "武": 8, "英": 11,
    "张": 11, "李": 7, "王": 4, "赵": 14, "刘": 15, "陈": 16, "杨": 13, "黄": 12, "周": 8,
    "吴": 7, "徐": 10, "孙": 6, "马": 10, "朱": 6, "胡": 11, "郭": 15, "林": 8, "何": 7,
    "高": 10, "罗": 20, "梁": 11, "宋": 7, "郑": 19, "谢": 17, "韩": 17, "唐": 10, "冯": 12,
    "于": 3, "董": 15, "程": 12, "曹": 11, "袁": 10, "邓": 19, "许": 11, "傅": 12, "曾": 12,
    "吕": 7, "苏": 22, "卢": 16, "蒋": 17, "蔡": 17, "丁": 2, "魏": 18, "叶": 15, "田": 5,
    "任": 6, "姜": 9, "范": 15, "方": 4, "石": 5, "姚": 9, "谭": 19, "廖": 14, "邹": 17,
    "陆": 16, "孔": 4, "白": 5, "崔": 11, "康": 11, "毛": 4, "秦": 10, "江": 7,
    "史": 5, "侯": 9, "邵": 12, "孟": 8, "龙": 16, "万": 15, "段": 9, "雷": 13, "钱": 16,
    "汤": 13, "尹": 4, "易": 8, "常": 11, "乔": 12, "贺": 12, "赖": 16, "龚": 22, "兰": 23,
    "梅": 11, "玉": 5, "珠": 11, "宝": 20, "福": 14, "禄": 13, "寿": 14, "喜": 12, "安": 6,
    "平": 5, "和": 8, "贵": 12, "富": 12, "荣": 14, "春": 9, "夏": 10, "秋": 9, "冬": 5
  };
  // 吉格数：大吉/吉
  var GRID = { 1: "大吉", 3: "大吉", 5: "大吉", 6: "大吉", 7: "吉", 8: "吉", 11: "大吉", 13: "大吉", 15: "大吉", 16: "大吉", 17: "吉", 18: "吉", 21: "大吉", 23: "大吉", 24: "大吉", 25: "吉", 29: "吉", 31: "大吉", 32: "大吉", 33: "大吉", 35: "吉", 37: "吉", 39: "吉", 41: "大吉" };
  var UNLUCKY = new Set([2, 4, 9, 10, 12, 14, 19, 20, 22, 26, 27, 28, 30, 34, 36, 38, 40, 42, 43, 44, 46]);

  function reduceN(n) {
    while (n > 9 && n !== 11 && n !== 22 && n !== 33) {
      n = String(n).split('').reduce(function (a, c) { return a + (+c); }, 0);
    }
    return n;
  }
  function fortune(n) { if (GRID[n]) return GRID[n]; if (UNLUCKY.has(n)) return "凶"; return "中吉"; }

  function calc(name, birth) {
    var strokes = Array.from(String(name || '')).map(function (c) { return STROKE[c] || 10; });
    var b = String(birth || '2000-01-01').split('-').map(Number);
    var life = reduceN(b[0] + b[1] + b[2]);
    var total = strokes.length ? strokes.reduce(function (a, b2) { return a + b2; }, 0) : 0;
    var soul = strokes.length ? reduceN(total) : 0;
    var ren = strokes.length >= 2 ? reduceN(strokes[0] + strokes[1]) : (strokes.length ? reduceN(strokes[0] * 2) : 0);
    var tian = strokes.length ? strokes[0] + 1 : 0;
    var di;
    if (strokes.length >= 3) di = reduceN(strokes.slice(1).reduce(function (a, b2) { return a + b2; }, 0));
    else if (strokes.length === 2) di = reduceN(strokes[1] + 1);
    else di = tian;
    var zong = total ? reduceN(total) : 0;
    var wai = (zong && ren) ? reduceN(zong - ren + 1) : 0;
    return {
      name: name, strokes: strokes, life: life, soul: soul, personality: ren, total: total,
      tian: tian, ren: ren, di: di, wai: wai, zong: zong,
      tianF: fortune(tian), renF: fortune(ren), diF: fortune(di), waiF: fortune(wai), zongF: fortune(zong)
    };
  }

  return { calc: calc, strokeCount: Object.keys(STROKE).length };
})();