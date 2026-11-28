import mongoose from 'mongoose';

const achievementSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    code: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    icon: { type: String, default: 'trophy' },
    category: {
      type: String,
      enum: ['roadmap', 'milestone', 'project', 'streak', 'mentor', 'skills'],
      default: 'milestone',
    },
    unlockedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, collection: 'achievements' }
);

achievementSchema.index({ userId: 1, code: 1 }, { unique: true });

export const Achievement = mongoose.model('Achievement', achievementSchema);
