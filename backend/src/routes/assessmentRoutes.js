import express from 'express';
import { z } from 'zod';
import {
  AssessmentAttempt,
  Project,
  ProjectMilestone,
  User,
  UserProgress,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { aiClient } from '../services/aiClient.js';
import { sandboxClient } from '../services/sandboxClient.js';
import {
  awardAchievement,
  ensureUserProgress,
  recordLearningActivity,
  upsertUserSkills,
} from '../services/progressService.js';
import { scheduleSnapshotSave } from '../config/db.js';

const router = express.Router();

const diagnosticGenSchema = z.object({
  learningGoal: z.string().trim().min(2).max(200),
  selfReportedSkills: z.array(z.string()).default([]),
  selfReportedLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
});

const quizQuestionSchema = z.object({
  id: z.string(),
  topic_tag: z.string(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  question: z.string(),
  options: z.array(z.string()).length(4),
  correct_index: z.number().int().min(0).max(3),
  explanation: z.string(),
});

const answerInputSchema = z.object({
  question_id: z.string(),
  selected_index: z.number().int().min(-1).max(3),
});

const diagnosticSubmitSchema = z.object({
  learningGoal: z.string().trim().min(2),
  selfReportedSkills: z.array(z.string()).default([]),
  title: z.string().default('Knowledge Diagnostic Assessment'),
  questions: z.array(quizQuestionSchema).min(1),
  answers: z.array(answerInputSchema),
});

const topicQuizGenSchema = z.object({
  focusTopic: z.string().optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
});

const topicQuizSubmitSchema = z.object({
  title: z.string().default('Project Topic Quiz'),
  topic: z.string().default('Core Concepts'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  questions: z.array(quizQuestionSchema).min(1),
  answers: z.array(answerInputSchema),
});

const challengeGenSchema = z.object({
  language: z.enum(['javascript', 'python', 'cpp', 'java']).default('javascript'),
  focusTopic: z.string().optional(),
});

const challengeVerifySchema = z.object({
  challengeId: z.string().default('challenge'),
  title: z.string().default('Practical Coding Challenge'),
  topic: z.string().default('Implementation'),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  language: z.enum(['javascript', 'python', 'cpp', 'java']),
  code: z.string().min(1).max(60000),
  testCases: z
    .array(
      z.object({
        id: z.string(),
        label: z.string(),
        stdin: z.string().default(''),
        expected_stdout: z.string(),
        hint: z.string().optional(),
      })
    )
    .min(1)
    .max(6),
});

// 1. Generate Knowledge Diagnostic Quiz (Module 2)
router.post(
  '/diagnostic/generate',
  requireAuth,
  validateBody(diagnosticGenSchema),
  asyncHandler(async (req, res) => {
    const { learningGoal, selfReportedSkills, selfReportedLevel } = req.validatedBody;
    const quiz = await aiClient.generateDiagnostic({
      learning_goal: learningGoal,
      self_reported_skills: selfReportedSkills,
      self_reported_level: selfReportedLevel,
    });
    res.json({ diagnostic: quiz });
  })
);

// 2. Submit & Evaluate Knowledge Diagnostic Quiz (Module 2 -> feeds UserProfile & Roadmap)
router.post(
  '/diagnostic/submit',
  requireAuth,
  validateBody(diagnosticSubmitSchema),
  asyncHandler(async (req, res) => {
    const { learningGoal, selfReportedSkills, title, questions, answers } = req.validatedBody;

    const evalResult = await aiClient.evaluateDiagnostic({
      learning_goal: learningGoal,
      self_reported_skills: selfReportedSkills,
      questions,
      answers,
    });

    const xpAwarded = 40 + Math.round(evalResult.score / 2);

    const attempt = await AssessmentAttempt.create({
      userId: req.userId,
      type: 'diagnostic',
      title,
      topic: learningGoal,
      difficulty: evalResult.assessed_level,
      score: evalResult.score,
      correctCount: evalResult.correct_count,
      totalCount: evalResult.total_questions,
      passed: evalResult.score >= 40,
      assessedLevel: evalResult.assessed_level,
      adaptiveSignal: evalResult.score >= 80 ? 'advance' : evalResult.score >= 50 ? 'reinforce' : 'review_fundamentals',
      strongTopics: evalResult.verified_known_topics || [],
      weakTopics: evalResult.knowledge_gaps || [],
      summaryFeedback: evalResult.summary_feedback,
      questionFeedback: (evalResult.question_feedback || []).map((qf) => ({
        questionId: qf.question_id,
        topicTag: qf.topic_tag,
        question: qf.question,
        selectedIndex: qf.selected_index,
        correctIndex: qf.correct_index,
        isCorrect: qf.is_correct,
        explanation: qf.explanation,
      })),
      xpAwarded,
    });

    // Update learner level, verified skills & struggle topics
    await User.findByIdAndUpdate(req.userId, {
      currentLevel: evalResult.assessed_level,
      diagnosticCompleted: true,
    });

    if (evalResult.verified_known_topics?.length) {
      await upsertUserSkills(req.userId, evalResult.verified_known_topics, evalResult.assessed_level, 'self_reported');
    }

    if (evalResult.knowledge_gaps?.length) {
      const progress = await ensureUserProgress(req.userId);
      progress.struggleTopics = [...new Set([...(progress.struggleTopics || []), ...evalResult.knowledge_gaps])].slice(-12);
      await progress.save();
    }

    await recordLearningActivity(req.userId, {
      type: 'diagnostic_completed',
      description: `Completed Knowledge Assessment for "${learningGoal}" (${evalResult.score}% — calibrated to ${evalResult.assessed_level}).`,
      minutesDelta: 8,
      xpDelta: xpAwarded,
    });
    await awardAchievement(req.userId, 'diagnostic_pioneer');
    scheduleSnapshotSave();

    res.status(201).json({
      evaluation: evalResult,
      attempt,
    });
  })
);

// 3. Generate Project Topic-Wise Quiz (Module 9)
router.post(
  '/projects/:projectId/quiz/generate',
  requireAuth,
  validateBody(topicQuizGenSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const milestones = await ProjectMilestone.find({ projectId: project._id, userId: req.userId }).sort({ orderIndex: 1 });
    const difficulty =
      req.validatedBody.difficulty ||
      (project.difficulty === 'expert' ? 'advanced' : project.difficulty) ||
      'beginner';

    const quiz = await aiClient.generateTopicQuiz({
      project_title: project.title,
      project_description: project.description,
      technologies: project.technologies || [],
      milestone_titles: milestones.map((m) => m.title),
      focus_topic: req.validatedBody.focusTopic || project.technologies?.[0] || project.title,
      difficulty,
    });

    res.json({ quiz });
  })
);

// 4. Submit & Evaluate Project Topic Quiz -> Feeds Adaptive Learning Engine!
router.post(
  '/projects/:projectId/quiz/submit',
  requireAuth,
  validateBody(topicQuizSubmitSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const { title, topic, difficulty, questions, answers } = req.validatedBody;
    const evalResult = await aiClient.evaluateTopicQuiz({
      project_title: project.title,
      topic,
      questions,
      answers,
    });

    const xpAwarded = evalResult.passed ? 50 + Math.round(evalResult.score / 2) : 20;

    const attempt = await AssessmentAttempt.create({
      userId: req.userId,
      roadmapId: project.roadmapId,
      projectId: project._id,
      type: 'quiz',
      title,
      topic,
      difficulty,
      score: evalResult.score,
      correctCount: evalResult.correct_count,
      totalCount: evalResult.total_questions,
      passed: evalResult.passed,
      adaptiveSignal: evalResult.adaptive_signal,
      strongTopics: evalResult.strong_topics || [],
      weakTopics: evalResult.weak_topics || [],
      summaryFeedback: evalResult.summary_feedback,
      questionFeedback: (evalResult.question_feedback || []).map((qf) => ({
        questionId: qf.question_id,
        topicTag: qf.topic_tag,
        question: qf.question,
        selectedIndex: qf.selected_index,
        correctIndex: qf.correct_index,
        isCorrect: qf.is_correct,
        explanation: qf.explanation,
      })),
      xpAwarded,
    });

    // Feed weak/strong topics directly into Adaptive Engine state
    const progress = await ensureUserProgress(req.userId);
    const updatedStruggles = new Set(progress.struggleTopics || []);
    for (const st of evalResult.strong_topics || []) updatedStruggles.delete(st);
    for (const wt of evalResult.weak_topics || []) updatedStruggles.add(wt);
    progress.struggleTopics = [...updatedStruggles].slice(-12);
    await progress.save();

    if (evalResult.strong_topics?.length) {
      await upsertUserSkills(req.userId, evalResult.strong_topics, difficulty, 'project_acquired');
    }

    await recordLearningActivity(req.userId, {
      type: 'quiz_completed',
      description: `Scored ${evalResult.score}% on "${title}" (${evalResult.passed ? 'Passed' : 'Review Recommended'}).`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      minutesDelta: 10,
      xpDelta: xpAwarded,
    });

    if (evalResult.score >= 80) {
      await awardAchievement(req.userId, 'quiz_ace');
    }

    scheduleSnapshotSave();
    res.status(201).json({ evaluation: evalResult, attempt });
  })
);

// 5. Generate Practical Coding Challenge (Module 9)
router.post(
  '/projects/:projectId/challenge/generate',
  requireAuth,
  validateBody(challengeGenSchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const difficulty = project.difficulty === 'expert' ? 'advanced' : project.difficulty || 'beginner';
    const challenge = await aiClient.generateCodingChallenge({
      project_title: project.title,
      project_description: project.description,
      technologies: project.technologies || [],
      language: req.validatedBody.language,
      difficulty,
      focus_topic: req.validatedBody.focusTopic || project.technologies?.[0] || 'Core Logic',
    });

    res.json({ challenge });
  })
);

// 6. Verify Practical Coding Challenge via Isolated Sandbox Runner (port 8002!)
router.post(
  '/projects/:projectId/challenge/verify',
  requireAuth,
  validateBody(challengeVerifySchema),
  asyncHandler(async (req, res) => {
    const project = await Project.findOne({ _id: req.params.projectId, userId: req.userId });
    if (!project) throw new AppError('Project not found.', 404, 'NOT_FOUND');

    const { title, topic, difficulty, language, code, testCases } = req.validatedBody;
    const results = [];
    let passedCount = 0;

    for (const tc of testCases) {
      const execRes = await sandboxClient.execute({
        language,
        code,
        stdin: tc.stdin || '',
        timeout_seconds: 5,
      });

      const actual = (execRes.stdout || '').trim();
      const expected = (tc.expected_stdout || '').trim();
      const passed = execRes.status === 'success' && actual === expected;
      if (passed) passedCount += 1;

      results.push({
        id: tc.id,
        label: tc.label,
        passed,
        expectedStdout: expected,
        actualStdout: actual,
        stderr: execRes.stderr || execRes.compile_output || '',
        executionTimeMs: execRes.execution_time_ms || 0,
      });
    }

    const total = testCases.length;
    const score = Math.round((passedCount / total) * 100);
    const allPassed = passedCount === total;
    const xpAwarded = allPassed ? 90 : Math.max(15, passedCount * 20);

    const summaryFeedback = allPassed
      ? `All ${total}/${total} sandbox test cases passed! Your ${language} implementation handles standard and edge-case inputs cleanly.`
      : `${passedCount}/${total} test cases passed (${score}%). Inspect the expected vs. actual output below and refine your logic.`;

    const attempt = await AssessmentAttempt.create({
      userId: req.userId,
      roadmapId: project.roadmapId,
      projectId: project._id,
      type: 'challenge',
      title,
      topic,
      language,
      difficulty,
      score,
      correctCount: passedCount,
      totalCount: total,
      passed: allPassed,
      adaptiveSignal: allPassed ? 'advance' : 'reinforce',
      strongTopics: allPassed ? [topic, language] : [],
      weakTopics: allPassed ? [] : [topic],
      summaryFeedback,
      testCaseResults: results,
      submittedCode: code,
      xpAwarded,
    });

    const progress = await ensureUserProgress(req.userId);
    if (!allPassed) {
      progress.struggleTopics = [...new Set([...(progress.struggleTopics || []), topic])].slice(-12);
    } else {
      progress.struggleTopics = (progress.struggleTopics || []).filter((t) => t !== topic);
      await upsertUserSkills(req.userId, [topic], difficulty, 'project_acquired');
      await awardAchievement(req.userId, 'challenge_conqueror');
    }
    await progress.save();

    await recordLearningActivity(req.userId, {
      type: 'challenge_completed',
      description: `Ran practical ${language} challenge "${title}" — ${passedCount}/${total} test cases passed (${score}%).`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      minutesDelta: 15,
      xpDelta: xpAwarded,
    });

    scheduleSnapshotSave();
    res.status(201).json({
      score,
      passed: allPassed,
      passedCount,
      totalCount: total,
      summaryFeedback,
      results,
      attempt,
    });
  })
);

// 7. Assessment History (User-wide & Project-scoped)
router.get(
  '/history',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attempts = await AssessmentAttempt.find({ userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('projectId', 'title difficulty');

    const totalAttempts = attempts.length;
    const avgScore =
      totalAttempts > 0
        ? Math.round(attempts.reduce((sum, a) => sum + (a.score || 0), 0) / totalAttempts)
        : 0;
    const passRate =
      totalAttempts > 0
        ? Math.round((attempts.filter((a) => a.passed).length / totalAttempts) * 100)
        : 0;

    const weakTopicCounts = {};
    for (const a of attempts.slice(0, 15)) {
      for (const wt of a.weakTopics || []) {
        weakTopicCounts[wt] = (weakTopicCounts[wt] || 0) + 1;
      }
    }
    const revisionTopics = Object.entries(weakTopicCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([topic, misses]) => ({ topic, misses }));

    res.json({
      stats: {
        totalAttempts,
        avgScore,
        passRate,
        diagnosticsCount: attempts.filter((a) => a.type === 'diagnostic').length,
        quizzesCount: attempts.filter((a) => a.type === 'quiz').length,
        challengesCount: attempts.filter((a) => a.type === 'challenge').length,
      },
      revisionTopics,
      attempts,
    });
  })
);

router.get(
  '/projects/:projectId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const attempts = await AssessmentAttempt.find({
      userId: req.userId,
      projectId: req.params.projectId,
    })
      .sort({ createdAt: -1 })
      .limit(20);
    res.json({ attempts });
  })
);

export default router;
