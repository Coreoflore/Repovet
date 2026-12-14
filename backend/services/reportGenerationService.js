import { reportSchema } from './llm/schemas.js';
import { randomUUID } from 'node:crypto';
import Session from '../models/Session.js';
import { summarizeAnswerQuality } from './answerService.js';
import { owned, complete } from './sessionService.js';
import { guardReportAgainstWeakAnswers } from './assessment.js';
import { generateFinalReport } from './aiService.js';
import { validateReport } from './reportService.js';
import { notify } from './discordService.js';
import { workflow } from './llm/client.js';
import { AppError, conflict, missing, log } from '../utils/runtime.js';
import { env } from '../config/env.js';
const pending = new Map();
export function sessionReport(owner, id) {
  const key = owner + ':' + id;
  if (!pending.has(key))
    pending.set(
      key,
      buildSessionReport(owner, id).finally(() => pending.delete(key))
    );
  return pending.get(key);
}
export async function buildSessionReport(owner, id) {
  const access = owned(owner, id);
  const s = await Session.findOne(access)
    .select(
      'updatedAt status finalReport answerRevision reportRevision reportSchemaVersion responses questions resumeText repoData targetRole'
    )
    .lean();
  if (!s) throw missing();
  if (complete(s)) return s.finalReport;
  if (!['ready', 'completed'].includes(s.status)) throw conflict();
  const byId = new Map(s.responses.map((a) => [a.questionId, a.answerText]));
  const answers = s.questions.map((_, i) => ({
    questionId: String(i),
    answerText: byId.get(String(i)),
  }));
  if (!answers.length || answers.some((a) => !a.answerText?.trim()))
    throw new AppError(400, 'UNANSWERED', 'Answer all questions before requesting the report.');
  const run = randomUUID(),
    revision = s.answerRevision;
  const claim = await Session.updateOne(
    {
      ...access,
      status: s.status,
      answerRevision: revision,
      updatedAt: s.updatedAt,
      $and: [{ $or: [{ reportLeaseUntil: null }, { reportLeaseUntil: { $lte: new Date() } }] }],
    },
    {
      $set: {
        reportGenerationId: run,
        reportLeaseUntil: new Date(Date.now() + env.SESSION_REPORT_LEASE_MS),
      },
    }
  );
  if (!claim.matchedCount)
    throw conflict('The report is being prepared. Reopen the session shortly.');
  const work = workflow();
  try {
    const answerQuality = summarizeAnswerQuality(answers);
    const generated = await generateFinalReport(
      { ...s, answerQuality, candidate: { resumeText: s.resumeText } },
      answers,
      undefined,
      { work }
    );
    const guarded = guardReportAgainstWeakAnswers(generated, answerQuality);
    const report = { ...guarded, answer_quality: answerQuality };
    if (
      !reportSchema(answers.length, answerQuality).safeParse(guarded).success ||
      validateReport(
        report,
        answers.map((a) => a.questionId)
      )
    )
      throw new AppError(502, 'INCOMPLETE_REPORT', 'The report was incomplete. Please retry.');
    const saved = await Session.updateOne(
      {
        ...owned(owner, id),
        reportGenerationId: run,
        answerRevision: revision,
        reportLeaseUntil: { $gt: new Date() },
      },
      {
        $set: {
          finalReport: report,
          status: 'completed',
          reportRevision: revision,
          reportSchemaVersion: 2,
          'modelMetadata.report': work.metrics,
        },
        $unset: { reportGenerationId: 1, reportLeaseUntil: 1 },
      }
    );
    if (!saved.matchedCount) throw conflict();
    if (s.status !== 'completed') notify('completed');
    return report;
  } catch (e) {
    await Session.updateOne(
      { _id: id, ownerHash: owner, reportGenerationId: run },
      { $unset: { reportGenerationId: 1, reportLeaseUntil: 1 } }
    ).catch(() => log.warn('Report lease will expire'));
    throw e;
  }
}
