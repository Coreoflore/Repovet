import mongoose from 'mongoose';
import Session from '../models/Session.js';
import { env } from '../config/env.js';
import { AppError, conflict, missing, log } from '../utils/runtime.js';
import { workflow } from './llm/client.js';
import { generateCandidateAnalysis, generateQuestions, followUp } from './aiService.js';
import { fetchRepoMetadata } from './githubService.js';
import { normalizeQuestionText } from './assessment.js';
import { reportSchema } from './llm/schemas.js';
import { validateReport } from './reportService.js';
import { notify } from './discordService.js';
export const active = () => ({
  deletingAt: null,
  $or: [{ expiresAt: null }, { expiresAt: { $gt: new Date() } }],
});
export function owned(ownerHash, id) {
  if (!ownerHash) throw missing();
  return { ownerHash, _id: id, ...active() };
}
export function expiry() {
  return env.SESSION_RETENTION_DAYS
    ? new Date(Date.now() + env.SESSION_RETENTION_DAYS * 86400000)
    : undefined;
}
export function nextIndex(session) {
  const done = new Set(session.responses.map((r) => r.questionId));
  const first = session.questions.findIndex((_, i) => !done.has(String(i)));
  return first === -1 ? session.questions.length : first;
}
export function complete(s) {
  if (
    s.status !== 'completed' ||
    s.reportRevision !== s.answerRevision ||
    !s.finalReport ||
    validateReport(
      s.finalReport,
      s.questions.map((_, i) => String(i))
    )
  )
    return false;
  if (s.reportSchemaVersion !== 2) return true;
  const { answer_quality, ...report } = s.finalReport;
  return (
    answer_quality?.answered_count === s.questions.length &&
    reportSchema(s.questions.length, answer_quality).safeParse(report).success
  );
}
export function publicSession(s) {
  const { targetRole, repoUrls, questions, finalReport, status, adaptive, answerRevision } = s;
  return {
    sessionId: s._id,
    targetRole,
    repoUrls,
    questions,
    finalReport,
    status,
    adaptive,
    answerRevision,
    reportNeedsRetry: !!finalReport && !complete(s),
    answeredCount: nextIndex(s),
    answers: s.responses.map(({ questionId, answerText }) => ({ questionId, answerText })),
  };
}
export async function getSession(owner, id) {
  const s = await Session.findOne(owned(owner, id))
    .select(
      'targetRole repoUrls questions finalReport status adaptive responses answerRevision reportRevision reportSchemaVersion'
    )
    .lean();
  if (!s) throw missing();
  return publicSession(s);
}
export async function prepare(input, progress = async () => {}) {
  const { repoUrls, resumeText, targetRole, questionCount } = input;
  const work = workflow();
  if (repoUrls.length) await progress('repositories');
  const repoData = await Promise.all(repoUrls.map((url) => fetchRepoMetadata(url, work.signal)));
  await progress('analysis');
  const analysisResult = await generateCandidateAnalysis(
    resumeText,
    repoData,
    targetRole,
    repoUrls,
    { work }
  );
  await progress('questions');
  const generated = await generateQuestions(
    analysisResult,
    questionCount,
    repoData,
    repoUrls,
    targetRole,
    { work }
  );
  const questions = generated.map((q) => ({
    ...q,
    text: normalizeQuestionText(q.text, repoData, repoUrls),
  }));
  if (new Set(questions.map((q) => q.text.toLowerCase())).size !== questionCount)
    throw new AppError(502, 'DUPLICATE_QUESTION', 'The questions overlapped. Please try again.');
  return {
    repoData,
    analysisResult,
    questions,
    modelMetadata: { setup: work.metrics },
    status: 'ready',
    stage: 'ready',
  };
}
export async function createSession(ownerHash, input) {
  const prepared = await prepare(input);
  const session = await Session.create({ ...input, ...prepared, ownerHash, expiresAt: expiry() });
  notify('created');
  return {
    sessionId: session._id,
    questions: session.questions,
    questionCount: session.questions.length,
    analysis: prepared.analysisResult,
  };
}
export async function saveAnswer(owner, id, { questionId, answerText }) {
  const access = owned(owner, id);
  const s = await Session.findOne(access)
    .select('responses questions status adaptive targetRole answerRevision reportLeaseUntil')
    .lean();
  if (!s) throw missing();
  const index = Number(questionId);
  if (index >= s.questions.length)
    throw new AppError(400, 'QUESTION', 'This question does not belong to this session.');
  if (s.status !== 'ready' || s.reportLeaseUntil > new Date())
    throw conflict('This interview is being reviewed or is already complete.');
  const existing = s.responses.find((r) => r.questionId === questionId);
  function result(answer, current = s) {
    const next = nextIndex({ ...current, responses: [...current.responses, answer] });
    return {
      answerId: answer._id,
      saved: true,
      ...(next !== index + 1 ? { nextQuestionIndex: next } : {}),
      ...(s.adaptive ? { questions: current.questions } : {}),
    };
  }
  if (existing?.answerText === answerText) return result(existing);
  if (index !== nextIndex(s))
    throw conflict('Answer the current question first. Reopen the interview to sync progress.');
  const entry = {
    _id: new mongoose.Types.ObjectId(),
    questionId,
    answerText,
    timestamp: new Date(),
  };
  const changes = {};
  // Follow-ups use a reserved slot, keeping the selected interview length.
  if (
    s.adaptive &&
    index % 2 === 0 &&
    index + 1 < s.questions.length &&
    !s.responses.some((a) => a.questionId === String(index + 1))
  ) {
    try {
      const q = await followUp(s.targetRole, s.questions.slice(0, index + 1), answerText, {
        work: { signal: AbortSignal.timeout(12000), end: Date.now() + 12000, metrics: [] },
      });
      s.questions[index + 1] = q;
      changes.questions = s.questions;
    } catch {
      log.warn('Using prepared question after follow-up unavailable');
    }
  }
  const updated = await Session.updateOne(
    {
      ...access,
      status: 'ready',
      answerRevision: s.answerRevision,
      'responses.questionId': { $ne: questionId },
      $and: [{ $or: [{ reportLeaseUntil: null }, { reportLeaseUntil: { $lte: new Date() } }] }],
    },
    { $push: { responses: entry }, $inc: { answerRevision: 1 }, $set: changes },
    { runValidators: true }
  );
  if (!updated.matchedCount) {
    const current = await Session.findOne(access).select('questions responses status').lean();
    const saved = current?.responses.find((a) => a.questionId === questionId);
    if (saved?.answerText === answerText && current.status === 'ready')
      return result(saved, current);
    throw conflict();
  }
  return result(entry);
}
export async function progress(ownerHash) {
  const sessions = await Session.find({ ownerHash, ...active(), status: 'completed' })
    .sort({ updatedAt: -1 })
    .limit(6)
    .select('targetRole updatedAt finalReport.answer_quality finalReport.answer_reviews.score')
    .lean();
  return sessions.map((s) => ({
    sessionId: s._id,
    targetRole: s.targetRole,
    createdAt: s.updatedAt,
    quality: {
      answered_count: s.finalReport?.answer_quality?.answered_count,
      substantive_count: s.finalReport?.answer_quality?.substantive_count,
    },
    scores: s.finalReport?.answer_reviews?.map((r) => r.score) ?? [],
  }));
}
