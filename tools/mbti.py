"""MBTI 9 栏目详尽分析"""
MBTI_TYPES = {
    'ISTJ': {'name': '物流师', 'role': '沉静严谨、靠谱一丝不苟', 'talent': '组织管理 / 制度建设 / 财务审计'},
    'ISFJ': {'name': '守卫者', 'role': '温暖守护、默默奉献', 'talent': '关怀他人 / 实际服务 / 细节把控'},
    'INFJ': {'name': '提倡者', 'role': '深沉理想主义、直觉强烈', 'talent': '心理咨询 / 战略规划 / 创作写作'},
    'INTJ': {'name': '建筑师', 'role': '理性独立、长远眼光', 'talent': '系统设计 / 战略思维 / 复杂问题拆解'},
    'ISTP': {'name': '鉴赏家', 'role': '冷静理性、动手能力强', 'talent': '危机处理 / 技术分析 / 工具使用'},
    'ISFP': {'name': '探险家', 'role': '温和艺术、活在当下', 'talent': '艺术创作 / 美学设计 / 临场体验'},
    'INFP': {'name': '调解者', 'role': '理想浪漫、价值导向', 'talent': '文学创作 / 价值思考 / 心理治疗'},
    'INTP': {'name': '逻辑学家', 'role': '理性好奇、思想深邃', 'talent': '理论研究 / 逻辑推演 / 抽象思考'},
    'ESTP': {'name': '企业家', 'role': '活力充沛、行动派', 'talent': '谈判说服 / 现场应变 / 商业嗅觉'},
    'ESFP': {'name': '表演者', 'role': '热情活泼、感染力强', 'talent': '公众表达 / 现场氛围 / 情感共鸣'},
    'ENFP': {'name': '竞选者', 'role': '热情创造、可能性探索', 'talent': '创意生成 / 人际连结 / 故事讲述'},
    'ENTP': {'name': '辩论家', 'role': '机智聪慧、思维敏捷', 'talent': '战略博弈 / 创意辩论 / 创新方案'},
    'ESTJ': {'name': '总经理', 'role': '务实果断、领导力强', 'talent': '组织管理 / 制度执行 / 危机决策'},
    'ESFJ': {'name': '执政官', 'role': '热心协调、群体和谐', 'talent': '人际协调 / 团队建设 / 服务支持'},
    'ENFJ': {'name': '主人公', 'role': '富有感染力、关怀他人成长', 'talent': '人才培养 / 团队激励 / 公共演说'},
    'ENTJ': {'name': '指挥官', 'role': '果断领导、战略远见', 'talent': '战略规划 / 团队领导 / 决策判断'},
}


def mbti_summary(code: str) -> dict:
    """MBTI 16 型简介"""
    if code not in MBTI_TYPES:
        return {"code": code, "name": "未知", "role": "", "talent": ""}
    t = MBTI_TYPES[code]
    return {"code": code, **t}
