import mongoose from 'mongoose';

const questionFeedbackSchema = new mongoose.Schema(
  {
    questionId: { type: String },
    topicTag: { type: String },
    question: { type: String },
    selectedIndex: { type: Number },
    correctIndex: { type: Number },
    isCorrect: { type: Boolean },
    explanation: { type: String },
  },
  { _id: false }
);

const testCaseResultSchema = new mongoose.Schema(
  {
    id: { type: String },
    label: { type: String },
    passed: { type: Boolean },
    expectedStdout: { type: String },
    actualStdout: { type: String },
    stderr: { type: String, default: '' },
    executionTimeMs: { type: Number, default: 0 },
  },
  { _id: false }
);

const assessmentAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roadmapId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', default: null },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null, index: true },
    type: {
      type: String,
      enum: ['diagnostic', 'quiz', 'challenge'],
      required: true,
      index: true,
    },
    title: { type: String, required: true },
    topic: { type: String, default: '' },
    language: { type: String, default: null },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    score: { type: Number, required: true, min: 0, max: 100 },
    correctCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    passed: { type: Boolean, default: false },
    assessedLevel: { type: String, default: null },
    adaptiveSignal: { type: String, default: 'reinforce' },
    strongTopics: [{ type: String }],
    weakTopics: [{ type: String }],
    summaryFeedback: { type: String, default: '' },
    questionFeedback: [questionFeedbackSchema],
    testCaseResults: [testCaseResultSchema],
    submittedCode: { type: String, default: null },
    xpAwarded: { type: Number, default: 0 },
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
    reviewerNote: { type: String, default: '' },
  },
  { timestamps: true, collection: 'assessmentattempts' }
);

assessmentAttemptSchema.index({ userId: 1, createdAt: -1 });

export const AssessmentAttempt = mongoose.model('AssessmentAttempt', assessmentAttemptSchema);
