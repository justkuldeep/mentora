"""Component 3: AI Project Recommendation Engine"""

import copy
from typing import List, Tuple
from pydantic import BaseModel, Field

from app.agents.domain_knowledge import (
    build_milestones_for_project,
    detect_domain,
    format_duration,
    slugify,
)
from app.llm.provider import get_chat_model
from app.schemas.models import (
    GoalAnalysisOutput,
    MilestoneSchema,
    MilestoneTaskSchema,
    RoadmapGenerateRequest,
    RoadmapLevelSchema,
)


class LLMProjectDraft(BaseModel):
    level_number: int = Field(ge=1, le=5)
    title: str
    description: str
    overview: str
    why_build_this: str
    difficulty: str = Field(pattern="^(beginner|intermediate|advanced|expert)$")
    estimated_hours: int = Field(ge=4, le=120)
    skills_required: List[str]
    technologies: List[str]
    learning_outcomes: List[str]
    prerequisites: List[str]
    project_objectives: List[str]
    expected_final_outcome: str
    milestone_titles: List[str] = Field(min_length=4, max_length=7)


class LLMRoadmapDraft(BaseModel):
    roadmap_title: str
    roadmap_summary: str
    levels: List[RoadmapLevelSchema]
    projects: List[LLMProjectDraft] = Field(min_length=5, max_length=10)


async def recommend_project_sequence(
    request: RoadmapGenerateRequest,
    analysis: GoalAnalysisOutput,
) -> Tuple[dict, bool, str | None]:
    """Generate a personalized, progressive sequence of projects with milestones."""
    _, domain_spec = detect_domain(request.learning_goal)
    llm = get_chat_model(temperature=0.4)

    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(LLMRoadmapDraft)
            prompt = (
                "You are the Project Recommendation Engine for 'BUILD THIS TO LEARN THAT'.\n"
                "Create a progressive, hands-on, personalized project roadmap (5 to 10 projects across 3 to 5 levels).\n"
                f"Learning Goal: {request.learning_goal}\n"
                f"Normalized Domain: {analysis.normalized_domain}\n"
                f"Existing Knowledge: {', '.join(request.existing_knowledge) or 'None'}\n"
                f"Current Level: {request.current_level} (Suitable start: {analysis.suitable_difficulty})\n"
                f"Available Time: {request.available_hours_per_day} hours/day\n"
                f"Objective: {request.learning_objective}\n"
                f"Key Knowledge Gaps to close: {', '.join(g.topic for g in analysis.knowledge_gaps)}\n\n"
                "Rules:\n"
                "- Do NOT create passive courses or tutorials—every item must be a real software project to build.\n"
                "- Tailor starting difficulty to the learner's existing knowledge (skip overly basic builds if intermediate/advanced).\n"
                "- Progress logically from foundational projects up to advanced real-world systems.\n"
                "- Give every project 5 to 6 concrete implementation milestone titles.\n"
            )
            draft: LLMRoadmapDraft = await structured_llm.ainvoke(prompt)
            return _hydrate_llm_draft(draft, request.available_hours_per_day), True, None
        except Exception as exc:
            return (
                _personalize_domain_blueprint(request, analysis, domain_spec),
                False,
                f"Live LLM roadmap call failed: {type(exc).__name__}",
            )

    return _personalize_domain_blueprint(request, analysis, domain_spec), False, None


def _hydrate_llm_draft(draft: LLMRoadmapDraft, hours_per_day: float) -> dict:
    level_lookup = {lvl.level_number: lvl.name for lvl in draft.levels}
    hydrated_projects = []
    prev_slug = None

    sorted_projects = sorted(draft.projects, key=lambda p: p.level_number)
    for idx, proj in enumerate(sorted_projects, start=1):
        slug = f"{slugify(proj.title)}-{idx}"
        milestones = []
        for m_idx, m_title in enumerate(proj.milestone_titles, start=1):
            milestones.append(
                MilestoneSchema(
                    order_index=m_idx,
                    title=m_title,
                    explanation=f"Implement '{m_title}' for {proj.title} while applying {', '.join(proj.technologies[:3])}.",
                    learning_objectives=[
                        f"Apply {proj.technologies[0] if proj.technologies else 'core tools'} to complete {m_title}",
                        "Verify behavior against edge cases before moving forward",
                    ],
                    tasks=[
                        MilestoneTaskSchema(
                            id=f"{slug}-m{m_idx}-t1",
                            text=f"Design the structure and data flow for {m_title}",
                        ),
                        MilestoneTaskSchema(
                            id=f"{slug}-m{m_idx}-t2",
                            text=f"Implement core functionality for {m_title}",
                        ),
                        MilestoneTaskSchema(
                            id=f"{slug}-m{m_idx}-t3",
                            text=f"Test edge cases and verify clean output for {m_title}",
                        ),
                    ],
                    code_hint=f"Keep {m_title} modular and test each unit before wiring it to the rest of {proj.title}.",
                    expected_outcome=f"Working, verified implementation of {m_title} inside {proj.title}.",
                ).model_dump()
            )

        hydrated_projects.append(
            {
                "level_number": proj.level_number,
                "level_title": level_lookup.get(proj.level_number, f"LEVEL {proj.level_number}"),
                "order_index": idx,
                "title": proj.title,
                "slug": slug,
                "description": proj.description,
                "overview": proj.overview,
                "why_build_this": proj.why_build_this,
                "difficulty": proj.difficulty,
                "estimated_hours": proj.estimated_hours,
                "estimated_duration_label": format_duration(proj.estimated_hours, hours_per_day),
                "skills_required": proj.skills_required,
                "technologies": proj.technologies,
                "learning_outcomes": proj.learning_outcomes,
                "prerequisites": proj.prerequisites,
                "project_objectives": proj.project_objectives,
                "expected_final_outcome": proj.expected_final_outcome,
                "depends_on_slugs": [prev_slug] if prev_slug else [],
                "milestones": milestones,
            }
        )
        prev_slug = slug

    return {
        "title": draft.roadmap_title,
        "summary": draft.roadmap_summary,
        "levels": [lvl.model_dump() for lvl in draft.levels],
        "projects": hydrated_projects,
    }


def _personalize_domain_blueprint(
    request: RoadmapGenerateRequest,
    analysis: GoalAnalysisOutput,
    domain_spec: dict,
) -> dict:
    """Personalize the selected domain blueprint according to learner level, existing skills & pace."""
    known_lower = {k.strip().lower() for k in request.existing_knowledge if k.strip()}
    all_projects = copy.deepcopy(domain_spec["projects"])
    all_levels = copy.deepcopy(domain_spec["levels"])

    # Adapt starting level based on learner level & existing knowledge
    min_level = 1
    if request.current_level == "advanced":
        min_level = 3 if len(all_projects) >= 7 else 2
    elif request.current_level == "intermediate":
        # If the user already knows basic HTML/CSS/JS or core beginner tech, fast-track past Level 1 if plenty of projects exist
        if len(all_projects) >= 8 and len(known_lower) >= 3:
            min_level = 2

    filtered_projects = [p for p in all_projects if p["level_number"] >= min_level]
    if len(filtered_projects) < 4:
        filtered_projects = all_projects

    used_level_nums = sorted({p["level_number"] for p in filtered_projects})
    filtered_levels = [lvl for lvl in all_levels if lvl["level_number"] in used_level_nums]
    level_title_map = {lvl["level_number"]: lvl["name"] for lvl in filtered_levels}

    valid_slugs = {p["slug"] for p in filtered_projects}
    hydrated_projects = []
    prev_slug = None

    for idx, p in enumerate(filtered_projects, start=1):
        # Adjust estimated hours slightly if learner already knows some required tech
        proj_techs_lower = {t.lower() for t in p.get("technologies", [])}
        known_overlap = sum(
            1 for t in proj_techs_lower if any(k in t or t in k for k in known_lower)
        )
        hours = p["estimated_hours"]
        if known_overlap >= 2:
            hours = max(6, round(hours * 0.8))

        deps = [d for d in p.get("depends_on_slugs", []) if d in valid_slugs]
        if idx > 1 and not deps and prev_slug:
            deps = [prev_slug]

        milestones = build_milestones_for_project(p)

        hydrated_projects.append(
            {
                "level_number": p["level_number"],
                "level_title": level_title_map.get(p["level_number"], f"LEVEL {p['level_number']}"),
                "order_index": idx,
                "title": p["title"],
                "slug": p["slug"],
                "description": p["description"],
                "overview": p["overview"],
                "why_build_this": p["why_build_this"],
                "difficulty": p["difficulty"],
                "estimated_hours": hours,
                "estimated_duration_label": format_duration(hours, request.available_hours_per_day),
                "skills_required": p["skills_required"],
                "technologies": p["technologies"],
                "learning_outcomes": p["learning_outcomes"],
                "prerequisites": p["prerequisites"],
                "project_objectives": p["project_objectives"],
                "expected_final_outcome": p["expected_final_outcome"],
                "depends_on_slugs": deps,
                "milestones": milestones,
            }
        )
        prev_slug = p["slug"]

    domain_name = analysis.normalized_domain
    roadmap_title = f"{domain_name} — Personalized Build Roadmap"
    if request.learning_goal.lower() not in domain_name.lower():
        roadmap_title = f"{request.learning_goal.strip()} — Build Roadmap"

    known_preview = ", ".join(request.existing_knowledge[:4]) if request.existing_knowledge else "fresh foundations"
    summary = (
        f"A progressive {len(hydrated_projects)}-project hands-on roadmap for {domain_name}, "
        f"calibrated for your {request.current_level} level ({known_preview}) at "
        f"{request.available_hours_per_day:g} hrs/day."
    )

    return {
        "title": roadmap_title,
        "summary": summary,
        "levels": filtered_levels,
        "projects": hydrated_projects,
    }
