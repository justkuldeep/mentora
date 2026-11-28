"""LangGraph Stateful Workflow: Contextual Socratic Project Mentor."""

from typing import Any, Dict, List, Optional, TypedDict
from langgraph.graph import END, START, StateGraph

from app.agents.project_mentor import classify_mentor_intent, generate_mentor_guidance
from app.agents.resource_retriever import retrieve_learning_resources
from app.llm.provider import get_metadata
from app.schemas.models import LearningResourceSchema, MentorRequest, MentorResponse


class MentorGraphState(TypedDict, total=False):
    request: MentorRequest
    detected_intent: str
    resources: List[LearningResourceSchema]
    guidance: Dict[str, Any]
    used_live_llm: bool
    fallback_reason: Optional[str]


async def classify_intent_node(state: MentorGraphState) -> Dict[str, Any]:
    req = state["request"]
    intent = classify_mentor_intent(req.message, req.mode)
    return {"detected_intent": intent}


async def retrieve_context_resources_node(state: MentorGraphState) -> Dict[str, Any]:
    req = state["request"]
    query = (
        f"{req.message} {req.project_title} "
        f"{req.active_milestone_title or ''} {' '.join(req.project_technologies)}"
    )
    resources = retrieve_learning_resources(
        query=query,
        technologies=req.project_technologies,
        difficulty=req.project_difficulty,
        top_k=3,
    )
    return {"resources": resources}


async def craft_guidance_node(state: MentorGraphState) -> Dict[str, Any]:
    req = state["request"]
    intent = state["detected_intent"]
    resources = state.get("resources", [])
    guidance, used_live, fb = await generate_mentor_guidance(req, intent, resources)
    return {
        "guidance": guidance,
        "used_live_llm": used_live,
        "fallback_reason": fb,
    }


def _build_mentor_graph():
    graph = StateGraph(MentorGraphState)
    graph.add_node("classify_intent", classify_intent_node)
    graph.add_node("retrieve_context_resources", retrieve_context_resources_node)
    graph.add_node("craft_guidance", craft_guidance_node)

    graph.add_edge(START, "classify_intent")
    graph.add_edge("classify_intent", "retrieve_context_resources")
    graph.add_edge("retrieve_context_resources", "craft_guidance")
    graph.add_edge("craft_guidance", END)
    return graph.compile()


_mentor_workflow = _build_mentor_graph()


async def run_mentor_workflow(request: MentorRequest) -> MentorResponse:
    final_state = await _mentor_workflow.ainvoke({"request": request})
    guidance = final_state["guidance"]
    meta = get_metadata(
        used_live_llm=bool(final_state.get("used_live_llm")),
        fallback_reason=final_state.get("fallback_reason"),
    )
    return MentorResponse(
        reply=guidance["reply"],
        detected_intent=guidance["detected_intent"],
        progressive_hints=guidance["progressive_hints"],
        concept_tags=guidance["concept_tags"],
        suggested_follow_ups=guidance["suggested_follow_ups"],
        recommended_resources=final_state.get("resources", []),
        meta=meta,
    )
