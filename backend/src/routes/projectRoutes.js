import express from 'express';
import { z } from 'zod';
import {
  AssessmentAttempt,
  LearningResource,
  Project,
  ProjectMilestone,
  Roadmap,
  User,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { aiClient } from '../services/aiClient.js';
import {
  awardAchievement,
  recalculateProjectAndRoadmapProgress,
  recordLearningActivity,
  upsertUserSkills,
} from '../services/progressService.js';
import { buildFallbackConceptsForProject } from '../services/roadmapBuilderService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

const updateMilestoneSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed']).optional(),
  userNotes: z.string().max(5000).optional(),
});

const toggleTaskSchema = z.object({
  completed: z.boolean(),
});

const toggleBookmarkSchema = z.object({
  bookmarked: z.boolean(),
});

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const [roadmap, milestones, resources, dependencies, siblings, recentAssessments] = await Promise.all([
      Roadmap.findOne({ _id: project.roadmapId, userId: req.userId }),
      ProjectMilestone.find({ projectId: project._id, userId: req.userId }).sort({ orderIndex: 1 }),
      LearningResource.find({ projectId: project._id, userId: req.userId }).sort({ stepNumber: 1, relevanceScore: -1 }),
      Project.find({ _id: { $in: project.dependsOnProjectIds || [] }, userId: req.userId }, 'title status orderIndex'),
      Project.find({ roadmapId: project.roadmapId, userId: req.userId }, 'title status orderIndex levelNumber').sort({
        orderIndex: 1,
      }),
      AssessmentAttempt.find({ projectId: project._id, userId: req.userId }).sort({ createdAt: -1 }).limit(10),
    ]);

    // Auto-hydrate interactive concept lessons for existing/legacy projects so Module 5 always shines
    if (!project.concepts || project.concepts.length === 0) {
      project.concepts = buildFallbackConceptsForProject(project, milestones);
      await project.save();
    }

    // Ensure every resource has a clean stepNumber & stepTitle
    const enrichedResources = resources.map((r, idx) => {
      const obj = r.toObject();
      if (!obj.stepNumber || !obj.stepTitle) {
        const stepNum = (idx % Math.max(1, milestones.length)) + 1;
        obj.stepNumber = obj.stepNumber || stepNum;
        obj.stepTitle = obj.stepTitle || milestones[stepNum - 1]?.title || `Step ${stepNum}`;
      }
      return obj;
    });

    const idx = siblings.findIndex((s) => String(s._id) === String(project._id));
    const nextProject = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
    const prevProject = idx > 0 ? siblings[idx - 1] : null;

    res.json({
      project,
      roadmap,
      milestones,
      resources: enrichedResources,
      dependencies,
      nextProject,
      prevProject,
      recentAssessments,
    });
  })
);

router.post(
  '/:id/start',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    // Allow users to start locked projects if they explicitly choose to jump ahead
    if (project.status === 'locked' || project.status === 'available') {
      project.status = 'in_progress';
      if (!project.startedAt) project.startedAt = new Date();
      await project.save();

      const firstMilestone = await ProjectMilestone.findOne({
        projectId: project._id,
        userId: req.userId,
      }).sort({ orderIndex: 1 });

      if (firstMilestone && firstMilestone.status === 'not_started') {
        firstMilestone.status = 'in_progress';
        await firstMilestone.save();
      }

      await recordLearningActivity(req.userId, {
        type: 'project_started',
        description: `Started building "${project.title}"`,
        roadmapId: project.roadmapId,
        projectId: project._id,
        milestoneId: firstMilestone?._id || null,
        minutesDelta: 10,
        xpDelta: 20,
      });
    }

    scheduleSnapshotSave();
    res.json({ project });
  })
);

router.patch(
  '/:id/milestones/:milestoneId',
  requireAuth,
  validateBody(updateMilestoneSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const milestone = await ProjectMilestone.findOne({
      _id: req.params.milestoneId,
      projectId: project._id,
      userId: req.userId,
    });
    if (!milestone) throw new AppError('Milestone not found.', 404, 'NOT_FOUND');

    const prevStatus = milestone.status;
    const { status, userNotes } = req.validatedBody;

    if (userNotes !== undefined) {
      milestone.userNotes = userNotes;
    }

    if (status !== undefined) {
      milestone.status = status;
      if (status === 'completed') {
        milestone.completedAt = new Date();
        milestone.tasks = milestone.tasks.map((t) => ({
          id: t.id,
          text: t.text,
          completed: true,
        }));
      } else if (status === 'not_started') {
        milestone.completedAt = null;
        milestone.tasks = milestone.tasks.map((t) => ({
          id: t.id,
          text: t.text,
          completed: false,
        }));
      } else {
        milestone.completedAt = null;
      }
    }

    if (!project.startedAt && (status === 'in_progress' || status === 'completed')) {
      project.startedAt = new Date();
      if (project.status === 'locked' || project.status === 'available') {
        project.status = 'in_progress';
      }
      await project.save();
    }

    await milestone.save();

    if (prevStatus !== 'completed' && milestone.status === 'completed') {
      // Automatically mark next milestone as in_progress if not started
      const nextMilestone = await ProjectMilestone.findOne({
        projectId: project._id,
        userId: req.userId,
        orderIndex: milestone.orderIndex + 1,
      });
      if (nextMilestone && nextMilestone.status === 'not_started') {
        nextMilestone.status = 'in_progress';
        await nextMilestone.save();
      }

      await recordLearningActivity(req.userId, {
        type: 'milestone_completed',
        description: `Completed milestone "${milestone.title}" in "${project.title}"`,
        roadmapId: project.roadmapId,
        projectId: project._id,
        milestoneId: nextMilestone?._id || milestone._id,
        milestoneDelta: 1,
        minutesDelta: 35,
        xpDelta: 40,
      });
    }

    const updated = await recalculateProjectAndRoadmapProgress(req.userId, project._id);
    const allMilestones = await ProjectMilestone.find({
      projectId: project._id,
      userId: req.userId,
    }).sort({ orderIndex: 1 });

    res.json({
      milestone,
      milestones: allMilestones,
      project: updated.project,
      roadmap: updated.roadmap,
      newlyAwarded: updated.newlyAwarded,
    });
  })
);

router.patch(
  '/:id/milestones/:milestoneId/tasks/:taskId',
  requireAuth,
  validateBody(toggleTaskSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const milestone = await ProjectMilestone.findOne({
      _id: req.params.milestoneId,
      projectId: project._id,
      userId: req.userId,
    });
    if (!milestone) throw new AppError('Milestone not found.', 404, 'NOT_FOUND');

    const task = milestone.tasks.find((t) => t.id === req.params.taskId);
    if (!task) throw new AppError('Task not found.', 404, 'NOT_FOUND');

    const prevCompleted = task.completed;
    task.completed = req.validatedBody.completed;

    const allDone = milestone.tasks.length > 0 && milestone.tasks.every((t) => t.completed);
    const anyDone = milestone.tasks.some((t) => t.completed);
    const prevMilestoneStatus = milestone.status;

    if (allDone) {
      milestone.status = 'completed';
      milestone.completedAt = new Date();
    } else if (anyDone) {
      milestone.status = 'in_progress';
      milestone.completedAt = null;
    } else {
      milestone.status = 'not_started';
      milestone.completedAt = null;
    }

    if (!project.startedAt && anyDone) {
      project.startedAt = new Date();
      if (project.status === 'available' || project.status === 'locked') {
        project.status = 'in_progress';
      }
      await project.save();
    }

    await milestone.save();

    if (!prevCompleted && task.completed) {
      await recordLearningActivity(req.userId, {
        type: allDone && prevMilestoneStatus !== 'completed' ? 'milestone_completed' : 'task_completed',
        description:
          allDone && prevMilestoneStatus !== 'completed'
            ? `Finished all tasks in "${milestone.title}" (${project.title})`
            : `Checked off "${task.text.slice(0, 64)}" in "${project.title}"`,
        roadmapId: project.roadmapId,
        projectId: project._id,
        milestoneId: milestone._id,
        milestoneDelta: allDone && prevMilestoneStatus !== 'completed' ? 1 : 0,
        taskDelta: 1,
        minutesDelta: 15,
        xpDelta: allDone ? 35 : 10,
      });
    }

    const updated = await recalculateProjectAndRoadmapProgress(req.userId, project._id);
    const allMilestones = await ProjectMilestone.find({
      projectId: project._id,
      userId: req.userId,
    }).sort({ orderIndex: 1 });

    res.json({
      milestone,
      milestones: allMilestones,
      project: updated.project,
      roadmap: updated.roadmap,
      newlyAwarded: updated.newlyAwarded,
    });
  })
);

router.patch(
  '/:id/resources/:resourceId',
  requireAuth,
  validateBody(toggleBookmarkSchema),
  asyncHandler(async (req, res) => {
    const resource = await LearningResource.findOneAndUpdate(
      { _id: req.params.resourceId, projectId: req.params.id, userId: req.userId },
      { $set: { bookmarked: req.validatedBody.bookmarked } },
      { new: true }
    );
    if (!resource) throw new AppError('Resource not found.', 404, 'NOT_FOUND');
    scheduleSnapshotSave();
    res.json({ resource });
  })
);

router.post(
  '/:id/resources/search',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const query = String(req.body?.query || `${project.title} ${project.technologies.join(' ')}`).trim();
    const aiRes = await aiClient.searchResources({
      query,
      technologies: project.technologies,
      difficulty: project.difficulty === 'expert' ? 'advanced' : project.difficulty,
      top_k: 6,
    });

    res.json({ query, resources: aiRes.resources || [] });
  })
);

// Module 5: "Already know this topic?" skip / learn / review toggle
const conceptToggleSchema = z.object({
  topicTag: z.string().trim().min(1).max(120),
  action: z.enum(['skip', 'learn', 'review']),
});

router.post(
  '/:id/concepts/toggle',
  requireAuth,
  validateBody(conceptToggleSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const { topicTag, action } = req.validatedBody;
    const skipped = new Set(project.skippedConcepts || []);
    const completed = new Set(project.completedConcepts || []);

    if (action === 'skip') {
      skipped.add(topicTag);
      completed.delete(topicTag);
      await User.findByIdAndUpdate(req.userId, { $addToSet: { skippedTopics: topicTag } });
      await upsertUserSkills(req.userId, [topicTag], req.user.currentLevel || 'intermediate', 'self_reported');
      await recordLearningActivity(req.userId, {
        type: 'concept_skipped',
        description: `Marked "${topicTag}" as already known in "${project.title}" (skipped redundant basics).`,
        roadmapId: project.roadmapId,
        projectId: project._id,
        minutesDelta: 2,
        xpDelta: 15,
      });
      await awardAchievement(req.userId, 'concept_master');
    } else if (action === 'learn') {
      completed.add(topicTag);
      skipped.delete(topicTag);
      await upsertUserSkills(req.userId, [topicTag], project.difficulty === 'expert' ? 'advanced' : project.difficulty, 'project_acquired');
      await recordLearningActivity(req.userId, {
        type: 'concept_learned',
        description: `Completed interactive concept lesson "${topicTag}" in "${project.title}".`,
        roadmapId: project.roadmapId,
        projectId: project._id,
        minutesDelta: 8,
        xpDelta: 25,
      });
      await awardAchievement(req.userId, 'concept_master');
    } else {
      // 'review': bring skipped or completed topic back into active study view
      skipped.delete(topicTag);
      completed.delete(topicTag);
    }

    project.skippedConcepts = [...skipped];
    project.completedConcepts = [...completed];
    await project.save();
    scheduleSnapshotSave();

    res.json({
      project,
      skippedConcepts: project.skippedConcepts,
      completedConcepts: project.completedConcepts,
    });
  })
);

// Module 8: Learner difficulty feedback feeding into Adaptive Learning Engine
const feedbackSchema = z.object({
  rating: z.enum(['too_easy', 'just_right', 'too_hard']),
  note: z.string().trim().max(600).default(''),
});

router.post(
  '/:id/feedback',
  requireAuth,
  validateBody(feedbackSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    project.learnerFeedback = {
      rating: req.validatedBody.rating,
      note: req.validatedBody.note,
      updatedAt: new Date(),
    };
    await project.save();
    scheduleSnapshotSave();

    res.json({
      project,
      message: 'Feedback saved! Mentora Adaptive Learning Engine will factor this into your next recommendations.',
    });
  })
);

// Module 10: Real study session time logging
const studyTimeSchema = z.object({
  minutes: z.number().min(1).max(180),
});

router.post(
  '/:id/study-time',
  requireAuth,
  validateBody(studyTimeSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.id, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const mins = Math.round(req.validatedBody.minutes);
    project.studyMinutes = (project.studyMinutes || 0) + mins;
    await project.save();

    await recordLearningActivity(req.userId, {
      type: 'study_session',
      description: `Logged ${mins} min focused build session on "${project.title}".`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      minutesDelta: mins,
      xpDelta: Math.min(40, mins * 2),
    });

    scheduleSnapshotSave();
    res.json({ studyMinutes: project.studyMinutes });
  })
);

export default router;
