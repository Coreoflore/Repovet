import { env } from '../config/env.js';
import { busy } from '../utils/runtime.js';
// Reserve capacity before multer begins buffering, including slow connections.
let active = 0;
export function uploadSlot(_req, res, next) {
  if (active >= env.UPLOAD_MAX_CONCURRENCY) return next(busy());
  active++;
  res.once('close', () => {
    active--;
  });
  next();
}
