import mongoose from 'mongoose';

const curatedResourceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    resourceType: {
      type: String,
      enum: ['documentation', 'tutorial', 'video', 'article', 'official_guide'],
      default: 'video',
    },
    provider: { type: String, default: 'Mentora Curated' },
    topicTags: [{ type: String }],
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    description: { type: String, default: '' },
    stepNumber: { type: Number, default: 1 },
    stepTitle: { type: String, default: 'Foundations' },
    isFeatured: { type: Boolean, default: false },
    reviewStatus: { type: String, enum: ['approved', 'pending', 'flagged'], default: 'approved' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true, collection: 'curatedresources' }
);

export const CuratedResource = mongoose.model('CuratedResource', curatedResourceSchema);
