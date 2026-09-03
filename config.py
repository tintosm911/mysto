"""天机道长 · 配置管理（支持多 LLM provider）"""
import os
from dotenv import load_dotenv

load_dotenv()


class Config:
    # ============================================================
    # LLM Provider 切换
    # ============================================================
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "siliconflow")  # siliconflow | deepseek | openai

    # DeepSeek
    DEEPSEEK_API_KEY: str = os.getenv("DEEPSEEK_API_KEY", "")
    DEEPSEEK_BASE_URL: str = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1")
    DEEPSEEK_MODEL: str = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")

    # 硅基流动 SiliconFlow
    SILICONFLOW_API_KEY: str = os.getenv("SILICONFLOW_API_KEY", "")
    SILICONFLOW_BASE_URL: str = os.getenv("SILICONFLOW_BASE_URL", "https://api.siliconflow.cn/v1")
    SILICONFLOW_MODEL: str = os.getenv("SILICONFLOW_MODEL", "Qwen/Qwen2.5-7B-Instruct")
    # 免费模型推荐（注册送 2000 万 tokens）：
    #   Qwen/Qwen2.5-7B-Instruct        （中文好 · 轻量）
    #   Qwen/Qwen2.5-14B-Instruct       （更强）
    #   Qwen/Qwen2.5-32B-Instruct       （最强 · 慢一点）
    #   deepseek-ai/DeepSeek-V2.5       （DeepSeek 官方）
    #   THUDM/glm-4-9b-chat             （智谱 GLM-4）
    #   meta-llama/Meta-Llama-3.1-8B-Instruct

    # OpenAI（备选）
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")

    # TTS
    EDGE_TTS_VOICE: str = os.getenv("EDGE_TTS_VOICE", "zh-CN-XiaoxiaoNeural")

    # 服务
    PORT: int = int(os.getenv("PORT", "7860"))

    # CORS
    ALLOWED_ORIGINS: list = [
        o.strip()
        for o in os.getenv("ALLOWED_ORIGINS", "*").split(",")
        if o.strip()
    ] or ["*"]

    # ============================================================
    # Provider 路由
    # ============================================================
    @classmethod
    def llm_api_key(cls) -> str:
        if cls.LLM_PROVIDER == "siliconflow":
            return cls.SILICONFLOW_API_KEY
        if cls.LLM_PROVIDER == "openai":
            return cls.OPENAI_API_KEY
        return cls.DEEPSEEK_API_KEY

    @classmethod
    def llm_base_url(cls) -> str:
        if cls.LLM_PROVIDER == "siliconflow":
            return cls.SILICONFLOW_BASE_URL
        if cls.LLM_PROVIDER == "openai":
            return cls.OPENAI_BASE_URL
        return cls.DEEPSEEK_BASE_URL

    @classmethod
    def llm_model(cls) -> str:
        if cls.LLM_PROVIDER == "siliconflow":
            return cls.SILICONFLOW_MODEL
        if cls.LLM_PROVIDER == "openai":
            return cls.OPENAI_MODEL
        return cls.DEEPSEEK_MODEL

    @classmethod
    def provider_label(cls) -> str:
        return {
            "siliconflow": "硅基流动",
            "deepseek": "DeepSeek",
            "openai": "OpenAI",
        }.get(cls.LLM_PROVIDER, cls.LLM_PROVIDER)

    # ============================================================
    # 支付 — 虎皮椒（国内，0.6% 费率，个人免签约）
    # ============================================================
    HUPIJIAO_APP_ID: str = os.getenv("HUPIJIAO_APP_ID", "")
    HUPIJIAO_APP_SECRET: str = os.getenv("HUPIJIAO_APP_SECRET", "")

    # ============================================================
    # 支付 — LemonSqueezy（海外，0% 平台费 + 5% + $0.50 商户费）
    # ============================================================
    LEMONSQUEEZY_API_KEY: str = os.getenv("LEMONSQUEEZY_API_KEY", "")
    LEMONSQUEEZY_STORE_ID: str = os.getenv("LEMONSQUEEZY_STORE_ID", "")
    LEMONSQUEEZY_WEBHOOK_SECRET: str = os.getenv("LEMONSQUEEZY_WEBHOOK_SECRET", "")
    LEMONSQUEEZY_VARIANT_SINGLE: str = os.getenv("LEMONSQUEEZY_VARIANT_SINGLE", "")
    LEMONSQUEEZY_VARIANT_MONTHLY: str = os.getenv("LEMONSQUEEZY_VARIANT_MONTHLY", "")
    LEMONSQUEEZY_VARIANT_YEARLY: str = os.getenv("LEMONSQUEEZY_VARIANT_YEARLY", "")

    # ============================================================
    # 支付 — Coinbase Commerce（加密 BTC/ETH/USDC，1.0% 费率）
    # ============================================================
    COINBASE_API_KEY: str = os.getenv("COINBASE_API_KEY", "")
    COINBASE_WEBHOOK_SECRET: str = os.getenv("COINBASE_WEBHOOK_SECRET", "")

    # ============================================================
    # 公网基础 URL（用于构造 notify_url / return_url）
    # ============================================================
    PUBLIC_BASE_URL: str = os.getenv("PUBLIC_BASE_URL", "http://localhost:7860")


config = Config()
