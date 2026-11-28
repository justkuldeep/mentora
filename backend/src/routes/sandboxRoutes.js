import express from 'express';
import { z } from 'zod';
import {
  AIConversation,
  CodeWorkspace,
  Project,
  ProjectMilestone,
  UserSkill,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { sandboxClient } from '../services/sandboxClient.js';
import { aiClient } from '../services/aiClient.js';
import {
  buildStarterTemplatesForProject,
  detectRecommendedLanguage,
} from '../services/starterCodeService.js';
import { awardAchievement, recordLearningActivity } from '../services/progressService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

// Sliding-window per-user rate limiter for code execution (20 runs / 60s)
const executionHistoryByUser = new Map();
const MAX_RUNS_PER_MINUTE = 20;

function checkExecutionRateLimit(userId) {
  const key = String(userId);
  const now = Date.now();
  const windowStart = now - 60_000;
  const timestamps = (executionHistoryByUser.get(key) || []).filter((ts) => ts > windowStart);
  if (timestamps.length >= MAX_RUNS_PER_MINUTE) {
    throw new AppError(
      'Rate limit reached (20 code runs per minute). Please wait a few seconds before running again.',
      429,
      'SANDBOX_RATE_LIMITED'
    );
  }
  timestamps.push(now);
  executionHistoryByUser.set(key, timestamps);
}

const languageEnum = z.enum(['javascript', 'python', 'cpp', 'java']);

const saveCodeSchema = z.object({
  language: languageEnum,
  code: z.string().min(1, 'Code cannot be empty').max(65536, 'Code exceeds 64 KB limit'),
  stdin: z.string().max(16384).default(''),
});

const resetCodeSchema = z.object({
  language: languageEnum,
});

const executeCodeSchema = z.object({
  language: languageEnum,
  code: z.string().min(1, 'Please write some code before running').max(65536),
  stdin: z.string().max(16384).default(''),
});

const aiAssistSchema = z.object({
  language: languageEnum,
  code: z.string().min(1, 'Editor is empty').max(65536),
  action: z.enum(['explain', 'debug', 'improve']).default('explain'),
  errorOutput: z.string().max(8000).optional().default(''),
  stdoutOutput: z.string().max(4000).optional().default(''),
  milestoneId: z.string().optional().nullable(),
  customQuestion: z.string().max(1000).optional().default(''),
});

router.get(
  '/projects/:projectId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const [milestones, savedDocs, sandboxInfo] = await Promise.all([
      ProjectMilestone.find({ projectId: project._id, userId: req.userId }).sort({ orderIndex: 1 }),
      CodeWorkspace.find({ projectId: project._id, userId: req.userId }),
      sandboxClient.getLanguages().catch(() => ({
        provider: 'unavailable',
        network_isolated: true,
        languages: [
          { id: 'javascript', label: 'JavaScript', monaco_language: 'javascript', file_name: 'main.js', version: 'Node.js', available: false },
          { id: 'python', label: 'Python', monaco_language: 'python', file_name: 'main.py', version: 'Python 3', available: false },
          { id: 'cpp', label: 'C++', monaco_language: 'cpp', file_name: 'main.cpp', version: 'g++', available: false },
          { id: 'java', label: 'Java', monaco_language: 'java', file_name: 'Main.java', version: 'Java', available: false },
        ],
      })),
    ]);

    const starterTemplates = buildStarterTemplatesForProject(project, milestones);
    const defaultLanguage = detectRecommendedLanguage(project);

    const savedByLanguage = {};
    for (const doc of savedDocs) {
      savedByLanguage[doc.language] = {
        code: doc.code,
        stdin: doc.stdin || '',
        runCount: doc.runCount || 0,
        lastRun: doc.lastRun || null,
        updatedAt: doc.updatedAt,
      };
    }

    res.json({
      projectId: project._id,
      defaultLanguage,
      starterTemplates,
      savedByLanguage,
      sandbox: sandboxInfo,
    });
  })
);

router.put(
  '/projects/:projectId/save',
  requireAuth,
  validateBody(saveCodeSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const { language, code, stdin } = req.validatedBody;
    const saved = await CodeWorkspace.findOneAndUpdate(
      { userId: req.userId, projectId: project._id, language },
      { $set: { code, stdin } },
      { upsert: true, new: true }
    );
    scheduleSnapshotSave();

    res.json({
      saved: {
        language: saved.language,
        code: saved.code,
        stdin: saved.stdin,
        updatedAt: saved.updatedAt,
      },
    });
  })
);

router.post(
  '/projects/:projectId/reset',
  requireAuth,
  validateBody(resetCodeSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const milestones = await ProjectMilestone.find({
      projectId: project._id,
      userId: req.userId,
    }).sort({ orderIndex: 1 });

    const { language } = req.validatedBody;
    const templates = buildStarterTemplatesForProject(project, milestones);
    const starterCode = templates[language];

    const saved = await CodeWorkspace.findOneAndUpdate(
      { userId: req.userId, projectId: project._id, language },
      { $set: { code: starterCode, stdin: '', lastRun: null } },
      { upsert: true, new: true }
    );
    scheduleSnapshotSave();

    res.json({
      language,
      code: saved.code,
      stdin: '',
      updatedAt: saved.updatedAt,
    });
  })
);

router.post(
  '/projects/:projectId/execute',
  requireAuth,
  validateBody(executeCodeSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    checkExecutionRateLimit(req.userId);

    const { language, code, stdin } = req.validatedBody;

    // Delegate strictly to the isolated Sandbox Microservice — NEVER execute in Express!
    const execResult = await sandboxClient.execute({ language, code, stdin });

    const lastRunRecord = {
      status: execResult.status,
      stdout: execResult.stdout || '',
      stderr: execResult.stderr || '',
      compileOutput: execResult.compile_output || '',
      exitCode: execResult.exit_code ?? 0,
      executionTimeMs: execResult.execution_time_ms ?? 0,
      truncated: Boolean(execResult.truncated),
      sandboxEngine: execResult.sandbox_engine || 'isolated-sandbox',
      networkIsolated: Boolean(execResult.network_isolated),
      ranAt: new Date(),
    };

    const workspace = await CodeWorkspace.findOneAndUpdate(
      { userId: req.userId, projectId: project._id, language },
      {
        $set: { code, stdin, lastRun: lastRunRecord },
        $inc: { runCount: 1 },
      },
      { upsert: true, new: true }
    );

    await recordLearningActivity(req.userId, {
      type: 'sandbox_run',
      description: `Ran ${language.toUpperCase()} code in "${project.title}" sandbox (${execResult.status})`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      minutesDelta: 5,
      xpDelta: execResult.status === 'success' ? 5 : 2,
    });

    scheduleSnapshotSave();

    res.json({
      result: lastRunRecord,
      runCount: workspace.runCount,
      savedAt: workspace.updatedAt,
    });
  })
);

router.post(
  '/projects/:projectId/ai-assist',
  requireAuth,
  validateBody(aiAssistSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const { language, code, action, errorOutput, stdoutOutput, milestoneId, customQuestion } =
      req.validatedBody;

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

    const trimmedCode = code.slice(0, 2600);
    let mentorMode = 'code_explain';
    let promptMessage = '';

    if (action === 'debug') {
      mentorMode = 'debug';
      promptMessage =
        `Help me debug this ${language} code in my sandbox.\n\n` +
        (errorOutput ? `Error / Terminal Output:\n${errorOutput.slice(0, 900)}\n\n` : '') +
        (customQuestion ? `My question: ${customQuestion}\n\n` : '') +
        `\`\`\`${language}\n${trimmedCode}\n\`\`\``;
    } else if (action === 'improve') {
      mentorMode = 'improve';
      promptMessage =
        `Review my ${language} sandbox code and suggest clean improvements without handing me a full rewrite.\n\n` +
        (stdoutOutput ? `Current stdout:\n${stdoutOutput.slice(0, 400)}\n\n` : '') +
        `\`\`\`${language}\n${trimmedCode}\n\`\`\``;
    } else {
      mentorMode = 'code_explain';
      promptMessage =
        `Explain this ${language} code line by line in the context of my current milestone.\n\n` +
        (customQuestion ? `Focus on: ${customQuestion}\n\n` : '') +
        `\`\`\`${language}\n${trimmedCode}\n\`\`\``;
    }

    const aiReply = await aiClient.mentorChat({
      message: promptMessage,
      mode: mentorMode,
      hint_first: action === 'debug',
      project_title: project.title,
      project_description: project.description,
      project_technologies: [...new Set([language, ...(project.technologies || [])])],
      project_difficulty: project.difficulty,
      active_milestone_title: activeMilestone?.title || null,
      active_milestone_explanation: activeMilestone?.explanation || null,
      active_milestone_tasks: (activeMilestone?.tasks || []).map((t) => t.text),
      completed_milestones: completedMilestones,
      user_skills: userSkills.map((s) => s.name),
      user_level: req.user.currentLevel,
      history: [],
    });

    // Also append to the project's persistent AI Mentor conversation so history stays unified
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

    const shortUserLabel =
      action === 'debug'
        ? `[Sandbox · ${language.toUpperCase()}] Debug error in my code`
        : action === 'improve'
        ? `[Sandbox · ${language.toUpperCase()}] Suggest code improvements`
        : `[Sandbox · ${language.toUpperCase()}] Explain my code line by line`;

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

    conversation.messages.push(
      { role: 'user', content: shortUserLabel, timestamp: new Date() },
      assistantMsg
    );
    if (conversation.messages.length > 80) {
      conversation.messages = conversation.messages.slice(-80);
    }
    await conversation.save();

    await awardAchievement(req.userId, 'mentor_explorer');
    scheduleSnapshotSave();

    res.json({
      action,
      assistantMessage: assistantMsg,
      meta: aiReply.meta,
    });
  })
);

export default router;
