import * as sessions from '../services/sessionService.js';
import { sessionReport } from '../services/reportGenerationService.js';
import { removeSession } from '../services/sessionCleanupService.js';
import { beginJob, jobState } from '../services/setupService.js';
import { setTimeout as wait } from 'node:timers/promises';
import { shutdown, busy } from '../utils/runtime.js';
import { jobKey } from '../validators/requests.js';
import { parse } from '../middleware/validate.js';
export const get = async (req, res) => res.json(await sessions.getSession(req.owner, req.sid));
export const create = async (req, res) =>
  res.status(201).json(await sessions.createSession(req.owner, req.input));
export const submit = async (req, res) =>
  res.status(201).json(await sessions.saveAnswer(req.owner, req.sid, req.input));
export const report = async (req, res) => res.json(await sessionReport(req.owner, req.sid));
export const remove = async (req, res) => {
  await removeSession(req.owner, req.sid);
  res.json({ deleted: true });
};
export const progress = async (req, res) =>
  res.json({ sessions: await sessions.progress(req.owner) });
export async function begin(req, res) {
  const key = parse(jobKey, req.get('Idempotency-Key'));
  res.status(202).json(await beginJob(req.owner, key, req.input));
}
export async function state(req, res) {
  res.json(await jobState(req.owner, parse(jobKey, req.params.key)));
}
let streams = 0;
export async function stream(req, res) {
  const key = parse(jobKey, req.params.key);
  if (streams >= 40) throw busy();
  streams++;
  try {
    let previous = '',
      last = 0;
    for (let i = 0; i < 100 && !req.clientSignal.aborted && !shutdown.signal.aborted; i++) {
      const info = await jobState(req.owner, key);
      if (!res.headersSent)
        res.set({
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-store, no-transform',
          'X-Accel-Buffering': 'no',
        });
      if (info.stage !== previous || info.status !== 'pending') {
        res.write('data: ' + JSON.stringify(info) + '\n\n');
        previous = info.stage;
        last = Date.now();
      } else if (Date.now() - last > 12000) {
        res.write(': waiting\n\n');
        last = Date.now();
      }
      if (info.status !== 'pending') break;
      await wait(1300, undefined, { signal: req.clientSignal }).catch(() => {});
    }
    res.end();
  } finally {
    streams--;
  }
}
