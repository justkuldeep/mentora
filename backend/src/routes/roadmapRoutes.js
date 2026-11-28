import express from 'express';
import { z } from 'zod';
import {
  AIConversation,
  LearningGoal,
  LearningResource,
  Project,
  ProjectMilestone,
  Roadmap,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { createPersistedRoadmapForUser } from '../services/roadmapBuilderService.js';
import { awardAchievement, recordLearningActivity } from '../services/progressService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

const generateRoadmapSchema = z.object({
  learningGoal: z.string().trim().min(2).max(200),
  existingKnowledge: z.array(z.string().trim().min(1)).default([]),
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  availableHoursPerDay: z.number().min(0.5).max(12).default(2),
  learningObjective: z
    .string()
    .trim()
    .max(500)
    .default('Build practical real-world applications'),
  learningStyle: z
    .enum(['hands_on', 'concept_first', 'balanced', 'challenge_driven'])
    .default('hands_on'),
  goalId: z.string().optional(),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const roadmaps = await Roadmap.find({ userId: req.userId }).sort({ lastAccessedAt: -1, createdAt: -1 });
    res.json({ roadmaps });
  })
);

router.post(
  '/generate',
  requireAuth,
  validateBody(generateRoadmapSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const result = await createPersistedRoadmapForUser(req.userId, {
      learningGoal: data.learningGoal,
      existingKnowledge: data.existingKnowledge,
      currentLevel: data.currentLevel,
      availableHoursPerDay: data.availableHoursPerDay,
      learningObjective: data.learningObjective,
      learningStyle: data.learningStyle,
      existingGoalId: data.goalId || null,
    });

    res.status(201).json(result);
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const roadmap = await Roadmap.findOne({ _id: req.params.id, userId: req.userId });
    if (!roadmap) throw new AppError('Roadmap not found.', 404, 'NOT_FOUND');

    roadmap.lastAccessedAt = new Date();
    await roadmap.save();

    const [projects, goal] = await Promise.all([
      Project.find({ roadmapId: roadmap._id, userId: req.userId }).sort({ orderIndex: 1 }),
      LearningGoal.findOne({ _id: roadmap.goalId, userId: req.userId }),
    ]);

    res.json({ roadmap, goal, projects });
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const roadmap = await Roadmap.findOne({ _id: req.params.id, userId: req.userId });
    if (!roadmap) throw new AppError('Roadmap not found.', 404, 'NOT_FOUND');

    const projects = await Project.find({ roadmapId: roadmap._id, userId: req.userId }, '_id');
    const projectIds = projects.map((p) => p._id);

    await Promise.all([
      ProjectMilestone.deleteMany({ projectId: { $in: projectIds }, userId: req.userId }),
      LearningResource.deleteMany({ projectId: { $in: projectIds }, userId: req.userId }),
      AIConversation.deleteMany({ projectId: { $in: projectIds }, userId: req.userId }),
      Project.deleteMany({ roadmapId: roadmap._id, userId: req.userId }),
      Roadmap.deleteOne({ _id: roadmap._id, userId: req.userId }),
    ]);

    scheduleSnapshotSave();
    res.json({ message: 'Roadmap deleted.', id: req.params.id });
  })
);

// Module 8: Closed-loop Adaptive Learning Engine — actually adjusts roadmap difficulty/sequence & adds revision modules
const adaptSchema = z.object({
  actionType: z.enum(['adjust_difficulty', 'insert_revision', 'fast_track', 'practice_drill']).default('adjust_difficulty'),
  title: z.string().trim().min(2).max(160),
  reason: z.string().trim().max(500).default('Applied Mentora Adaptive Learning recommendation'),
  difficultyDelta: z.enum(['easier', 'same', 'harder']).default('same'),
  targetTopics: z.array(z.string()).default([]),
});

const DIFF_LADDER = ['beginner', 'intermediate', 'advanced', 'expert'];

router.post(
  '/:id/adapt',
  requireAuth,
  validateBody(adaptSchema),
  asyncHandler(async (req, res) => {
    const roadmap = await Roadmap.findOne({ _id: req.params.id, userId: req.userId });
    if (!roadmap) throw new AppError('Roadmap not found.', 404, 'NOT_FOUND');

    const { actionType, title, reason, difficultyDelta, targetTopics } = req.validatedBody;
    const upcomingProjects = await Project.find({
      roadmapId: roadmap._id,
      userId: req.userId,
      status: { $in: ['available', 'in_progress', 'locked'] },
    }).sort({ orderIndex: 1 });

    let adjustedCount = 0;
    for (const proj of upcomingProjects) {
      let modified = false;

      if (difficultyDelta === 'harder' || difficultyDelta === 'easier') {
        const curIdx = DIFF_LADDER.indexOf(proj.difficulty);
        if (curIdx >= 0) {
          const nextIdx =
            difficultyDelta === 'harder'
              ? Math.min(DIFF_LADDER.length - 1, curIdx + 1)
              : Math.max(0, curIdx - 1);
          if (nextIdx !== curIdx) {
            proj.difficulty = DIFF_LADDER[nextIdx];
            modified = true;
          }
        }
      }

      if (actionType === 'fast_track' && proj.status === 'locked' && adjustedCount === 0) {
        proj.status = 'available';
        modified = true;
      }

      if (actionType === 'insert_revision' && targetTopics.length > 0 && adjustedCount === 0) {
        const topic = targetTopics[0];
        const exists = (proj.concepts || []).some(
          (c) => c.topicTag?.toLowerCase() === topic.toLowerCase()
        );
        if (!exists) {
          proj.concepts = [
            {
              topicTag: topic,
              title: `Adaptive Revision: ${topic}`,
              summary: `Added automatically by Mentora's Adaptive Learning Engine based on your recent performance. Focus on strengthening ${topic} before scaling up.`,
              whyNeeded: reason,
              codeExample: `// Targeted Revision Practice: ${topic}\n// Break the concept down into one 10-line verifiable example before integrating into ${proj.title}.\n`,
              language: 'javascript',
              implementationTip: `Test ${topic} edge cases directly in the Code Sandbox, then re-take the milestone quiz.`,
              stepNumber: 1,
              estimatedMinutes: 10,
            },
            ...(proj.concepts || []),
          ];
          modified = true;
        }
      }

      if (modified) {
        await proj.save();
        adjustedCount += 1;
      }
    }

    roadmap.adaptationHistory = [
      {
        actionType,
        title,
        reason,
        difficultyDelta,
        targetTopics,
        appliedAt: new Date(),
      },
      ...(roadmap.adaptationHistory || []),
    ].slice(0, 15);
    await roadmap.save();

    await recordLearningActivity(req.userId, {
      type: 'roadmap_adapted',
      description: `Adapted roadmap "${roadmap.title}": ${title}.`,
      roadmapId: roadmap._id,
      minutesDelta: 5,
      xpDelta: 30,
    });
    await awardAchievement(req.userId, 'adaptive_learner');
    scheduleSnapshotSave();

    const updatedProjects = await Project.find({ roadmapId: roadmap._id, userId: req.userId }).sort({
      orderIndex: 1,
    });

    res.json({
      roadmap,
      projects: updatedProjects,
      adjustedProjectsCount: adjustedCount,
      message: `Roadmap adapted successfully (${adjustedCount} upcoming project(s) updated).`,
    });
  })
);

// Module 3: Regenerate / Adjust Roadmap directly from Roadmap page
const regenerateSchema = z.object({
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  availableHoursPerDay: z.number().min(0.5).max(12).optional(),
  learningStyle: z.enum(['hands_on', 'concept_first', 'balanced', 'challenge_driven']).optional(),
});

router.post(
  '/:id/regenerate',
  requireAuth,
  validateBody(regenerateSchema),
  asyncHandler(async (req, res) => {
    const oldRoadmap = await Roadmap.findOne({ _id: req.params.id, userId: req.userId });
    if (!oldRoadmap) throw new AppError('Roadmap not found.', 404, 'NOT_FOUND');

    const goal = await LearningGoal.findOne({ _id: oldRoadmap.goalId, userId: req.userId });
    const level = req.validatedBody.currentLevel || oldRoadmap.currentLevel || 'beginner';
    const hours = req.validatedBody.availableHoursPerDay || goal?.availableHoursPerDay || 2;
    const style = req.validatedBody.learningStyle || goal?.learningStyle || 'hands_on';

    oldRoadmap.status = 'archived';
    await oldRoadmap.save();

    const result = await createPersistedRoadmapForUser(req.userId, {
      learningGoal: goal?.title || oldRoadmap.targetDomain,
      existingKnowledge: [...new Set([...(goal?.existingKnowledge || []), ...(req.user.skippedTopics || [])])],
      currentLevel: level,
      availableHoursPerDay: hours,
      learningObjective: goal?.targetObjective || 'Master practical skills through progressive projects',
      learningStyle: style,
    });

    scheduleSnapshotSave();
    res.status(201).json(result);
  })
);

export default router;
