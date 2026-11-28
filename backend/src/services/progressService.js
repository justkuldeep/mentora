import {
  Achievement,
  Project,
  ProjectMilestone,
  Roadmap,
  User,
  UserProgress,
  UserSkill,
} from '../models/index.js';
import { scheduleSnapshotSave } from '../config/db.js';

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayISO() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export const ACHIEVEMENT_DEFINITIONS = {
  diagnostic_pioneer: {
    title: 'Knowledge Calibrated',
    description: 'Completed your initial Mentora Knowledge Assessment diagnostic.',
    icon: 'compass',
    category: 'assessment',
  },
  first_roadmap: {
    title: 'Blueprint Architect',
    description: 'Generated your first personalized AI project roadmap.',
    icon: 'map',
    category: 'roadmap',
  },
  concept_master: {
    title: 'Concept Navigator',
    description: 'Mastered or skipped known concepts in the Interactive Learning Module.',
    icon: 'book',
    category: 'concepts',
  },
  first_milestone: {
    title: 'First Ship',
    description: 'Completed your first hands-on implementation milestone.',
    icon: 'flag',
    category: 'milestone',
  },
  five_milestones: {
    title: 'Momentum Builder',
    description: 'Completed 5 implementation milestones across your projects.',
    icon: 'zap',
    category: 'milestone',
  },
  quiz_ace: {
    title: 'Quiz Ace',
    description: 'Passed a project milestone topic quiz with 80% or higher.',
    icon: 'award',
    category: 'assessment',
  },
  challenge_conqueror: {
    title: 'Challenge Conqueror',
    description: 'Passed all automated sandbox test cases on a practical coding challenge.',
    icon: 'terminal',
    category: 'challenge',
  },
  first_project: {
    title: 'Project Finisher',
    description: 'Built and completed your first end-to-end project.',
    icon: 'trophy',
    category: 'project',
  },
  mentor_explorer: {
    title: 'Curious Engineer',
    description: 'Used the Mentora AI Learning Assistant to reason through a challenge.',
    icon: 'sparkles',
    category: 'mentor',
  },
  adaptive_learner: {
    title: 'Adaptive Strategist',
    description: 'Applied an Adaptive Learning Engine adjustment to optimize your roadmap.',
    icon: 'sliders',
    category: 'adaptive',
  },
  streak_3: {
    title: 'Consistent Builder',
    description: 'Maintained a 3-day active building streak.',
    icon: 'flame',
    category: 'streak',
  },
  skill_collector: {
    title: 'Practical Stack',
    description: 'Acquired or verified 5+ real technical skills through projects.',
    icon: 'layers',
    category: 'skills',
  },
};

export function getAchievementCatalog() {
  return Object.entries(ACHIEVEMENT_DEFINITIONS).map(([code, def]) => ({
    code,
    ...def,
  }));
}

export async function awardAchievement(userId, code) {
  const def = ACHIEVEMENT_DEFINITIONS[code];
  if (!def) return null;

  try {
    const existing = await Achievement.findOne({ userId, code });
    if (existing) return null;

    const created = await Achievement.create({
      userId,
      code,
      title: def.title,
      description: def.description,
      icon: def.icon,
      category: def.category,
      unlockedAt: new Date(),
    });
    await User.findByIdAndUpdate(userId, { $inc: { xpPoints: 100 } });
    scheduleSnapshotSave();
    return created;
  } catch {
    return null;
  }
}

export async function ensureUserProgress(userId) {
  let progress = await UserProgress.findOne({ userId });
  if (!progress) {
    progress = await UserProgress.create({
      userId,
      dailyStats: [],
      recentActivity: [],
    });
    scheduleSnapshotSave();
  }
  return progress;
}

export async function recordLearningActivity(
  userId,
  {
    type,
    description,
    roadmapId = null,
    projectId = null,
    milestoneId = null,
    milestoneDelta = 0,
    taskDelta = 0,
    mentorDelta = 0,
    minutesDelta = 15,
    xpDelta = 15,
  }
) {
  const today = todayISO();
  const yesterday = yesterdayISO();

  // Update user streak & XP
  const user = await User.findById(userId);
  if (user) {
    if (user.lastActiveDate !== today) {
      if (user.lastActiveDate === yesterday) {
        user.streakDays = (user.streakDays || 0) + 1;
      } else {
        user.streakDays = 1;
      }
      user.longestStreak = Math.max(user.longestStreak || 0, user.streakDays);
      user.lastActiveDate = today;
    }
    user.xpPoints = (user.xpPoints || 0) + xpDelta;
    user.totalStudyMinutes = (user.totalStudyMinutes || 0) + Math.max(0, minutesDelta);
    await user.save();

    if (user.streakDays >= 3) {
      await awardAchievement(userId, 'streak_3');
    }
  }

  // Update UserProgress document
  const progress = await ensureUserProgress(userId);
  if (roadmapId) progress.activeRoadmapId = roadmapId;
  if (projectId) progress.activeProjectId = projectId;
  if (milestoneId) progress.activeMilestoneId = milestoneId;
  progress.lastAccessedAt = new Date();

  let dayStat = progress.dailyStats.find((s) => s.date === today);
  if (!dayStat) {
    progress.dailyStats.push({
      date: today,
      milestonesCompleted: 0,
      tasksCompleted: 0,
      mentorQuestions: 0,
      minutesEstimated: 0,
    });
    dayStat = progress.dailyStats[progress.dailyStats.length - 1];
  }
  dayStat.milestonesCompleted = Math.max(0, dayStat.milestonesCompleted + milestoneDelta);
  dayStat.tasksCompleted = Math.max(0, dayStat.tasksCompleted + taskDelta);
  dayStat.mentorQuestions = Math.max(0, dayStat.mentorQuestions + mentorDelta);
  dayStat.minutesEstimated = Math.max(0, dayStat.minutesEstimated + minutesDelta);

  // Keep last 30 days
  if (progress.dailyStats.length > 30) {
    progress.dailyStats = progress.dailyStats.slice(-30);
  }

  progress.recentActivity.unshift({
    type,
    description,
    roadmapId,
    projectId,
    milestoneId,
    timestamp: new Date(),
  });
  if (progress.recentActivity.length > 30) {
    progress.recentActivity = progress.recentActivity.slice(0, 30);
  }

  await progress.save();
  scheduleSnapshotSave();
  return progress;
}

export async function recalculateProjectAndRoadmapProgress(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) return null;

  const milestones = await ProjectMilestone.find({ projectId, userId }).sort({ orderIndex: 1 });
  const totalMilestones = milestones.length;
  const completedMilestones = milestones.filter((m) => m.status === 'completed').length;

  // Weighted progress: completed milestones + partial task progress inside in-progress milestones
  let weighted = 0;
  for (const m of milestones) {
    if (m.status === 'completed') {
      weighted += 1;
    } else if (m.tasks?.length > 0) {
      const doneTasks = m.tasks.filter((t) => t.completed).length;
      weighted += (doneTasks / m.tasks.length) * 0.85;
    }
  }

  const progressPercentage =
    totalMilestones > 0 ? Math.min(100, Math.round((weighted / totalMilestones) * 100)) : 0;

  const wasCompleted = project.status === 'completed';
  project.totalMilestones = totalMilestones;
  project.completedMilestones = completedMilestones;
  project.progressPercentage = completedMilestones === totalMilestones && totalMilestones > 0 ? 100 : progressPercentage;

  const newlyAwarded = [];

  if (completedMilestones === totalMilestones && totalMilestones > 0) {
    project.status = 'completed';
    if (!project.completedAt) project.completedAt = new Date();
  } else if (project.progressPercentage > 0 || project.startedAt) {
    project.status = 'in_progress';
    project.completedAt = null;
    if (!project.startedAt) project.startedAt = new Date();
  }

  await project.save();

  // Promote skills & unlock dependent projects when a project newly completes
  if (!wasCompleted && project.status === 'completed') {
    await unlockDependentProjects(userId, project.roadmapId);
    await promoteProjectSkills(userId, project);
    const ach = await awardAchievement(userId, 'first_project');
    if (ach) newlyAwarded.push(ach);

    await recordLearningActivity(userId, {
      type: 'project_completed',
      description: `Completed project "${project.title}"!`,
      roadmapId: project.roadmapId,
      projectId: project._id,
      minutesDelta: 30,
      xpDelta: 150,
    });
  }

  // Recalculate Roadmap stats
  const allProjects = await Project.find({ roadmapId: project.roadmapId, userId }).sort({ orderIndex: 1 });
  const totalProjects = allProjects.length;
  const completedProjects = allProjects.filter((p) => p.status === 'completed').length;
  const avgPct =
    totalProjects > 0
      ? Math.round(allProjects.reduce((acc, p) => acc + (p.progressPercentage || 0), 0) / totalProjects)
      : 0;

  const roadmap = await Roadmap.findOne({ _id: project.roadmapId, userId });
  if (roadmap) {
    roadmap.totalProjects = totalProjects;
    roadmap.completedProjects = completedProjects;
    roadmap.completionPercentage = avgPct;
    roadmap.status = completedProjects === totalProjects && totalProjects > 0 ? 'completed' : 'active';
    roadmap.lastAccessedAt = new Date();
    await roadmap.save();
  }

  // Update aggregate counters in UserProgress
  const totalCompletedMilestonesUser = await ProjectMilestone.countDocuments({
    userId,
    status: 'completed',
  });
  const totalCompletedProjectsUser = await Project.countDocuments({
    userId,
    status: 'completed',
  });

  const progress = await ensureUserProgress(userId);
  progress.totalMilestonesCompleted = totalCompletedMilestonesUser;
  progress.totalProjectsCompleted = totalCompletedProjectsUser;
  progress.totalHoursEstimated = Math.round(totalCompletedMilestonesUser * 1.8 + totalCompletedProjectsUser * 2);
  await progress.save();

  if (totalCompletedMilestonesUser >= 1) {
    const a1 = await awardAchievement(userId, 'first_milestone');
    if (a1) newlyAwarded.push(a1);
  }
  if (totalCompletedMilestonesUser >= 5) {
    const a5 = await awardAchievement(userId, 'five_milestones');
    if (a5) newlyAwarded.push(a5);
  }

  scheduleSnapshotSave();
  return { project, roadmap, newlyAwarded };
}

export async function unlockDependentProjects(userId, roadmapId) {
  const projects = await Project.find({ roadmapId, userId }).sort({ orderIndex: 1 });
  const completedSet = new Set(
    projects.filter((p) => p.status === 'completed').map((p) => String(p._id))
  );

  for (const p of projects) {
    if (p.status !== 'locked') continue;
    const deps = (p.dependsOnProjectIds || []).map((id) => String(id));
    if (deps.length === 0 || deps.every((d) => completedSet.has(d))) {
      p.status = 'available';
      await p.save();
    }
  }
}

export function inferSkillCategory(skillName) {
  const s = skillName.toLowerCase();
  if (['html', 'html5', 'css', 'css3', 'react', 'tailwind', 'tailwindcss', 'vite', 'nextjs', 'vue', 'angular', 'accessibility'].some((k) => s.includes(k))) return 'frontend';
  if (['node', 'express', 'fastapi', 'django', 'rest', 'graphql', 'socket', 'jwt', 'auth'].some((k) => s.includes(k))) return 'backend';
  if (['mongo', 'mongoose', 'postgres', 'sql', 'redis', 'sqlite', 'database'].some((k) => s.includes(k))) return 'database';
  if (['ai', 'ml', 'langchain', 'langgraph', 'pytorch', 'scikit', 'pandas', 'numpy', 'rag', 'llm', 'vector', 'pydantic'].some((k) => s.includes(k))) return 'ai_ml';
  if (['docker', 'kubernetes', 'k8s', 'terraform', 'aws', 'nginx', 'github actions', 'ci/cd', 'linux', 'bash'].some((k) => s.includes(k))) return 'devops';
  if (['react native', 'flutter', 'expo', 'ios', 'android', 'mobile'].some((k) => s.includes(k))) return 'mobile';
  if (['javascript', 'typescript', 'python', 'rust', 'go', 'golang', 'java', 'c++'].some((k) => s.includes(k))) return 'language';
  return 'concept';
}

export async function upsertUserSkills(userId, skillNames = [], proficiency = 'beginner', source = 'self_reported') {
  for (const raw of skillNames) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const normalizedName = clean.toLowerCase();
    await UserSkill.findOneAndUpdate(
      { userId, normalizedName },
      {
        $setOnInsert: {
          userId,
          name: clean,
          normalizedName,
          category: inferSkillCategory(clean),
          proficiency,
          source,
        },
      },
      { upsert: true, new: true }
    );
  }
  const skillCount = await UserSkill.countDocuments({ userId });
  if (skillCount >= 5) {
    await awardAchievement(userId, 'skill_collector');
  }
  scheduleSnapshotSave();
}

async function promoteProjectSkills(userId, project) {
  const techSkills = [...new Set([...(project.technologies || []), ...(project.skillsRequired || [])])];
  const prof = project.difficulty === 'beginner' ? 'intermediate' : 'advanced';

  for (const raw of techSkills) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const normalizedName = clean.toLowerCase();
    await UserSkill.findOneAndUpdate(
      { userId, normalizedName },
      {
        $set: {
          name: clean,
          category: inferSkillCategory(clean),
          proficiency: prof,
          source: 'project_acquired',
        },
        $addToSet: { verifiedByProjectIds: project._id },
      },
      { upsert: true, new: true }
    );
  }
  const skillCount = await UserSkill.countDocuments({ userId });
  if (skillCount >= 5) {
    await awardAchievement(userId, 'skill_collector');
  }
}
