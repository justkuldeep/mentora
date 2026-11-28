import os
from dataclasses import dataclass
from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class SandboxSettings:
    port: int = int(os.getenv("SANDBOX_PORT", "8002"))
    provider: str = os.getenv("SANDBOX_PROVIDER", "isolated_runner").strip().lower()
    run_timeout_sec: float = float(os.getenv("SANDBOX_RUN_TIMEOUT_SEC", "6"))
    compile_timeout_sec: float = float(os.getenv("SANDBOX_COMPILE_TIMEOUT_SEC", "12"))
    max_output_bytes: int = int(os.getenv("SANDBOX_MAX_OUTPUT_BYTES", "32768"))
    max_code_bytes: int = int(os.getenv("SANDBOX_MAX_CODE_BYTES", "65536"))
    max_stdin_bytes: int = int(os.getenv("SANDBOX_MAX_STDIN_BYTES", "16384"))
    judge0_api_url: str = os.getenv("JUDGE0_API_URL", "").strip().rstrip("/")
    judge0_api_key: str = os.getenv("JUDGE0_API_KEY", "").strip()
    piston_api_url: str = os.getenv("PISTON_API_URL", "").strip().rstrip("/")


settings = SandboxSettings()
