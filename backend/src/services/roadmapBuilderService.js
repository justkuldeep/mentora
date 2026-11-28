import {
  CuratedResource,
  LearningGoal,
  LearningResource,
  Project,
  ProjectMilestone,
  Roadmap,
  User,
} from '../models/index.js';
import { scheduleSnapshotSave } from '../config/db.js';
import { aiClient } from './aiClient.js';
import {
  awardAchievement,
  recordLearningActivity,
  upsertUserSkills,
} from './progressService.js';

export function mapAnalysisFromAI(aiAnalysis) {
  return {
    normalizedDomain: aiAnalysis.normalized_domain,
    goalSummary: aiAnalysis.goal_summary,
    existingStrengths: aiAnalysis.existing_strengths || [],
    missingPrerequisites: aiAnalysis.missing_prerequisites || [],
    knowledgeGaps: (aiAnalysis.knowledge_gaps || []).map((g) => ({
      topic: g.topic,
      severity: g.severity,
      reason: g.reason,
      howProjectTeachesIt: g.how_project_teaches_it,
    })),
    recommendedStartingPoint: aiAnalysis.recommended_starting_point,
    suitableDifficulty: aiAnalysis.suitable_difficulty,
    readinessScore: aiAnalysis.readiness_score,
    estimatedTotalWeeks: aiAnalysis.estimated_total_weeks,
    learningStrategy: aiAnalysis.learning_strategy || [],
    suggestedFirstMilestone: aiAnalysis.suggested_first_milestone,
  };
}

export function buildFallbackConceptsForProject(project, milestones = []) {
  const techs = (project.technologies && project.technologies.length > 0
    ? project.technologies
    : project.skillsRequired || ['JavaScript', 'State Management', 'Error Handling']
  ).slice(0, 4);
  const techText = techs.join(' ').toLowerCase();
  const language = techText.includes('python') || techText.includes('fastapi')
    ? 'python'
    : techText.includes('c++')
    ? 'cpp'
    : techText.includes('java') && !techText.includes('javascript')
    ? 'java'
    : 'javascript';

  return techs.map((topic, idx) => {
    const stepNumber = Math.min(idx + 1, Math.max(1, milestones.length || 1));
    const stepName = milestones[stepNumber - 1]?.title || `Step ${stepNumber}`;
    const codeExample =
      language === 'python'
        ? `# Concept Demo: ${topic} for ${project.title}\ndef apply_step(payload: dict) -> dict:\n    if not payload.get("title"):\n        raise ValueError("Title is required")\n    return {"title": payload["title"].strip(), "concept": "${topic}", "ready": True}\n\nprint(apply_step({"title": "Build ${stepName}"}))\n`
        : `// Concept Demo: ${topic} for ${project.title}\nfunction applyStep(items, nextItem) {\n  if (!nextItem?.title?.trim()) throw new Error('Title is required');\n  return [...items, { ...nextItem, concept: '${topic}', done: false }];\n}\nconsole.log(applyStep([], { id: 1, title: 'Build ${stepName}' }));\n`;

    return {
      topicTag: topic,
      title: `${topic} in Practice`,
      summary: `Focus strictly on the practical ${topic} patterns required to ship "${stepName}" inside ${project.title}.`,
      whyNeeded: `Directly unlocks Milestone ${stepNumber} (${stepName}) without getting bogged down in passive theory.`,
      codeExample,
      language,
      implementationTip: `Test a 15-line ${topic} snippet in Mentora's Code Sandbox with both valid and empty inputs before integrating it.`,
      stepNumber,
      estimatedMinutes: 6 + idx * 2,
    };
  });
}

export function mapMetaFromAI(meta) {
  return {
    aiMode: meta?.ai_mode || 'dev_fallback',
    provider: meta?.provider || 'local_dev_engine',
    model: meta?.model || 'btlt-deterministic-v1',
    modeNotice: meta?.mode_notice || null,
  };
}

export async function createPersistedRoadmapForUser(
  userId,
  {
    learningGoal,
    existingKnowledge = [],
    currentLevel = 'beginner',
    availableHoursPerDay = 2,
    learningObjective = 'Build portfolio-ready real-world applications and master practical skills',
    learningStyle = 'hands_on',
    existingGoalId = null,
  }
) {
  let goalDoc = null;
  let existingAnalysisPayload = null;

  if (existingGoalId) {
    goalDoc = await LearningGoal.findOne({ _id: existingGoalId, userId });
    if (goalDoc?.aiAnalysis?.normalizedDomain) {
      existingAnalysisPayload = {
        normalized_domain: goalDoc.aiAnalysis.normalizedDomain,
        goal_summary: goalDoc.aiAnalysis.goalSummary,
        existing_strengths: goalDoc.aiAnalysis.existingStrengths || [],
        missing_prerequisites: goalDoc.aiAnalysis.missingPrerequisites || [],
        knowledge_gaps: (goalDoc.aiAnalysis.knowledgeGaps || []).map((g) => ({
          topic: g.topic,
          severity: g.severity,
          reason: g.reason,
          how_project_teaches_it: g.howProjectTeachesIt,
        })),
        recommended_starting_point: goalDoc.aiAnalysis.recommendedStartingPoint,
        suitable_difficulty: goalDoc.aiAnalysis.suitableDifficulty || currentLevel,
        readiness_score: goalDoc.aiAnalysis.readinessScore || 45,
        estimated_total_weeks: goalDoc.aiAnalysis.estimatedTotalWeeks || 8,
        learning_strategy: goalDoc.aiAnalysis.learningStrategy || [],
        suggested_first_milestone: goalDoc.aiAnalysis.suggestedFirstMilestone || '',
        meta: {
          ai_mode: goalDoc.aiMeta?.aiMode || 'dev_fallback',
          provider: goalDoc.aiMeta?.provider || 'local_dev_engine',
          model: goalDoc.aiMeta?.model || 'btlt-deterministic-v1',
          mode_notice: goalDoc.aiMeta?.modeNotice || null,
        },
      };
    }
  }

  const aiResult = await aiClient.generateRoadmap({
    learning_goal: learningGoal,
    existing_knowledge: existingKnowledge,
    current_level: currentLevel,
    available_hours_per_day: availableHoursPerDay,
    learning_objective: learningObjective,
    learning_style: learningStyle,
    existing_analysis: existingAnalysisPayload,
  });

  if (!goalDoc) {
    goalDoc = await LearningGoal.create({
      userId,
      title: learningGoal,
      targetObjective: learningObjective,
      existingKnowledge,
      currentLevel,
      availableHoursPerDay,
      learningStyle,
      aiAnalysis: mapAnalysisFromAI(aiResult.analysis),
      aiMeta: mapMetaFromAI(aiResult.analysis?.meta || aiResult.meta),
      status: 'active',
    });
  } else {
    goalDoc.aiAnalysis = mapAnalysisFromAI(aiResult.analysis);
    goalDoc.aiMeta = mapMetaFromAI(aiResult.meta);
    await goalDoc.save();
  }

  const roadmapDoc = await Roadmap.create({
    userId,
    goalId: goalDoc._id,
    title: aiResult.title,
    summary: aiResult.summary,
    targetDomain: aiResult.target_domain,
    currentLevel: aiResult.current_level,
    levels: (aiResult.levels || []).map((lvl) => ({
      levelNumber: lvl.level_number,
      name: lvl.name,
      theme: lvl.theme,
      description: lvl.description,
    })),
    totalProjects: aiResult.projects.length,
    completedProjects: 0,
    completionPercentage: 0,
    status: 'active',
    aiMeta: mapMetaFromAI(aiResult.meta),
    lastAccessedAt: new Date(),
  });

  // First pass: create Project documents so we can map slugs -> ObjectIds
  const slugToProjectId = new Map();
  const createdProjects = [];

  for (let idx = 0; idx < aiResult.projects.length; idx++) {
    const p = aiResult.projects[idx];
    const isInitialAvailable = idx === 0 || (p.depends_on_slugs || []).length === 0;
    const projDoc = await Project.create({
      roadmapId: roadmapDoc._id,
      userId,
      levelNumber: p.level_number,
      levelTitle: p.level_title,
      orderIndex: p.order_index,
      title: p.title,
      slug: p.slug,
      description: p.description,
      overview: p.overview,
      whyBuildThis: p.why_build_this,
      difficulty: p.difficulty,
      estimatedHours: p.estimated_hours,
      estimatedDurationLabel: p.estimated_duration_label,
      skillsRequired: p.skills_required || [],
      technologies: p.technologies || [],
      learningOutcomes: p.learning_outcomes || [],
      prerequisites: p.prerequisites || [],
      projectObjectives: p.project_objectives || [],
      expectedFinalOutcome: p.expected_final_outcome || '',
      concepts: (p.concepts || []).map((c) => ({
        topicTag: c.topic_tag,
        title: c.title,
        summary: c.summary,
        whyNeeded: c.why_needed || '',
        codeExample: c.code_example || '',
        language: c.language || 'javascript',
        implementationTip: c.implementation_tip || '',
        stepNumber: c.step_number || 1,
        estimatedMinutes: c.estimated_minutes || 8,
      })),
      skippedConcepts: [],
      completedConcepts: [],
      dependsOnProjectIds: [],
      status: isInitialAvailable ? 'available' : 'locked',
      progressPercentage: 0,
      totalMilestones: (p.milestones || []).length,
      completedMilestones: 0,
    });

    slugToProjectId.set(p.slug, projDoc._id);
    createdProjects.push({ doc: projDoc, raw: p });
  }

  // Second pass: link dependencies, insert Milestones & LearningResources
  for (const { doc: projDoc, raw: p } of createdProjects) {
    const depIds = (p.depends_on_slugs || [])
      .map((s) => slugToProjectId.get(s))
      .filter(Boolean);
    if (depIds.length > 0) {
      projDoc.dependsOnProjectIds = depIds;
      await projDoc.save();
    }

    if (p.milestones?.length) {
      await ProjectMilestone.insertMany(
        p.milestones.map((m) => ({
          projectId: projDoc._id,
          userId,
          orderIndex: m.order_index,
          title: m.title,
          explanation: m.explanation,
          learningObjectives: m.learning_objectives || [],
          tasks: (m.tasks || []).map((t) => ({
            id: t.id,
            text: t.text,
            completed: false,
          })),
          codeHint: m.code_hint || '',
          expectedOutcome: m.expected_outcome || '',
          status: 'not_started',
        }))
      );
    }

    const adminCurated = await CuratedResource.find({ reviewStatus: 'approved' }).limit(25);
    const projTechLower = new Set((p.technologies || []).map((t) => t.toLowerCase()));
    const matchedAdmin = adminCurated
      .filter((ar) => (ar.topicTags || []).some((tag) => projTechLower.has(tag.toLowerCase())))
      .slice(0, 2);

    const combinedResources = [
      ...(p.resources || []).map((r, rIdx) => ({
        projectId: projDoc._id,
        userId,
        title: r.title,
        url: r.url,
        resourceType: r.resource_type,
        provider: r.provider,
        topicTags: r.topic_tags || [],
        difficulty: r.difficulty,
        description: r.description,
        relevanceScore: r.relevance_score ?? 0.85,
        stepNumber: r.step_number || ((rIdx % Math.max(1, (p.milestones || []).length)) + 1),
        stepTitle: r.step_title || p.milestones?.[rIdx % Math.max(1, (p.milestones || []).length)]?.title || `Step ${rIdx + 1}`,
      })),
      ...matchedAdmin.map((ar) => ({
        projectId: projDoc._id,
        userId,
        title: ar.title,
        url: ar.url,
        resourceType: ar.resourceType,
        provider: ar.provider,
        topicTags: ar.topicTags || [],
        difficulty: ar.difficulty,
        description: ar.description,
        relevanceScore: 0.94,
        stepNumber: ar.stepNumber || 1,
        stepTitle: ar.stepTitle || 'Admin Recommended',
      })),
    ];

    if (combinedResources.length) {
      await LearningResource.insertMany(combinedResources);
    }
  }

  // Update user profile primaryGoal + self-reported skills + progress + achievement
  await User.findByIdAndUpdate(userId, {
    primaryGoal: learningGoal,
    currentLevel,
    onboardingCompleted: true,
  });

  if (existingKnowledge.length > 0) {
    await upsertUserSkills(userId, existingKnowledge, currentLevel, 'self_reported');
  }

  const firstProjectId = createdProjects[0]?.doc?._id || null;
  await recordLearningActivity(userId, {
    type: 'roadmap_created',
    description: `Generated personalized roadmap "${roadmapDoc.title}" (${createdProjects.length} projects).`,
    roadmapId: roadmapDoc._id,
    projectId: firstProjectId,
    minutesDelta: 10,
    xpDelta: 50,
  });
  await awardAchievement(userId, 'first_roadmap');

  scheduleSnapshotSave();

  const populatedProjects = await Project.find({ roadmapId: roadmapDoc._id, userId }).sort({
    orderIndex: 1,
  });

  return {
    goal: goalDoc,
    roadmap: roadmapDoc,
    projects: populatedProjects,
  };
}
