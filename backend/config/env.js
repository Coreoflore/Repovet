import { z } from 'zod';

const int = (n, min = 1, max = 3_600_000) => z.coerce.number().int().min(min).max(max).default(n);
const mode = (def) => z.enum(['none', 'medium', 'high']).default(def);
const provider = z.enum(['groq', 'nvidia']);
const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: int(5000, 1, 65535),
  TRUST_PROXY: int(0, 0, 8),
  CORS_ORIGIN: z
    .string()
    .default(
      'http://localhost:5173,http://127.0.0.1:5173,https://repovet.com,https://www.repovet.com'
    )
    .transform((s) => s.split(',').map((o) => o.trim()))
    .pipe(z.array(z.url({ protocol: /^https?$/ }))),
  MONGODB_MAX_POOL_SIZE: int(10, 1, 100),
  MONGODB_MIN_POOL_SIZE: int(0, 0, 100),
  MONGODB_SELECTION_TIMEOUT_MS: int(10000),
  MONGODB_CONNECT_RETRIES: int(5, 1, 10),
  LLM_PROVIDER: provider.default('groq'),
  LLM_REVIEW_PROVIDER: provider.optional(),
  LLM_FALLBACK_ENABLED: bool.default(false),
  LLM_FALLBACK_PROVIDER: provider.default('groq'),
  NVIDIA_BASE_URL: z
    .url({ protocol: /^https$/ })
    .default('https://integrate.api.nvidia.com/v1')
    .refine((s) => {
      const u = new URL(s);
      return !u.username && !u.password && !u.search && !u.hash;
    }),
  NVIDIA_MODEL: z.string().min(1).default('nvidia/nemotron-3-ultra-550b-a55b'),
  NVIDIA_ACCESS_MODE: z.enum(['trial', 'approved']).default('trial'),
  GROQ_MODEL: z.string().min(1).default('openai/gpt-oss-120b'),
  GROQ_TIMEOUT_MS: int(45000),
  LLM_REASONING_ANALYSIS: mode('medium'),
  LLM_REASONING_REPOSITORY: mode('high'),
  LLM_REASONING_QUESTIONS: mode('medium'),
  LLM_REASONING_REFINEMENT: mode('none'),
  LLM_REASONING_REPORT: mode('high'),
  LLM_REASONING_REPAIR: mode('none'),
  LLM_REASONING_FOLLOWUP: mode('none'),
  LLM_MAX_CONCURRENCY: int(2, 1, 32),
  LLM_MAX_QUEUE_SIZE: int(10, 0, 100),
  LLM_QUEUE_TIMEOUT_MS: int(10000),
  LLM_REQUEST_TIMEOUT_MS: int(45000),
  LLM_WORKFLOW_TIMEOUT_MS: int(90000),
  LLM_MAX_ATTEMPTS: int(3, 1, 5),
  LLM_JSON_REPAIR_ATTEMPTS: int(1, 0, 1),
  LLM_RETRY_BASE_MS: int(750),
  LLM_RETRY_MAX_MS: int(8000),
  LLM_INPUT_USD_PER_MILLION: z.coerce.number().nonnegative().optional(),
  LLM_OUTPUT_USD_PER_MILLION: z.coerce.number().nonnegative().optional(),
  QUESTION_COUNT: int(6, 3, 10),
  MAX_REPOSITORIES: int(5, 1, 5),
  MAX_RESUME_CHARACTERS: int(200000, 1, 200000),
  MAX_ANSWER_CHARACTERS: int(50000, 1, 50000),
  GITHUB_TIMEOUT_MS: int(8000),
  GITHUB_TOTAL_TIMEOUT_MS: int(20000),
  GITHUB_MAX_CONCURRENCY: int(3, 1, 8),
  GITHUB_CACHE_TTL_SECONDS: int(600, 0, 3600),
  GITHUB_CACHE_MAX_ENTRIES: int(100, 0, 500),
  UPLOAD_MAX_BYTES: int(10485760, 1, 10485760),
  UPLOAD_PARSE_TIMEOUT_MS: int(12000),
  UPLOAD_MAX_CONCURRENCY: int(2, 1, 8),
  SESSION_RETENTION_DAYS: int(0, 0, 3650),
  SESSION_REPORT_LEASE_MS: int(120000),
  SMTP_CONNECTION_TIMEOUT_MS: int(8000),
  SMTP_SOCKET_TIMEOUT_MS: int(15000),
  SMTP_PORT: int(587, 1, 65535),
  SMTP_SECURE: bool.default(false),
  DISCORD_TIMEOUT_MS: int(3000),
  SHUTDOWN_TIMEOUT_MS: int(10000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error', 'silent']).default('info'),
  RATE_LIMIT_STORE: z.enum(['memory', 'mongo']).default('memory'),
});
export function config(source) {
  const env = schema.safeParse(
    Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''))
  );
  if (!env.success)
    throw Error(
      'Invalid configuration: ' + env.error.issues.map((i) => i.path.join('.')).join(', ')
    );
  const c = env.data;
  if (c.MONGODB_MIN_POOL_SIZE > c.MONGODB_MAX_POOL_SIZE) throw Error('Invalid MongoDB pool sizes');
  if (c.SESSION_REPORT_LEASE_MS <= c.LLM_WORKFLOW_TIMEOUT_MS)
    throw Error('SESSION_REPORT_LEASE_MS must exceed workflow timeout');
  if (c.NODE_ENV === 'production') {
    c.CORS_ORIGIN = c.CORS_ORIGIN.filter((o) => o.startsWith('https://'));
    if (!c.CORS_ORIGIN.length) throw Error('Set HTTPS CORS_ORIGIN for production');
  }
  return Object.freeze(c);
}
export const env = config(process.env);
