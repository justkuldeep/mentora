import express from 'express';
import { z } from 'zod';
import { User, UserSkill, Achievement } from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { scheduleSnapshotSave } from '../config/db.js';
import { inferSkillCategory, upsertUserSkills } from '../services/progressService.js';
import { createPersistedRoadmapForUser } from '../services/roadmapBuilderService.js';

const router = express.Router();

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  bio: z.string().max(400).optional(),
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  primaryGoal: z.string().max(200).optional(),
  avatarColor: z.string().max(20).optional(),
  learningPreferences: z
    .object({
      availableHoursPerDay: z.number().min(0.5).max(12).optional(),
      learningStyle: z.enum(['hands_on', 'concept_first', 'balanced', 'challenge_driven']).optional(),
      preferredPace: z.enum(['relaxed', 'steady', 'intensive']).optional(),
      theme: z.enum(['light', 'dark']).optional(),
      hintFirstMentor: z.boolean().optional(),
    })
    .optional(),
});

const onboardingSchema = z.object({
  learningGoal: z.string().trim().min(2, 'Please tell us what you want to learn').max(200),
  existingKnowledge: z.array(z.string().trim().min(1)).default([]),
  currentLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  availableHoursPerDay: z.number().min(0.5).max(12).default(2),
  learningObjective: z
    .string()
    .trim()
    .max(500)
    .default('Build portfolio-ready real-world applications'),
  learningStyle: z
    .enum(['hands_on', 'concept_first', 'balanced', 'challenge_driven'])
    .default('hands_on'),
  preferredPace: z.enum(['relaxed', 'steady', 'intensive']).default('steady'),
});

const addSkillSchema = z.object({
  name: z.string().trim().min(1, 'Skill name is required').max(60),
  proficiency: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  category: z
    .enum(['language', 'frontend', 'backend', 'database', 'ai_ml', 'devops', 'mobile', 'concept', 'other'])
    .optional(),
});

const updateSkillSchema = z.object({
  proficiency: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  category: z
    .enum(['language', 'frontend', 'backend', 'database', 'ai_ml', 'devops', 'mobile', 'concept', 'other'])
    .optional(),
});

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [skills, achievements] = await Promise.all([
      UserSkill.find({ userId: req.userId }).sort({ source: -1, updatedAt: -1 }),
      Achievement.find({ userId: req.userId }).sort({ unlockedAt: -1 }),
    ]);

    res.json({
      user: req.user.toSafeJSON(),
      skills,
      achievements,
    });
  })
);

router.put(
  '/',
  requireAuth,
  validateBody(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const user = await User.findById(req.userId);

    if (data.name !== undefined) user.name = data.name;
    if (data.bio !== undefined) user.bio = data.bio;
    if (data.currentLevel !== undefined) user.currentLevel = data.currentLevel;
    if (data.primaryGoal !== undefined) user.primaryGoal = data.primaryGoal;
    if (data.avatarColor !== undefined) user.avatarColor = data.avatarColor;
    if (data.learningPreferences) {
      user.learningPreferences = {
        ...user.learningPreferences.toObject(),
        ...data.learningPreferences,
      };
    }

    await user.save();
    scheduleSnapshotSave();
    res.json({ user: user.toSafeJSON() });
  })
);

router.post(
  '/onboarding',
  requireAuth,
  validateBody(onboardingSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const user = await User.findById(req.userId);
    user.currentLevel = data.currentLevel;
    user.primaryGoal = data.learningGoal;
    user.onboardingCompleted = true;
    user.learningPreferences = {
      ...user.learningPreferences.toObject(),
      availableHoursPerDay: data.availableHoursPerDay,
      learningStyle: data.learningStyle,
      preferredPace: data.preferredPace,
    };
    await user.save();

    await upsertUserSkills(req.userId, data.existingKnowledge, data.currentLevel, 'self_reported');

    const { goal, roadmap, projects } = await createPersistedRoadmapForUser(req.userId, {
      learningGoal: data.learningGoal,
      existingKnowledge: data.existingKnowledge,
      currentLevel: data.currentLevel,
      availableHoursPerDay: data.availableHoursPerDay,
      learningObjective: data.learningObjective,
      learningStyle: data.learningStyle,
    });

    const refreshedUser = await User.findById(req.userId);
    res.status(201).json({
      user: refreshedUser.toSafeJSON(),
      goal,
      roadmap,
      projects,
    });
  })
);

router.get(
  '/skills',
  requireAuth,
  asyncHandler(async (req, res) => {
    const skills = await UserSkill.find({ userId: req.userId }).sort({ source: -1, updatedAt: -1 });
    res.json({ skills });
  })
);

router.post(
  '/skills',
  requireAuth,
  validateBody(addSkillSchema),
  asyncHandler(async (req, res) => {
    const { name, proficiency, category } = req.validatedBody;
    const normalizedName = name.toLowerCase();

    const skill = await UserSkill.findOneAndUpdate(
      { userId: req.userId, normalizedName },
      {
        $set: {
          name,
          proficiency,
          category: category || inferSkillCategory(name),
        },
        $setOnInsert: {
          userId: req.userId,
          normalizedName,
          source: 'self_reported',
        },
      },
      { upsert: true, new: true }
    );
    scheduleSnapshotSave();
    res.status(201).json({ skill });
  })
);

router.patch(
  '/skills/:id',
  requireAuth,
  validateBody(updateSkillSchema),
  asyncHandler(async (req, res) => {
    const skill = await UserSkill.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      { $set: req.validatedBody },
      { new: true }
    );
    if (!skill) throw new AppError('Skill not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ skill });
  })
);

router.delete(
  '/skills/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const deleted = await UserSkill.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!deleted) throw new AppError('Skill not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ message: 'Skill removed.', id: req.params.id });
  })
);

export default router;
