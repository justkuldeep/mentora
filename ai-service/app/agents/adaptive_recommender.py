"""Module 8: Mentora Adaptive Learning Engine (analyzes quiz scores, progress, skipped topics & learner feedback)."""

from typing import List, Literal
from pydantic import BaseModel, Field

from app.llm.provider import get_chat_model, get_metadata
from app.schemas.models import (
    AdaptationAction,
    AdaptiveRecommendationOutput,
    AdaptiveRecommendationRequest,
    MiniPracticeChallenge,
)


class StructuredAdaptiveOutput(BaseModel):
    readiness_verdict: str
    ready_for_next_project: bool
    recommended_next_action: str
    skills_needing_reinforcement: List[str]
    strengths_demonstrated: List[str]
    mini_practice_challenges: List[MiniPracticeChallenge] = Field(min_length=2, max_length=3)
    stretch_challenge: str
    encouragement_note: str
    suggested_difficulty_adjustment: Literal["easier", "keep", "harder"] = "keep"
    adaptation_actions: List[AdaptationAction] = Field(default_factory=list)


async def generate_adaptive_recommendations(
    request: AdaptiveRecommendationRequest,
) -> AdaptiveRecommendationOutput:
    """Analyze quiz results, project progress, skipped known topics, and learner feedback."""
    in_progress = [p for p in request.projects if p.status == "in_progress"]
    available = [p for p in request.projects if p.status == "available"]
    next_proj = in_progress[0] if in_progress else (available[0] if available else None)

    llm = get_chat_model(temperature=0.35)
    if llm is not None:
        try:
            structured_llm = llm.with_structured_output(StructuredAdaptiveOutput)
            proj_summary = "\n".join(
                f"- [{p.status}] L{p.level_number} {p.title} ({p.progress_percentage}%, {p.completed_milestones}/{p.total_milestones} milestones, tech: {', '.join(p.technologies)})"
                for p in request.projects
            )
            quiz_summary = "\n".join(
                f"- Topic '{q.topic}': {q.score}% ({'passed' if q.passed else 'needs revision'}; weak: {', '.join(q.weak_topics) or 'none'})"
                for q in request.quiz_scores
            )
            prompt = (
                "You are Mentora's Adaptive Learning Engine (BUILD THIS TO LEARN THAT).\n"
                f"Goal: {request.learning_goal} | Level: {request.user_level} | Pace: {request.available_hours_per_day}h/day | Streak: {request.streak_days} days\n"
                f"Known Skills: {', '.join(request.user_skills) or 'Starting out'}\n"
                f"Topics learner skipped ('Already know this'): {', '.join(request.skipped_topics) or 'None'}\n"
                f"Learner Difficulty Feedback: {request.learner_feedback or 'not submitted'}\n"
                f"Recent Struggle Topics: {', '.join(request.recent_struggle_topics) or 'None'}\n"
                f"Recent Quiz & Challenge Results:\n{quiz_summary or 'None yet'}\n"
                f"Roadmap Projects:\n{proj_summary or 'No projects started yet'}\n\n"
                "Analyze performance and output:\n"
                "- Readiness verdict & recommended next action\n"
                "- Skills needing reinforcement vs strengths demonstrated\n"
                "- suggested_difficulty_adjustment ('easier', 'keep', or 'harder')\n"
                "- 1 to 3 concrete adaptation_actions to adjust roadmap difficulty, insert revision, or fast-track\n"
                "- 2-3 focused 20-45 minute mini practice builds and 1 stretch challenge."
            )
            res: StructuredAdaptiveOutput = await structured_llm.ainvoke(prompt)
            return AdaptiveRecommendationOutput(
                **res.model_dump(),
                recommended_project_id=next_proj.project_id if next_proj else None,
                recommended_project_title=next_proj.title if next_proj else None,
                meta=get_metadata(used_live_llm=True),
            )
        except Exception as exc:
            return _deterministic_adaptive(request, next_proj, fallback_reason=f"Live LLM failed: {type(exc).__name__}")

    return _deterministic_adaptive(request, next_proj)


def _deterministic_adaptive(
    request: AdaptiveRecommendationRequest,
    next_proj,
    fallback_reason: str | None = None,
) -> AdaptiveRecommendationOutput:
    completed = [p for p in request.projects if p.status == "completed"]
    in_progress = [p for p in request.projects if p.status == "in_progress"]
    available = [p for p in request.projects if p.status == "available"]

    # Collect quiz & challenge signals
    quiz_weak_topics: List[str] = []
    quiz_strong_topics: List[str] = []
    avg_quiz = None
    if request.quiz_scores:
        avg_quiz = round(sum(q.score for q in request.quiz_scores) / len(request.quiz_scores))
        for q in request.quiz_scores:
            quiz_weak_topics.extend(q.weak_topics)
            if q.score >= 80:
                quiz_strong_topics.append(q.topic)

    completed_techs: List[str] = []
    for p in completed:
        completed_techs.extend(p.technologies)

    strengths = list(dict.fromkeys(quiz_strong_topics + request.skipped_topics + completed_techs + request.user_skills[:4]))[:6]
    if not strengths:
        strengths = ["Hands-on initiative", "Goal clarity"]

    upcoming_techs: List[str] = []
    if next_proj:
        upcoming_techs.extend(next_proj.technologies)
    for p in available[:2]:
        upcoming_techs.extend(p.technologies)

    known_lower = {s.lower() for s in strengths}
    skills_to_reinforce = list(
        dict.fromkeys(
            quiz_weak_topics
            + request.recent_struggle_topics
            + [t for t in upcoming_techs if t.lower() not in known_lower]
        )
    )[:4]
    if not skills_to_reinforce:
        skills_to_reinforce = ["Edge-Case Testing", "Modular Architecture", "Error Handling"]

    # Determine suggested difficulty adjustment + concrete adaptation actions
    difficulty_adj: Literal["easier", "keep", "harder"] = "keep"
    adaptation_actions: List[AdaptationAction] = []

    low_quiz = avg_quiz is not None and avg_quiz < 65
    high_quiz = avg_quiz is not None and avg_quiz >= 85

    if request.learner_feedback == "too_hard" or low_quiz:
        difficulty_adj = "easier"
        adaptation_actions.append(
            AdaptationAction(
                action_type="insert_revision",
                title="Add Guided Revision & Scaffolding",
                reason=(
                    f"Average assessment score ({avg_quiz}%) and/or 'Too Hard' feedback indicates key gaps in "
                    f"{', '.join(skills_to_reinforce[:2])}."
                    if avg_quiz is not None
                    else "You flagged the current difficulty as Too Hard — adding extra guided concept breakdowns."
                ),
                target_topics=skills_to_reinforce[:3],
                difficulty_delta="easier",
            )
        )
    elif request.learner_feedback == "too_easy" or high_quiz or len(request.skipped_topics) >= 3:
        difficulty_adj = "harder"
        adaptation_actions.append(
            AdaptationAction(
                action_type="fast_track",
                title="Accelerate Difficulty & Unlock Stretch Scope",
                reason=(
                    f"Strong mastery ({avg_quiz}% quiz avg, {len(request.skipped_topics)} known topics skipped) — "
                    "ready to step up upcoming project complexity."
                    if avg_quiz is not None
                    else f"You skipped {len(request.skipped_topics)} known concepts / marked the pace Too Easy — stepping up challenge level."
                ),
                target_topics=upcoming_techs[:3],
                difficulty_delta="harder",
            )
        )
    else:
        adaptation_actions.append(
            AdaptationAction(
                action_type="practice_drill",
                title="Maintain Steady Project Momentum",
                reason="Your milestone pace and understanding are well-calibrated — reinforce active build skills with a quick quiz & coding challenge.",
                target_topics=skills_to_reinforce[:2],
                difficulty_delta="same",
            )
        )

    if quiz_weak_topics:
        adaptation_actions.append(
            AdaptationAction(
                action_type="insert_revision",
                title=f"Targeted Concept Refresh: {quiz_weak_topics[0]}",
                reason="Missed questions in your recent milestone quiz point to a high-leverage concept gap.",
                target_topics=list(dict.fromkeys(quiz_weak_topics))[:3],
                difficulty_delta="same",
            )
        )

    if in_progress:
        active = in_progress[0]
        remaining = max(1, active.total_milestones - active.completed_milestones)
        ready = active.progress_percentage >= 80 and not low_quiz
        verdict = (
            f"Almost ready to graduate '{active.title}' ({active.progress_percentage}% complete)!"
            if ready
            else f"Stay focused on '{active.title}' — {remaining} milestone(s) left"
            + (f" (avg quiz score: {avg_quiz}%)." if avg_quiz is not None else " before unlocking the next level.")
        )
        next_action = (
            f"Review weak topics ({', '.join(quiz_weak_topics[:2])}) and retry the milestone quiz before advancing."
            if low_quiz and quiz_weak_topics
            else f"Finish the remaining {remaining} milestone(s) in '{active.title}' and pass its Quiz & Coding Challenge."
        )
    elif available:
        target = available[0]
        ready = True
        verdict = f"You are ready to build '{target.title}' (Level {target.level_number}, {target.difficulty})."
        next_action = f"Open '{target.title}', skim or skip concepts you already know, and complete Milestone 1."
    elif completed:
        ready = True
        verdict = "Outstanding! You've completed every project in this roadmap and are ready for a harder build or new domain."
        next_action = "Analyze a new learning goal or claim your Mentora Completion Certificate."
    else:
        ready = True
        verdict = "Ready to kick off your personalized Mentora roadmap!"
        next_action = "Complete your Knowledge Diagnostic & Goal Analysis to generate your project path."

    focus_1 = skills_to_reinforce[0] if skills_to_reinforce else "Core Fundamentals"
    focus_2 = skills_to_reinforce[1] if len(skills_to_reinforce) > 1 else "Debugging & Testing"

    mini_challenges = [
        MiniPracticeChallenge(
            title=f"25-Min {focus_1} Sandbox Drill",
            focus_skill=focus_1,
            estimated_minutes=25,
            prompt=f"Write a standalone 40-line prototype in the Mentora Code Sandbox practicing purely {focus_1}.",
            success_criteria="Passes one normal case and two invalid/empty edge cases cleanly.",
        ),
        MiniPracticeChallenge(
            title=f"Edge-Case Hardening Sprint ({focus_2})",
            focus_skill=focus_2,
            estimated_minutes=20,
            prompt=f"Take one function from your current build, feed it malformed input, and harden its {focus_2} handling.",
            success_criteria="Errors display actionable feedback and keep state uncorrupted.",
        ),
    ]

    stretch = (
        f"After passing '{next_proj.title}', extend it with automated edge-case tests and write a short trade-off note in your workspace."
        if next_proj
        else f"Combine {strengths[0]} with a full end-to-end challenge in the Sandbox."
    )

    streak_msg = (
        f"You're on a {request.streak_days}-day Mentora streak — build something small every day!"
        if request.streak_days > 0
        else "Complete a concept, milestone, or quiz today to start your daily Mentora streak."
    )

    return AdaptiveRecommendationOutput(
        readiness_verdict=verdict,
        ready_for_next_project=ready,
        recommended_next_action=next_action,
        recommended_project_id=next_proj.project_id if next_proj else None,
        recommended_project_title=next_proj.title if next_proj else None,
        skills_needing_reinforcement=skills_to_reinforce,
        strengths_demonstrated=strengths,
        mini_practice_challenges=mini_challenges,
        stretch_challenge=stretch,
        encouragement_note=streak_msg,
        suggested_difficulty_adjustment=difficulty_adj,
        adaptation_actions=adaptation_actions,
        meta=get_metadata(used_live_llm=False, fallback_reason=fallback_reason),
    )
