/* 天机阁 · 数字吉凶（八星数字能量，参考吉时雨 jishiyu sj.js）
 * 依手机号/号码两两成组映射八星磁场：延年·天医·生气为吉，六煞·五鬼·祸害·绝命为凶。
 * 属民间"数字磁场"之说，供趣味参考，请理性看待、勿过度解读。
 */
window.SJ = (function () {
  var JI_SHEN = {
    "延年": [
      "有能力，有领导力，德高望重，做事有运筹帷幄之能，爱操心，凡事喜亲力亲为",
      "责任心强，喜照顾人，能挣钱；此磁场多者，多为老板或高管",
      "压力偏大，注意颈椎；女性在此磁场较强势，相处需多沟通",
      "事业型磁场：领导力 · 事业 · 健康（加以太岁）"
    ],
    "天医": [
      "天医磁场主婚姻、健康、财富；心地善良，但易被打动轻信",
      "为人好，乐于助人，人际关系佳；小孩在次磁场学习较好",
      "注意血压与血液循环方面；得财相对顺遂",
      "财富磁场：财富 · 婚姻 · 健康"
    ],
    "生气": [
      "爱面子，讲诚信，重名不重利，待人讲义气",
      "爱学习，易清高、自以为是；乐观随缘，理财观念略淡",
      "事业易得贵人相助；此磁场多者易发胖，注意糖代谢",
      "贵人磁场：贵人 · 人脉 · 和睦"
    ]
  };
  var XIONG_SHEN = {
    "六煞": [
      "财运：开支大、攒不住钱，一年到头似白忙",
      "健康：易手脚冰凉、肠胃/泌尿/肾系不适；情绪化、感性，易为情所困、异性缘好",
      "事业：情商高，适合服务性行业（客服、售后、接待、销售等），抗压能力偏弱",
      "情感：异性缘佳，亦易生情志波动，宜修炼定力"
    ],
    "五鬼": [
      "财运：易投资失误、债务纠纷、负债、官司，或借出难收",
      "健康：注意心脑血管；情绪上有无名火，易对家人发火",
      "事业：付出多收获少、有志难伸，聪明应变强",
      "职业：适合思考型（律师、会计、设计师、编辑、技术等），智慧灵性磁场"
    ],
    "祸害": [
      "财运：宜以口为业但财运一般",
      "健康：注意口腔、咽喉、淋巴等",
      "事业：易犯小人、遭暗算、被抢客户；说话直，易得罪人",
      "职业：适合讲师、销售、老师、律师等以口为业"
    ],
    "绝命": [
      "财运：大起大落，恐有大额投资失误、破财",
      "健康：注意颈椎、肝肾、泌尿及代谢；事业白手起家、波动较大",
      "性格：冲动、讲义气、重感情，易在朋友身上吃亏",
      "婚姻：宜多经营包容，避免因冲动生隙"
    ]
  };
  var TAIL_ZERO = [
    "末位 0：孩子或作息需多关照",
    "末位 0：夫妻易生口角，宜多沟通",
    "末位 0：付出多而落空感，宜关爱自身",
    "末位 0：手足助力弱，多靠自己",
    "末位 0：长辈身体宜多问候"
  ];
  var TY_MID_ZERO = ["天医中带 0：资金易被套，或夫妻短暂异地/聚少离多"];
  var YN_MID_ZERO = ["延年中带 0：事业易停滞、难突破"];
  // 吉数
  var JI_DIGIT = { "19": "延年", "91": "延年", "78": "延年", "87": "延年", "34": "延年", "43": "延年", "26": "延年", "62": "延年",
    "13": "天医", "31": "天医", "68": "天医", "86": "天医", "49": "天医", "94": "天医", "27": "天医", "72": "天医",
    "14": "生气", "41": "生气", "67": "生气", "76": "生气", "39": "生气", "93": "生气", "28": "生气", "82": "生气" };
  // 凶数
  var XIONG_DIGIT = { "16": "六煞", "61": "六煞", "29": "六煞", "92": "六煞", "47": "六煞", "74": "六煞", "38": "六煞", "83": "六煞",
    "18": "五鬼", "81": "五鬼", "79": "五鬼", "97": "五鬼", "63": "五鬼", "36": "五鬼", "42": "五鬼", "24": "五鬼",
    "17": "祸害", "71": "祸害", "89": "祸害", "98": "祸害", "46": "祸害", "64": "祸害", "23": "祸害", "32": "祸害",
    "12": "绝命", "21": "绝命", "37": "绝命", "73": "绝命", "48": "绝命", "84": "绝命", "96": "绝命", "69": "绝命" };
  var SHEN_TYPE = { "延年": "事业健康", "天医": "财富婚姻", "生气": "贵人脉话", "六煞": "策划桃花", "五鬼": "智慧灵性", "祸害": "口舌疾病", "绝命": "投资情绪" };

  function analyze(phoneNo, isman) {
    // 5 视作"变数"，男取 2、女取 8
    var no = String(phoneNo || '').replace(/\D/g, '');
    if (isman) no = no.replace(/5/g, '2'); else no = no.replace(/5/g, '8');
    var numbers = no.split('');
    var groups = [];
    var i = 1;
    var results1 = [], results2 = [];
    while (i < numbers.length) {
      if (numbers[i] !== '0' && numbers[i - 1] !== numbers[i]) {
        groups.push('' + numbers[i - 1] + numbers[i]);
      } else if (i !== 1 && numbers[i - 1] === numbers[i]) {   // 伏位
        groups.push(groups[groups.length - 1]);
      } else if (numbers[i] === '0') {                          // 中间含 0
        var d = numbers[i - 1], z = 0;
        for (; i < numbers.length;) {
          if (numbers[i] === '0') { z++; if (i === numbers.length - 1) break; }
          else {
            if (numbers[i] === d) { for (var c = 0; c <= z; c++) groups.push(groups[groups.length - 1]); break; }
            else {
              var d2 = numbers[i], dit = '' + d + d2;
              if (JI_DIGIT[dit] === '天医' && results1.length === 0) results1.push(TY_MID_ZERO[0]);
              else if (JI_DIGIT[dit] === '延年' && results2.length === 0) results2.push(YN_MID_ZERO[0]);
              for (var c2 = 0; c2 <= z; c2++) groups.push('' + d + numbers[i]);
              break;
            }
          }
          i++;
        }
      }
      i++;
    }
    // 补齐分组
    var delta = 10 - groups.length;
    if (delta === 1) groups.push(no.substring(numbers.length - 2, numbers.length));
    else if (delta > 1) {
      groups.push(no.substring(numbers.length - (delta + 1), numbers.length - (delta + 1 - 2)));
      for (var d = 1; d < delta; d++) groups.push('00');
    }

    // 分析
    var groupStars = [];        // 每组对应星/空
    var results = [];           // 去重后的星象义（结果数组）
    var resultsStars = [];      // 去重星名
    var resultsJX = [];         // 吉/凶
    var resultsType = [];       // 类型
    var cnt = {};
    for (i = 0; i < groups.length; i++) {
      var g = groups[i];
      var ji = JI_DIGIT[g], xi = XIONG_DIGIT[g];
      groupStars.push(ji || xi || '');
      if (ji) { if (!(ji in cnt)) cnt[ji] = 0; cnt[ji]++; }
      if (xi) { if (!(xi in cnt)) cnt[xi] = 0; cnt[xi]++; }
    }
    // 去重（保留出现顺序，含伏位/0提示）
    for (i = groups.length - 1; i >= 0; i--) {
      var g2 = groups[i];
      var itj = JI_DIGIT[g2], itx = XIONG_DIGIT[g2];
      if (itj) { var arrj = JI_SHEN[itj]; if (arrj && results.indexOf(arrj) === -1) { results.push(arrj); resultsJX.push('吉'); resultsStars.push(itj); resultsType.push(SHEN_TYPE[itj]); } }
      if (itx) { var arrx = XIONG_SHEN[itx]; if (arrx && results.indexOf(arrx) === -1) { results.push(arrx); resultsJX.push('凶'); resultsStars.push(itx); resultsType.push(SHEN_TYPE[itx]); } }
    }
    // 0 提示
    var tail = [], nums0 = no.split('');
    for (i = 1; i < 6; i++) if (nums0[nums0.length - i] === '0') tail.push(TAIL_ZERO[i - 1]);
    return {
      number: String(phoneNo || ''), groups: groups, groupStars: groupStars,
      results: results, resultsStars: resultsStars, resultsJX: resultsJX, resultsType: resultsType,
      count: cnt, tail: tail, midTianyi: results1, midYannian: results2
    };
  }

  return { analyze: analyze, JI: JI_SHEN, XIONG: XIONG_SHEN };
})();