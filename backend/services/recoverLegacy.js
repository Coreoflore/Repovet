import Session from '../models/Session.js';
import Candidate from '../models/Candidate.js';
import Answer from '../models/Answer.js';
import { expiry } from './sessionService.js';
export async function recoverLegacy(id, ownerHash) {
  if (!/^[a-f0-9]{24}$/i.test(id) || !/^[a-f0-9]{64}$/i.test(ownerHash))
    throw Error('Expected legacy session ID and verified recovery ID.');

  const legacy = { _id: id, ownerHash: { $exists: false }, deletingAt: null };
  const s = await Session.findOne(legacy).lean();
  if (!s) throw Error('Legacy session not available.');
  const candidate = await Candidate.findById(s.candidateId).select('resumeText').lean();
  if (!candidate) throw Error('Missing legacy resume.');
  const responses = await Answer.find({ sessionId: id })
    .select('questionId answerText timestamp')
    .lean();
  const result = await Session.updateOne(
    { ...legacy, updatedAt: s.updatedAt },
    {
      $set: {
        ownerHash,
        resumeText: candidate.resumeText,
        responses,
        answerRevision: responses.length,
        questionCount: s.questions.length,
        reportRevision: s.finalReport ? responses.length : undefined,
        expiresAt: expiry(),
      },
    },
    { runValidators: true }
  );
  if (!result.matchedCount) throw Error('Session changed, recovery cancelled.');
}
