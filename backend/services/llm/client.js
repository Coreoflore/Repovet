import { setTimeout as sleep } from 'node:timers/promises';
import { env } from '../../config/env.js';
import { AppError, deadline, log, timeout } from '../../utils/runtime.js';
import { nvidia } from './providers/nvidia.js';
import { groq, keys } from './providers/groq.js';
import { readCompletion, messagesFor } from './parse.js';
import { retryDelay, transient } from './retry.js';
import { gate } from './concurrency.js';
import { pack, budgets } from './context.js';
const admit = gate(env.LLM_MAX_CONCURRENCY, env.LLM_MAX_QUEUE_SIZE, env.LLM_QUEUE_TIMEOUT_MS);
export function providerFor(stage, settings = env) {
  if (stage === 'repository' || stage === 'report')
    return settings.LLM_REVIEW_PROVIDER ?? settings.LLM_PROVIDER;
  return settings.LLM_PROVIDER;
}
export function aiReady(settings = env) {
  return [settings.LLM_PROVIDER, providerFor('report', settings)].every((provider) =>
    provider === 'groq'
      ? keys().length > 0
      : !!process.env.NVIDIA_API_KEY?.trim() && settings.NVIDIA_ACCESS_MODE === 'approved'
  );
}
export function workflow() {
  return {
    signal: deadline(env.LLM_WORKFLOW_TIMEOUT_MS),
    end: Date.now() + env.LLM_WORKFLOW_TIMEOUT_MS,
    metrics: [],
  };
}
export async function runJson(
  stage,
  system,
  payload,
  schema,
  {
    work = workflow(),
    ask,
    provider = providerFor(stage),
    synthetic = false,
    transport,
    stream = false,
    check = () => '',
  } = {}
) {
  const data = await pack(stage, system, payload);
  let correction = '',
    repairs = 0,
    selected = provider;
  const model = () =>
    selected === 'offline' ? 'fixture' : selected === 'nvidia' ? env.NVIDIA_MODEL : env.GROQ_MODEL;
  for (let i = 0; i < env.LLM_MAX_ATTEMPTS; i++) {
    if (work.signal.aborted) throw timeout();
    const messages = messagesFor(system + correction, data);
    const mode = correction
      ? env.LLM_REASONING_REPAIR
      : env['LLM_REASONING_' + stage.toUpperCase()];
    let signal,
      start = Date.now();
    try {
      const result = await admit(async () => {
        signal = deadline(env.LLM_REQUEST_TIMEOUT_MS, work.signal);
        if (ask) return { value: await ask(messages[0].content, data) };
        const call = transport ?? (selected === 'nvidia' ? nvidia : groq);
        return readCompletion(
          await call({
            messages,
            mode,
            maxTokens: correction ? 8192 : budgets[stage][1],
            attempt: i,
            signal,
            synthetic,
            stream,
          })
        );
      }, work.signal);
      const { input, output } = result;
      const costUsd =
        Number.isFinite(input + output) &&
        env.LLM_INPUT_USD_PER_MILLION != null &&
        env.LLM_OUTPUT_USD_PER_MILLION != null &&
        selected === env.LLM_PROVIDER
          ? (input * env.LLM_INPUT_USD_PER_MILLION + output * env.LLM_OUTPUT_USD_PER_MILLION) / 1e6
          : undefined;
      const metric = {
        stage,
        attempts: i + 1,
        provider: selected,
        model: model(),
        ms: Date.now() - start,
        input,
        output,
        costUsd,
      };
      work.metrics.push(metric);
      log.info(metric, 'Inference');
      const parsed = schema.safeParse(result.value);
      const fields = parsed.success
        ? ''
        : parsed.error.issues
            .slice(0, 6)
            .map((issue) => issue.path.join('.'))
            .filter(Boolean)
            .join(', ');
      const reason = parsed.success
        ? check(parsed.data)
        : 'Recheck required fields, counts, types and score totals. ' +
          (fields ? 'Check ' + fields + '.' : '');
      if (!reason) return parsed.data;
      correction = '\nYour previous response was incomplete. ' + reason;
    } catch (error) {
      if (error instanceof AppError) throw error;
      if (work.signal.aborted) throw timeout();
      if (
        error.code === 'INVALID_JSON' ||
        error.error?.error?.code === 'json_validate_failed' ||
        error.code === 'json_validate_failed'
      ) {
        correction = '\nYour previous response was not valid JSON. Return exactly one JSON object.';
      } else {
        const mayRetry = signal?.aborted || transient(error);
        log.warn(
          {
            stage,
            provider: selected,
            status: Number(error.status) || undefined,
            ms: Date.now() - start,
          },
          'Inference failed'
        );
        if (!mayRetry || i + 1 >= env.LLM_MAX_ATTEMPTS) {
          if (signal?.aborted) throw timeout();
          throw new AppError(
            mayRetry ? 503 : 502,
            'PROVIDER_FAILURE',
            'AI service unavailable. Please try again later.'
          );
        }
        const delay = retryDelay(error, i);
        if (delay >= work.end - Date.now()) throw timeout();
        if (env.LLM_FALLBACK_ENABLED && !synthetic && i + 2 === env.LLM_MAX_ATTEMPTS)
          selected = env.LLM_FALLBACK_PROVIDER;
        await sleep(delay, undefined, { signal: work.signal }).catch(() => {
          throw timeout();
        });
        continue;
      }
    }
    if (++repairs > env.LLM_JSON_REPAIR_ATTEMPTS) break;
  }
  throw new AppError(
    502,
    stage === 'report' ? 'INCOMPLETE_REPORT' : 'INCOMPLETE_AI',
    stage === 'report'
      ? 'The analysis was incomplete. Your answers are saved. Please retry the report.'
      : 'Could not prepare a complete interview. Please try again.'
  );
}
