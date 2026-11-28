import mongoose from 'mongoose';

const userSkillSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    normalizedName: { type: String, required: true, lowercase: true, trim: true },
    category: {
      type: String,
      enum: ['language', 'frontend', 'backend', 'database', 'ai_ml', 'devops', 'mobile', 'concept', 'other'],
      default: 'other',
    },
    proficiency: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    source: {
      type: String,
      enum: ['self_reported', 'project_acquired'],
      default: 'self_reported',
    },
    verifiedByProjectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],
  },
  { timestamps: true, collection: 'userskills' }
);

userSkillSchema.index({ userId: 1, normalizedName: 1 }, { unique: true });

export const UserSkill = mongoose.model('UserSkill', userSkillSchema);
