#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
天机阁 · 素材压缩与头像派生
==============================================================================
AI 抠像产出的 PNG 带 alpha，2K 尺寸单张 5-8MB，7 张就 47MB —— 网页端不可接受。

处理策略：
  1. 角色立绘 PNG（带 alpha）→ WebP q=88，最宽 1024，体积降到 1/15 左右
  2. 顺手派生方形头像：用 alpha 通道定位主体包围盒 → 取上部 35% 为头部 → 192×192
  3. 普通 JPG（用户素材）→ 最长边 1600，重编码 q=88
  4. 同步改写 manifest.js 的 file / mime / width / height / bytes

用法：
  python scripts/optimize-assets.py            # 全量处理
  python scripts/optimize-assets.py --dry      # 只报告不写
==============================================================================
"""
import json
import os
import re
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(ROOT, 'assets', 'library')
MANIFEST = os.path.join(LIB, 'manifest.js')

MAX_CHAR_W = 1024       # 角色立绘最宽
AVATAR_SIZE = 192       # 方形头像
MAX_JPG_EDGE = 1600     # 普通图最长边
JPEG_QUALITY = 88
WEBP_QUALITY = 88


def load_manifest():
    src = open(MANIFEST, encoding='utf-8').read()
    # 清单是 JS：抽出 JSON 字面量
    m = re.search(r'var M = (\{.*?\});\s*\n', src, re.S)
    if not m:
        raise SystemExit('清单解析失败')
    return json.loads(m.group(1))


def save_manifest(man):
    body = json.dumps(man, indent=2, ensure_ascii=False)
    out = """/* =============================================================================
 * 天机阁 · 素材库清单（asset manifest）
 * ⚠ 由 scripts/import-assets.mjs / scripts/ingest-generated.mjs 自动维护
 *   手工编辑也安全，下次导入按 id 合并而非覆盖。
 * ========================================================================== */
(function (root) {
  var M = %s;
  if (typeof module === 'object' && module.exports) module.exports = M;
  if (root) root.TJ_ASSET_MANIFEST = M;
})(typeof globalThis !== 'undefined' ? globalThis : this);
""" % body
    open(MANIFEST, 'w', encoding='utf-8').write(out)


def subject_bbox(im):
    """用 alpha 通道定位主体包围盒；无 alpha 则返回 None"""
    if im.mode not in ('RGBA', 'LA'):
        return None
    alpha = im.getchannel('A')
    # 全透明 → 无主体
    if alpha.getextrema()[1] == 0:
        return None
    bbox = alpha.point(lambda a: 255 if a > 12 else 0).getbbox()
    return bbox


def make_avatar(im, dest, poster=False):
    """从立绘派生方形头像：主体包围盒上部的头部区域取正方形
    头部高度取主体高度的 45%（道长的白髯要留够），取框宽取 min(主体宽, 头高) 保证正方

    poster=True 用于「仙侠海报」型素材：
      这些图顶部有书法题名 + 拼音，直接从 0 开始裁会把字裁进头像。
      所以纵向起点下移到 11%（刚好越过题名），再取 30% 高的正方形。
    """
    W, H = im.size
    bbox = subject_bbox(im)
    if bbox:
        x0, y0, x1, y1 = bbox
        subj_h = max(1, y1 - y0)
        head_h = max(1, int(subj_h * 0.45))
        box = max(1, min(x1 - x0, head_h))
        cx = (x0 + x1) // 2
        left = max(0, min(W - box, cx - box // 2))
        top = max(0, min(H - box, y0))
        crop = im.crop((left, top, min(W, left + box), min(H, top + box)))
    elif poster:
        # 海报式构图：越过顶部题名，再取中央正方形
        side = max(1, min(W, int(H * 0.30)))
        left = (W - side) // 2
        top = int(H * 0.11)
        if top + side > H:
            top = max(0, H - side)
        crop = im.crop((left, top, min(W, left + side), min(H, top + side)))
    else:
        # 无 alpha → 取顶部中央正方形
        box = min(W, int(H * 0.30))
        left = (W - box) // 2
        crop = im.crop((left, 0, left + box, min(H, box)))

    # 居中放进正方形画布
    canvas = Image.new('RGBA', (AVATAR_SIZE, AVATAR_SIZE), (0, 0, 0, 0))
    crop = crop.copy()
    # ⚠ JPG 裁出来是 RGB，直接当 paste 的遮罩会报 "bad transparency mask"
    if crop.mode != 'RGBA':
        crop = crop.convert('RGBA')
    crop.thumbnail((AVATAR_SIZE, AVATAR_SIZE), Image.LANCZOS)
    canvas.paste(crop, ((AVATAR_SIZE - crop.width) // 2, (AVATAR_SIZE - crop.height) // 2), crop)
    canvas.save(dest, 'WEBP', quality=WEBP_QUALITY, method=6)
    return dest


def process_asset(a, dry=False):
    src = os.path.join(ROOT, a['file'])
    if not os.path.exists(src):
        return '跳过（文件缺失）'

    im = Image.open(src)
    ext = os.path.splitext(src)[1].lower()

    # ---------- 角色立绘（带 alpha）----------
    if a.get('alpha') and ext in ('.png', '.webp'):
        changed = False
        if ext == '.png':
            if im.width > MAX_CHAR_W:
                h = int(im.height * MAX_CHAR_W / im.width)
                im = im.resize((MAX_CHAR_W, h), Image.LANCZOS)
            webp = os.path.splitext(src)[0] + '.webp'
            av = os.path.splitext(src)[0] + '_avatar.webp'
            if not dry:
                im.save(webp, 'WEBP', quality=WEBP_QUALITY, method=6)
            a['file'] = os.path.relpath(webp, ROOT).replace('\\', '/')
            a['mime'] = 'image/webp'
            changed = True
        else:
            # 已是 WebP：只重算头像（脚本幂等）
            webp = src
            av = os.path.splitext(src)[0] + '_avatar.webp'
            changed = False
        if not dry:
            make_avatar(im, av)
            if ext == '.png' and os.path.exists(src):
                os.remove(src)          # 原 PNG 已由 WebP 取代
        a['width'], a['height'] = im.size
        a['bytes'] = os.path.getsize(webp) if os.path.exists(webp) else 0
        a['avatar_file'] = os.path.relpath(av, ROOT).replace('\\', '/')
        a['avatar_bytes'] = os.path.getsize(av) if os.path.exists(av) else 0
        return '立绘 %dx%d %dKB (+头像%dKB)%s' % (
            a['width'], a['height'], a['bytes'] // 1024, a.get('avatar_bytes', 0) // 1024,
            ' [已转WebP]' if changed else ' [头像重算]')

    # ---------- 普通 JPG ----------
    if ext in ('.jpg', '.jpeg'):
        if max(im.size) > MAX_JPG_EDGE:
            if im.width >= im.height:
                nw = MAX_JPG_EDGE
                nh = int(im.height * MAX_JPG_EDGE / im.width)
            else:
                nh = MAX_JPG_EDGE
                nw = int(im.width * MAX_JPG_EDGE / im.height)
            im = im.resize((nw, nh), Image.LANCZOS)
        before = os.path.getsize(src)
        if not dry:
            im.convert('RGB').save(src, 'JPEG', quality=JPEG_QUALITY, optimize=True, progressive=True)
        after = os.path.getsize(src)
        a['width'], a['height'] = im.size
        a['bytes'] = after

        # 带角色归属的 JPG → 派生方形头像（chat 气泡 / 社交徽章用）
        if a.get('character'):
            av = os.path.splitext(src)[0] + '_avatar.webp'
            if not dry:
                make_avatar(im, av, poster=(a.get('kind') == 'card'))
            a['avatar_file'] = os.path.relpath(av, ROOT).replace('\\', '/')
            a['avatar_bytes'] = os.path.getsize(av) if os.path.exists(av) else 0
            return 'JPG %dKB→%dKB %dx%d (+头像%dKB)' % (
                before // 1024, after // 1024, im.width, im.height, a['avatar_bytes'] // 1024)

        return 'JPG %dKB→%dKB %dx%d' % (before // 1024, after // 1024, im.width, im.height)

    return '未处理（%s）' % ext


def main():
    dry = '--dry' in sys.argv
    man = load_manifest()
    total_before = total_after = 0
    for a in man['assets']:
        p = os.path.join(ROOT, a['file'])
        before = os.path.getsize(p) if os.path.exists(p) else 0
        total_before += before
        msg = process_asset(a, dry)
        total_after += a.get('bytes', 0)
        print('  %-28s %s' % (a['id'], msg))
    if not dry:
        save_manifest(man)
    print('\n总体积：%.1fMB → %.1fMB' % (total_before / 1048576, total_after / 1048576))


if __name__ == '__main__':
    main()
