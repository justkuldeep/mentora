from typing import Optional, Tuple
from langchain_core.language_models.chat_models import BaseChatModel
from app.config import settings
from app.schemas.models import AIMetadata

DEV_MODE_NOTICE = (
    "Running in Local Development AI Mode (no external LLM API key configured). "
    "Structured LangGraph pipelines & vector search are active using the local domain engine. "
    "Configure GEMINI_API_KEY (or ANTHROPIC_API_KEY) in ai-service/.env to switch to a live LLM."
)


def detect_active_provider() -> Tuple[str, str, bool]:
    """Return (provider_name, model_name, is_live_llm)."""
    pref = settings.llm_provider

    if pref == "dev_fallback":
        return ("local_dev_engine", "btlt-deterministic-v1", False)

    if pref in ("auto", "gemini", "google") and settings.gemini_api_key:
        return ("gemini", settings.gemini_model, True)

    if pref in ("auto", "anthropic") and settings.anthropic_api_key:
        return ("anthropic", settings.anthropic_model, True)

    return ("local_dev_engine", "btlt-deterministic-v1", False)


def get_chat_model(temperature: float = 0.35) -> Optional[BaseChatModel]:
    """Return a configured LangChain chat model if a live API key is set, else None."""
    provider, model, is_live = detect_active_provider()
    if not is_live:
        return None

    if provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            google_api_key=settings.gemini_api_key,
            model=model,
            temperature=temperature,
            timeout=45,
            max_retries=2,
        )

    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            api_key=settings.anthropic_api_key,
            model=model,
            temperature=temperature,
            timeout=45,
        )

    return None


def get_metadata(used_live_llm: bool, fallback_reason: Optional[str] = None) -> AIMetadata:
    provider, model, _ = detect_active_provider()
    if used_live_llm:
        return AIMetadata(
            ai_mode="live_llm",
            provider=provider,
            model=model,
            mode_notice=None,
        )
    notice = DEV_MODE_NOTICE
    if fallback_reason:
        notice = f"Fallback to Local Development AI Mode ({fallback_reason})."
    return AIMetadata(
        ai_mode="dev_fallback",
        provider="local_dev_engine",
        model="btlt-deterministic-v1",
        mode_notice=notice,
    )


def get_ai_status() -> dict:
    provider, model, is_live = detect_active_provider()
    return {
        "ai_mode": "live_llm" if is_live else "dev_fallback",
        "provider": provider,
        "model": model,
        "live_llm_configured": is_live,
        "supported_providers": ["gemini", "anthropic"],
        "mode_notice": None if is_live else DEV_MODE_NOTICE,
    }
