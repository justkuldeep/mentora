"""LangGraph Stateful Workflow: Goal Analysis -> Skill Gaps -> Project Recommendation -> Resource Retrieval -> Progression Validation."""

from typing import Any, Dict, List, Optional, TypedDict
from langgraph.graph import END, START, StateGraph

from app.agents.assessment_engine import build_concept_lessons_for_project
from app.agents.goal_analyzer import analyze_learning_goal
from app.agents.project_recommender import recommend_project_sequence
from app.agents.resource_retriever import retrieve_learning_resources
from app.agents.skill_gap_analyzer import analyze_skill_gaps
from app.llm.provider import get_metadata
from app.schemas.models import (
    GoalAnalysisOutput,
    GoalAnalysisRequest,
    ProjectSchema,
    RoadmapGenerateOutput,
    RoadmapGenerateRequest,
    RoadmapLevelSchema,
)


class RoadmapGraphState(TypedDict, total=False):
    request: RoadmapGenerateRequest
    goal_profile: Dict[str, Any]
    skill_gaps: Dict[str, Any]
    analysis: GoalAnalysisOutput
    raw_roadmap: Dict[str, Any]
    enriched_projects: List[Dict[str, Any]]
    used_live_llm: bool
    fallback_reason: Optional[str]


async def analyze_goal_node(state: RoadmapGraphState) -> Dict[str, Any]:
    req = state["request"]
    if req.existing_analysis is not None:
        return {
            "analysis": req.existing_analysis,
            "used_live_llm": req.existing_analysis.meta.ai_mode == "live_llm",
            "fallback_reason": None,
        }

    goal_req = GoalAnalysisRequest(
        learning_goal=req.learning_goal,
        existing_knowledge=req.existing_knowledge,
        current_level=req.current_level,
        available_hours_per_day=req.available_hours_per_day,
        learning_objective=req.learning_objective,
        learning_style=req.learning_style,
    )
    profile, used_live, fb = await analyze_learning_goal(goal_req)
    return {
        "goal_profile": profile,
        "used_live_llm": used_live,
        "fallback_reason": fb,
    }


async def analyze_skill_gaps_node(state: RoadmapGraphState) -> Dict[str, Any]:
    if state.get("analysis") is not None:
        return {}

    req = state["request"]
    goal_req = GoalAnalysisRequest(
        learning_goal=req.learning_goal,
        existing_knowledge=req.existing_knowledge,
        current_level=req.current_level,
        available_hours_per_day=req.available_hours_per_day,
        learning_objective=req.learning_objective,
        learning_style=req.learning_style,
    )
    profile = state["goal_profile"]
    gaps, used_live, fb = await analyze_skill_gaps(goal_req, profile["normalized_domain"])

    used_any_live = bool(state.get("used_live_llm")) or used_live
    reason = fb or state.get("fallback_reason")

    # Initial estimated weeks (refined after project sequence if generating roadmap)
    default_hours = 110 if req.current_level == "beginner" else (85 if req.current_level == "intermediate" else 70)
    est_weeks = max(2, round(default_hours / max(1.0, req.available_hours_per_day * 6)))

    analysis = GoalAnalysisOutput(
        normalized_domain=profile["normalized_domain"],
        goal_summary=profile["goal_summary"],
        existing_strengths=gaps["existing_strengths"],
        missing_prerequisites=gaps["missing_prerequisites"],
        knowledge_gaps=gaps["knowledge_gaps"],
        recommended_starting_point=profile["recommended_starting_point"],
        suitable_difficulty=profile["suitable_difficulty"],
        readiness_score=gaps["readiness_score"],
        estimated_total_weeks=est_weeks,
        learning_strategy=profile["learning_strategy"],
        suggested_first_milestone=profile["suggested_first_milestone"],
        meta=get_metadata(used_live_llm=used_any_live, fallback_reason=reason),
    )
    return {
        "skill_gaps": gaps,
        "analysis": analysis,
        "used_live_llm": used_any_live,
        "fallback_reason": reason,
    }


async def recommend_projects_node(state: RoadmapGraphState) -> Dict[str, Any]:
    req = state["request"]
    analysis = state["analysis"]
    raw_roadmap, used_live, fb = await recommend_project_sequence(req, analysis)
    return {
        "raw_roadmap": raw_roadmap,
        "used_live_llm": bool(state.get("used_live_llm")) or used_live,
        "fallback_reason": fb or state.get("fallback_reason"),
    }


async def retrieve_resources_node(state: RoadmapGraphState) -> Dict[str, Any]:
    raw_projects = state["raw_roadmap"]["projects"]
    enriched = []
    for proj in raw_projects:
        query = f"{proj['title']} {proj['description']} {' '.join(proj.get('skills_required', []))}"
        resources = retrieve_learning_resources(
            query=query,
            technologies=proj.get("technologies", []),
            difficulty=proj.get("difficulty"),
            top_k=6,
        )
        milestones = proj.get("milestones") or []
        step_mapped = []
        for idx, res in enumerate(resources):
            step_idx = (idx % max(1, len(milestones))) + 1
            step_title = (
                milestones[step_idx - 1].get("title")
                if milestones and step_idx <= len(milestones)
                else f"Step {step_idx}"
            )
            r_dict = res.model_dump()
            r_dict["step_number"] = step_idx
            r_dict["step_title"] = step_title
            step_mapped.append(r_dict)

        proj_copy = dict(proj)
        proj_copy["concepts"] = build_concept_lessons_for_project(proj_copy)
        proj_copy["resources"] = step_mapped
        enriched.append(proj_copy)
    return {"enriched_projects": enriched}


async def validate_progression_node(state: RoadmapGraphState) -> Dict[str, Any]:
    """Ensure logical level progression, valid dependency slugs, and accurate total timeline."""
    req = state["request"]
    projects = list(state["enriched_projects"])
    projects.sort(key=lambda p: (p["level_number"], p["order_index"]))

    seen_slugs = set()
    for idx, p in enumerate(projects, start=1):
        p["order_index"] = idx
        # Only keep dependencies that precede this project
        valid_deps = [d for d in p.get("depends_on_slugs", []) if d in seen_slugs]
        if idx > 1 and not valid_deps:
            valid_deps = [projects[idx - 2]["slug"]]
        p["depends_on_slugs"] = valid_deps
        seen_slugs.add(p["slug"])

    total_hours = sum(int(p.get("estimated_hours", 12)) for p in projects)
    est_weeks = max(1, round(total_hours / max(1.0, req.available_hours_per_day * 6)))

    analysis = state["analysis"].model_copy(update={"estimated_total_weeks": est_weeks})
    return {
        "enriched_projects": projects,
        "analysis": analysis,
    }


def _build_analysis_graph():
    graph = StateGraph(RoadmapGraphState)
    graph.add_node("analyze_goal", analyze_goal_node)
    graph.add_node("analyze_skill_gaps", analyze_skill_gaps_node)
    graph.add_edge(START, "analyze_goal")
    graph.add_edge("analyze_goal", "analyze_skill_gaps")
    graph.add_edge("analyze_skill_gaps", END)
    return graph.compile()


def _build_roadmap_graph():
    graph = StateGraph(RoadmapGraphState)
    graph.add_node("analyze_goal", analyze_goal_node)
    graph.add_node("analyze_skill_gaps", analyze_skill_gaps_node)
    graph.add_node("recommend_projects", recommend_projects_node)
    graph.add_node("retrieve_resources", retrieve_resources_node)
    graph.add_node("validate_progression", validate_progression_node)

    graph.add_edge(START, "analyze_goal")
    graph.add_edge("analyze_goal", "analyze_skill_gaps")
    graph.add_edge("analyze_skill_gaps", "recommend_projects")
    graph.add_edge("recommend_projects", "retrieve_resources")
    graph.add_edge("retrieve_resources", "validate_progression")
    graph.add_edge("validate_progression", END)
    return graph.compile()


_analysis_workflow = _build_analysis_graph()
_roadmap_workflow = _build_roadmap_graph()


async def run_goal_analysis_workflow(request: GoalAnalysisRequest) -> GoalAnalysisOutput:
    wrapped = RoadmapGenerateRequest(
        learning_goal=request.learning_goal,
        existing_knowledge=request.existing_knowledge,
        current_level=request.current_level,
        available_hours_per_day=request.available_hours_per_day,
        learning_objective=request.learning_objective,
        learning_style=request.learning_style,
    )
    final_state = await _analysis_workflow.ainvoke({"request": wrapped})
    return final_state["analysis"]


async def run_roadmap_generation_workflow(request: RoadmapGenerateRequest) -> RoadmapGenerateOutput:
    final_state = await _roadmap_workflow.ainvoke({"request": request})
    raw = final_state["raw_roadmap"]
    analysis: GoalAnalysisOutput = final_state["analysis"]
    projects = [ProjectSchema(**p) for p in final_state["enriched_projects"]]
    levels = [RoadmapLevelSchema(**lvl) for lvl in raw["levels"]]
    meta = get_metadata(
        used_live_llm=bool(final_state.get("used_live_llm")),
        fallback_reason=final_state.get("fallback_reason"),
    )

    return RoadmapGenerateOutput(
        title=raw["title"],
        summary=raw["summary"],
        target_domain=analysis.normalized_domain,
        current_level=request.current_level,
        analysis=analysis,
        levels=levels,
        projects=projects,
        meta=meta,
    )
