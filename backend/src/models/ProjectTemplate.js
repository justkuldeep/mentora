import mongoose from 'mongoose';

const projectTemplateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    domain: { type: String, required: true, trim: true },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      default: 'beginner',
    },
    estimatedHours: { type: Number, default: 12 },
    description: { type: String, required: true },
    whyBuildThis: { type: String, default: '' },
    technologies: [{ type: String }],
    skillsRequired: [{ type: String }],
    prerequisites: [{ type: String }],
    learningOutcomes: [{ type: String }],
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'projecttemplates' }
);

export const ProjectTemplate = mongoose.model('ProjectTemplate', projectTemplateSchema);
