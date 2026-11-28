import mongoose from 'mongoose';

const milestoneTaskSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const projectMilestoneSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    orderIndex: { type: Number, required: true },
    title: { type: String, required: true },
    explanation: { type: String, required: true },
    learningObjectives: [{ type: String }],
    tasks: [milestoneTaskSchema],
    codeHint: { type: String, default: '' },
    expectedOutcome: { type: String, default: '' },
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed'],
      default: 'not_started',
    },
    userNotes: { type: String, default: '', maxlength: 5000 },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'projectmilestones' }
);

projectMilestoneSchema.index({ projectId: 1, orderIndex: 1 });

export const ProjectMilestone = mongoose.model('ProjectMilestone', projectMilestoneSchema);
