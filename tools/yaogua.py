"""六爻 / 摇卦工具（铜钱 18 变 + 64 卦纳甲）"""
import random

# 8 宫纳甲（八卦归属）
NAJIA = {
    '乾': ['甲', '壬'],
    '坤': ['乙', '癸'],
    '震': ['庚'],
    '巽': ['辛'],
    '坎': ['戊'],
    '离': ['己'],
    '艮': ['丙'],
    '兑': ['丁'],
}

# 64 卦简表（按 二进制 0-63）
HEX64 = [
    '坤为地', '山地剥', '水地比', '风地观', '雷地豫', '火地晋', '泽地萃', '天地否',
    '地山谦', '艮为山', '水山蹇', '风山渐', '雷山小过', '火山旅', '泽山咸', '天山遁',
    '地水师', '山水蒙', '坎为水', '风水涣', '雷水解', '火水未济', '泽水困', '天水讼',
    '地雷复', '山雷颐', '水雷屯', '风雷益', '雷雷震', '火雷噬嗑', '泽雷随', '天雷无妄',
    '地风升', '山风蛊', '水风井', '风风巽', '雷风恒', '火风鼎', '泽风大过', '天风姤',
    '地火明夷', '山火贲', '水火既济', '风火家人', '雷火丰', '火火离', '泽火革', '天火同人',
    '地泽临', '山泽损', '水泽节', '风泽中孚', '雷泽归妹', '火泽睽', '泽泽兑', '天泽履',
    '地天泰', '山天大畜', '水天需', '风天小畜', '雷天大壮', '火天大有', '泽天夬', '天天乾',
]


def yao_one() -> int:
    """模拟 3 枚铜钱（每枚 0=背 1=字），和值 0-3
    老阴=6(全背)=0  少阳=7(一背两字)=1
    少阴=8(两背一字)=2  老阳=9(全字)=3
    """
    return sum(random.choice([0, 1]) for _ in range(3))


def cast_line(value: int) -> dict:
    """value 0-3 → 爻类型"""
    if value == 0:
        return {"type": "老阴", "symbol": "×", "is_yang": False, "changes": True}
    if value == 1:
        return {"type": "少阳", "symbol": "—", "is_yang": True, "changes": False}
    if value == 2:
        return {"type": "少阴", "symbol": "--", "is_yang": False, "changes": False}
    return {"type": "老阳", "symbol": "○", "is_yang": True, "changes": True}


def yaogua() -> dict:
    """摇卦一卦，返回 6 爻 + 主卦 + 变卦"""
    lines = []
    for i in range(6):
        v = yao_one()
        lines.append(cast_line(v))

    # 6 爻从下到上
    yao_order = list(reversed(lines))

    # 主卦：把变爻当成"不变"先看
    main_lines = []
    changed_lines = []
    for i, l in enumerate(yao_order):
        if l["changes"]:
            main_lines.append(not l["is_yang"])  # 变爻先按"本卦"
            changed_lines.append(i)
        else:
            main_lines.append(l["is_yang"])

    main_code = sum(1 if y else 0 for y in main_lines)  # 0-6 阳爻数
    # 转换为 0-63 二进制（下爻为 bit 0）
    main_bin = sum((1 if l["is_yang"] else 0) << i for i, l in enumerate(yao_order))
    main_hex_idx = main_bin  # 0-63
    main_hex = HEX64[main_hex_idx] if main_hex_idx < 64 else "未知"

    # 变卦
    if changed_lines:
        changed_bin = sum(
            (0 if l["is_yang"] else 1) << i if i in changed_lines else (1 if l["is_yang"] else 0) << i
            for i, l in enumerate(yao_order)
        )
        changed_hex_idx = changed_bin
        changed_hex = HEX64[changed_hex_idx] if changed_hex_idx < 64 else "未知"
    else:
        changed_hex = "无变卦"

    return {
        "lines": yao_order,
        "changed_indices": changed_lines,
        "main_hex": main_hex,
        "changed_hex": changed_hex,
        "summary": f"本卦【{main_hex}】→ 变卦【{changed_hex}】",
        "note": "MVP 简化版（仅取本卦+变卦，未装六亲六神世应）",
    }
