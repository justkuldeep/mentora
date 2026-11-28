import mongoose from 'mongoose';

const lastRunSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['success', 'compile_error', 'runtime_error', 'timeout', 'error'],
      default: 'success',
    },
    stdout: { type: String, default: '' },
    stderr: { type: String, default: '' },
    compileOutput: { type: String, default: '' },
    exitCode: { type: Number, default: 0 },
    executionTimeMs: { type: Number, default: 0 },
    truncated: { type: Boolean, default: false },
    sandboxEngine: { type: String, default: '' },
    networkIsolated: { type: Boolean, default: true },
    ranAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const codeWorkspaceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true, index: true },
    language: {
      type: String,
      enum: ['javascript', 'python', 'cpp', 'java'],
      required: true,
    },
    code: { type: String, required: true, maxlength: 65536 },
    stdin: { type: String, default: '', maxlength: 16384 },
    runCount: { type: Number, default: 0 },
    lastRun: { type: lastRunSchema, default: null },
  },
  { timestamps: true, collection: 'codeworkspaces' }
);

codeWorkspaceSchema.index({ userId: 1, projectId: 1, language: 1 }, { unique: true });

export const CodeWorkspace = mongoose.model('CodeWorkspace', codeWorkspaceSchema);
