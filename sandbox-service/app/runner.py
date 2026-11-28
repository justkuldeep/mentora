"""Isolated multi-language code execution sandbox runner.

Security layers when running self-hosted (`isolated_runner`):
1. Runs in a dedicated microservice separate from the Express application server.
2. Linux user + network namespace isolation (`unshare --user --net`) blocks all
   outbound and loopback networking (cannot access DB, API, AI service, or internet).
3. Ephemeral 0700 temp directory per run, unconditionally removed in `finally`.
4. Stripped minimal environment variables (zero host/app secrets exposed).
5. OS resource limits (RLIMIT_CPU, RLIMIT_FSIZE, RLIMIT_NOFILE, memory caps)
   plus wall-clock timeout with full process-group SIGKILL.
6. Strict source/stdin/output byte caps to prevent OOM or disk exhaustion.

Optionally delegates to external Judge0 or Piston APIs when configured via env.
"""

import os
import re
import resource
import shutil
import signal
import subprocess
import tempfile
import time
from typing import Dict, List, Optional, Tuple

import httpx

from app.config import settings
from app.schemas import ExecuteRequest, ExecuteResponse, LanguageRuntimeInfo, SupportedLanguage


def _check_unshare_net_supported() -> bool:
    if not shutil.which("unshare"):
        return False
    try:
        res = subprocess.run(
            ["unshare", "--user", "--net", "true"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=3,
        )
        return res.returncode == 0
    except Exception:
        return False


UNSHARE_NET_AVAILABLE = _check_unshare_net_supported()


def _detect_version(cmd: List[str]) -> Tuple[bool, str]:
    if not shutil.which(cmd[0]):
        return False, "unavailable"
    try:
        res = subprocess.run(cmd, capture_output=True, text=True, timeout=3)
        raw = (res.stdout or res.stderr or "").strip().splitlines()
        return True, (raw[0][:60] if raw else "installed")
    except Exception:
        return False, "unavailable"


def get_supported_languages() -> List[LanguageRuntimeInfo]:
    py_ok, py_ver = _detect_version(["python3", "--version"])
    js_ok, js_ver = _detect_version(["node", "--version"])
    cpp_ok, cpp_ver = _detect_version(["g++", "--version"])
    java_ok, java_ver = _detect_version(["javac", "-version"])

    return [
        LanguageRuntimeInfo(
            id="javascript",
            label="JavaScript",
            monaco_language="javascript",
            file_name="main.js",
            version=f"Node.js {js_ver}" if js_ok else "unavailable",
            available=js_ok,
        ),
        LanguageRuntimeInfo(
            id="python",
            label="Python",
            monaco_language="python",
            file_name="main.py",
            version=py_ver,
            available=py_ok,
        ),
        LanguageRuntimeInfo(
            id="cpp",
            label="C++",
            monaco_language="cpp",
            file_name="main.cpp",
            version=cpp_ver.split("(")[0].strip() if cpp_ok else "unavailable",
            available=cpp_ok,
        ),
        LanguageRuntimeInfo(
            id="java",
            label="Java",
            monaco_language="java",
            file_name="Main.java",
            version=java_ver,
            available=java_ok,
        ),
    ]


def _truncate_output(raw: str, max_bytes: int) -> Tuple[str, bool]:
    encoded = raw.encode("utf-8", errors="replace")
    if len(encoded) <= max_bytes:
        return raw, False
    trimmed = encoded[:max_bytes].decode("utf-8", errors="ignore")
    return trimmed + "\n... [output truncated at 32 KB limit]", True


def _make_preexec(cpu_sec: int, mem_mb: Optional[int], max_file_mb: int = 4):
    def _apply_limits():
        # Create isolated process group so we can kill entire process trees on timeout
        os.setsid()
        try:
            resource.setrlimit(resource.RLIMIT_CPU, (cpu_sec, cpu_sec + 1))
        except Exception:
            pass
        try:
            max_fsize = max_file_mb * 1024 * 1024
            resource.setrlimit(resource.RLIMIT_FSIZE, (max_fsize, max_fsize))
        except Exception:
            pass
        try:
            resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
        except Exception:
            pass
        try:
            resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))
        except Exception:
            pass
        if mem_mb is not None:
            try:
                mem_bytes = mem_mb * 1024 * 1024
                resource.setrlimit(resource.RLIMIT_AS, (mem_bytes, mem_bytes))
            except Exception:
                pass

    return _apply_limits


def _run_isolated_subprocess(
    cmd: List[str],
    cwd: str,
    stdin_text: str,
    timeout_sec: float,
    cpu_sec: int,
    mem_mb: Optional[int],
) -> Tuple[int, str, str, bool, int]:
    """Run a command inside an isolated namespace + process group with resource limits."""
    full_cmd = ["unshare", "--user", "--net", *cmd] if UNSHARE_NET_AVAILABLE else cmd

    clean_env: Dict[str, str] = {
        "PATH": "/usr/local/bin:/usr/bin:/bin",
        "HOME": cwd,
        "TMPDIR": cwd,
        "LANG": "C.UTF-8",
        "LC_ALL": "C.UTF-8",
        "PYTHONDONTWRITEBYTECODE": "1",
        "NODE_NO_WARNINGS": "1",
    }

    start = time.perf_counter()
    proc = subprocess.Popen(
        full_cmd,
        cwd=cwd,
        env=clean_env,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        preexec_fn=_make_preexec(cpu_sec=cpu_sec, mem_mb=mem_mb),
    )

    timed_out = False
    try:
        stdout, stderr = proc.communicate(input=stdin_text, timeout=timeout_sec)
    except subprocess.TimeoutExpired:
        timed_out = True
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        except Exception:
            try:
                proc.kill()
            except Exception:
                pass
        try:
            stdout, stderr = proc.communicate(timeout=1)
        except Exception:
            stdout, stderr = "", ""

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
    return proc.returncode, stdout or "", stderr or "", timed_out, elapsed_ms


def _extract_java_class_name(code: str) -> str:
    match = re.search(r"\bpublic\s+class\s+([A-Za-z_][A-Za-z0-9_]*)\b", code)
    if match:
        return match.group(1)
    fallback = re.search(r"\bclass\s+([A-Za-z_][A-Za-z0-9_]*)\b", code)
    return fallback.group(1) if fallback else "Main"


def _execute_local_isolated(req: ExecuteRequest) -> ExecuteResponse:
    engine_label = (
        "isolated-linux-netns-sandbox"
        if UNSHARE_NET_AVAILABLE
        else "isolated-rlimit-sandbox"
    )

    workdir = tempfile.mkdtemp(prefix="btlt-sandbox-")
    os.chmod(workdir, 0o700)

    try:
        lang: SupportedLanguage = req.language
        compile_output = ""

        if lang == "python":
            src_path = os.path.join(workdir, "main.py")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(req.code)

            rc, out, err, timed_out, elapsed = _run_isolated_subprocess(
                cmd=["python3", "-I", "-u", "main.py"],
                cwd=workdir,
                stdin_text=req.stdin,
                timeout_sec=settings.run_timeout_sec,
                cpu_sec=max(3, int(settings.run_timeout_sec)),
                mem_mb=256,
            )

        elif lang == "javascript":
            src_path = os.path.join(workdir, "main.js")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(req.code)

            # V8 reserves virtual memory for pointer compression/JIT, so cap JS heap via --max-old-space-size
            rc, out, err, timed_out, elapsed = _run_isolated_subprocess(
                cmd=["node", "--max-old-space-size=128", "main.js"],
                cwd=workdir,
                stdin_text=req.stdin,
                timeout_sec=settings.run_timeout_sec,
                cpu_sec=max(3, int(settings.run_timeout_sec)),
                mem_mb=None,
            )

        elif lang == "cpp":
            src_path = os.path.join(workdir, "main.cpp")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(req.code)

            c_rc, c_out, c_err, c_timeout, c_elapsed = _run_isolated_subprocess(
                cmd=["g++", "-O1", "-std=c++17", "-Wall", "main.cpp", "-o", "main_bin"],
                cwd=workdir,
                stdin_text="",
                timeout_sec=settings.compile_timeout_sec,
                cpu_sec=10,
                mem_mb=512,
            )
            compile_output = (c_err or c_out).strip()

            if c_timeout:
                return ExecuteResponse(
                    status="timeout",
                    language=lang,
                    compile_output="Compilation timed out.",
                    stderr="C++ compilation exceeded time limit.",
                    exit_code=-1,
                    execution_time_ms=c_elapsed,
                    sandbox_engine=engine_label,
                    network_isolated=UNSHARE_NET_AVAILABLE,
                )

            if c_rc != 0:
                comp_trunc, was_trunc = _truncate_output(compile_output, settings.max_output_bytes)
                return ExecuteResponse(
                    status="compile_error",
                    language=lang,
                    compile_output=comp_trunc,
                    stderr=comp_trunc,
                    exit_code=c_rc,
                    execution_time_ms=c_elapsed,
                    truncated=was_trunc,
                    sandbox_engine=engine_label,
                    network_isolated=UNSHARE_NET_AVAILABLE,
                )

            rc, out, err, timed_out, elapsed = _run_isolated_subprocess(
                cmd=["./main_bin"],
                cwd=workdir,
                stdin_text=req.stdin,
                timeout_sec=settings.run_timeout_sec,
                cpu_sec=max(3, int(settings.run_timeout_sec)),
                mem_mb=256,
            )

        elif lang == "java":
            class_name = _extract_java_class_name(req.code)
            src_file = f"{class_name}.java"
            src_path = os.path.join(workdir, src_file)
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(req.code)

            c_rc, c_out, c_err, c_timeout, c_elapsed = _run_isolated_subprocess(
                cmd=["javac", "-J-Xmx128m", src_file],
                cwd=workdir,
                stdin_text="",
                timeout_sec=settings.compile_timeout_sec,
                cpu_sec=10,
                mem_mb=None,
            )
            compile_output = (c_err or c_out).strip()

            if c_timeout:
                return ExecuteResponse(
                    status="timeout",
                    language=lang,
                    compile_output="Java compilation timed out.",
                    stderr="Java compilation exceeded time limit.",
                    exit_code=-1,
                    execution_time_ms=c_elapsed,
                    sandbox_engine=engine_label,
                    network_isolated=UNSHARE_NET_AVAILABLE,
                )

            if c_rc != 0:
                comp_trunc, was_trunc = _truncate_output(compile_output, settings.max_output_bytes)
                return ExecuteResponse(
                    status="compile_error",
                    language=lang,
                    compile_output=comp_trunc,
                    stderr=comp_trunc,
                    exit_code=c_rc,
                    execution_time_ms=c_elapsed,
                    truncated=was_trunc,
                    sandbox_engine=engine_label,
                    network_isolated=UNSHARE_NET_AVAILABLE,
                )

            rc, out, err, timed_out, elapsed = _run_isolated_subprocess(
                cmd=[
                    "java",
                    "-Xmx128m",
                    "-Xms16m",
                    "-XX:ActiveProcessorCount=1",
                    class_name,
                ],
                cwd=workdir,
                stdin_text=req.stdin,
                timeout_sec=settings.run_timeout_sec,
                cpu_sec=max(4, int(settings.run_timeout_sec)),
                mem_mb=None,
            )
        else:
            raise ValueError(f"Unsupported language: {lang}")

        out_trunc, t1 = _truncate_output(out, settings.max_output_bytes)
        err_trunc, t2 = _truncate_output(err, settings.max_output_bytes)
        comp_trunc, t3 = _truncate_output(compile_output, settings.max_output_bytes)

        if timed_out:
            return ExecuteResponse(
                status="timeout",
                language=lang,
                stdout=out_trunc,
                stderr=(err_trunc + "\n" if err_trunc else "")
                + f"Execution timed out after {settings.run_timeout_sec:g}s (possible infinite loop).",
                compile_output=comp_trunc,
                exit_code=-1,
                execution_time_ms=elapsed,
                truncated=t1 or t2 or t3,
                sandbox_engine=engine_label,
                network_isolated=UNSHARE_NET_AVAILABLE,
            )

        status = "success" if rc == 0 else "runtime_error"
        return ExecuteResponse(
            status=status,
            language=lang,
            stdout=out_trunc,
            stderr=err_trunc,
            compile_output=comp_trunc,
            exit_code=rc,
            execution_time_ms=elapsed,
            truncated=t1 or t2 or t3,
            sandbox_engine=engine_label,
            network_isolated=UNSHARE_NET_AVAILABLE,
        )
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


async def _execute_via_piston(req: ExecuteRequest) -> ExecuteResponse:
    lang_map = {
        "python": ("python", "3.10.0"),
        "javascript": ("javascript", "18.15.0"),
        "cpp": ("c++", "10.2.0"),
        "java": ("java", "15.0.2"),
    }
    p_lang, p_ver = lang_map[req.language]
    start = time.perf_counter()
    async with httpx.AsyncClient(timeout=20) as client:
        resp = await client.post(
            f"{settings.piston_api_url}/api/v2/execute",
            json={
                "language": p_lang,
                "version": p_ver,
                "files": [{"content": req.code}],
                "stdin": req.stdin,
            },
        )
        resp.raise_for_status()
        data = resp.json()

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
    compile_info = data.get("compile") or {}
    run_info = data.get("run") or {}
    if compile_info.get("code", 0) != 0:
        err_msg = compile_info.get("stderr") or compile_info.get("output") or "Compilation error"
        return ExecuteResponse(
            status="compile_error",
            language=req.language,
            compile_output=err_msg,
            stderr=err_msg,
            exit_code=compile_info.get("code"),
            execution_time_ms=elapsed_ms,
            sandbox_engine="piston-api",
            network_isolated=True,
        )

    rc = run_info.get("code", 0)
    return ExecuteResponse(
        status="success" if rc == 0 else "runtime_error",
        language=req.language,
        stdout=run_info.get("stdout", ""),
        stderr=run_info.get("stderr", ""),
        compile_output=compile_info.get("stderr", ""),
        exit_code=rc,
        execution_time_ms=elapsed_ms,
        sandbox_engine="piston-api",
        network_isolated=True,
    )


async def _execute_via_judge0(req: ExecuteRequest) -> ExecuteResponse:
    # Judge0 CE standard language IDs
    lang_ids = {"python": 71, "javascript": 63, "cpp": 54, "java": 62}
    headers = {"Content-Type": "application/json"}
    if settings.judge0_api_key:
        headers["X-RapidAPI-Key"] = settings.judge0_api_key
    start = time.perf_counter()
    async with httpx.AsyncClient(timeout=25) as client:
        resp = await client.post(
            f"{settings.judge0_api_url}/submissions?base64_encoded=false&wait=true",
            headers=headers,
            json={
                "source_code": req.code,
                "language_id": lang_ids[req.language],
                "stdin": req.stdin,
                "cpu_time_limit": settings.run_timeout_sec,
            },
        )
        resp.raise_for_status()
        data = resp.json()

    elapsed_ms = max(1, int((time.perf_counter() - start) * 1000))
    status_id = (data.get("status") or {}).get("id", 3)
    if status_id == 6:
        status = "compile_error"
    elif status_id == 5:
        status = "timeout"
    elif status_id == 3:
        status = "success"
    else:
        status = "runtime_error"

    return ExecuteResponse(
        status=status,
        language=req.language,
        stdout=data.get("stdout") or "",
        stderr=data.get("stderr") or data.get("message") or "",
        compile_output=data.get("compile_output") or "",
        exit_code=0 if status == "success" else 1,
        execution_time_ms=elapsed_ms,
        sandbox_engine="judge0-api",
        network_isolated=True,
    )


async def execute_code(req: ExecuteRequest) -> ExecuteResponse:
    if settings.provider == "piston" and settings.piston_api_url:
        return await _execute_via_piston(req)
    if settings.provider == "judge0" and settings.judge0_api_url:
        return await _execute_via_judge0(req)
    return _execute_local_isolated(req)
