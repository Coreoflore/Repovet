import { createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { missing } from '../utils/runtime.js';
const production = env.NODE_ENV === 'production';
const key = production ? '__Host-repovet' : 'repovet-owner';
export const ownerHash = (token) =>
  createHash('sha256')
    .update(process.env.SESSION_OWNER_SECRET || '')
    .update('\0')
    .update(token)
    .digest('hex');
export function owner(req, res, next) {
  const cookie = req.headers.cookie
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(key + '='))
    ?.slice(key.length + 1);
  if (cookie && /^[a-zA-Z0-9_-]{43}$/.test(cookie)) req.owner = ownerHash(cookie);
  next();
}
export function identify(req, res, next) {
  if (!req.owner) {
    const token = randomBytes(32).toString('base64url');
    req.owner = ownerHash(token);
    res.cookie(key, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: production,
      path: '/',
      maxAge: 365 * 86400000,
    });
  }
  next();
}
export function requireOwner(req, res, next) {
  if (!req.owner) throw missing();
  next();
}
