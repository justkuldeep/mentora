import mongoose from 'mongoose';

const conceptLessonSchema = new mongoose.Schema(
  {
    topicTag: { type: String, required: true },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    whyNeeded: { type: String, default: '' },
    codeExample: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
    implementationTip: { type: String, default: '' },
    stepNumber: { type: Number, default: 1 },
    estimatedMinutes: { type: Number, default: 8 },
  },
  { _id: false }
);

const learnerFeedbackSchema = new mongoose.Schema(
  {
    rating: { type: String, enum: ['too_easy', 'just_right', 'too_hard', null], default: null },
    note: { type: String, default: '', maxlength: 600 },
    updatedAt: { type: Date, default: null },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    roadmapId: { type: mongoose.Schema.Types.ObjectId, ref: 'Roadmap', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    levelNumber: { type: Number, required: true, min: 1, max: 5 },
    levelTitle: { type: String, required: true },
    orderIndex: { type: Number, required: true },
    title: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String, required: true },
    overview: { type: String, default: '' },
    whyBuildThis: { type: String, default: '' },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      default: 'beginner',
    },
    estimatedHours: { type: Number, default: 12 },
    estimatedDurationLabel: { type: String, default: '~12 hrs' },
    skillsRequired: [{ type: String }],
    technologies: [{ type: String }],
    learningOutcomes: [{ type: String }],
    prerequisites: [{ type: String }],
    projectObjectives: [{ type: String }],
    expectedFinalOutcome: { type: String, default: '' },
    concepts: [conceptLessonSchema],
    skippedConcepts: [{ type: String }],
    completedConcepts: [{ type: String }],
    learnerFeedback: { type: learnerFeedbackSchema, default: () => ({}) },
    studyMinutes: { type: Number, default: 0 },
    dependsOnProjectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
    status: {
      type: String,
      enum: ['locked', 'available', 'in_progress', 'completed'],
      default: 'locked',
    },
    progressPercentage: { type: Number, default: 0, min: 0, max: 100 },
    totalMilestones: { type: Number, default: 0 },
    completedMilestones: { type: Number, default: 0 },
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'projects' }
);

projectSchema.index({ roadmapId: 1, orderIndex: 1 });

export const Project = mongoose.model('Project', projectSchema);
