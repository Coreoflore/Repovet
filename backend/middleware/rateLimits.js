import mongoose from 'mongoose';
import { rateLimit } from 'express-rate-limit';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { notify } from '../services/discordService.js';
const counter = new mongoose.Schema(
  { _id: String, hits: Number, expires: Date },
  { versionKey: false }
);
counter.index({ expires: 1 }, { expireAfterSeconds: 0 });
export const Counter = mongoose.model('RateCounter', counter);
export class MongoStore {
  constructor(prefix, ms) {
    this.prefix = prefix;
    this.ms = ms;
  }
  key(ip, window = Math.floor(Date.now() / this.ms)) {
    return this.prefix + ':' + window + ':' + createHash('sha256').update(ip).digest('hex');
  }
  async increment(ip) {
    const window = Math.floor(Date.now() / this.ms);
    const resetTime = new Date((window + 1) * this.ms);
    const row = await Counter.findOneAndUpdate(
      { _id: this.key(ip, window) },
      { $inc: { hits: 1 }, $setOnInsert: { expires: resetTime } },
      { new: true, upsert: true }
    ).lean();
    return { totalHits: row.hits, resetTime };
  }
  async decrement(ip) {
    await Counter.updateOne({ _id: this.key(ip) }, { $inc: { hits: -1 } });
  }
  async resetKey(ip) {
    await Counter.deleteOne({ _id: this.key(ip) });
  }
}
export function limiter(name, limit, minutes) {
  const windowMs = minutes * 60000;
  return rateLimit({
    limit,
    windowMs,
    standardHeaders: true,
    legacyHeaders: false,
    ...(env.RATE_LIMIT_STORE === 'mongo' ? { store: new MongoStore(name, windowMs) } : {}),
    handler: (_req, res) => {
      notify('limited');
      res
        .status(429)
        .json({ error: 'Too many requests. Please try again later.', code: 'RATE_LIMITED' });
    },
  });
}
export const general = limiter('api', 100, 5);
export const upload = limiter('upload', 8, 15);
export const create = limiter('create', 5, 15);
export const report = limiter('report', 8, 15);
export const contact = limiter('contact', 3, 60);
export const answer = limiter('answer', 30, 5);
export const events = limiter('events', 20, 5);
