import mongoose from 'mongoose';
const { Schema } = mongoose;
const question = new Schema(
  {
    text: { type: String, required: true, maxlength: 1600 },
    type: { type: String, default: 'technical' },
    targets: { type: [String], default: [] },
    difficulty: { type: String, default: 'medium' },
  },
  { _id: false }
);
const response = new Schema({
  questionId: { type: String, required: true },
  answerText: { type: String, required: true, maxlength: 50000 },
  timestamp: Date,
});
// A maximum of ten answers fits in a single document. Each submission and
// its revision change commit together, including on standalone MongoDB.
const schema = new Schema(
  {
    candidateId: { type: Schema.Types.ObjectId, ref: 'Candidate' }, // Legacy cleanup only.
    ownerHash: { type: String, required: true },
    resumeText: { type: String, required: true, maxlength: 200000 },
    targetRole: { type: String, required: true, trim: true, maxlength: 100 },
    repoUrls: [String],
    repoData: { type: Schema.Types.Mixed, default: [] },
    analysisResult: { type: Schema.Types.Mixed, default: {} },
    questions: [question],
    questionCount: Number,
    adaptive: Boolean,
    responses: [response],
    answerRevision: { type: Number, default: 0 },
    reportRevision: Number,
    reportSchemaVersion: Number,
    reportGenerationId: String,
    reportLeaseUntil: Date,
    modelMetadata: Schema.Types.Mixed,
    finalReport: { type: Schema.Types.Mixed, default: null },
    jobKey: String,
    stage: String,
    failure: String,
    jobLeaseUntil: Date,
    jobRun: String,
    attempts: { type: Number, default: 0 },
    expiresAt: Date,
    deletingAt: Date,
    status: { type: String, enum: ['pending', 'ready', 'completed', 'failed'], default: 'pending' },
  },
  { timestamps: true }
);
schema.index({ candidateId: 1 });
schema.index({ status: 1 });
schema.index({ ownerHash: 1, status: 1, updatedAt: -1 });
schema.index(
  { ownerHash: 1, jobKey: 1 },
  { unique: true, partialFilterExpression: { jobKey: { $type: 'string' } } }
);
schema.index({ status: 1, jobLeaseUntil: 1 });
schema.index({ expiresAt: 1 }, { sparse: true });
schema.index({ deletingAt: 1 }, { sparse: true });
export default mongoose.model('Session', schema);
