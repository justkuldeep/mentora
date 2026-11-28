"""Component 2: AI Skill Gap Analyzer"""

from typing import List, Tuple
from pydantic import BaseModel, Field

from app.agents.domain_knowledge import detect_domain
from app.llm.provider import get_chat_model
from app.schemas.models import GoalAnalysisRequest, KnowledgeGapItem


class SkillGapOutputSchema(BaseModel):
    existing_strengths: List[str]
    missing_prerequisites: List[str]
    knowledge_gaps: List[KnowledgeGapItem]
    readiness_score: int = Field(ge=0, le=100)


async def analyze_skill_gaps(
    request: GoalAnalysisRequest,
    normalized_domain: str,
) -> Tuple[dict, bool, str | None]:
    """Identify existing strengths, missing prerequisites, and prioritized knowledge gaps."""
    _, domain_spec = detect_domain(request.learning_goal)
    llm = get_chat_model(temperature=0.25)

    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(SkillGapOutputSchema)
            prompt = (
                "You are a technical curriculum architect evaluating skill gaps for a project-based learner.\n"
                f"Target Domain: {normalized_domain}\n"
                f"Learning Goal: {request.learning_goal}\n"
                f"Existing Knowledge: {', '.join(request.existing_knowledge) or 'None'}\n"
                f"Current Skill Level: {request.current_level}\n"
                f"Domain Core Competencies: {', '.join(domain_spec['core_skills'])}\n\n"
                "Identify:\n"
                "1. existing_strengths (skills the user already brings)\n"
                "2. missing_prerequisites (foundational concepts needed early)\n"
                "3. knowledge_gaps (4 to 6 concrete gaps with severity critical/important/nice_to_have, reason, and how a hands-on project teaches it)\n"
                "4. readiness_score (0-100 reflecting readiness for the target domain)."
            )
            result: SkillGapOutputSchema = await structured_llm.ainvoke(prompt)
            return result.model_dump(), True, None
        except Exception as exc:
            return (
                _deterministic_skill_gaps(request, domain_spec),
                False,
                f"Live LLM skill-gap call failed: {type(exc).__name__}",
            )

    return _deterministic_skill_gaps(request, domain_spec), False, None


def _skill_matches(known_lower: set[str], target_skill: str) -> bool:
    t = target_skill.lower()
    if t in known_lower:
        return True
    aliases = {
        "javascript": ["js", "javascript", "es6", "typescript"],
        "html": ["html", "html5"],
        "css": ["css", "css3", "tailwind", "sass"],
        "node.js": ["node", "nodejs", "node.js", "express"],
        "express": ["express", "expressjs", "express.js"],
        "mongodb": ["mongo", "mongodb", "mongoose", "nosql"],
        "react": ["react", "reactjs", "react.js", "nextjs"],
        "python": ["python", "python3", "py"],
        "git": ["git", "github", "gitlab"],
        "docker": ["docker", "containers"],
        "rest apis": ["rest", "api", "apis", "http", "express", "fastapi"],
        "authentication": ["auth", "jwt", "oauth", "authentication"],
        "databases (sql/nosql)": ["sql", "postgres", "postgresql", "mysql", "mongodb", "mongo"],
    }
    accepted = aliases.get(t, [t])
    for known in known_lower:
        if any(a == known or a in known or known in a for a in accepted):
            return True
    return False


def _deterministic_skill_gaps(request: GoalAnalysisRequest, domain_spec: dict) -> dict:
    known_clean = [s.strip() for s in request.existing_knowledge if s.strip()]
    known_lower = {s.lower() for s in known_clean}
    core_skills = domain_spec["core_skills"]

    matched = [cs for cs in core_skills if _skill_matches(known_lower, cs)]
    missing = [cs for cs in core_skills if cs not in matched]

    existing_strengths = list(dict.fromkeys(known_clean + matched))
    if not existing_strengths:
        existing_strengths = ["Motivation to learn by building real projects", "Problem-solving mindset"]

    # First 2-3 missing early-stage skills act as missing prerequisites
    missing_prerequisites = missing[:3] if missing else [
        f"Production system design patterns for {domain_spec['domain_name']}",
        "Automated integration testing and CI/CD discipline",
    ]

    gaps: List[dict] = []
    for idx, skill in enumerate(missing[:6]):
        if idx < 2:
            severity = "critical"
            reason = f"{skill} is a core building block required across intermediate and advanced {domain_spec['domain_name']} projects."
        elif idx < 4:
            severity = "important"
            reason = f"{skill} unlocks real-world multi-component architecture and makes your applications production-ready."
        else:
            severity = "nice_to_have"
            reason = f"{skill} elevates your portfolio from functional prototypes to scalable production engineering."

        gaps.append(
            {
                "topic": skill,
                "severity": severity,
                "reason": reason,
                "how_project_teaches_it": f"You will practice {skill} directly inside guided implementation milestones rather than passive lectures.",
            }
        )

    if not gaps:
        gaps.append(
            {
                "topic": "System Scalability & Production Hardening",
                "severity": "important",
                "reason": "You already cover core technologies—now stretch into multi-tenant architecture, performance profiling, and automated testing.",
                "how_project_teaches_it": "Your Level 4–5 capstone builds require caching, observability, and end-to-end resilience.",
            }
        )

    base_level_score = {"beginner": 28, "intermediate": 55, "advanced": 76}.get(request.current_level, 35)
    coverage_bonus = int((len(matched) / max(1, len(core_skills))) * 30)
    readiness_score = max(15, min(95, base_level_score + coverage_bonus - (10 if not known_clean else 0)))

    return {
        "existing_strengths": existing_strengths[:8],
        "missing_prerequisites": missing_prerequisites,
        "knowledge_gaps": gaps,
        "readiness_score": readiness_score,
    }
