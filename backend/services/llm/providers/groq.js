import Groq from 'groq-sdk';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/runtime.js';
let clients;
export function keys() {
  const entries = Object.entries(process.env)
    .filter(([key]) => /^GROQ_API_KEY(_?\d+)?$/i.test(key))
    .map(([, v]) => v);
  return [
    ...new Set(
      [...(process.env.GROQ_API_KEYS || '').split(','), ...entries]
        .map((k) => k.trim())
        .filter(Boolean)
    ),
  ];
}
export async function groq({ messages, maxTokens, attempt, signal, stream = false }) {
  if (!clients?.length)
    clients = keys().map(
      (apiKey) =>
        new Groq({ apiKey, fetchOptions: { redirect: 'error' }, maxRetries: 0, logLevel: 'off' })
    );
  if (!clients.length) throw new AppError(503, 'PROVIDER_CONFIG', 'AI provider unavailable.');
  return clients[attempt % clients.length].chat.completions.create(
    {
      model: env.GROQ_MODEL,
      messages,
      temperature: 0.2,
      max_completion_tokens: maxTokens,
      response_format: { type: 'json_object' },
      stream,
    },
    { signal: AbortSignal.any([signal, AbortSignal.timeout(env.GROQ_TIMEOUT_MS)]) }
  );
}
