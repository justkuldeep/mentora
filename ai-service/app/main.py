from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.agents.adaptive_recommender import generate_adaptive_recommendations
from app.agents.assessment_engine import (
    evaluate_diagnostic_quiz,
    evaluate_topic_quiz,
    generate_coding_challenge,
    generate_diagnostic_quiz,
    generate_topic_quiz,
)
from app.agents.resource_retriever import retrieve_learning_resources
from app.agents.roadmap_generator import (
    generate_goal_analysis,
    generate_personalized_roadmap,
)
from app.llm.provider import get_ai_status
from app.schemas.models import (
    AdaptiveRecommendationOutput,
    AdaptiveRecommendationRequest,
    CodingChallengeOutput,
    CodingChallengeRequest,
    DiagnosticEvaluationOutput,
    DiagnosticQuizOutput,
    DiagnosticQuizRequest,
    DiagnosticSubmitRequest,
    GoalAnalysisOutput,
    GoalAnalysisRequest,
    MentorRequest,
    MentorResponse,
    ResourceSearchOutput,
    ResourceSearchRequest,
    RoadmapGenerateOutput,
    RoadmapGenerateRequest,
    TopicQuizEvaluationOutput,
    TopicQuizOutput,
    TopicQuizRequest,
    TopicQuizSubmitRequest,
)
from app.vectorstore.resource_store import get_resource_store
from app.workflows.mentor_graph import run_mentor_workflow

app = FastAPI(
    title="Mentora (BUILD THIS TO LEARN THAT) — AI Service",
    description="Modular FastAPI + LangGraph + Vector Search AI service powering Mentora's Knowledge Assessment, Roadmap Generator, Project Recommender, Interactive Mentor, Assessment & Challenge Engine, and Adaptive Learning Engine.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def warmup_vector_store():
    get_resource_store()


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "mentora-ai-service",
        "platform": "Mentora — BUILD THIS TO LEARN THAT",
        "vector_index_size": len(get_resource_store().records),
        **get_ai_status(),
    }


@app.get("/ai/status")
def ai_status():
    return {
        "platform": "Mentora — BUILD THIS TO LEARN THAT",
        "vector_index_size": len(get_resource_store().records),
        **get_ai_status(),
    }


@app.post("/ai/analyze-goal", response_model=GoalAnalysisOutput)
async def api_analyze_goal(payload: GoalAnalysisRequest):
    return await generate_goal_analysis(payload)


@app.post("/ai/generate-roadmap", response_model=RoadmapGenerateOutput)
async def api_generate_roadmap(payload: RoadmapGenerateRequest):
    return await generate_personalized_roadmap(payload)


@app.post("/ai/resources/search", response_model=ResourceSearchOutput)
async def api_search_resources(payload: ResourceSearchRequest):
    results = retrieve_learning_resources(
        query=payload.query,
        technologies=payload.technologies,
        difficulty=payload.difficulty,
        top_k=payload.top_k,
    )
    return ResourceSearchOutput(query=payload.query, resources=results)


@app.post("/ai/mentor/chat", response_model=MentorResponse)
async def api_mentor_chat(payload: MentorRequest):
    return await run_mentor_workflow(payload)


@app.post("/ai/adaptive-recommendations", response_model=AdaptiveRecommendationOutput)
async def api_adaptive_recommendations(payload: AdaptiveRecommendationRequest):
    return await generate_adaptive_recommendations(payload)


# --- Modules 2 & 9: Knowledge Assessment & Practical Challenge Engine ---

@app.post("/ai/assessment/diagnostic", response_model=DiagnosticQuizOutput)
async def api_diagnostic_quiz(payload: DiagnosticQuizRequest):
    return await generate_diagnostic_quiz(payload)


@app.post("/ai/assessment/diagnostic/evaluate", response_model=DiagnosticEvaluationOutput)
async def api_diagnostic_evaluate(payload: DiagnosticSubmitRequest):
    return evaluate_diagnostic_quiz(payload)


@app.post("/ai/assessment/quiz", response_model=TopicQuizOutput)
async def api_topic_quiz(payload: TopicQuizRequest):
    return await generate_topic_quiz(payload)


@app.post("/ai/assessment/quiz/evaluate", response_model=TopicQuizEvaluationOutput)
async def api_topic_quiz_evaluate(payload: TopicQuizSubmitRequest):
    return evaluate_topic_quiz(payload)


@app.post("/ai/assessment/challenge", response_model=CodingChallengeOutput)
async def api_coding_challenge(payload: CodingChallengeRequest):
    return await generate_coding_challenge(payload)
