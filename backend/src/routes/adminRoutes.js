import express from 'express';
import { z } from 'zod';
import {
  AIConversation,
  AssessmentAttempt,
  CodeWorkspace,
  CuratedResource,
  LearningResource,
  Project,
  ProjectTemplate,
  Roadmap,
  User,
  UserSkill,
} from '../models/index.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

// Protect all admin routes
router.use(requireAuth, requireAdmin);

const updateRoleSchema = z.object({
  role: z.enum(['learner', 'admin']),
});

const projectTemplateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  domain: z.string().trim().min(2).max(120),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).default('beginner'),
  estimatedHours: z.number().min(2).max(200).default(12),
  description: z.string().trim().min(10).max(1000),
  whyBuildThis: z.string().trim().max(500).default(''),
  technologies: z.array(z.string().trim()).default([]),
  skillsRequired: z.array(z.string().trim()).default([]),
  prerequisites: z.array(z.string().trim()).default([]),
  learningOutcomes: z.array(z.string().trim()).default([]),
  reviewStatus: z.enum(['approved', 'pending', 'flagged']).default('approved'),
});

const curatedResourceSchema = z.object({
  title: z.string().trim().min(3).max(180),
  url: z.string().trim().url('Must be a valid URL'),
  resourceType: z.enum(['documentation', 'tutorial', 'video', 'article', 'official_guide']).default('video'),
  provider: z.string().trim().max(100).default('Mentora Curated'),
  topicTags: z.array(z.string().trim()).default([]),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  description: z.string().trim().max(600).default(''),
  stepNumber: z.number().int().min(1).max(10).default(1),
  stepTitle: z.string().trim().max(120).default('Foundations'),
  isFeatured: z.boolean().default(false),
  reviewStatus: z.enum(['approved', 'pending', 'flagged']).default('approved'),
});

const reviewActionSchema = z.object({
  reviewStatus: z.enum(['approved', 'pending', 'flagged']),
  reviewerNote: z.string().trim().max(500).optional(),
});

// 1. Platform-Level Usage & Analytics
router.get(
  '/analytics',
  asyncHandler(async (_req, res) => {
    const [
      totalUsers,
      adminCount,
      totalRoadmaps,
      totalProjects,
      completedProjects,
      totalAssessments,
      passedAssessments,
      totalConversations,
      totalSandboxes,
      curatedResourcesCount,
      projectTemplatesCount,
      skillsAgg,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments({ isCohortPeer: { $ne: true } }),
      User.countDocuments({ role: 'admin' }),
      Roadmap.countDocuments(),
      Project.countDocuments(),
      Project.countDocuments({ status: 'completed' }),
      AssessmentAttempt.countDocuments(),
      AssessmentAttempt.countDocuments({ passed: true }),
      AIConversation.countDocuments(),
      CodeWorkspace.countDocuments(),
      CuratedResource.countDocuments(),
      ProjectTemplate.countDocuments(),
      UserSkill.aggregate([
        { $group: { _id: '$name', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      User.find({ isCohortPeer: { $ne: true } }, 'name email role currentLevel xpPoints streakDays createdAt')
        .sort({ createdAt: -1 })
        .limit(6),
    ]);

    const avgAssessmentScoreAgg = await AssessmentAttempt.aggregate([
      { $group: { _id: null, avg: { $avg: '$score' } } },
    ]);
    const avgAssessmentScore = Math.round(avgAssessmentScoreAgg[0]?.avg || 0);

    res.json({
      kpis: {
        totalUsers,
        adminCount,
        totalRoadmaps,
        totalProjects,
        completedProjects,
        projectCompletionRate:
          totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0,
        totalAssessments,
        assessmentPassRate:
          totalAssessments > 0 ? Math.round((passedAssessments / totalAssessments) * 100) : 0,
        avgAssessmentScore,
        totalConversations,
        totalSandboxes,
        curatedResourcesCount,
        projectTemplatesCount,
      },
      topSkills: skillsAgg.map((s) => ({ skill: s._id, learners: s.count })),
      moduleUsage: [
        { module: 'Roadmaps', count: totalRoadmaps },
        { module: 'Projects', count: totalProjects },
        { module: 'Assessments', count: totalAssessments },
        { module: 'AI Mentor', count: totalConversations },
        { module: 'Sandboxes', count: totalSandboxes },
        { module: 'Curated Docs', count: curatedResourcesCount },
      ],
      recentUsers,
    });
  })
);

// 2. Users Management
router.get(
  '/users',
  asyncHandler(async (_req, res) => {
    const users = await User.find({ isCohortPeer: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(100);
    const ids = users.map((u) => u._id);

    const [roadmapCounts, projectCounts, attemptCounts] = await Promise.all([
      Roadmap.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
      Project.aggregate([{ $match: { userId: { $in: ids }, status: 'completed' } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
      AssessmentAttempt.aggregate([{ $match: { userId: { $in: ids } } }, { $group: { _id: '$userId', count: { $sum: 1 } } }]),
    ]);

    const rMap = new Map(roadmapCounts.map((x) => [String(x._id), x.count]));
    const pMap = new Map(projectCounts.map((x) => [String(x._id), x.count]));
    const aMap = new Map(attemptCounts.map((x) => [String(x._id), x.count]));

    res.json({
      users: users.map((u) => ({
        ...u.toSafeJSON(),
        roadmapsCount: rMap.get(String(u._id)) || 0,
        completedProjectsCount: pMap.get(String(u._id)) || 0,
        assessmentsCount: aMap.get(String(u._id)) || 0,
      })),
    });
  })
);

router.patch(
  '/users/:id/role',
  validateBody(updateRoleSchema),
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role: req.validatedBody.role },
      { new: true }
    );
    if (!user) throw new AppError('User not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ user: user.toSafeJSON() });
  })
);

// 3. Project Definitions CRUD
router.get(
  '/projects',
  asyncHandler(async (_req, res) => {
    const [templates, liveProjects] = await Promise.all([
      ProjectTemplate.find().sort({ createdAt: -1 }).limit(100),
      Project.find().sort({ createdAt: -1 }).limit(25).populate('userId', 'name email'),
    ]);
    res.json({ templates, liveProjects });
  })
);

router.post(
  '/projects',
  validateBody(projectTemplateSchema),
  asyncHandler(async (req, res) => {
    const created = await ProjectTemplate.create({
      ...req.validatedBody,
      createdBy: req.userId,
    });
    scheduleSnapshotSave();
    res.status(201).json({ template: created });
  })
);

router.patch(
  '/projects/:id',
  validateBody(projectTemplateSchema.partial()),
  asyncHandler(async (req, res) => {
    const updated = await ProjectTemplate.findByIdAndUpdate(req.params.id, req.validatedBody, { new: true });
    if (!updated) throw new AppError('Project definition not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ template: updated });
  })
);

router.delete(
  '/projects/:id',
  asyncHandler(async (req, res) => {
    const deleted = await ProjectTemplate.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Project definition not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ deleted: true, id: req.params.id });
  })
);

// 4. Curated Learning Resources CRUD
router.get(
  '/resources',
  asyncHandler(async (_req, res) => {
    const [curated, recentProjectResources] = await Promise.all([
      CuratedResource.find().sort({ isFeatured: -1, createdAt: -1 }).limit(100),
      LearningResource.find().sort({ createdAt: -1 }).limit(20),
    ]);
    res.json({ curated, recentProjectResources });
  })
);

router.post(
  '/resources',
  validateBody(curatedResourceSchema),
  asyncHandler(async (req, res) => {
    const created = await CuratedResource.create({
      ...req.validatedBody,
      createdBy: req.userId,
    });
    scheduleSnapshotSave();
    res.status(201).json({ resource: created });
  })
);

router.patch(
  '/resources/:id',
  validateBody(curatedResourceSchema.partial()),
  asyncHandler(async (req, res) => {
    const updated = await CuratedResource.findByIdAndUpdate(req.params.id, req.validatedBody, { new: true });
    if (!updated) throw new AppError('Resource not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ resource: updated });
  })
);

router.delete(
  '/resources/:id',
  asyncHandler(async (req, res) => {
    const deleted = await CuratedResource.findByIdAndDelete(req.params.id);
    if (!deleted) throw new AppError('Resource not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ deleted: true, id: req.params.id });
  })
);

// 5. Review AI-Generated Content (Roadmaps, Assessments, Mentor Threads)
router.get(
  '/ai-reviews',
  asyncHandler(async (_req, res) => {
    const [roadmaps, assessments, conversations] = await Promise.all([
      Roadmap.find().sort({ createdAt: -1 }).limit(20).populate('userId', 'name email'),
      AssessmentAttempt.find().sort({ createdAt: -1 }).limit(20).populate('userId', 'name email'),
      AIConversation.find().sort({ updatedAt: -1 }).limit(15).populate('userId', 'name email').populate('projectId', 'title'),
    ]);

    res.json({
      roadmaps,
      assessments,
      conversations: conversations.map((c) => ({
        _id: c._id,
        userId: c.userId,
        projectTitle: c.projectId?.title || 'Workspace Project',
        messageCount: c.messages?.length || 0,
        lastMessagePreview: c.messages?.[c.messages.length - 1]?.content?.slice(0, 180) || '',
        updatedAt: c.updatedAt,
      })),
    });
  })
);

router.patch(
  '/ai-reviews/:type/:id',
  validateBody(reviewActionSchema),
  asyncHandler(async (req, res) => {
    const { type, id } = req.params;
    const { reviewStatus, reviewerNote } = req.validatedBody;
    let updated = null;

    if (type === 'roadmap') {
      updated = await Roadmap.findByIdAndUpdate(
        id,
        { reviewStatus, ...(reviewerNote !== undefined ? { reviewerNote } : {}) },
        { new: true }
      );
    } else if (type === 'assessment') {
      updated = await AssessmentAttempt.findByIdAndUpdate(
        id,
        { reviewStatus, ...(reviewerNote !== undefined ? { reviewerNote } : {}) },
        { new: true }
      );
    } else if (type === 'project') {
      updated = await Project.findByIdAndUpdate(id, { reviewStatus }, { new: true });
    } else {
      throw new AppError('Unsupported review content type.', 400, 'INVALID_TYPE');
    }

    if (!updated) throw new AppError('Item not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ item: updated });
  })
);

export default router;
