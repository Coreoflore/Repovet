import { randomUUID } from 'node:crypto';
import Session from '../models/Session.js';
import { active, expiry, prepare } from './sessionService.js';
import { env } from '../config/env.js';
import { AppError, missing, track, log, shutdown, busy } from '../utils/runtime.js';
import { notify } from './discordService.js';
import { gate } from './llm/concurrency.js';
const slots = gate(env.LLM_MAX_CONCURRENCY, 0, 0);
const local = new Set();
async function build(id) {
  const run = randomUUID();
  const record = await Session.findOneAndUpdate(
    { _id: id, ...active(), status: 'pending', jobLeaseUntil: { $lte: new Date() } },
    {
      $set: { jobRun: run, jobLeaseUntil: new Date(Date.now() + env.SESSION_REPORT_LEASE_MS) },
      $inc: { attempts: 1 },
    },
    { new: true }
  ).lean();
  if (!record) return;
  const match = { _id: id, jobRun: run, status: 'pending', deletingAt: null };
  const release = { jobRun: 1, jobLeaseUntil: 1 };
  try {
    if (record.attempts > 3)
      throw new AppError(503, 'INTERRUPTED', 'Setup was interrupted. Please try again.');
    const result = await prepare(record, async (stage) => {
      const progress = await Session.updateOne(match, { $set: { stage } });
      if (!progress.matchedCount) throw missing();
    });
    const saved = await Session.updateOne(
      match,
      { $set: result, $unset: release },
      { runValidators: true }
    );
    if (saved.matchedCount) notify('created');
  } catch (e) {
    if (shutdown.signal.aborted) return;
    const failure =
      e instanceof AppError ? e.message : 'Could not prepare the interview. Please try again.';
    await Session.updateOne(match, {
      $set: {
        status: 'failed',
        stage: 'failed',
        failure,
        expiresAt: new Date(Date.now() + 3600000),
      },
      $unset: { ...release, resumeText: 1, repoUrls: 1 },
    });
  }
}
function launch(id) {
  const key = String(id);
  if (local.has(key) || shutdown.signal.aborted) return;
  local.add(key);
  track(
    slots(() => build(id))
      .catch((e) => {
        if (e.code !== 'BUSY') log.warn('Setup recovery deferred');
      })
      .finally(() => local.delete(key))
  );
}
export async function resumeJobs() {
  if (local.size >= env.LLM_MAX_CONCURRENCY) return;
  const pending = await Session.find({
    ...active(),
    status: 'pending',
    jobLeaseUntil: { $lte: new Date() },
  })
    .sort({ jobLeaseUntil: 1 })
    .select('_id')
    .limit(env.LLM_MAX_CONCURRENCY)
    .lean();
  for (const s of pending) launch(s._id);
}
export async function beginJob(ownerHash, jobKey, input) {
  const existing = await Session.findOne({ ownerHash, jobKey, ...active() })
    .select('status')
    .lean();
  if (existing) return { sessionId: existing._id, jobKey };
  const backlog = await Session.countDocuments({
    status: 'pending',
    jobKey: { $exists: true },
  }).limit(env.LLM_MAX_QUEUE_SIZE + env.LLM_MAX_CONCURRENCY);
  if (backlog >= env.LLM_MAX_QUEUE_SIZE + env.LLM_MAX_CONCURRENCY) throw busy();
  let s;
  try {
    s = await Session.findOneAndUpdate(
      { ownerHash, jobKey, ...active() },
      {
        $setOnInsert: {
          ...input,
          ownerHash,
          jobKey,
          status: 'pending',
          stage: 'queued',
          jobLeaseUntil: new Date(),
          expiresAt: expiry(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    )
      .select('status')
      .lean();
  } catch (e) {
    if (e.code !== 11000) throw e;
    s = await Session.findOne({ ownerHash, jobKey, ...active() })
      .select('status')
      .lean();
  }
  if (!s) throw missing();
  if (s.status === 'pending') launch(s._id);
  return { sessionId: s._id, jobKey };
}
export async function jobState(ownerHash, jobKey) {
  const s = await Session.findOne({ ownerHash, jobKey, ...active() })
    .select('status stage failure')
    .lean();
  if (!s) throw missing();
  return { sessionId: s._id, status: s.status, stage: s.stage, message: s.failure };
}
