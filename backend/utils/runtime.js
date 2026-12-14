import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
import { env } from '../config/env.js';
export const trace = new AsyncLocalStorage();
export const log = pino({
  level: env.LOG_LEVEL,
  base: undefined,
  mixin: () => ({ requestId: trace.getStore()?.id }),
});
export class AppError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
export const busy = () =>
  new AppError(503, 'BUSY', 'The service is busy. Please try again shortly.');
export const timeout = () =>
  new AppError(504, 'TIMEOUT', 'The operation took too long. Please try again.');
export const missing = () =>
  new AppError(
    404,
    'NOT_FOUND',
    'Session unavailable. Open it in the original browser or check the link.'
  );
export const conflict = (message = 'The session changed. Reopen it to continue.') =>
  new AppError(409, 'CONFLICT', message);
export const running = new Set();
export function track(promise) {
  running.add(promise);
  const end = () => running.delete(promise);
  promise.then(end, end);
  return promise;
}
export const shutdown = new AbortController();
export function deadline(ms, signal) {
  return AbortSignal.any([shutdown.signal, AbortSignal.timeout(ms), ...(signal ? [signal] : [])]);
}
