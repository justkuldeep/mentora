import mongoose from 'mongoose';

const learningResourceSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    url: { type: String, required: true },
    resourceType: {
      type: String,
      enum: ['documentation', 'tutorial', 'video', 'article', 'official_guide'],
      default: 'documentation',
    },
    provider: { type: String, default: 'Official Docs' },
    topicTags: [{ type: String }],
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    description: { type: String, default: '' },
    relevanceScore: { type: Number, default: 0.85 },
    stepNumber: { type: Number, default: 1 },
    stepTitle: { type: String, default: '' },
    bookmarked: { type: Boolean, default: false },
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
  },
  { timestamps: true, collection: 'learningresources' }
);

export const LearningResource = mongoose.model('LearningResource', learningResourceSchema);
