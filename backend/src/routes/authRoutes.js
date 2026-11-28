import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  AssessmentAttempt,
  CuratedResource,
  Project,
  ProjectMilestone,
  ProjectTemplate,
  User,
} from '../models/index.js';
import { requireAuth, signToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { scheduleSnapshotSave } from '../config/db.js';
import {
  awardAchievement,
  ensureUserProgress,
  recalculateProjectAndRoadmapProgress,
  recordLearningActivity,
} from '../services/progressService.js';
import { createPersistedRoadmapForUser } from '../services/roadmapBuilderService.js';

const router = express.Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Please enter a valid email address'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

const AVATAR_COLORS = ['#7A1C2E', '#5E1423', '#94253B', '#1C1618', '#3B2327'];

async function ensurePlatformSeeds(adminUserId) {
  // 1. Seed cohort leaderboard peers so Community Leaderboard is immediately engaging
  const peerCount = await User.countDocuments({ isCohortPeer: true });
  if (peerCount === 0) {
    const peerHash = await bcrypt.hash('MentoraPeer#2026', 8);
    await User.insertMany([
      {
        name: 'Meera Krishnan',
        email: 'meera.cohort@mentora.dev',
        passwordHash: peerHash,
        primaryGoal: 'Full Stack Web Development',
        currentLevel: 'advanced',
        xpPoints: 1420,
        streakDays: 11,
        longestStreak: 14,
        totalStudyMinutes: 640,
        avatarColor: '#7A1C2E',
        onboardingCompleted: true,
        isCohortPeer: true,
      },
      {
        name: 'Rohan Deshmukh',
        email: 'rohan.cohort@mentora.dev',
        passwordHash: peerHash,
        primaryGoal: 'Applied AI & Python Engineering',
        currentLevel: 'intermediate',
        xpPoints: 980,
        streakDays: 7,
        longestStreak: 9,
        totalStudyMinutes: 430,
        avatarColor: '#5E1423',
        onboardingCompleted: true,
        isCohortPeer: true,
      },
      {
        name: 'Ananya Verma',
        email: 'ananya.cohort@mentora.dev',
        passwordHash: peerHash,
        primaryGoal: 'Backend & Distributed APIs',
        currentLevel: 'intermediate',
        xpPoints: 760,
        streakDays: 5,
        longestStreak: 8,
        totalStudyMinutes: 310,
        avatarColor: '#94253B',
        onboardingCompleted: true,
        isCohortPeer: true,
      },
      {
        name: 'Kabir Malhotra',
        email: 'kabir.cohort@mentora.dev',
        passwordHash: peerHash,
        primaryGoal: 'Cloud & DevOps Engineering',
        currentLevel: 'beginner',
        xpPoints: 410,
        streakDays: 2,
        longestStreak: 4,
        totalStudyMinutes: 175,
        avatarColor: '#1C1618',
        onboardingCompleted: true,
        isCohortPeer: true,
      },
    ]);
  }

  // 2. Seed starter Admin Project Templates (Module 12)
  const tplCount = await ProjectTemplate.countDocuments();
  if (tplCount === 0) {
    await ProjectTemplate.insertMany([
      {
        title: 'Real-Time Collaborative Kanban Board',
        domain: 'Full Stack Web Development',
        difficulty: 'intermediate',
        estimatedHours: 18,
        description: 'Build a drag-and-drop Kanban board with persistent MongoDB boards, JWT auth, and optimistic UI updates.',
        whyBuildThis: 'Teaches full-stack CRUD state sync, role-based access, and responsive component architecture.',
        technologies: ['React', 'Node.js', 'Express', 'MongoDB', 'Tailwind CSS'],
        skillsRequired: ['REST APIs', 'State Management', 'Database Modeling'],
        prerequisites: ['JavaScript ES6', 'Basic React Hooks'],
        learningOutcomes: ['Design normalized schemas', 'Handle optimistic updates', 'Ship authenticated REST APIs'],
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
      {
        title: 'Document Q&A Engine with Semantic Search (RAG)',
        domain: 'Applied AI & Machine Learning',
        difficulty: 'advanced',
        estimatedHours: 24,
        description: 'Build a FastAPI service that chunks documents, embeds them into a vector index, and answers grounded user questions.',
        whyBuildThis: 'Teaches embeddings, cosine retrieval, prompt grounding, and citation verification hands-on.',
        technologies: ['Python', 'FastAPI', 'LangGraph', 'Embeddings', 'React'],
        skillsRequired: ['Vector Search', 'API Design', 'Prompt Engineering'],
        prerequisites: ['Python Fundamentals', 'HTTP APIs'],
        learningOutcomes: ['Implement semantic chunk retrieval', 'Evaluate answer groundedness', 'Serve AI endpoints cleanly'],
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
      {
        title: 'High-Throughput URL Shortener & Analytics Engine',
        domain: 'Backend & Distributed Systems',
        difficulty: 'intermediate',
        estimatedHours: 14,
        description: 'Design a base62 short-link service with click telemetry, rate limiting, and indexed redirect lookups.',
        whyBuildThis: 'Teaches hashing/encoding, database indexing, rate limiting, and low-latency API benchmarking.',
        technologies: ['Node.js', 'Express', 'PostgreSQL', 'Redis', 'Docker'],
        skillsRequired: ['Database Indexing', 'Rate Limiting', 'Caching'],
        prerequisites: ['Backend Routing', 'SQL Basics'],
        learningOutcomes: ['Avoid hash collisions', 'Cache hot keys', 'Track real-time analytics safely'],
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
    ]);
  }

  // 3. Seed starter Admin Curated Resources (Module 12 + Module 6)
  const resCount = await CuratedResource.countDocuments();
  if (resCount === 0) {
    await CuratedResource.insertMany([
      {
        title: 'YouTube: React Hooks & Modern Architecture (freeCodeCamp)',
        url: 'https://www.youtube.com/watch?v=bMknfKXIFA8',
        resourceType: 'video',
        provider: 'YouTube · freeCodeCamp',
        topicTags: ['React', 'JavaScript', 'Frontend', 'Hooks'],
        difficulty: 'beginner',
        description: 'Complete hands-on project walkthrough teaching React components, state, and effects.',
        stepNumber: 1,
        stepTitle: 'Core UI Foundations',
        isFeatured: true,
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
      {
        title: 'MDN Web Docs — Complete JavaScript & Fetch API Guide',
        url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',
        resourceType: 'documentation',
        provider: 'MDN Web Docs',
        topicTags: ['JavaScript', 'REST APIs', 'Frontend', 'HTML', 'CSS'],
        difficulty: 'beginner',
        description: 'Authoritative reference for modern async fetch requests, error checking, and JSON payloads.',
        stepNumber: 2,
        stepTitle: 'State & API Integration',
        isFeatured: true,
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
      {
        title: 'YouTube: Node.js, Express & MongoDB REST API Bootcamp',
        url: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
        resourceType: 'video',
        provider: 'YouTube · freeCodeCamp',
        topicTags: ['Node.js', 'Express', 'MongoDB', 'Backend'],
        difficulty: 'intermediate',
        description: 'Step-by-step backend engineering tutorial covering routes, middleware, auth, and persistence.',
        stepNumber: 3,
        stepTitle: 'Backend & Persistence',
        isFeatured: true,
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
      {
        title: 'FastAPI Official User Guide & Interactive Tutorials',
        url: 'https://fastapi.tiangolo.com/tutorial/',
        resourceType: 'official_guide',
        provider: 'FastAPI Docs',
        topicTags: ['Python', 'FastAPI', 'REST APIs', 'AI'],
        difficulty: 'intermediate',
        description: 'Official tutorial series covering Pydantic schemas, dependency injection, and async APIs.',
        stepNumber: 1,
        stepTitle: 'Typed API Fundamentals',
        isFeatured: false,
        reviewStatus: 'approved',
        createdBy: adminUserId,
      },
    ]);
  }
}

router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password } = req.validatedBody;
    const normalizedEmail = email.toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

    const user = await User.create({
      name,
      email: normalizedEmail,
      passwordHash,
      avatarColor,
      onboardingCompleted: false,
    });

    await ensureUserProgress(user._id);
    await ensurePlatformSeeds(user._id);
    scheduleSnapshotSave();

    const token = signToken(user._id);
    res.status(201).json({
      token,
      user: user.toSafeJSON(),
    });
  })
);

router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.validatedBody;
    const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

    if (!user) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
    }

    const token = signToken(user._id);
    res.json({
      token,
      user: user.toSafeJSON(),
    });
  })
);

// Real persisted Mentora Demo Explorer + Admin account
router.post(
  '/demo',
  asyncHandler(async (_req, res) => {
    const demoEmail = 'explorer@buildtolearn.dev';
    let user = await User.findOne({ email: demoEmail });

    if (!user) {
      const passwordHash = await bcrypt.hash('DemoBuilder123!', 10);
      user = await User.create({
        name: 'Aarav Patel',
        email: demoEmail,
        passwordHash,
        role: 'admin',
        bio: 'Learning Full Stack Web Development on Mentora by shipping progressive hands-on projects.',
        currentLevel: 'beginner',
        primaryGoal: 'Full Stack Web Development',
        avatarColor: '#7A1C2E',
        onboardingCompleted: true,
        diagnosticCompleted: true,
        streakDays: 4,
        longestStreak: 4,
        totalStudyMinutes: 195,
        lastActiveDate: new Date().toISOString().slice(0, 10),
        isDemoAccount: true,
        learningPreferences: {
          availableHoursPerDay: 2,
          learningStyle: 'hands_on',
          preferredPace: 'steady',
          theme: 'light',
          hintFirstMentor: true,
        },
      });

      await ensurePlatformSeeds(user._id);

      const { roadmap, projects } = await createPersistedRoadmapForUser(user._id, {
        learningGoal: 'Full Stack Web Development',
        existingKnowledge: ['HTML', 'CSS', 'JavaScript'],
        currentLevel: 'beginner',
        availableHoursPerDay: 2,
        learningObjective: 'Build production-grade full-stack web apps from scratch and master practical engineering',
        learningStyle: 'hands_on',
      });

      if (projects.length >= 2) {
        const p1 = projects[0];
        const p1Milestones = await ProjectMilestone.find({ projectId: p1._id, userId: user._id }).sort({ orderIndex: 1 });
        for (const m of p1Milestones) {
          m.status = 'completed';
          m.completedAt = new Date(Date.now() - 86400000);
          m.tasks = m.tasks.map((t) => ({ ...t.toObject(), completed: true }));
          await m.save();
        }
        p1.startedAt = new Date(Date.now() - 2 * 86400000);
        p1.studyMinutes = 95;
        await p1.save();
        await recalculateProjectAndRoadmapProgress(user._id, p1._id);

        const p2 = projects[1];
        p2.status = 'in_progress';
        p2.startedAt = new Date();
        p2.studyMinutes = 65;
        await p2.save();

        const p2Milestones = await ProjectMilestone.find({ projectId: p2._id, userId: user._id }).sort({ orderIndex: 1 });
        if (p2Milestones[0]) {
          p2Milestones[0].status = 'completed';
          p2Milestones[0].completedAt = new Date();
          p2Milestones[0].tasks = p2Milestones[0].tasks.map((t) => ({ ...t.toObject(), completed: true }));
          await p2Milestones[0].save();
        }
        if (p2Milestones[1]) {
          p2Milestones[1].status = 'in_progress';
          if (p2Milestones[1].tasks[0]) {
            p2Milestones[1].tasks[0].completed = true;
          }
          await p2Milestones[1].save();
        }
        await recalculateProjectAndRoadmapProgress(user._id, p2._id);

        // Seed 1 Knowledge Diagnostic + 1 Project Quiz attempt so Module 2 & 9 analytics shine immediately
        await AssessmentAttempt.insertMany([
          {
            userId: user._id,
            roadmapId: roadmap._id,
            type: 'diagnostic',
            title: 'Full Stack Web Development Knowledge Diagnostic',
            topic: 'Full Stack Web Development',
            difficulty: 'beginner',
            score: 60,
            correctCount: 3,
            totalCount: 5,
            passed: true,
            assessedLevel: 'intermediate',
            adaptiveSignal: 'reinforce',
            strongTopics: ['HTML & Semantic DOM', 'JavaScript Async & State'],
            weakTopics: ['REST APIs & Auth', 'Database Indexing & Scale'],
            summaryFeedback: 'Solid frontend fundamentals! Focus upcoming projects on backend REST APIs and database design.',
            xpAwarded: 70,
          },
          {
            userId: user._id,
            roadmapId: roadmap._id,
            projectId: p1._id,
            type: 'quiz',
            title: `${p1.title} — Milestone Understanding Quiz`,
            topic: p1.technologies?.[0] || 'JavaScript',
            difficulty: 'beginner',
            score: 80,
            correctCount: 4,
            totalCount: 5,
            passed: true,
            adaptiveSignal: 'advance',
            strongTopics: ['DOM & State Updates', 'Validation & Edge Cases'],
            weakTopics: ['Performance Optimization'],
            summaryFeedback: 'Strong mastery of foundational UI & state architecture — ready for interactive API builds.',
            xpAwarded: 90,
          },
        ]);

        await awardAchievement(user._id, 'diagnostic_pioneer');
        await awardAchievement(user._id, 'quiz_ace');

        await recordLearningActivity(user._id, {
          type: 'milestone_completed',
          description: `Completed milestone "${p2Milestones[0]?.title || 'Requirements'}" in "${p2.title}"`,
          roadmapId: p2.roadmapId,
          projectId: p2._id,
          milestoneId: p2Milestones[1]?._id || p2Milestones[0]?._id,
          milestoneDelta: 2,
          taskDelta: 5,
          minutesDelta: 75,
          xpDelta: 60,
        });
      }

      user = await User.findById(user._id);
      scheduleSnapshotSave();
    } else {
      // Upgrade existing demo account cleanly so all new Mentora modules (Admin, Leaderboard, Diagnostics) work immediately
      let changed = false;
      if (user.role !== 'admin') {
        user.role = 'admin';
        changed = true;
      }
      if (!user.diagnosticCompleted) {
        user.diagnosticCompleted = true;
        changed = true;
      }
      if ((user.totalStudyMinutes || 0) < 60) {
        user.totalStudyMinutes = 195;
        changed = true;
      }
      if (changed) await user.save();
      await ensurePlatformSeeds(user._id);
      const attemptCount = await AssessmentAttempt.countDocuments({ userId: user._id });
      if (attemptCount === 0) {
        const firstProj = await Project.findOne({ userId: user._id }).sort({ orderIndex: 1 });
        await AssessmentAttempt.create({
          userId: user._id,
          roadmapId: firstProj?.roadmapId || null,
          projectId: firstProj?._id || null,
          type: 'diagnostic',
          title: 'Full Stack Web Development Knowledge Diagnostic',
          topic: 'Full Stack Web Development',
          difficulty: 'beginner',
          score: 60,
          correctCount: 3,
          totalCount: 5,
          passed: true,
          assessedLevel: 'intermediate',
          adaptiveSignal: 'reinforce',
          strongTopics: ['HTML & Semantic DOM', 'JavaScript Async & State'],
          weakTopics: ['REST APIs & Auth', 'Database Indexing & Scale'],
          summaryFeedback: 'Solid frontend fundamentals! Focus upcoming projects on backend REST APIs and database design.',
          xpAwarded: 70,
        });
        await awardAchievement(user._id, 'diagnostic_pioneer');
      }
      scheduleSnapshotSave();
    }

    const token = signToken(user._id);
    res.json({
      token,
      user: user.toSafeJSON(),
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user.toSafeJSON() });
  })
);

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ message: 'Logged out successfully.' });
});

router.put(
  '/password',
  requireAuth,
  validateBody(passwordSchema),
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.userId).select('+passwordHash');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new AppError('Current password is incorrect.', 400, 'WRONG_PASSWORD');
    }
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();
    scheduleSnapshotSave();
    res.json({ message: 'Password updated successfully.' });
  })
);

export default router;
