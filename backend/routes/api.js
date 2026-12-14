import express from 'express';
import mongoose from 'mongoose';
import { uploadSlot } from '../middleware/uploadSlot.js';
import { uploadResume } from '../services/uploadService.js';
import { owner, identify, requireOwner } from '../middleware/sessionOwner.js';
import { asyncHandler as run } from '../middleware/asyncHandler.js';
import { validate, parse } from '../middleware/validate.js';
import * as limits from '../middleware/rateLimits.js';
import * as schemas from '../validators/requests.js';
import * as input from '../controllers/input.js';
import * as sessions from '../controllers/sessions.js';
import { AppError } from '../utils/runtime.js';
export { guardReportAgainstWeakAnswers, normalizeQuestionText } from '../services/assessment.js';

const router = express.Router();
const requireDatabase = (_req, _res, next) => {
  if (mongoose.connection.readyState !== 1)
    throw new AppError(503, 'DATABASE', 'The database is unavailable. Please try again later.');
  next();
};
const checkId = (req, _res, next) => {
  req.sid = parse(schemas.id, req.params).id;
  next();
};
const scoped = [requireDatabase, requireOwner, checkId];
router.get('/health', (_req, res) =>
  res.json({ ok: true, database: mongoose.connection.readyState === 1 })
);
router.use(owner, (req, _res, next) => {
  parse(schemas.empty, req.query);
  next();
});
router.post('/upload-resume', limits.upload, uploadSlot, uploadResume, run(input.upload));
router.post('/contact', limits.contact, validate(schemas.contact), run(input.contact));
router.get('/owner', identify, (req, res) => res.json({ recoveryId: req.owner }));
router.get('/progress', requireDatabase, requireOwner, run(sessions.progress));
router.post(
  '/sessions',
  limits.create,
  requireDatabase,
  identify,
  validate(schemas.session),
  run(sessions.create)
);
router.post(
  '/sessions/jobs',
  limits.create,
  requireDatabase,
  identify,
  validate(schemas.session),
  run(sessions.begin)
);
router.get(
  '/sessions/jobs/:key/events',
  limits.events,
  requireDatabase,
  requireOwner,
  run(sessions.stream)
);
router.get('/sessions/jobs/:key', requireDatabase, requireOwner, run(sessions.state));
router.get('/sessions/:id', ...scoped, run(sessions.get));
router.post(
  '/sessions/:id/answer',
  limits.answer,
  ...scoped,
  validate(schemas.answer),
  run(sessions.submit)
);
router.post(
  '/sessions/:id/report',
  limits.report,
  ...scoped,
  validate(schemas.empty),
  run(sessions.report)
);
router.delete('/sessions/:id', ...scoped, validate(schemas.empty), run(sessions.remove));
export default router;
