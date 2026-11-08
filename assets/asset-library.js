/* =============================================================================
 * 天机阁 · 素材库 Registry
 * -----------------------------------------------------------------------------
 * 一个统一索引，服务四个消费方：
 *   chat      对话面板（角色头像 / 表情 / 半身立绘）
 *   interact  互动玩法（掷杯、抽签、许愿、性格测试的反应素材）
 *   social    社交传播（分享卡、角色卡、抽签结果图）
 *   comic     道长漫画（角色立绘、场景、特效叠加层）
 *
 * 设计约束（0 构建、0 依赖、file:// 可直开）：
 *   - 清单用 JS 全局而非 JSON fetch → file:// 下不报 CORS
 *   - 检索全部走内存索引，O(n) 线性扫，素材量级（数千）绰绰有余
 *   - 任何素材缺失都降级而不是抛错
 *
 * 用法：
 *   TJAssets.get('char_daoshi_calm')
 *   TJAssets.search({ kind: 'character', character: 'daoshi', emotion: 'smile' })
 *   TJAssets.pick({ usage: 'chat', character: 'daoshi' })   // 随机取一个
 *   TJAssets.forChat({ character: 'daoshi', emotion: 'smile' })
 *   TJAssets.register([{ id: '...', ... }])                 // 运行时追加
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TJAssets = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ---------------------------------------------------------------------
   * 素材种类（kind）
   * ------------------------------------------------------------------- */
  var KINDS = {
    character: '角色立绘 / 头像 / 表情差分',
    scene: '场景背景',
    fx: '特效叠加层（符咒 / 灵气 / 光柱 / 粒子贴图）',
    ui: '界面装饰（分隔符、按钮、边框）',
    card: '卡片（分享卡 / 抽签卡 / 角色卡 / 报告封面）',
    icon: '图标',
    video: '视频片段',
    audio: '音效 / 语音'
  };

  /* 消费用途（usage） */
  var USAGES = ['chat', 'interact', 'social', 'comic', 'deploy'];

  /* 表情枚举 —— 对话面板按情绪切图 */
  var EMOTIONS = ['calm', 'serious', 'smile', 'laugh', 'surprise', 'sad', 'angry', 'think', 'shy', 'closed'];

  /* 姿态枚举 */
  var POSES = ['full', 'standing', 'bust', 'closeup', 'icon'];

  var _assets = [];
  var _chars = [];
  var _meta = { version: '0.0', updated: '' };
  var _index = Object.create(null);

  /* ---------------------------------------------------------------------
   * 载入
   * ------------------------------------------------------------------- */

  function normalize(entry, i) {
    var e = entry || {};
    var id = e.id || ('asset_' + i);
    return {
      id: id,
      kind: e.kind || 'ui',
      character: e.character || null,
      usage: Array.isArray(e.usage) ? e.usage : (e.usage ? [e.usage] : []),
      file: e.file || '',
      mime: e.mime || '',
      width: e.width || 0,
      height: e.height || 0,
      alpha: e.alpha === true,
      pose: e.pose || 'bust',
      emotion: e.emotion || 'calm',
      tags: Array.isArray(e.tags) ? e.tags : (e.tags ? [e.tags] : []),
      lang: Array.isArray(e.lang) ? e.lang : (e.lang ? [e.lang] : []),
      license: e.license || 'unknown',
      source: e.source || '',
      bytes: e.bytes || 0,
      avatar_file: e.avatar_file || '',
      avatar_bytes: e.avatar_bytes || 0,
      note: e.note || ''
    };
  }

  /** 载入清单（可重复调用，重复 id 覆盖） */
  function load(manifest) {
    if (!manifest) return api;
    _meta = {
      version: manifest.version || '0.0',
      updated: manifest.updated || ''
    };
    _assets = [];
    _index = Object.create(null);
    _chars = [];

    (manifest.assets || []).forEach(function (raw, i) {
      var e = normalize(raw, i);
      _assets.push(e);
      _index[e.id] = e;
    });

    (manifest.characters || []).forEach(function (c) {
      _chars.push({
        id: c.id,
        name: c.name,
        nameEn: c.nameEn || '',
        color: c.color || '#d4af37',
        avatar: c.avatar || '',
        defaultEmotion: c.defaultEmotion || 'calm',
        persona: c.persona || '',
        voice: c.voice || ''
      });
    });

    // 角色表反查：资产里声明了 character 但角色表没有的，自动补一条
    _assets.forEach(function (e) {
      if (!e.character) return;
      var known = _chars.some(function (c) { return c.id === e.character; });
      if (!known) {
        _chars.push({
          id: e.character,
          name: e.character,
          nameEn: '',
          color: '#d4af37',
          avatar: '',
          defaultEmotion: 'calm',
          persona: '',
          voice: ''
        });
      }
    });

    return api;
  }

  /* ---------------------------------------------------------------------
   * 检索
   * ------------------------------------------------------------------- */

  /**
   * @param {Object} f
   *  kind      string|Array   素材种类
   *  character string|Array   归属角色
   *  usage     string|Array   消费用途
   *  emotion   string|Array   表情
   *  pose      string|Array   姿态
   *  tag       string|Array   标签（任一命中）
   *  lang      string         语言（资产的 lang 需包含）
   *  alpha     boolean        是否透明底
   */
  function search(f) {
    f = f || {};
    var out = _assets.filter(function (e) {
      if (f.kind) {
        var ks = Array.isArray(f.kind) ? f.kind : [f.kind];
        if (ks.indexOf(e.kind) === -1) return false;
      }
      if (f.character) {
        var cs = Array.isArray(f.character) ? f.character : [f.character];
        if (cs.indexOf(e.character) === -1) return false;
      }
      if (f.usage) {
        var us = Array.isArray(f.usage) ? f.usage : [f.usage];
        var hit = us.some(function (u) { return e.usage.indexOf(u) !== -1; });
        if (!hit) return false;
      }
      if (f.emotion) {
        var es = Array.isArray(f.emotion) ? f.emotion : [f.emotion];
        if (es.indexOf(e.emotion) === -1) return false;
      }
      if (f.pose) {
        var ps = Array.isArray(f.pose) ? f.pose : [f.pose];
        if (ps.indexOf(e.pose) === -1) return false;
      }
      if (f.tag) {
        var ts = Array.isArray(f.tag) ? f.tag : [f.tag];
        var thit = ts.some(function (t) {
          return e.tags.some(function (x) {
            return String(x).toLowerCase().indexOf(String(t).toLowerCase()) !== -1;
          });
        });
        if (!thit) return false;
      }
      if (f.lang && e.lang.length && e.lang.indexOf(f.lang) === -1) return false;
      if (f.alpha === true && !e.alpha) return false;
      if (f.alpha === false && e.alpha) return false;
      return true;
    });
    return out;
  }

  /** 随机取一个（用于「互动」类随机反馈）；无匹配时返回 null */
  function pick(f) {
    var pool = search(f);
    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function get(id) {
    return _index[id] || null;
  }

  function all() {
    return _assets.slice();
  }

  function characters() {
    return _chars.slice();
  }

  function character(id) {
    for (var i = 0; i < _chars.length; i++) {
      if (_chars[i].id === id) return _chars[i];
    }
    return null;
  }

  /** 运行时追加（上传接口返回后直接注册，不必重写清单文件） */
  function register(entries) {
    if (!entries) return api;
    var arr = Array.isArray(entries) ? entries : [entries];
    arr.forEach(function (raw, i) {
      var e = normalize(raw, _assets.length + i);
      var exist = _index[e.id];
      if (exist) {
        _assets[_assets.indexOf(exist)] = e;
      } else {
        _assets.push(e);
      }
      _index[e.id] = e;
    });
    return api;
  }

  /** 移除（素材被替换 / 下架） */
  function unregister(id) {
    var e = _index[id];
    if (!e) return false;
    _assets.splice(_assets.indexOf(e), 1);
    delete _index[id];
    return true;
  }

  /* ---------------------------------------------------------------------
   * 消费方适配器
   * ------------------------------------------------------------------- */

  /**
   * 对话面板：取某角色在某情绪下最适合的素材。
   * 优先级：精确情绪 > 默认情绪 > 任意情绪 > 该角色任意 > 图鉴卡 > 图标
   */
  function forChat(opts) {
    opts = opts || {};
    var ch = opts.character || 'daoshi';
    var em = opts.emotion || 'calm';
    var hit = search({ kind: 'character', character: ch, emotion: em, usage: 'chat' });
    if (!hit.length) hit = search({ kind: 'character', character: ch, emotion: em });
    if (!hit.length) hit = search({ kind: 'character', character: ch, emotion: 'calm' });
    if (!hit.length) hit = search({ kind: 'character', character: ch });
    if (!hit.length) hit = search({ kind: 'card', character: ch, usage: 'chat' });
    if (!hit.length) hit = search({ kind: 'card', character: ch });
    if (!hit.length) hit = search({ kind: 'icon', character: ch });
    if (!hit.length) return null;
    // 半身/头像优先
    var bust = hit.filter(function (e) { return e.pose === 'bust' || e.pose === 'closeup'; });
    return (bust[0] || hit[0]);
  }

  /** 互动玩法：随机反应素材（无标记素材时回落到该角色任意素材） */
  function forInteraction(opts) {
    opts = opts || {};
    var hit = pick({
      kind: opts.kind,
      character: opts.character,
      usage: opts.usage || 'interact',
      emotion: opts.emotion
    });
    if (hit) return hit;
    hit = pick({ character: opts.character, emotion: opts.emotion });
    if (hit) return hit;
    return pick({ kind: 'character' });
  }

  /** 社交传播：角色卡 / 分享图（无专属卡片时用角色立绘兜底） */
  function forSocial(opts) {
    opts = opts || {};
    var ch = opts.character;
    var hit = search({ kind: 'card', character: ch, usage: 'social' });
    if (!hit.length) hit = search({ kind: 'card', character: ch });
    if (!hit.length) hit = search({ kind: 'card' });
    if (!hit.length) hit = search({ kind: 'character', character: ch, pose: 'bust' });
    if (!hit.length) hit = search({ kind: 'character', pose: 'bust' });
    if (!hit.length) return null;
    return hit[0];
  }

  /** 漫画层：按角色 + 姿态取立绘 */
  function forComic(opts) {
    opts = opts || {};
    var hit = search({
      kind: 'character',
      character: opts.character,
      pose: opts.pose,
      usage: 'comic'
    });
    if (!hit.length) hit = search({ kind: 'character', character: opts.character, pose: opts.pose });
    if (!hit.length) hit = search({ kind: 'character', character: opts.character });
    return hit[0] || null;
  }

  /** 资源地址（相对路径原样返回，便于 CDN 化） */
  function src(id) {
    var e = get(id);
    return e ? e.file : '';
  }

  /** 方形头像地址：优先用派生头像（裁好的人脸），没有则退回立绘 */
  function avatarSrc(id) {
    var e = get(id);
    if (!e) return '';
    return e.avatar_file || e.file;
  }

  /** 按角色+情绪取头像地址（对话气泡用） */
  function avatarOf(opts) {
    var a = forChat(opts || {});
    return a ? avatarSrc(a.id) : '';
  }

  function stats() {
    var byKind = {};
    var byUsage = {};
    var byChar = {};
    _assets.forEach(function (e) {
      byKind[e.kind] = (byKind[e.kind] || 0) + 1;
      e.usage.forEach(function (u) { byUsage[u] = (byUsage[u] || 0) + 1; });
      if (e.character) byChar[e.character] = (byChar[e.character] || 0) + 1;
    });
    return {
      version: _meta.version,
      updated: _meta.updated,
      total: _assets.length,
      characters: _chars.length,
      byKind: byKind,
      byUsage: byUsage,
      byCharacter: byChar
    };
  }

  var api = {
    KINDS: KINDS,
    USAGES: USAGES,
    EMOTIONS: EMOTIONS,
    POSES: POSES,
    load: load,
    search: search,
    pick: pick,
    get: get,
    all: all,
    characters: characters,
    character: character,
    register: register,
    unregister: unregister,
    forChat: forChat,
    forInteraction: forInteraction,
    forSocial: forSocial,
    forComic: forComic,
    src: src,
    avatarSrc: avatarSrc,
    avatarOf: avatarOf,
    stats: stats
  };

  /* 浏览器端自动载入清单（Node 端由调用方显式 load） */
  if (typeof window !== 'undefined' && window.TJ_ASSET_MANIFEST) {
    load(window.TJ_ASSET_MANIFEST);
  }

  return api;
});
