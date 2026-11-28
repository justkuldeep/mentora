import mongoose from 'mongoose';

const mentorMessageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    detectedIntent: { type: String, default: null },
    progressiveHints: [{ type: String }],
    conceptTags: [{ type: String }],
    suggestedFollowUps: [{ type: String }],
    recommendedResources: [
      {
        title: String,
        url: String,
        provider: String,
        resourceType: String,
      },
    ],
    aiMode: { type: String, enum: ['live_llm', 'dev_fallback', null], default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const aiConversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    activeMilestoneId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProjectMilestone', default: null },
    messages: [mentorMessageSchema],
  },
  { timestamps: true, collection: 'aiconversations' }
);

aiConversationSchema.index({ userId: 1, projectId: 1 }, { unique: true });

export const AIConversation = mongoose.model('AIConversation', aiConversationSchema);
