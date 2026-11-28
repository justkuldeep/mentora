from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.runner import (
    UNSHARE_NET_AVAILABLE,
    execute_code,
    get_supported_languages,
)
from app.schemas import ExecuteRequest, ExecuteResponse

app = FastAPI(
    title="Mentora (BUILD THIS TO LEARN THAT) — Secure Sandbox Execution Service",
    description="Dedicated isolated code execution microservice supporting Python, JavaScript, C++, and Java.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "btlt-sandbox-service",
        "provider": settings.provider,
        "network_isolated": UNSHARE_NET_AVAILABLE or settings.provider in ("judge0", "piston"),
        "languages": [lang.model_dump() for lang in get_supported_languages()],
    }


@app.get("/sandbox/languages")
def list_languages():
    return {
        "provider": settings.provider,
        "network_isolated": UNSHARE_NET_AVAILABLE or settings.provider in ("judge0", "piston"),
        "languages": [lang.model_dump() for lang in get_supported_languages()],
    }


@app.post("/sandbox/execute", response_model=ExecuteResponse)
async def api_execute_code(payload: ExecuteRequest):
    return await execute_code(payload)
