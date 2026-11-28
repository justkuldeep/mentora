import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    port: int = int(os.getenv("AI_SERVICE_PORT", "8001"))
    llm_provider: str = os.getenv("LLM_PROVIDER", "auto").strip().lower()
    # Support both GEMINI_API_KEY (preferred) and GOOGLE_API_KEY alias
    gemini_api_key: str = (
        os.getenv("GEMINI_API_KEY", "").strip()
        or os.getenv("GOOGLE_API_KEY", "").strip()
    )
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()
    anthropic_api_key: str = os.getenv("ANTHROPIC_API_KEY", "").strip()
    anthropic_model: str = os.getenv("ANTHROPIC_MODEL", "claude-3-5-sonnet-latest").strip()


settings = Settings()
