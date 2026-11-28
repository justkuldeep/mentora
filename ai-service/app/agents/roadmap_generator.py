"""Component 4: Roadmap Generator Facade (delegates to the LangGraph workflow)."""

from app.schemas.models import (
    GoalAnalysisOutput,
    GoalAnalysisRequest,
    RoadmapGenerateOutput,
    RoadmapGenerateRequest,
)
from app.workflows.roadmap_graph import (
    run_goal_analysis_workflow,
    run_roadmap_generation_workflow,
)


async def generate_goal_analysis(request: GoalAnalysisRequest) -> GoalAnalysisOutput:
    return await run_goal_analysis_workflow(request)


async def generate_personalized_roadmap(request: RoadmapGenerateRequest) -> RoadmapGenerateOutput:
    return await run_roadmap_generation_workflow(request)
