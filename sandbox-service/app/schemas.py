from typing import Literal, Optional
from pydantic import BaseModel, Field

SupportedLanguage = Literal["python", "javascript", "cpp", "java"]


class ExecuteRequest(BaseModel):
    language: SupportedLanguage
    code: str = Field(..., min_length=1, max_length=65536)
    stdin: str = Field(default="", max_length=16384)


class ExecuteResponse(BaseModel):
    status: Literal["success", "compile_error", "runtime_error", "timeout", "error"]
    language: SupportedLanguage
    stdout: str = ""
    stderr: str = ""
    compile_output: str = ""
    exit_code: Optional[int] = None
    execution_time_ms: int = 0
    truncated: bool = False
    sandbox_engine: str
    network_isolated: bool = True


class LanguageRuntimeInfo(BaseModel):
    id: SupportedLanguage
    label: str
    monaco_language: str
    file_name: str
    version: str
    available: bool
