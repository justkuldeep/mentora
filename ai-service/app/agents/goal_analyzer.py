"""Component 1: AI Goal Analyzer"""

from typing import Tuple
from pydantic import BaseModel, Field

from app.agents.domain_knowledge import detect_domain
from app.llm.provider import get_chat_model
from app.schemas.models import GoalAnalysisRequest


class GoalCoreProfile(BaseModel):
    normalized_domain: str
    goal_summary: str
    recommended_starting_point: str
    suitable_difficulty: str = Field(pattern="^(beginner|intermediate|advanced)$")
    learning_strategy: list[str]
    suggested_first_milestone: str


async def analyze_learning_goal(request: GoalAnalysisRequest) -> Tuple[dict, bool, str | None]:
    """Analyze what the user wants to learn, their background, and time budget.

    Returns (profile_dict, used_live_llm, fallback_reason).
    """
    _, domain_spec = detect_domain(request.learning_goal)
    llm = get_chat_model(temperature=0.3)

    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(GoalCoreProfile)
            prompt = (
                "You are a senior software engineering mentor for 'BUILD THIS TO LEARN THAT', "
                "a project-based learning platform (NOT a course platform).\n"
                f"Learning Goal: {request.learning_goal}\n"
                f"Existing Knowledge: {', '.join(request.existing_knowledge) or 'None specified'}\n"
                f"Current Level: {request.current_level}\n"
                f"Available Time: {request.available_hours_per_day} hours/day\n"
                f"Learning Objective: {request.learning_objective}\n"
                f"Learning Style: {request.learning_style}\n\n"
                "Analyze this learner profile and return a concise, practical, project-first strategy."
            )
            result: GoalCoreProfile = await structured_llm.ainvoke(prompt)
            return result.model_dump(), True, None
        except Exception as exc:
            fallback_reason = f"Live LLM call failed: {type(exc).__name__}"
            return _deterministic_goal_analysis(request, domain_spec), False, fallback_reason

    return _deterministic_goal_analysis(request, domain_spec), False, None


def _deterministic_goal_analysis(request: GoalAnalysisRequest, domain_spec: dict) -> dict:
    domain_name = domain_spec["domain_name"]
    existing_lower = {s.strip().lower() for s in request.existing_knowledge if s.strip()}
    hours = request.available_hours_per_day

    # Determine starting point and difficulty based on level + existing skills overlap
    core_lower = [s.lower() for s in domain_spec["core_skills"]]
    overlap_ratio = (
        sum(1 for cs in core_lower if any(ex in cs or cs in ex for ex in existing_lower))
        / max(1, len(core_lower))
    )

    if request.current_level == "advanced" or overlap_ratio >= 0.65:
        suitable_difficulty = "advanced"
        starting_point = (
            f"Skip introductory syntax drills and start directly with Level 3–4 production systems in {domain_name}, "
            f"focusing on architecture, security, real-time workflows, and deployment."
        )
    elif request.current_level == "intermediate" or overlap_ratio >= 0.35:
        suitable_difficulty = "intermediate"
        starting_point = (
            f"Leverage your existing background ({', '.join(request.existing_knowledge[:4]) or 'core basics'}) "
            f"by jumping into interactive multi-component builds (Level 2–3) and quickly connecting persistence & APIs."
        )
    else:
        suitable_difficulty = "beginner"
        starting_point = (
            f"Start at Level 1 Foundations in {domain_name}: ship small, complete, end-to-end projects "
            f"so each new concept sticks immediately through hands-on implementation."
        )

    pace_advice = (
        f"With {hours:g} hrs/day, aim to complete 1–2 focused milestones per session and write a brief engineering note after each build."
        if hours >= 1.5
        else f"With {hours:g} hrs/day, break every milestone into 30-minute micro-tasks so you maintain daily momentum without burnout."
    )

    style_map = {
        "hands_on": "Build first, then look up official docs right when you hit a real blocker.",
        "concept_first": "Spend 20% of each milestone reading the curated official guide, then spend 80% implementing it in code.",
        "balanced": "Review each milestone's learning objectives first, build the working vertical slice, and refactor after verifying behavior.",
        "challenge_driven": "Attempt each milestone without peeking at hints first; use the AI Mentor in hint-first mode only when stuck >15 minutes.",
    }

    first_proj = domain_spec["projects"][0]["title"]
    if suitable_difficulty == "intermediate" and len(domain_spec["projects"]) > 2:
        first_proj = domain_spec["projects"][2]["title"]
    elif suitable_difficulty == "advanced" and len(domain_spec["projects"]) > 4:
        first_proj = domain_spec["projects"][4]["title"]

    return {
        "normalized_domain": domain_name,
        "goal_summary": (
            f"Master {domain_name} by progressing through real-world projects tailored to your "
            f"{request.current_level} level and {hours:g}h/day pace—aligned with your goal to "
            f"{request.learning_objective.rstrip('.').lower()}."
        ),
        "recommended_starting_point": starting_point,
        "suitable_difficulty": suitable_difficulty,
        "learning_strategy": [
            style_map.get(request.learning_style, style_map["hands_on"]),
            pace_advice,
            "Never passively copy tutorials—modify one architectural feature in every project to prove real understanding.",
            "Track every completed milestone and ask the Project Mentor to review your approach before moving to the next level.",
        ],
        "suggested_first_milestone": f"Kick off with '{first_proj}' — define requirements, scaffold the repo, and ship your first working slice.",
    }
