import mongoose from 'mongoose';

const learningPreferencesSchema = new mongoose.Schema(
  {
    availableHoursPerDay: { type: Number, default: 2, min: 0.5, max: 12 },
    learningStyle: {
      type: String,
      enum: ['hands_on', 'concept_first', 'balanced', 'challenge_driven'],
      default: 'hands_on',
    },
    preferredPace: {
      type: String,
      enum: ['relaxed', 'steady', 'intensive'],
      default: 'steady',
    },
    theme: {
      type: String,
      enum: ['light', 'dark'],
      default: 'light',
    },
    hintFirstMentor: { type: Boolean, default: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true, select: false },
    bio: { type: String, default: '', maxlength: 400 },
    role: { type: String, enum: ['learner', 'admin'], default: 'learner' },
    currentLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'beginner',
    },
    primaryGoal: { type: String, default: '' },
    avatarColor: { type: String, default: '#7A1C2E' },
    learningPreferences: { type: learningPreferencesSchema, default: () => ({}) },
    onboardingCompleted: { type: Boolean, default: false },
    diagnosticCompleted: { type: Boolean, default: false },
    skippedTopics: [{ type: String }],
    totalStudyMinutes: { type: Number, default: 0 },
    streakDays: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastActiveDate: { type: String, default: null }, // YYYY-MM-DD
    xpPoints: { type: Number, default: 0 },
    isDemoAccount: { type: Boolean, default: false },
    isCohortPeer: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'users' }
);

userSchema.methods.toSafeJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export const User = mongoose.model('User', userSchema);
