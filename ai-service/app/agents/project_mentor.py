"""Component 6: Contextual Socratic Project Mentor"""

import re
from typing import List, Tuple
from pydantic import BaseModel, Field

from app.llm.provider import get_chat_model
from app.schemas.models import LearningResourceSchema, MentorRequest


class StructuredMentorReply(BaseModel):
    reply: str
    detected_intent: str = Field(
        pattern="^(concept|debug|code_explain|hint|improve|general)$"
    )
    progressive_hints: List[str] = Field(min_length=2, max_length=4)
    concept_tags: List[str] = Field(min_length=1, max_length=5)
    suggested_follow_ups: List[str] = Field(min_length=2, max_length=4)


def classify_mentor_intent(message: str, explicit_mode: str) -> str:
    if explicit_mode != "auto":
        return explicit_mode

    msg = message.lower()
    if any(
        kw in msg
        for kw in [
            "error",
            "exception",
            "traceback",
            "bug",
            "doesn't work",
            "not working",
            "failed",
            "undefined",
            "cannot read",
            "cors",
            "401",
            "404",
            "500",
            "crash",
            "fix",
            "debug",
        ]
    ):
        return "debug"

    if (
        "```" in message
        or "line by line" in msg
        or "explain this code" in msg
        or "what does this code" in msg
        or re.search(r"\b(const |let |function |def |class |async |import |return )", message)
    ):
        return "code_explain"

    if any(kw in msg for kw in ["hint", "stuck", "where do i start", "how do i begin", "nudge", "next step"]):
        return "hint"

    if any(
        kw in msg
        for kw in ["improve", "refactor", "better way", "best practice", "optimize", "clean up", "review", "why use"]
    ):
        return "improve"

    if any(kw in msg for kw in ["what is", "explain", "how does", "why does", "difference between", "concept", "understand"]):
        return "concept"

    return "general"


async def generate_mentor_guidance(
    request: MentorRequest,
    detected_intent: str,
    retrieved_resources: List[LearningResourceSchema],
) -> Tuple[dict, bool, str | None]:
    """Generate contextual, hint-first guidance tailored to the active project & milestone."""
    llm = get_chat_model(temperature=0.35)

    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(StructuredMentorReply)
            history_lines = "\n".join(
                f"{m.role.upper()}: {m.content[:400]}" for m in request.history[-6:]
            )
            resource_lines = "\n".join(
                f"- {r.title} ({r.url})" for r in retrieved_resources[:3]
            )
            system_and_user = (
                "You are the Project Mentor inside 'BUILD THIS TO LEARN THAT'.\n"
                "NEVER act like a generic chatbot and DO NOT dump full copy-paste solutions when hint_first is True.\n"
                "Instead, teach by guiding the learner to reason through their active project milestone.\n\n"
                f"Active Project: {request.project_title} ({request.project_difficulty})\n"
                f"Project Summary: {request.project_description}\n"
                f"Technologies: {', '.join(request.project_technologies)}\n"
                f"Active Milestone: {request.active_milestone_title or 'Project Overview'}\n"
                f"Milestone Goal: {request.active_milestone_explanation or 'N/A'}\n"
                f"Milestone Tasks: {'; '.join(request.active_milestone_tasks) or 'N/A'}\n"
                f"Completed Milestones: {', '.join(request.completed_milestones) or 'None yet'}\n"
                f"Learner Level: {request.user_level} | Known Skills: {', '.join(request.user_skills) or 'Beginner'}\n"
                f"Hint-First Mode: {request.hint_first} | Detected Intent: {detected_intent}\n"
                f"Verified Reference Docs:\n{resource_lines}\n\n"
                f"Recent Conversation:\n{history_lines or '(new thread)'}\n\n"
                f"Learner's Question:\n{request.message}\n\n"
                "Respond with:\n"
                "- reply: clear, concise Markdown mentoring guidance explaining WHY and asking 1 guiding check-in question\n"
                "- progressive_hints: 3 hints ordered from gentle nudge -> architectural clue -> concrete next action\n"
                "- concept_tags: key concepts involved\n"
                "- suggested_follow_ups: 3 natural next questions the learner can click."
            )
            result: StructuredMentorReply = await structured_llm.ainvoke(system_and_user)
            return result.model_dump(), True, None
        except Exception as exc:
            return (
                _deterministic_mentor_reply(request, detected_intent),
                False,
                f"Live LLM mentor call failed: {type(exc).__name__}",
            )

    return _deterministic_mentor_reply(request, detected_intent), False, None


def _explain_code_lines(message: str) -> str:
    code_match = re.search(r"```(?:\w+)?\n([\s\S]*?)```", message)
    snippet = code_match.group(1) if code_match else message
    raw_lines = [
        ln for ln in snippet.splitlines()
        if ln.strip() and not ln.strip().startswith(("//", "#", "/*", "*", "*/"))
    ]
    lines = raw_lines[:14]
    if not lines:
        return ""

    explanations = []
    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if stripped.startswith(("#include", "using namespace")):
            note = "Includes C++ standard library headers or namespace symbols needed for I/O and containers."
        elif stripped.startswith(("import ", "from ", "package ")):
            note = "Imports external modules, packages, or library dependencies needed by this file."
        elif stripped.startswith(("public class ", "class ", "struct ")):
            note = "Defines a class or data structure encapsulating state and behavior."
        elif "public static void main" in stripped or stripped.startswith("int main"):
            note = "Program entry point where execution starts when you run the code."
        elif stripped.startswith(("const ", "let ", "var ")) or re.match(r"^(int|double|float|string|std::|auto|boolean|String|List|Map|Vector)\b", stripped):
            note = "Declares a variable or typed container holding state, computed data, or a helper."
        elif "useState" in stripped:
            note = "Initializes reactive React component state and its state setter function."
        elif "useEffect" in stripped:
            note = "Synchronizes a side effect (like fetching data or subscribing to events) with component lifecycle/dependencies."
        elif stripped.startswith(("async ", "def ", "function ")) or re.match(r"^(public|private|static|void)\s+\w+\s*\(", stripped):
            note = "Defines a reusable function or method encapsulating a clear unit of logic."
        elif "await " in stripped or "fetch(" in stripped:
            note = "Performs an asynchronous operation and pauses this function until the Promise resolves."
        elif stripped.startswith(("for ", "for(", "while ", "while(")):
            note = "Iterates over a collection or repeats logic while a condition holds."
        elif stripped.startswith(("if ", "if(", "elif ", "else")):
            note = "Branches execution based on a guard condition or business rule."
        elif stripped.startswith(("console.log", "print(", "std::cout", "System.out.print")):
            note = "Writes formatted runtime output to stdout so you can observe values in the terminal."
        elif stripped.startswith("return "):
            note = "Returns the computed value or result back to the caller."
        elif stripped.startswith(("try", "catch", "except", "finally")):
            note = "Handles runtime or input failures safely so the program recovers cleanly."
        elif stripped in ("{", "}", "};"):
            continue
        else:
            note = "Executes a core state update, calculation, or method call in this workflow."
        explanations.append(f"- **Line {idx}** (`{stripped[:72]}`): {note}")
    return "\n".join(explanations)


def _diagnose_error(message: str, techs: List[str]) -> str:
    msg = message.lower()
    if "timed out" in msg or "timeout" in msg:
        return (
            "**Likely Cause (Infinite Loop or Blocking Input):** Your program exceeded the sandbox time limit. "
            "Check loop exit conditions (`while` / `for` counters) and ensure `input()` / `Scanner` / `cin` reads match what you provided in the Standard Input (stdin) tab."
        )
    if "was not declared in this scope" in msg or "cannot find symbol" in msg or "referenceerror" in msg or "nameerror" in msg:
        return (
            "**Likely Cause (Undeclared Identifier / Typo):** A variable, function, or class name was referenced before being declared, "
            "misspelled (case-sensitive!), or missing its required `#include` / `import` statement."
        )
    if "expected ';'" in msg or "syntaxerror" in msg or "indentationerror" in msg or "expected unqualified-id" in msg:
        return (
            "**Likely Cause (Syntax / Indentation Error):** The compiler or interpreter couldn't parse a statement. "
            "Inspect the exact line number (and the line immediately *above* it) for a missing semicolon `;`, unclosed bracket/quote, or inconsistent Python indentation."
        )
    if "nullpointerexception" in msg or "cannot read" in msg or "undefined" in msg or "typeerror" in msg:
        return (
            "**Likely Cause (Null / Undefined or Type Mismatch):** Your code tried to access a property, method, or operation on a `null`/`undefined`/`None` value or incompatible type. "
            "Print the variable right before the failing line and guard empty/missing values before operating on them."
        )
    if "indexerror" in msg or "arrayindexoutofboundsexception" in msg or "out_of_range" in msg or "segmentation fault" in msg:
        return (
            "**Likely Cause (Out-of-Bounds Index / Memory Access):** An array, vector, or list index went past `0 .. length - 1`. "
            "Check whether your loop uses `< size` (not `<= size`) and verify collections aren't empty before indexing element `0`."
        )
    if "zerodivisionerror" in msg or "arithmeticexception" in msg:
        return (
            "**Likely Cause (Division by Zero):** A divisor evaluated to `0` at runtime. Add a guard (`if count == 0`) before dividing."
        )
    if "network is unreachable" in msg:
        return (
            "**Sandbox Security Notice (Network Isolated):** Code inside the learning sandbox runs in a network-isolated Linux namespace for safety, "
            "so live HTTP/socket requests are intentionally blocked. Pass sample JSON payloads or mock data directly inside your sandbox script to test your logic!"
        )
    if "cors" in msg:
        return (
            "**Likely Cause (CORS Policy Block):** Your browser blocked a cross-origin request because the backend "
            "didn't return matching `Access-Control-Allow-Origin` headers, or you called an absolute host directly instead of going through your dev proxy."
        )
    if "401" in msg or "unauthorized" in msg or "jwt" in msg or "token" in msg:
        return (
            "**Likely Cause (Authentication / Token Mismatch):** The protected endpoint rejected the request because the `Authorization: Bearer <token>` "
            "header is missing, expired, or signed with a different secret."
        )
    if "404" in msg or "not found" in msg:
        return (
            "**Likely Cause (Route or Resource Mismatch):** Either the HTTP method + URL path doesn't match the mounted router prefix, "
            "or the requested database ID doesn't exist for the current user."
        )
    if "async" in msg or "promise" in msg or "pending" in msg:
        return (
            "**Likely Cause (Unawaited Promise):** An async function returned a Promise instead of resolved data because `await` was omitted "
            "or the error wasn't caught in `try/catch`."
        )
    if "keyerror" in msg or "validationerror" in msg or "pydantic" in msg:
        return (
            "**Likely Cause (Schema / Key Mismatch):** The incoming payload keys or types didn't match what your Pydantic model or dictionary lookup expected. "
            "Compare the raw request body against your schema field names."
        )
    tech_str = ", ".join(techs[:3]) or "your stack"
    return (
        f"**Systematic Debugging Lens ({tech_str}):** Isolate whether this bug happens at **input parsing**, **state/business logic**, "
        "or **output formatting**. Print the exact variable values right before the failing line to verify your assumption."
    )


def _deterministic_mentor_reply(request: MentorRequest, intent: str) -> dict:
    project = request.project_title
    milestone = request.active_milestone_title or "your current milestone"
    tasks = request.active_milestone_tasks
    first_task = tasks[0] if tasks else f"implement the core vertical slice of {milestone}"
    techs = request.project_technologies or ["Core Stack"]
    primary_tech = techs[0]
    done_count = len(request.completed_milestones)

    progress_context = (
        f"You've already completed **{done_count} milestone(s)** in **{project}**"
        if done_count > 0
        else f"You're getting started on **{project}**"
    )

    if intent == "debug":
        diagnosis = _diagnose_error(request.message, techs)
        reply = (
            f"{progress_context} and are currently working on **{milestone}**.\n\n"
            f"{diagnosis}\n\n"
            f"### Debug Checklist (Before Changing Code)\n"
            f"1. **Reproduce deterministically:** Write down the exact input or click sequence that triggers it.\n"
            f"2. **Inspect the boundary:** Check the browser Network tab or server logs to see the exact status code and payload.\n"
            f"3. **Verify one assumption at a time:** Print/log the variable type and value immediately before the failing line.\n\n"
            f"**Guiding Question:** What exact value do you see right before the error occurs, and what did you expect it to be?"
        )
        hints = [
            "Read the very first line of the stack trace that belongs to YOUR code (not inside node_modules or site-packages).",
            "Log both the raw input and the transformed state right before the crash to spot null/undefined or type mismatches.",
            "Write a minimal 5-line reproduction or curl request to verify whether the issue is frontend state or backend response.",
        ]
        tags = ["Debugging", primary_tech, "Error Analysis"]
        follow_ups = [
            "Help me trace the exact error stack trace",
            f"What common mistakes happen in '{milestone}'?",
            "Give me a smaller hint to fix this without spoiling it",
        ]

    elif intent == "code_explain":
        breakdown = _explain_code_lines(request.message)
        if breakdown:
            reply = (
                f"Here is a line-by-line breakdown in the context of **{project} → {milestone}**:\n\n"
                f"{breakdown}\n\n"
                f"### Why This Matters for {milestone}\n"
                f"Notice how separating data flow from side effects makes it much easier to test **{first_task}** cleanly.\n\n"
                f"**Check Your Understanding:** Which line in this snippet owns the source of truth, and what happens if its input is empty or invalid?"
            )
        else:
            reply = (
                f"Paste your snippet inside triple backticks (```` ``` ````) and I'll walk through it line-by-line in the context of **{project} → {milestone}**.\n\n"
                f"I'll highlight data flow, potential edge-case bugs, and how it maps to **{first_task}**."
            )
        hints = [
            "Trace the code with one concrete example input on paper—track every variable's value line by line.",
            "Identify which lines are pure transformations vs. which lines cause side effects (DOM, network, DB).",
            f"Check whether every edge case for '{milestone}' (empty input, async failure, duplicate action) is guarded.",
        ]
        tags = ["Code Reading", primary_tech, "Data Flow"]
        follow_ups = [
            "How could I refactor this snippet to be cleaner?",
            "What edge cases might break this code?",
            f"Does this cover all tasks in '{milestone}'?",
        ]

    elif intent == "hint":
        hint_mode_note = (
            "Since **Hint-First Mode** is enabled, I won't hand you the full answer—let's unlock the next step together."
            if request.hint_first
            else "Here's a structured blueprint to move forward on this milestone."
        )
        task_bullets = "\n".join(f"- {t}" for t in tasks[:3]) if tasks else f"- {first_task}"
        reply = (
            f"{progress_context}. Focus right now on **{milestone}**.\n\n"
            f"{hint_mode_note}\n\n"
            f"### Where to Focus Next\n"
            f"{task_bullets}\n\n"
            f"### Strategy\n"
            f"Start by writing the smallest working end-to-end path using **{primary_tech}** with hardcoded test data first. "
            f"Once that single path works, swap in dynamic state/API calls and add validation.\n\n"
            f"**Guiding Question:** What is the exact data shape (fields and types) your code needs for **{milestone}**?"
        )
        hints = [
            f"Nudge 1: Break '{milestone}' down—start ONLY with '{first_task}' and ignore polish for 15 minutes.",
            f"Nudge 2: Define the input/output contract explicitly before writing the implementation in {primary_tech}.",
            "Nudge 3: Verify the happy path first with console/test assertions, then add empty-state and error-path handling.",
        ]
        tags = ["Problem Solving", primary_tech, milestone[:28]]
        follow_ups = [
            f"Explain the core concept behind '{milestone}'",
            "Review my proposed data schema before I code it",
            "Give me a slightly stronger architectural hint",
        ]

    elif intent == "improve":
        reply = (
            f"Great instinct—refining your work on **{project} ({milestone})** is where real engineering maturity happens.\n\n"
            f"### 4 High-Impact Improvements to Check\n"
            f"1. **Separation of Concerns:** Keep {primary_tech} business logic separate from UI rendering or HTTP route handlers so each part is independently testable.\n"
            f"2. **Defensive Boundaries:** Validate every external input (form values, URL params, API JSON) right at the boundary.\n"
            f"3. **Predictable State:** Avoid duplicating derived values—compute filtered lists or totals from a single source of truth.\n"
            f"4. **Failure UX:** Ensure loading, empty, and error states are intentional and actionable.\n\n"
            f"**Why This Approach Works:** Future features (like upcoming milestones in **{project}**) plug in cleanly instead of forcing painful rewrites.\n\n"
            f"**Guiding Question:** Paste the function or component you're least happy with—what feels messy about it right now?"
        )
        hints = [
            "Look for any function over ~40 lines doing 2+ unrelated jobs and split it into named helpers.",
            "Check if you are storing derived values in state that could instead be computed cleanly.",
            "Test what happens when an API call is slow or returns a 4xx/5xx error—does the user get clear feedback?",
        ]
        tags = ["Refactoring", "Clean Architecture", primary_tech]
        follow_ups = [
            "Here's my code—explain how to make it cleaner",
            "What edge cases should I test before marking this milestone done?",
            f"How does '{milestone}' connect to the next milestone?",
        ]

    else:
        # concept or general
        topic_focus = request.message.strip()
        reply = (
            f"{progress_context}, working through **{milestone}**.\n\n"
            f"### Concept Lens for Your Question\n"
            f"In **{project}** (using **{', '.join(techs[:3])}**), understanding *why* a pattern exists makes implementing it far easier:\n"
            f"- **What problem it solves:** It keeps data flow predictable and isolates failures as your codebase grows.\n"
            f"- **How it applies right here:** During **{milestone}**, focus on **{first_task}** and observe how inputs flow through your {primary_tech} layer into the expected output.\n"
            f"- **Learn by building:** Don't try to memorize every API method—test a tiny working experiment inside your project and inspect the result.\n\n"
            f"**Guiding Question:** Based on your question (*\"{topic_focus[:90]}\"*), how would you explain in one sentence what part currently feels unclear?"
        )
        hints = [
            f"Connect the concept directly to '{milestone}'—ask what input goes in and what output must come out.",
            "Read the top official reference linked below for 5 minutes, then immediately write a 10-line test in your project.",
            "Explain the data flow aloud in plain English before writing code; confusion in English always reveals confusion in design.",
        ]
        tags = [primary_tech, "Core Concepts", request.project_difficulty.title()]
        follow_ups = [
            f"Give me a hint to start '{milestone}'",
            f"Why is {primary_tech} a good fit for {project}?",
            "Show me what edge cases to watch out for here",
        ]

    return {
        "reply": reply,
        "detected_intent": intent,
        "progressive_hints": hints,
        "concept_tags": tags,
        "suggested_follow_ups": follow_ups,
    }
