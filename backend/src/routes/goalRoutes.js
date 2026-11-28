import express from 'express';
import { z } from 'zod';
import { LearningGoal } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { aiClient } from '../services/aiClient.js';
import { mapAnalysisFromAI, mapMetaFromAI } from '../services/roadmapBuilderService.js';
import { upsertUserSkills } from '../services/progressService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

const analyzeGoalSchema = z.object({
  learningGoal: z.string().trim().min(2, 'Please specify what you want to learn').max(200),
  existingKnowledge: z.array(z.string().trim().min(1)).default([]),
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  availableHoursPerDay: z.number().min(0.5).max(12).default(2),
  learningObjective: z
    .string()
    .trim()
    .max(500)
    .default('Build practical real-world projects and strengthen engineering fluency'),
  learningStyle: z
    .enum(['hands_on', 'concept_first', 'balanced', 'challenge_driven'])
    .default('hands_on'),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const goals = await LearningGoal.find({ userId: req.userId }).sort({ createdAt: -1 });
    res.json({ goals });
  })
);

router.post(
  '/analyze',
  requireAuth,
  validateBody(analyzeGoalSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const aiOutput = await aiClient.analyzeGoal({
      learning_goal: data.learningGoal,
      existing_knowledge: data.existingKnowledge,
      current_level: data.currentLevel,
      available_hours_per_day: data.availableHoursPerDay,
      learning_objective: data.learningObjective,
      learning_style: data.learningStyle,
    });

    const goal = await LearningGoal.create({
      userId: req.userId,
      title: data.learningGoal,
      targetObjective: data.learningObjective,
      existingKnowledge: data.existingKnowledge,
      currentLevel: data.currentLevel,
      availableHoursPerDay: data.availableHoursPerDay,
      learningStyle: data.learningStyle,
      aiAnalysis: mapAnalysisFromAI(aiOutput),
      aiMeta: mapMetaFromAI(aiOutput.meta),
      status: 'active',
    });

    if (data.existingKnowledge.length > 0) {
      await upsertUserSkills(req.userId, data.existingKnowledge, data.currentLevel, 'self_reported');
    }

    scheduleSnapshotSave();
    res.status(201).json({ goal });
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const goal = await LearningGoal.findOne({ _id: req.params.id, userId: req.userId });
    if (!goal) throw new AppError('Learning goal not found.', 404, 'NOT_FOUND');
    res.json({ goal });
  })
);

export default router;
