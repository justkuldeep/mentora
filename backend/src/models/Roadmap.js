import mongoose from 'mongoose';

const roadmapLevelSchema = new mongoose.Schema(
  {
    levelNumber: { type: Number, required: true },
    name: { type: String, required: true },
    theme: { type: String, default: '' },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const adaptationLogSchema = new mongoose.Schema(
  {
    actionType: { type: String, default: 'adjust_difficulty' },
    title: { type: String, required: true },
    reason: { type: String, default: '' },
    difficultyDelta: { type: String, enum: ['easier', 'same', 'harder'], default: 'same' },
    targetTopics: [{ type: String }],
    appliedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const roadmapSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: 'LearningGoal', required: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, default: '' },
    targetDomain: { type: String, required: true },
    currentLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    levels: [roadmapLevelSchema],
    totalProjects: { type: Number, default: 0 },
    completedProjects: { type: Number, default: 0 },
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    status: { type: String, enum: ['active', 'completed', 'archived'], default: 'active' },
    diagnosticScore: { type: Number, default: null },
    adaptationHistory: [adaptationLogSchema],
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
    reviewerNote: { type: String, default: '' },
    aiMeta: {
      aiMode: { type: String, enum: ['live_llm', 'dev_fallback'], default: 'dev_fallback' },
      provider: { type: String, default: 'local_dev_engine' },
      model: { type: String, default: 'mentora-deterministic-v2' },
      modeNotice: { type: String, default: null },
    },
    lastAccessedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'roadmaps' }
);

export const Roadmap = mongoose.model('Roadmap', roadmapSchema);
