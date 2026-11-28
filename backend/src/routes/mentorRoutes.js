import express from 'express';
import { z } from 'zod';
import {
  AIConversation,
  Project,
  ProjectMilestone,
  UserProgress,
  UserSkill,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { aiClient } from '../services/aiClient.js';
import { awardAchievement, recordLearningActivity } from '../services/progressService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

const mentorChatSchema = z.object({
  projectId: z.string().min(1),
  milestoneId: z.string().optional().nullable(),
  message: z.string().trim().min(1, 'Please enter a question or code snippet').max(4000),
  mode: z.enum(['auto', 'concept', 'debug', 'code_explain', 'hint', 'improve']).default('auto'),
  hintFirst: z.boolean().default(true),
});

router.get(
  '/conversations/:projectId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const conversation = await AIConversation.findOne({
      userId: req.userId,
      projectId: project._id,
    });

    res.json({
      projectId: project._id,
      messages: conversation?.messages || [],
    });
  })
);

router.post(
  '/chat',
  requireAuth,
  validateBody(mentorChatSchema),
  asyncHandler(async (req, res) => {
    const { projectId, milestoneId, message, mode, hintFirst } = req.validatedBody;

    const project = await Project.findOne({ _id: projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const [milestones, userSkills] = await Promise.all([
      ProjectMilestone.find({ projectId: project._id, userId: req.userId }).sort({ orderIndex: 1 }),
      UserSkill.find({ userId: req.userId }, 'name'),
    ]);

    const activeMilestone = milestoneId
      ? milestones.find((m) => String(m._id) === milestoneId)
      : milestones.find((m) => m.status === 'in_progress') || milestones[0];

    const completedMilestones = milestones
      .filter((m) => m.status === 'completed')
      .map((m) => m.title);

    let conversation = await AIConversation.findOne({
      userId: req.userId,
      projectId: project._id,
    });
    if (!conversation) {
      conversation = await AIConversation.create({
        userId: req.userId,
        projectId: project._id,
        activeMilestoneId: activeMilestone?._id || null,
        messages: [],
      });
    }

    const recentHistory = conversation.messages.slice(-8).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const aiReply = await aiClient.mentorChat({
      message,
      mode,
      hint_first: hintFirst,
      project_title: project.title,
      project_description: project.description,
      project_technologies: project.technologies || [],
      project_difficulty: project.difficulty,
      active_milestone_title: activeMilestone?.title || null,
      active_milestone_explanation: activeMilestone?.explanation || null,
      active_milestone_tasks: (activeMilestone?.tasks || []).map((t) => t.text),
      completed_milestones: completedMilestones,
      user_skills: userSkills.map((s) => s.name),
      user_level: req.user.currentLevel,
      history: recentHistory,
    });

    const userMsg = {
      role: 'user',
      content: message,
      timestamp: new Date(),
    };

    const assistantMsg = {
      role: 'assistant',
      content: aiReply.reply,
      detectedIntent: aiReply.detected_intent,
      progressiveHints: aiReply.progressive_hints || [],
      conceptTags: aiReply.concept_tags || [],
      suggestedFollowUps: aiReply.suggested_follow_ups || [],
      recommendedResources: (aiReply.recommended_resources || []).map((r) => ({
        title: r.title,
        url: r.url,
        provider: r.provider,
        resourceType: r.resource_type,
      })),
      aiMode: aiReply.meta?.ai_mode || 'dev_fallback',
      timestamp: new Date(),
    };

    conversation.activeMilestoneId = activeMilestone?._id || null;
    conversation.messages.push(userMsg, assistantMsg);
    if (conversation.messages.length > 80) {
      conversation.messages = conversation.messages.slice(-80);
    }
    await conversation.save();

    // If learner asked a debug question, record topic as a potential reinforcement signal for adaptive recommendations
    if (aiReply.detected_intent === 'debug' && aiReply.concept_tags?.length) {
      await UserProgress.findOneAndUpdate(
        { userId: req.userId },
        { $addToSet: { struggleTopics: { $each: aiReply.concept_tags.slice(0, 2) } } }
      );
    }

    await recordLearningActivity(req.userId, {
      type: 'mentor_session',
      description: `Consulted AI Mentor on "${activeMilestone?.title || project.title}"`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      milestoneId: activeMilestone?._id || null,
      mentorDelta: 1,
      minutesDelta: 10,
      xpDelta: 10,
    });

    await awardAchievement(req.userId, 'mentor_explorer');
    scheduleSnapshotSave();

    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      meta: aiReply.meta,
    });
  })
);

router.delete(
  '/conversations/:projectId',
  requireAuth,
  asyncHandler(async (req, res) => {
    await AIConversation.findOneAndDelete({
      userId: req.userId,
      projectId: req.params.projectId,
    });
    scheduleSnapshotSave();
    res.json({ message: 'Conversation cleared.' });
  })
);

export default router;
