"""Modules 2, 5 & 9: Mentora Knowledge Assessment, Interactive Concept Lessons & Challenge Engine."""

import hashlib
from typing import Dict, List
from pydantic import BaseModel, Field

from app.agents.domain_knowledge import detect_domain
from app.llm.provider import get_chat_model, get_metadata
from app.schemas.models import (
    ChallengeTestCaseSchema,
    CodingChallengeOutput,
    CodingChallengeRequest,
    ConceptLessonSchema,
    DiagnosticEvaluationOutput,
    DiagnosticQuizOutput,
    DiagnosticQuizRequest,
    DiagnosticSubmitRequest,
    QuestionFeedbackSchema,
    QuizQuestionSchema,
    TopicQuizEvaluationOutput,
    TopicQuizOutput,
    TopicQuizRequest,
    TopicQuizSubmitRequest,
)


# ---------------------------------------------------------------------------
# Structured LLM wrappers
# ---------------------------------------------------------------------------

class StructuredQuizDraft(BaseModel):
    title: str
    instructions: str
    questions: List[QuizQuestionSchema] = Field(min_length=4, max_length=6)


class StructuredChallengeDraft(BaseModel):
    title: str
    focus_topic: str
    prompt: str
    requirements: List[str] = Field(min_length=2, max_length=5)
    starter_code: str
    solution_hint: str
    test_cases: List[ChallengeTestCaseSchema] = Field(min_length=2, max_length=4)


# ---------------------------------------------------------------------------
# Curated Domain Question Banks (used in local dev fallback & hybrid validation)
# ---------------------------------------------------------------------------

DIAGNOSTIC_BANKS: Dict[str, List[dict]] = {
    "web_fullstack": [
        {
            "id": "web-q1",
            "topic_tag": "HTML & Semantic DOM",
            "difficulty": "beginner",
            "question": "Which HTML element best represents the primary navigation links of a web page for accessibility and screen readers?",
            "options": ["<div class='nav'>", "<nav>", "<section>", "<aside>"],
            "correct_index": 1,
            "explanation": "Semantic <nav> communicates navigation landmarks directly to assistive technology and improves document structure.",
        },
        {
            "id": "web-q2",
            "topic_tag": "JavaScript Async & State",
            "difficulty": "beginner",
            "question": "What does `await fetch('/api/tasks')` resolve to before you call `.json()`?",
            "options": [
                "A parsed JavaScript array of tasks",
                "A Response object containing HTTP status, headers, and a readable body stream",
                "A raw UTF-8 string of the response body",
                "An XMLHttpRequest instance",
            ],
            "correct_index": 1,
            "explanation": "`fetch()` resolves to a Response object so you can check `res.ok` / `res.status` before parsing with `await res.json()`.",
        },
        {
            "id": "web-q3",
            "topic_tag": "React State & Effects",
            "difficulty": "intermediate",
            "question": "Why should you avoid mutating an array in React state directly (e.g. `items.push(x); setItems(items)`)?",
            "options": [
                "JavaScript arrays are immutable by default",
                "React compares object references with Object.is, so mutating the same array reference can prevent a re-render",
                "`push()` is asynchronous in React 18",
                "React only supports Set objects in state",
            ],
            "correct_index": 1,
            "explanation": "Creating a new array (`[...items, x]`) produces a fresh reference so React reliably detects state changes and schedules a re-render.",
        },
        {
            "id": "web-q4",
            "topic_tag": "REST APIs & Auth",
            "difficulty": "intermediate",
            "question": "Which HTTP status code is most appropriate when an authenticated user requests a resource that belongs to another user and they lack permission?",
            "options": ["400 Bad Request", "401 Unauthorized", "403 Forbidden", "404 Method Not Allowed"],
            "correct_index": 2,
            "explanation": "401 means authentication is missing or invalid; 403 Forbidden means the user is authenticated but not authorized to access the target resource.",
        },
        {
            "id": "web-q5",
            "topic_tag": "Database Indexing & Scale",
            "difficulty": "advanced",
            "question": "When querying `orders` frequently by `(userId, createdAt DESC)`, what database index strategy delivers the fastest read performance?",
            "options": [
                "A compound index on `{ userId: 1, createdAt: -1 }`",
                "A full-text index on `orderNotes`",
                "Scanning the collection in memory with JavaScript `.sort()`",
                "Adding a unique index only on `createdAt`",
            ],
            "correct_index": 0,
            "explanation": "A compound index matching the equality filter (`userId`) followed by the sort key (`createdAt: -1`) avoids full collection scans and in-memory sorts.",
        },
    ],
    "backend_api": [
        {
            "id": "be-q1",
            "topic_tag": "REST & HTTP Semantics",
            "difficulty": "beginner",
            "question": "Which HTTP method is defined as idempotent—meaning repeating the same request produces the same server resource state?",
            "options": ["POST", "PUT", "CONNECT", "None of them"],
            "correct_index": 1,
            "explanation": "PUT replaces the target resource with the provided payload, so repeating the exact request leaves the resource in the same state.",
        },
        {
            "id": "be-q2",
            "topic_tag": "Password Security",
            "difficulty": "beginner",
            "question": "How should user passwords be stored in a production backend database?",
            "options": [
                "Encrypted with Base64",
                "Hashed with SHA-256 without a salt",
                "Hashed with an adaptive salted algorithm such as bcrypt or Argon2",
                "Stored in plaintext behind HTTPS",
            ],
            "correct_index": 2,
            "explanation": "Adaptive salted password hashes (bcrypt/Argon2) resist rainbow tables and brute-force GPU cracking even if a database dump leaks.",
        },
        {
            "id": "be-q3",
            "topic_tag": "Middleware & Validation",
            "difficulty": "intermediate",
            "question": "What is the primary architectural benefit of validating request bodies in middleware/schema layer before reaching controllers?",
            "options": [
                "It eliminates the need for database indexes",
                "It rejects malformed payloads early with consistent 400 errors and keeps business logic clean and typed",
                "It automatically caches every GET route",
                "It replaces authentication tokens",
            ],
            "correct_index": 1,
            "explanation": "Boundary schema validation guarantees controllers operate on trusted data shapes and prevents injection or partial-write bugs.",
        },
        {
            "id": "be-q4",
            "topic_tag": "Database Transactions",
            "difficulty": "intermediate",
            "question": "Why should transferring funds between two bank accounts run inside an ACID database transaction?",
            "options": [
                "To compress JSON responses",
                "To guarantee both debit and credit succeed together or roll back cleanly on failure",
                "To bypass foreign key constraints",
                "To avoid using primary keys",
            ],
            "correct_index": 1,
            "explanation": "Atomicity prevents partial updates where money is deducted from one account without being credited to the other.",
        },
        {
            "id": "be-q5",
            "topic_tag": "Caching & Rate Limiting",
            "difficulty": "advanced",
            "question": "Which pattern prevents a sudden burst of identical uncached requests from overwhelming the primary database when a popular cache key expires?",
            "options": [
                "Disabling TTL completely",
                "Request coalescing (singleflight) / mutex lock or stale-while-revalidate caching",
                "Increasing SQL connection timeout to 10 minutes",
                "Returning HTTP 500 to every other user",
            ],
            "correct_index": 1,
            "explanation": "Coalescing concurrent misses (or serving stale data while one worker refreshes) prevents cache stampedes (thundering herd).",
        },
    ],
    "ai_ml_python": [
        {
            "id": "ml-q1",
            "topic_tag": "Python Data Structures",
            "difficulty": "beginner",
            "question": "Which Python data structure gives O(1) average-time membership checks (`x in container`)?",
            "options": ["list", "tuple", "set", "deque"],
            "correct_index": 2,
            "explanation": "Python `set` and `dict` are backed by hash tables, giving O(1) average lookup compared to O(n) linear scans on lists.",
        },
        {
            "id": "ml-q2",
            "topic_tag": "Train/Test Split & Leakage",
            "difficulty": "beginner",
            "question": "Why must feature scalers (like StandardScaler) be `.fit()` ONLY on the training set and then `.transform()` applied to the test set?",
            "options": [
                "Fitting on test data raises a Python syntax error",
                "Fitting on the full dataset leaks test distribution statistics into training, inflating validation metrics",
                "StandardScaler only works on small arrays",
                "Test data never needs scaling",
            ],
            "correct_index": 1,
            "explanation": "Data leakage from test statistics produces overly optimistic offline scores that fail to generalize in production.",
        },
        {
            "id": "ml-q3",
            "topic_tag": "Model Evaluation Metrics",
            "difficulty": "intermediate",
            "question": "On a fraud detection dataset where only 1% of transactions are fraudulent, why is raw Accuracy misleading?",
            "options": [
                "Accuracy cannot be computed for binary classification",
                "A dummy model predicting 'not fraud' for every row gets 99% accuracy while catching 0% of fraud",
                "Accuracy only applies to regression tasks",
                "Precision and recall always equal accuracy",
            ],
            "correct_index": 1,
            "explanation": "On imbalanced classes, Precision, Recall, F1, and PR-AUC measure real detection quality far better than raw accuracy.",
        },
        {
            "id": "ml-q4",
            "topic_tag": "Embeddings & Vector Search",
            "difficulty": "intermediate",
            "question": "In a Retrieval-Augmented Generation (RAG) pipeline, what is the primary role of text embeddings + cosine similarity?",
            "options": [
                "Compressing video files",
                "Finding semantically relevant chunks even when exact keywords differ from the user query",
                "Fine-tuning the LLM weights on every request",
                "Replacing prompt templates",
            ],
            "correct_index": 1,
            "explanation": "Dense or TF-IDF vector similarity retrieves the closest context passages to ground the LLM response and reduce hallucination.",
        },
        {
            "id": "ml-q5",
            "topic_tag": "Production ML & Overfitting",
            "difficulty": "advanced",
            "question": "Your neural network has 99% training accuracy but 68% validation accuracy. Which combination directly addresses this issue?",
            "options": [
                "Remove validation data and train for more epochs",
                "Add regularization (dropout / weight decay), data augmentation, or early stopping",
                "Increase model parameter count 10x",
                "Lower the batch size to 1 without changing learning rate",
            ],
            "correct_index": 1,
            "explanation": "High training accuracy with low validation accuracy signals overfitting; regularization, more diverse data, and early stopping restore generalization.",
        },
    ],
    "general_cs": [
        {
            "id": "cs-q1",
            "topic_tag": "Problem Decomposition",
            "difficulty": "beginner",
            "question": "What is the time complexity of binary search on a sorted array of N elements?",
            "options": ["O(1)", "O(log N)", "O(N)", "O(N log N)"],
            "correct_index": 1,
            "explanation": "Binary search halves the remaining search interval at each comparison, requiring at most log2(N) steps.",
        },
        {
            "id": "cs-q2",
            "topic_tag": "Data Structures",
            "difficulty": "beginner",
            "question": "Which data structure follows Last-In, First-Out (LIFO) ordering and powers function call stacks and undo history?",
            "options": ["Queue", "Stack", "Linked List", "Min-Heap"],
            "correct_index": 1,
            "explanation": "A Stack pushes and pops from the same top end (LIFO), naturally tracking nested calls and undo operations.",
        },
        {
            "id": "cs-q3",
            "topic_tag": "API & Modular Design",
            "difficulty": "intermediate",
            "question": "Why is separating pure business logic from I/O (network/database calls) valuable in project architecture?",
            "options": [
                "Pure functions are easy to unit-test deterministically without spinning up external services",
                "I/O cannot be written in modern languages",
                "It doubles CPU clock speed",
                "It removes the need for error handling",
            ],
            "correct_index": 0,
            "explanation": "Isolating pure logic enables fast, repeatable tests and makes swapping databases or frameworks painless.",
        },
        {
            "id": "cs-q4",
            "topic_tag": "Concurrency & Reliability",
            "difficulty": "intermediate",
            "question": "What happens if an external HTTP call inside a service has no timeout configured?",
            "options": [
                "It automatically retries 3 times",
                "Slow or hung upstream servers can tie up worker threads/connections until the whole service stalls",
                "The operating system cancels it after 100ms",
                "Nothing—TCP guarantees immediate responses",
            ],
            "correct_index": 1,
            "explanation": "Explicit timeouts and graceful fallbacks protect your service from cascading failures when dependencies hang.",
        },
        {
            "id": "cs-q5",
            "topic_tag": "Systems & Scalability",
            "difficulty": "advanced",
            "question": "When scaling a stateful web service horizontally across multiple instances, where should shared user session/rate-limit state live?",
            "options": [
                "Inside each server's local RAM variable",
                "In a shared external store such as Redis or a database",
                "In a local `.txt` file on server #1",
                "Inside the frontend CSS stylesheet",
            ],
            "correct_index": 1,
            "explanation": "Externalizing shared state lets any replica handle any user request safely behind a load balancer.",
        },
    ],
}


def _select_bank_key(goal: str) -> str:
    g = goal.lower()
    if any(k in g for k in ["machine learning", "ai", "data", "deep learning", "python", "nlp", "llm", "rag"]):
        return "ai_ml_python"
    if any(k in g for k in ["backend", "api", "node", "express", "spring", "go", "microservice", "database", "devops", "cloud"]):
        return "backend_api"
    if any(k in g for k in ["web", "react", "frontend", "full stack", "fullstack", "javascript", "next", "css", "html", "ui"]):
        return "web_fullstack"
    return "general_cs"


# ---------------------------------------------------------------------------
# 1. Knowledge Assessment Engine (Module 2 — Diagnostic Quiz)
# ---------------------------------------------------------------------------

async def generate_diagnostic_quiz(request: DiagnosticQuizRequest) -> DiagnosticQuizOutput:
    domain_key, domain_spec = detect_domain(request.learning_goal)
    domain_name = domain_spec.get("name", request.learning_goal)

    llm = get_chat_model(temperature=0.35)
    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(StructuredQuizDraft)
            prompt = (
                "You are Mentora's Knowledge Assessment Engine (BUILD THIS TO LEARN THAT).\n"
                f"Generate a 5-question diagnostic assessment quiz to measure the learner's real existing knowledge.\n"
                f"Learning Goal: {request.learning_goal} (Domain: {domain_name})\n"
                f"Self-reported level: {request.self_reported_level}\n"
                f"Self-reported known skills: {', '.join(request.self_reported_skills) or 'None listed'}\n\n"
                "Rules:\n"
                "- Include 2 beginner, 2 intermediate, and 1 advanced practical engineering question.\n"
                "- Each question MUST have 4 concise options, `correct_index` (0-3), a specific `topic_tag`, and a clear 1-2 sentence explanation.\n"
                "- Focus on practical concepts needed to build real projects, not trivia."
            )
            draft: StructuredQuizDraft = await structured_llm.ainvoke(prompt)
            return DiagnosticQuizOutput(
                domain=domain_name,
                title=draft.title,
                instructions=draft.instructions,
                questions=draft.questions[:5],
                meta=get_metadata(used_live_llm=True),
            )
        except Exception as exc:
            return _deterministic_diagnostic(request, domain_name, fallback_reason=f"Live LLM failed: {type(exc).__name__}")

    return _deterministic_diagnostic(request, domain_name)


def _deterministic_diagnostic(
    request: DiagnosticQuizRequest,
    domain_name: str,
    fallback_reason: str | None = None,
) -> DiagnosticQuizOutput:
    bank_key = _select_bank_key(request.learning_goal)
    questions = [QuizQuestionSchema(**q) for q in DIAGNOSTIC_BANKS[bank_key]]
    return DiagnosticQuizOutput(
        domain=domain_name,
        title=f"{domain_name} Knowledge Diagnostic",
        instructions="Answer these 5 practical questions so Mentora can verify what you already know, skip redundant basics, and place you at the right starting project.",
        questions=questions,
        meta=get_metadata(used_live_llm=False, fallback_reason=fallback_reason),
    )


def evaluate_diagnostic_quiz(request: DiagnosticSubmitRequest) -> DiagnosticEvaluationOutput:
    answer_map = {a.question_id: a.selected_index for a in request.answers}
    feedback: List[QuestionFeedbackSchema] = []
    verified_known: List[str] = []
    gaps: List[str] = []
    correct_count = 0
    weighted_points = 0
    max_weight = 0
    weights = {"beginner": 1, "intermediate": 2, "advanced": 3}

    for q in request.questions:
        selected = answer_map.get(q.id, -1)
        is_correct = selected == q.correct_index
        w = weights.get(q.difficulty, 1)
        max_weight += w
        if is_correct:
            correct_count += 1
            weighted_points += w
            verified_known.append(q.topic_tag)
        else:
            gaps.append(q.topic_tag)

        feedback.append(
            QuestionFeedbackSchema(
                question_id=q.id,
                topic_tag=q.topic_tag,
                question=q.question,
                selected_index=selected,
                correct_index=q.correct_index,
                is_correct=is_correct,
                explanation=q.explanation,
            )
        )

    total = max(1, len(request.questions))
    score = round((correct_count / total) * 100)
    weighted_ratio = weighted_points / max(1, max_weight)

    if score >= 80 and weighted_ratio >= 0.78:
        assessed_level = "advanced"
    elif score >= 45:
        assessed_level = "intermediate"
    else:
        assessed_level = "beginner"

    merged_known = list(dict.fromkeys(verified_known + request.self_reported_skills))[:10]
    summary = (
        f"You answered {correct_count}/{total} diagnostic questions correctly ({score}%). "
        f"Mentora calibrated your starting level to {assessed_level.upper()}. "
        + (
            f"Verified strengths: {', '.join(verified_known)}. "
            if verified_known
            else "We will build strong practical foundations from Project 1. "
        )
        + (
            f"Priority focus gaps for your upcoming builds: {', '.join(gaps)}."
            if gaps
            else "No major prerequisite gaps detected — we'll accelerate you into challenging builds!"
        )
    )

    return DiagnosticEvaluationOutput(
        score=score,
        correct_count=correct_count,
        total_questions=total,
        assessed_level=assessed_level,
        verified_known_topics=merged_known,
        knowledge_gaps=gaps,
        summary_feedback=summary,
        question_feedback=feedback,
        meta=get_metadata(used_live_llm=False),
    )


# ---------------------------------------------------------------------------
# 2. Interactive Concept Lessons Generator (Module 5 — with "Already know this?")
# ---------------------------------------------------------------------------

def build_concept_lessons_for_project(project: dict) -> List[dict]:
    """Build concrete, bite-sized concept explanations + code demos mapped to project steps."""
    title = project.get("title", "Your Project")
    techs = project.get("technologies") or project.get("skills_required") or ["JavaScript", "Architecture"]
    milestones = project.get("milestones") or []

    # Pick language for code examples
    tech_str = " ".join(techs).lower()
    if any(k in tech_str for k in ["python", "fastapi", "pandas", "pytorch", "sklearn", "machine learning"]):
        lang = "python"
    elif "c++" in tech_str:
        lang = "cpp"
    elif "java" in tech_str and "javascript" not in tech_str:
        lang = "java"
    else:
        lang = "javascript"

    lessons: List[dict] = []
    # Generate 4-5 focused concepts aligned to technologies & milestone steps
    topics = list(dict.fromkeys([t for t in techs if t]))[:4]
    if len(topics) < 3:
        topics.extend(["State & Data Modeling", "Error Handling & Validation", "Modular Architecture"])
        topics = list(dict.fromkeys(topics))[:4]

    for idx, topic in enumerate(topics, start=1):
        step_num = min(idx, max(1, len(milestones)))
        milestone_name = milestones[step_num - 1]["title"] if milestones and step_num <= len(milestones) else f"Step {step_num}"
        code_demo = _concept_code_snippet(topic, title, lang)

        lessons.append(
            ConceptLessonSchema(
                topic_tag=topic,
                title=f"{topic} in Practice",
                summary=(
                    f"Learn the exact subset of {topic} required to build '{milestone_name}' inside {title}. "
                    f"Instead of memorizing syntax in isolation, focus on how data enters, transforms, and renders cleanly."
                ),
                why_needed=f"Directly unlocks Milestone {step_num} ({milestone_name}) and prevents brittle coupling later in {title}.",
                code_example=code_demo,
                language=lang,
                implementation_tip=(
                    f"Start with a 15-line working prototype for {topic}, verify one happy-path case and one edge case in the Code Sandbox, then integrate it into {title}."
                ),
                step_number=step_num,
                estimated_minutes=6 + (idx * 2),
            ).model_dump()
        )

    return lessons


def _concept_code_snippet(topic: str, project_title: str, lang: str) -> str:
    safe_topic = topic.replace('"', "'")
    if lang == "python":
        return (
            f"# Concept Demo: {safe_topic} for {project_title}\n"
            "def validate_and_process(item: dict) -> dict:\n"
            "    if not item.get('name'):\n"
            "        raise ValueError('Item name is required')\n"
            "    return {\n"
            "        'name': item['name'].strip(),\n"
            "        'status': 'ready',\n"
            f"        'concept': '{safe_topic}',\n"
            "    }\n\n"
            "print(validate_and_process({'name': '  Milestone Prototype  '}))\n"
        )
    if lang == "cpp":
        return (
            f"// Concept Demo: {safe_topic} for {project_title}\n"
            "#include <iostream>\n"
            "#include <string>\n"
            "struct Item { std::string name; bool ready; };\n"
            "int main() {\n"
            f"    Item demo{{\"Apply {safe_topic}\", true}};\n"
            "    std::cout << demo.name << \" -> ready=\" << demo.ready << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        )
    if lang == "java":
        return (
            f"// Concept Demo: {safe_topic} for {project_title}\n"
            "public class Main {\n"
            "    static String formatStep(String name) {\n"
            "        return \"[READY] \" + name.trim();\n"
            "    }\n"
            "    public static void main(String[] args) {\n"
            f"        System.out.println(formatStep(\"{safe_topic}\"));\n"
            "    }\n"
            "}\n"
        )
    return (
        f"// Concept Demo: {safe_topic} for {project_title}\n"
        "function createStateUpdate(prevItems, nextItem) {\n"
        "  if (!nextItem || !nextItem.title?.trim()) {\n"
        "    throw new Error('A non-empty title is required');\n"
        "  }\n"
        "  return [...prevItems, { ...nextItem, title: nextItem.title.trim(), done: false }];\n"
        "}\n\n"
        f"console.log(createStateUpdate([], {{ id: 1, title: 'Apply {safe_topic}' }}));\n"
    )


# ---------------------------------------------------------------------------
# 3. Topic-Wise Quiz Engine (Module 9)
# ---------------------------------------------------------------------------

async def generate_topic_quiz(request: TopicQuizRequest) -> TopicQuizOutput:
    focus = request.focus_topic or (request.technologies[0] if request.technologies else request.project_title)
    llm = get_chat_model(temperature=0.35)
    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(StructuredQuizDraft)
            prompt = (
                "You are Mentora's Assessment & Challenge Engine (BUILD THIS TO LEARN THAT).\n"
                f"Generate a 5-question topic quiz to evaluate milestone understanding for the project '{request.project_title}'.\n"
                f"Focus Topic: {focus}\n"
                f"Project Technologies: {', '.join(request.technologies) or focus}\n"
                f"Milestones: {', '.join(request.milestone_titles[:5]) or 'Core build steps'}\n"
                f"Difficulty: {request.difficulty}\n\n"
                "Rules:\n"
                "- Produce 5 clear multiple-choice questions (4 options each, correct_index 0-3).\n"
                "- Tag each question with a concise concept `topic_tag`.\n"
                "- Include a practical 1-2 sentence explanation teaching WHY the correct answer works in real builds."
            )
            draft: StructuredQuizDraft = await structured_llm.ainvoke(prompt)
            return TopicQuizOutput(
                title=draft.title,
                topic=focus,
                difficulty=request.difficulty,
                passing_score=60,
                questions=draft.questions[:5],
                meta=get_metadata(used_live_llm=True),
            )
        except Exception as exc:
            return _deterministic_topic_quiz(request, focus, fallback_reason=f"Live LLM failed: {type(exc).__name__}")

    return _deterministic_topic_quiz(request, focus)


def _deterministic_topic_quiz(
    request: TopicQuizRequest,
    focus: str,
    fallback_reason: str | None = None,
) -> TopicQuizOutput:
    techs = request.technologies or [focus, "State Management", "Error Handling", "Testing"]
    t1 = techs[0]
    t2 = techs[1] if len(techs) > 1 else "Data Flow"
    t3 = techs[2] if len(techs) > 2 else "Validation & Edge Cases"
    m1 = request.milestone_titles[0] if request.milestone_titles else "Core Implementation"
    proj = request.project_title
    qid_prefix = hashlib.md5(f"{proj}-{focus}".encode()).hexdigest()[:6]

    questions = [
        QuizQuestionSchema(
            id=f"{qid_prefix}-1",
            topic_tag=t1,
            difficulty="beginner",
            question=f"When building '{proj}', why is it best to verify '{m1}' with small modular functions in {t1} before adding extra UI or features?",
            options=[
                "Because modular units isolate bugs early and make incremental testing fast and reliable",
                "Because {t1} cannot run more than one function per file",
                "Because styling must always be written after deployment",
                "Because databases only accept single-line inputs",
            ],
            correct_index=0,
            explanation=f"Incremental milestone validation keeps {t1} logic predictable and prevents cascading defects across later steps of {proj}.",
        ),
        QuizQuestionSchema(
            id=f"{qid_prefix}-2",
            topic_tag=t2,
            difficulty=request.difficulty,
            question=f"How should invalid or empty user input be handled in the {t2} layer of '{proj}'?",
            options=[
                "Silently ignore it without informing the user",
                "Allow it to write null values directly into persistent state",
                "Validate early, preserve existing state cleanly, and return a clear actionable error message",
                "Reload the entire application on every keystroke",
            ],
            correct_index=2,
            explanation=f"Early boundary validation protects your {t2} state from corruption and gives learners/users clear recovery cues.",
        ),
        QuizQuestionSchema(
            id=f"{qid_prefix}-3",
            topic_tag=t3,
            difficulty=request.difficulty,
            question=f"Which testing strategy best confirms that '{proj}' handles real-world edge cases reliably?",
            options=[
                "Only testing one ideal happy-path input manually",
                "Testing happy paths, empty/boundary inputs, and error recovery paths",
                "Skipping tests whenever code compiles without syntax errors",
                "Hardcoding expected outputs directly inside the function",
            ],
            correct_index=1,
            explanation="Combining happy-path, boundary, and failure-path checks catches the exact bugs that break real production builds.",
        ),
        QuizQuestionSchema(
            id=f"{qid_prefix}-4",
            topic_tag=focus,
            difficulty="intermediate",
            question=f"In '{proj}', what is the strongest sign that a {focus} module has clean separation of concerns?",
            options=[
                "Every feature is placed inside one 800-line file",
                "Data transformations have clear inputs/outputs and can be changed without breaking unrelated modules",
                "All variables are stored globally on window/process",
                "Error messages are hidden inside empty catch blocks",
            ],
            correct_index=1,
            explanation="Clean boundaries between data logic, state management, and presentation make refactoring and debugging dramatically faster.",
        ),
        QuizQuestionSchema(
            id=f"{qid_prefix}-5",
            topic_tag="Debugging & Performance",
            difficulty="advanced",
            question=f"You encounter an unexpected runtime bug while implementing a milestone in '{proj}'. What is the highest-leverage first debugging step?",
            options=[
                "Rewrite the entire project from scratch immediately",
                "Reproduce the failure with minimal input, inspect the exact error trace/state transition, and isolate the failing line",
                "Delete error handling so the warning disappears",
                "Copy random code without checking types or assumptions",
            ],
            correct_index=1,
            explanation="Minimal reproduction + inspecting the exact state before and after the failure pinpoints root causes in minutes.",
        ),
    ]

    return TopicQuizOutput(
        title=f"{proj} — {focus} Milestone Quiz",
        topic=focus,
        difficulty=request.difficulty,
        passing_score=60,
        questions=questions,
        meta=get_metadata(used_live_llm=False, fallback_reason=fallback_reason),
    )


def evaluate_topic_quiz(request: TopicQuizSubmitRequest) -> TopicQuizEvaluationOutput:
    answer_map = {a.question_id: a.selected_index for a in request.answers}
    feedback: List[QuestionFeedbackSchema] = []
    strong: List[str] = []
    weak: List[str] = []
    correct_count = 0

    for q in request.questions:
        selected = answer_map.get(q.id, -1)
        is_correct = selected == q.correct_index
        if is_correct:
            correct_count += 1
            strong.append(q.topic_tag)
        else:
            weak.append(q.topic_tag)
        feedback.append(
            QuestionFeedbackSchema(
                question_id=q.id,
                topic_tag=q.topic_tag,
                question=q.question,
                selected_index=selected,
                correct_index=q.correct_index,
                is_correct=is_correct,
                explanation=q.explanation,
            )
        )

    total = max(1, len(request.questions))
    score = round((correct_count / total) * 100)
    passed = score >= 60
    strong_unique = list(dict.fromkeys(strong))
    weak_unique = list(dict.fromkeys([t for t in weak if t not in strong_unique]))

    if score >= 80:
        signal = "advance"
        summary = (
            f"Excellent mastery ({score}% — {correct_count}/{total}) on {request.topic}! "
            "Mentora's Adaptive Engine marks you ready to advance or take on a harder stretch challenge."
        )
    elif score >= 60:
        signal = "reinforce"
        summary = (
            f"Solid pass ({score}% — {correct_count}/{total}) on {request.topic}. "
            + (
                f"Review {', '.join(weak_unique)} briefly before moving to the next milestone."
                if weak_unique
                else "Keep shipping your practical milestones!"
            )
        )
    else:
        signal = "review_fundamentals"
        summary = (
            f"Score: {score}% ({correct_count}/{total}). No worries — Mentora detected knowledge gaps in "
            f"{', '.join(weak_unique) or request.topic}. Review the concept cards and retry after a quick sandbox drill!"
        )

    return TopicQuizEvaluationOutput(
        score=score,
        correct_count=correct_count,
        total_questions=total,
        passed=passed,
        strong_topics=strong_unique,
        weak_topics=weak_unique,
        summary_feedback=summary,
        adaptive_signal=signal,
        question_feedback=feedback,
        meta=get_metadata(used_live_llm=False),
    )


# ---------------------------------------------------------------------------
# 4. Practical Coding Challenge Generator (Module 9 — Runnable in Sandbox 8002!)
# ---------------------------------------------------------------------------

async def generate_coding_challenge(request: CodingChallengeRequest) -> CodingChallengeOutput:
    focus = request.focus_topic or (request.technologies[0] if request.technologies else "Core Logic")
    cid = f"chal-{hashlib.md5(f'{request.project_title}-{request.language}-{focus}'.encode()).hexdigest()[:8]}"

    # Deterministic, 100% sandbox-verified coding challenges per language so test cases always execute deterministically!
    if request.language == "python":
        starter = (
            f"# Mentora Practical Challenge — {request.project_title} ({focus})\n"
            "# Read a line of comma-separated task priorities (e.g. 'low,high,medium,high')\n"
            "# Print the count of 'high' priority items as a single integer.\n\n"
            "import sys\n\n"
            "def count_high_priority(raw: str) -> int:\n"
            "    items = [item.strip().lower() for item in raw.split(',') if item.strip()]\n"
            "    # TODO: Return the count of items equal to 'high'\n"
            "    return sum(1 for item in items if item == 'high')\n\n"
            "data = sys.stdin.read().strip()\n"
            "print(count_high_priority(data))\n"
        )
        hint = "Normalize each comma-separated token with `.strip().lower()` and count how many equal `'high'`."
    elif request.language == "cpp":
        starter = (
            f"// Mentora Practical Challenge — {request.project_title} ({focus})\n"
            "// Read a line of comma-separated task priorities (e.g. 'low,high,medium,high')\n"
            "// Print the count of 'high' priority items as a single integer.\n\n"
            "#include <iostream>\n"
            "#include <sstream>\n"
            "#include <string>\n"
            "#include <algorithm>\n\n"
            "int main() {\n"
            "    std::string line;\n"
            "    std::getline(std::cin, line);\n"
            "    std::stringstream ss(line);\n"
            "    std::string token;\n"
            "    int count = 0;\n"
            "    while (std::getline(ss, token, ',')) {\n"
            "        token.erase(0, token.find_first_not_of(\" \\t\\r\\n\"));\n"
            "        auto end = token.find_last_not_of(\" \\t\\r\\n\");\n"
            "        if (end != std::string::npos) token.erase(end + 1);\n"
            "        std::transform(token.begin(), token.end(), token.begin(), ::tolower);\n"
            "        if (token == \"high\") count++;\n"
            "    }\n"
            "    std::cout << count << \"\\n\";\n"
            "    return 0;\n"
            "}\n"
        )
        hint = "Split the stdin line on commas, trim whitespace, lowercase each token, and increment a counter whenever token == \"high\"."
    elif request.language == "java":
        starter = (
            f"// Mentora Practical Challenge — {request.project_title} ({focus})\n"
            "// Read a line of comma-separated task priorities (e.g. 'low,high,medium,high')\n"
            "// Print the count of 'high' priority items as a single integer.\n\n"
            "import java.util.*;\n\n"
            "public class Main {\n"
            "    public static void main(String[] args) {\n"
            "        Scanner sc = new Scanner(System.in);\n"
            "        String line = sc.hasNextLine() ? sc.nextLine() : \"\";\n"
            "        int count = 0;\n"
            "        for (String part : line.split(\",\")) {\n"
            "            if (part.trim().equalsIgnoreCase(\"high\")) {\n"
            "                count++;\n"
            "            }\n"
            "        }\n"
            "        System.out.println(count);\n"
            "    }\n"
            "}\n"
        )
        hint = "Split stdin by `,`, call `.trim().equalsIgnoreCase(\"high\")`, and print the integer count."
    else:
        starter = (
            f"// Mentora Practical Challenge — {request.project_title} ({focus})\n"
            "// Read a line of comma-separated task priorities from stdin (e.g. 'low,high,medium,high')\n"
            "// Print the count of 'high' priority items as a single integer.\n\n"
            "const fs = require('fs');\n"
            "const raw = fs.readFileSync(0, 'utf8').trim();\n\n"
            "function countHighPriority(input) {\n"
            "  if (!input) return 0;\n"
            "  return input\n"
            "    .split(',')\n"
            "    .map((token) => token.trim().toLowerCase())\n"
            "    .filter((token) => token === 'high').length;\n"
            "}\n\n"
            "console.log(countHighPriority(raw));\n"
        )
        hint = "Handle empty stdin safely, split on `,`, normalize with `.trim().toLowerCase()`, and filter for `'high'`."

    test_cases = [
        ChallengeTestCaseSchema(
            id=f"{cid}-t1",
            label="Standard mixed priority list",
            stdin="low,high,medium,high\n",
            expected_stdout="2",
            hint="Should detect both occurrences of 'high'.",
        ),
        ChallengeTestCaseSchema(
            id=f"{cid}-t2",
            label="Case-insensitive & extra whitespace",
            stdin=" HIGH , Low , high , MEDIUM , High \n",
            expected_stdout="3",
            hint="Trim whitespace and compare case-insensitively.",
        ),
        ChallengeTestCaseSchema(
            id=f"{cid}-t3",
            label="No high-priority entries (edge case)",
            stdin="low,medium,low\n",
            expected_stdout="0",
            hint="Return 0 cleanly when no items match.",
        ),
    ]

    return CodingChallengeOutput(
        challenge_id=cid,
        title=f"Priority Filter Pipeline ({request.project_title})",
        focus_topic=focus,
        difficulty=request.difficulty,
        language=request.language,
        prompt=(
            f"Implement a clean data-filtering utility for '{request.project_title}' applying {focus}. "
            "Your program receives a single line of comma-separated priority tags via standard input (stdin) "
            "and must output the exact count of 'high' priority items (case-insensitive, ignoring extra spaces)."
        ),
        requirements=[
            "Read comma-separated input cleanly from stdin.",
            "Normalize casing and trim leading/trailing spaces on every entry.",
            "Handle empty or zero-match inputs without crashing.",
            "Print only the final integer count to stdout.",
        ],
        starter_code=starter,
        solution_hint=hint,
        test_cases=test_cases,
        meta=get_metadata(used_live_llm=False),
    )
