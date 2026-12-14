import { env } from '../../config/env.js';
export function retryDelay(error, attempt, random = Math.random) {
  const raw = error?.headers?.get?.('retry-after') ?? error?.headers?.['retry-after'];
  const ms = raw
    ? Number.isFinite(Number(raw))
      ? Number(raw) * 1000
      : Date.parse(raw) - Date.now()
    : 0;
  return Math.max(
    ms || 0,
    Math.ceil(random() * Math.min(env.LLM_RETRY_MAX_MS, env.LLM_RETRY_BASE_MS * 2 ** attempt))
  );
}
export function transient(error) {
  return (
    [408, 429, 502, 503, 504].includes(error?.status) ||
    [
      'APIConnectionError',
      'APIConnectionTimeoutError',
      'TimeoutError',
      'AbortError',
      'APIUserAbortError',
    ].includes(error?.constructor?.name)
  );
}
