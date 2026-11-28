import mongoose from 'mongoose';

const activityItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        'roadmap_created',
        'project_started',
        'milestone_completed',
        'task_completed',
        'project_completed',
        'mentor_session',
        'sandbox_run',
        'achievement_unlocked',
        'diagnostic_completed',
        'quiz_completed',
        'challenge_completed',
        'concept_skipped',
        'concept_learned',
        'roadmap_adapted',
        'study_session',
      ],
      required: true,
    },
    description: { type: String, required: true },
    roadmapId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    milestoneId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProjectMilestone', default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const dailyStatSchema = new mongoose.Schema(
  {
    date: { type: String, required: true }, // YYYY-MM-DD
    milestonesCompleted: { type: Number, default: 0 },
    tasksCompleted: { type: Number, default: 0 },
    mentorQuestions: { type: Number, default: 0 },
    minutesEstimated: { type: Number, default: 0 },
  },
  { _id: false }
);

const userProgressSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    activeRoadmapId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', default: null },
    activeProjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    activeMilestoneId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProjectMilestone', default: null },
    totalMilestonesCompleted: { type: Number, default: 0 },
    totalProjectsCompleted: { type: Number, default: 0 },
    totalHoursEstimated: { type: Number, default: 0 },
    struggleTopics: [{ type: String }],
    dailyStats: [dailyStatSchema],
    recentActivity: [activityItemSchema],
    lastAccessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'userprogress' }
);

export const UserProgress = mongoose.model('UserProgress', userProgressSchema);
