import OpenAI from 'openai';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/runtime.js';
let client;
export function thinking(mode) {
  return mode === 'none'
    ? { enable_thinking: false }
    : { enable_thinking: true, medium_effort: mode === 'medium' };
}
export async function nvidia({
  messages,
  maxTokens,
  mode,
  signal,
  stream = false,
  synthetic = false,
}) {
  if (env.NVIDIA_ACCESS_MODE !== 'approved' && !synthetic)
    throw new AppError(503, 'TRIAL_ONLY', 'This AI provider is limited to synthetic evaluation.');
  if (!process.env.NVIDIA_API_KEY)
    throw new AppError(503, 'PROVIDER_CONFIG', 'AI provider unavailable.');
  client ??= new OpenAI({
    apiKey: process.env.NVIDIA_API_KEY,
    baseURL: env.NVIDIA_BASE_URL,
    maxRetries: 0,
    logLevel: 'off',
    fetchOptions: { redirect: 'error' },
  });
  return client.chat.completions.create(
    {
      model: env.NVIDIA_MODEL,
      messages,
      stream,
      chat_template_kwargs: thinking(mode),
      max_tokens: maxTokens,
      temperature: 0.6,
      top_p: 0.95,
    },
    { signal }
  );
}
