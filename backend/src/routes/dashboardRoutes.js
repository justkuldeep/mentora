import express from 'express';
import {
  Achievement,
  AssessmentAttempt,
  Project,
  ProjectMilestone,
  Roadmap,
  UserSkill,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { aiClient } from '../services/aiClient.js';
import { ensureUserProgress } from '../services/progressService.js';

const router = express.Router();

function buildLast7DaysActivity(dailyStats = []) {
  const byDate = new Map(dailyStats.map((s) => [s.date, s]));
  const result = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    const entry = byDate.get(iso);
    result.push({
      date: iso,
      day: label,
      milestones: entry?.milestonesCompleted || 0,
      tasks: entry?.tasksCompleted || 0,
      minutes: entry?.minutesEstimated || 0,
    });
  }
  return result;
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [progress, roadmaps, projects, skills, achievements, attempts] = await Promise.all([
      ensureUserProgress(req.userId),
      Roadmap.find({ userId: req.userId, status: { $ne: 'archived' } }).sort({ lastAccessedAt: -1 }),
      Project.find({ userId: req.userId }).sort({ orderIndex: 1 }),
      UserSkill.find({ userId: req.userId }).sort({ source: -1, updatedAt: -1 }),
      Achievement.find({ userId: req.userId }).sort({ unlockedAt: -1 }),
      AssessmentAttempt.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(30),
    ]);

    const completedProjects = projects.filter((p) => p.status === 'completed').length;
    const inProgressProjects = projects.filter((p) => p.status === 'in_progress');
    const availableProjects = projects.filter((p) => p.status === 'available');

    let resumeProject = null;
    if (progress.activeProjectId) {
      resumeProject = projects.find(
        (p) => String(p._id) === String(progress.activeProjectId) && p.status !== 'completed'
      );
    }
    if (!resumeProject) {
      resumeProject = inProgressProjects[0] || availableProjects[0] || projects[0] || null;
    }

    let resumeMilestone = null;
    if (resumeProject) {
      const pMilestones = await ProjectMilestone.find({
        projectId: resumeProject._id,
        userId: req.userId,
      }).sort({ orderIndex: 1 });
      resumeMilestone =
        pMilestones.find((m) => m.status === 'in_progress') ||
        pMilestones.find((m) => m.status === 'not_started') ||
        pMilestones[0] ||
        null;
    }

    const totalMilestonesCompleted = await ProjectMilestone.countDocuments({
      userId: req.userId,
      status: 'completed',
    });
    const totalMilestonesAll = await ProjectMilestone.countDocuments({ userId: req.userId });

    const overallCompletion =
      roadmaps.length > 0
        ? Math.round(
            roadmaps.reduce((sum, r) => sum + (r.completionPercentage || 0), 0) / roadmaps.length
          )
        : 0;

    const skillCategoryMap = {};
    for (const sk of skills) {
      const cat = sk.category || 'other';
      if (!skillCategoryMap[cat]) {
        skillCategoryMap[cat] = { category: cat, count: 0, acquired: 0 };
      }
      skillCategoryMap[cat].count += 1;
      if (sk.source === 'project_acquired') skillCategoryMap[cat].acquired += 1;
    }

    // Assessment analytics & weak areas
    const quizAndChallenges = attempts.filter((a) => a.type === 'quiz' || a.type === 'challenge');
    const diagnosticDone =
      req.user.diagnosticCompleted || attempts.some((a) => a.type === 'diagnostic');
    const avgAssessmentScore =
      attempts.length > 0
        ? Math.round(attempts.reduce((s, a) => s + (a.score || 0), 0) / attempts.length)
        : null;
    const weakTopics = [
      ...new Set([
        ...(progress.struggleTopics || []),
        ...attempts.slice(0, 5).flatMap((a) => a.weakTopics || []),
      ]),
    ].slice(0, 6);

    const hasAdapted = roadmaps.some((r) => (r.adaptationHistory || []).length > 0);
    const hasStartedProject = inProgressProjects.length > 0 || completedProjects > 0;

    // Live 8-stage Mentora Workflow Status
    const workflowSteps = [
      { id: 'profile', label: 'Profile', done: Boolean(req.user.name), route: '/settings' },
      { id: 'assessment', label: 'Goal & Assessment', done: diagnosticDone || roadmaps.length > 0, route: '/onboarding' },
      { id: 'roadmap', label: 'AI Roadmap', done: roadmaps.length > 0, route: '/roadmaps' },
      { id: 'projects', label: 'Project Picks', done: projects.length > 0, route: '/roadmaps' },
      { id: 'guided', label: 'Guided Learning', done: hasStartedProject, route: resumeProject ? `/projects/${resumeProject._id}/workspace` : '/roadmaps' },
      { id: 'quiz', label: 'Quiz & Challenge', done: quizAndChallenges.length > 0, route: '/assessments' },
      { id: 'progress', label: 'Progress Tracking', done: totalMilestonesCompleted > 0, route: '/dashboard' },
      { id: 'adaptive', label: 'Adaptive Next Steps', done: hasAdapted, route: '/roadmaps' },
    ];

    res.json({
      user: req.user.toSafeJSON(),
      stats: {
        activeRoadmaps: roadmaps.length,
        totalProjects: projects.length,
        completedProjects,
        inProgressProjects: inProgressProjects.length,
        completedMilestones: totalMilestonesCompleted,
        totalMilestones: totalMilestonesAll,
        overallCompletion,
        streakDays: req.user.streakDays || 0,
        longestStreak: req.user.longestStreak || 0,
        xpPoints: req.user.xpPoints || 0,
        totalStudyMinutes: req.user.totalStudyMinutes || 0,
        skillsCount: skills.length,
        verifiedSkillsCount: skills.filter((s) => s.source === 'project_acquired').length,
        assessmentsCount: attempts.length,
        avgAssessmentScore,
      },
      workflowSteps,
      weakTopics,
      recentAssessments: attempts.slice(0, 5),
      resumeTarget: resumeProject
        ? {
            project: resumeProject,
            milestone: resumeMilestone,
          }
        : null,
      roadmaps,
      weeklyActivity: buildLast7DaysActivity(progress.dailyStats || []),
      skillDistribution: Object.values(skillCategoryMap),
      skills: skills.slice(0, 12),
      achievements,
      recentActivity: (progress.recentActivity || []).slice(0, 10),
    });
  })
);

router.get(
  '/adaptive-recommendations',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [progress, roadmaps, skills, attempts] = await Promise.all([
      ensureUserProgress(req.userId),
      Roadmap.find({ userId: req.userId, status: { $ne: 'archived' } }).sort({ lastAccessedAt: -1 }),
      UserSkill.find({ userId: req.userId }, 'name'),
      AssessmentAttempt.find({ userId: req.userId }).sort({ createdAt: -1 }).limit(10),
    ]);

    const activeRoadmap = roadmaps[0] || null;
    const projects = activeRoadmap
      ? await Project.find({ roadmapId: activeRoadmap._id, userId: req.userId }).sort({
          orderIndex: 1,
        })
      : [];

    const latestFeedback =
      projects.find((p) => p.learnerFeedback?.rating)?.learnerFeedback?.rating || null;

    const skippedTopics = [
      ...new Set([
        ...(req.user.skippedTopics || []),
        ...projects.flatMap((p) => p.skippedConcepts || []),
      ]),
    ];

    const aiRec = await aiClient.adaptiveRecommendations({
      user_level: req.user.currentLevel || 'beginner',
      learning_goal: activeRoadmap?.targetDomain || req.user.primaryGoal || 'Full Stack Web Development',
      available_hours_per_day: req.user.learningPreferences?.availableHoursPerDay || 2,
      streak_days: req.user.streakDays || 0,
      user_skills: skills.map((s) => s.name),
      projects: projects.map((p) => ({
        project_id: String(p._id),
        title: p.title,
        level_number: p.levelNumber,
        difficulty: p.difficulty,
        status: p.status,
        progress_percentage: p.progressPercentage || 0,
        technologies: p.technologies || [],
        completed_milestones: p.completedMilestones || 0,
        total_milestones: p.totalMilestones || 0,
      })),
      recent_struggle_topics: (progress.struggleTopics || []).slice(-6),
      skipped_topics: skippedTopics,
      quiz_scores: attempts.slice(0, 6).map((a) => ({
        topic: a.topic || a.title,
        score: a.score,
        passed: Boolean(a.passed),
        weak_topics: a.weakTopics || [],
      })),
      learner_feedback: latestFeedback,
    });

    res.json({
      recommendation: aiRec,
      activeRoadmapId: activeRoadmap?._id || null,
    });
  })
);

export default router;
