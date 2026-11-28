import express from 'express';
import {
  Achievement,
  AssessmentAttempt,
  Project,
  Roadmap,
  User,
} from '../models/index.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { getAchievementCatalog } from '../services/progressService.js';

const router = express.Router();

function computeLevelInfo(xp = 0) {
  const level = Math.floor(xp / 250) + 1;
  const currentLevelMinXp = (level - 1) * 250;
  const nextLevelXp = level * 250;
  const progressPct = Math.min(100, Math.round(((xp - currentLevelMinXp) / 250) * 100));
  const ranks = [
    'Apprentice Builder',
    'Project Crafter',
    'Systems Maker',
    'Full-Stack Architect',
    'Principal Builder',
  ];
  const rankTitle = ranks[Math.min(ranks.length - 1, Math.floor((level - 1) / 2))];
  return { level, rankTitle, xp, currentLevelMinXp, nextLevelXp, progressPct };
}

router.get(
  '/overview',
  requireAuth,
  asyncHandler(async (req, res) => {
    const [unlocked, completedProjects, completedRoadmaps, attempts, topUsers] = await Promise.all([
      Achievement.find({ userId: req.userId }).sort({ unlockedAt: -1 }),
      Project.find({ userId: req.userId, status: 'completed' }).sort({ completedAt: -1 }),
      Roadmap.find({ userId: req.userId, status: 'completed' }).sort({ updatedAt: -1 }),
      AssessmentAttempt.find({ userId: req.userId }),
      User.find({}, 'name primaryGoal currentLevel xpPoints streakDays longestStreak avatarColor isCohortPeer')
        .sort({ xpPoints: -1, streakDays: -1 })
        .limit(20),
    ]);

    const unlockedMap = new Map(unlocked.map((a) => [a.code, a]));
    const catalog = getAchievementCatalog().map((item) => {
      const earned = unlockedMap.get(item.code);
      return {
        ...item,
        unlocked: Boolean(earned),
        unlockedAt: earned?.unlockedAt || null,
      };
    });

    // Count completed projects per leaderboard user
    const userIds = topUsers.map((u) => u._id);
    const projectCounts = await Project.aggregate([
      { $match: { userId: { $in: userIds }, status: 'completed' } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);
    const projCountMap = new Map(projectCounts.map((p) => [String(p._id), p.count]));

    const leaderboard = topUsers.map((u, idx) => ({
      rank: idx + 1,
      id: u._id,
      name: u.name,
      primaryGoal: u.primaryGoal || 'Software Engineering',
      currentLevel: u.currentLevel || 'beginner',
      xpPoints: u.xpPoints || 0,
      streakDays: u.streakDays || 0,
      completedProjects: projCountMap.get(String(u._id)) || (u.isCohortPeer ? Math.max(1, Math.floor((u.xpPoints || 200) / 320)) : 0),
      level: computeLevelInfo(u.xpPoints || 0).level,
      isCurrentUser: String(u._id) === String(req.userId),
    }));

    const currentUserRank =
      leaderboard.find((l) => l.isCurrentUser)?.rank || leaderboard.length + 1;

    // Build verifiable certificates from completed projects & roadmaps
    const certificates = [
      ...completedProjects.map((p) => ({
        certificateId: `MNT-PRJ-${String(p._id).slice(-6).toUpperCase()}`,
        type: 'project',
        title: p.title,
        subtitle: `${p.levelTitle} · ${p.difficulty.toUpperCase()} Project Mastery`,
        recipientName: req.user.name,
        skills: p.technologies || p.skillsRequired || [],
        issuedAt: p.completedAt || p.updatedAt,
        platform: 'Mentora — BUILD THIS TO LEARN THAT',
      })),
      ...completedRoadmaps.map((r) => ({
        certificateId: `MNT-RDM-${String(r._id).slice(-6).toUpperCase()}`,
        type: 'roadmap',
        title: r.title,
        subtitle: `Complete ${r.targetDomain} Track Mastery`,
        recipientName: req.user.name,
        skills: [r.targetDomain, `${r.totalProjects} Completed Projects`],
        issuedAt: r.updatedAt,
        platform: 'Mentora — BUILD THIS TO LEARN THAT',
      })),
    ];

    const passedAssessments = attempts.filter((a) => a.passed).length;

    res.json({
      levelInfo: computeLevelInfo(req.user.xpPoints || 0),
      streak: {
        current: req.user.streakDays || 0,
        longest: req.user.longestStreak || 0,
        totalStudyMinutes: req.user.totalStudyMinutes || 0,
      },
      summary: {
        badgesEarned: unlocked.length,
        totalBadges: catalog.length,
        completedProjects: completedProjects.length,
        passedAssessments,
        certificatesEarned: certificates.length,
        leaderboardRank: currentUserRank,
      },
      badges: catalog,
      leaderboard,
      certificates,
    });
  })
);

export default router;
