import mongoose from 'mongoose';

const knowledgeGapSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    severity: { type: String, enum: ['critical', 'important', 'nice_to_have'], required: true },
    reason: { type: String, required: true },
    howProjectTeachesIt: { type: String, required: true },
  },
  { _id: false }
);

const learningGoalSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    targetObjective: { type: String, default: '', maxlength: 500 },
    existingKnowledge: [{ type: String }],
    currentLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    availableHoursPerDay: { type: Number, default: 2, min: 0.5, max: 12 },
    learningStyle: {
      type: String,
      enum: ['hands_on', 'concept_first', 'balanced', 'challenge_driven'],
      default: 'hands_on',
    },
    aiAnalysis: {
      normalizedDomain: String,
      goalSummary: String,
      existingStrengths: [String],
      missingPrerequisites: [String],
      knowledgeGaps: [knowledgeGapSchema],
      recommendedStartingPoint: String,
      suitableDifficulty: String,
      readinessScore: Number,
      estimatedTotalWeeks: Number,
      learningStrategy: [String],
      suggestedFirstMilestone: String,
    },
    aiMeta: {
      aiMode: { type: String, enum: ['live_llm', 'dev_fallback'], default: 'dev_fallback' },
      provider: { type: String, default: 'local_dev_engine' },
      model: { type: String, default: 'btlt-deterministic-v1' },
      modeNotice: { type: String, default: null },
    },
    status: { type: String, enum: ['active', 'completed', 'archived'], default: 'active' },
  },
  { timestamps: true, collection: 'learninggoals' }
);

export const LearningGoal = mongoose.model('LearningGoal', learningGoalSchema);
