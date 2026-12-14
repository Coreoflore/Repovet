// Synthetic inputs only. No user-supplied prompts, production sessions or database access.
import {
  generateCandidateAnalysis,
  generateQuestions,
  generateFinalReport,
  followUp,
} from '../services/aiService.js';
import { guardReportAgainstWeakAnswers } from '../services/assessment.js';
import { summarizeAnswerQuality } from '../services/answerService.js';
import { workflow } from '../services/llm/client.js';
import { keys } from '../services/llm/providers/groq.js';
import { input, questions, replies, fakeAI } from '../test/fixtures.js';

// Correct, confidently wrong, then partial. Check that the feedback catches the false success.
const mixed = [
  'I required a unique checkout ID in PostgreSQL. On a conflict I returned the stored order. I sent two simultaneous requests with the same ID and verified one row and matching responses.',
  'I return HTTP 200 and tell the customer the order was saved. I discard the request without writing it anywhere. This guarantees no orders are lost.',
  'I timed one checkout with a stopwatch and called that the average latency.',
];
const repoData = [
  {
    repository: { name: 'checkout', description: 'Synthetic checkout service' },
    languages: { JavaScript: 100 },
    keyFiles: {
      'orders.js':
        'export async function save(db, order) { return db.insertOrGetByCheckoutId(order); }',
      'schema.sql':
        'CREATE TABLE orders (id SERIAL PRIMARY KEY, checkout_id TEXT UNIQUE NOT NULL);',
    },
    readme: 'Two requests with the same checkout ID should return the same order.',
    coverage: { inspected: 2, partial: [] },
  },
];
const cases = [
  ['mixed', mixed],
  ['detailed', replies],
  ['short', ['I used a constraint.', 'I would retry.', 'I measured p95.']],
  [
    'code',
    ['const key = order.id;\nif (!seen.has(key)) {\n        save(order);\n}', ...replies.slice(1)],
  ],
  ['multilingual', ['मैंने दो अनुरोध एक साथ भेजकर जाँच की।', ...replies.slice(1)]],
  ['missing evidence', ['No idea', 'I do not know', 'pass']],
];
const run = (provider) => ({
  provider,
  synthetic: true,
  work: workflow(),
  ...(provider === 'offline'
    ? {
        transport: async (payload) => ({
          choices: [{ message: { content: JSON.stringify(fakeAI(payload)) } }],
        }),
      }
    : {}),
});
async function grade(name, texts, options) {
  const answers = texts.map((answerText, i) => ({ questionId: String(i), answerText }));
  const answerQuality = summarizeAnswerQuality(answers);
  // Setup questions vary by model. Always grade the same question/answer pairs.
  const generated = await generateFinalReport(
    {
      questions,
      answerQuality,
      targetRole: input.targetRole,
      repoData,
      candidate: { resumeText: input.resumeText },
    },
    answers,
    undefined,
    options
  );
  const result = guardReportAgainstWeakAnswers(generated, answerQuality);
  const scores = result.answer_reviews.map((r) => r.score);
  return {
    detailCount: answerQuality.substantive_count,
    scores,
    verifiedQuotes: result.answer_reviews.filter((r) => r.evidence_quote).length,
    ...(name === 'mixed' && options.provider !== 'offline'
      ? {
          correctAboveIncorrect: scores[0] > scores[1],
          partialAboveIncorrect: scores[2] > scores[1],
          incorrectAnswerFeedback: result.answer_reviews[1].feedback,
        }
      : {}),
  };
}
export async function benchmark(
  target = 'offline',
  { quick = false, emit = (row) => console.log(JSON.stringify(row)) } = {}
) {
  if (!['offline', 'nvidia', 'groq', 'compare'].includes(target))
    throw Error('Unknown benchmark provider.');
  let success = true;
  const providers = target === 'compare' ? ['groq', 'nvidia'] : [target];
  if (providers.includes('nvidia') && !process.env.NVIDIA_API_KEY?.trim())
    throw Error('Set NVIDIA_API_KEY locally before running the NVIDIA benchmark.');
  if (providers.includes('groq') && !keys().length)
    throw Error('Set GROQ_API_KEY locally before running the Groq benchmark.');

  async function measure(provider, name, task) {
    const options = run(provider);
    const start = performance.now();
    let result;
    try {
      result = await task(options);
    } catch (error) {
      // SDK errors can contain response bodies. Only print the service's normalized error code.
      result = { error: error.statusCode ? error.code : 'BENCHMARK_FAILED' };
      success = false;
    }
    emit({
      provider,
      name,
      elapsedMs: Math.round(performance.now() - start),
      metrics: options.work.metrics,
      ...result,
    });
    return !result.error;
  }

  for (const provider of providers) {
    const setupOK = await measure(provider, 'setup', async (options) => {
      const analysis = await generateCandidateAnalysis(
        input.resumeText,
        repoData,
        input.targetRole,
        [],
        options
      );
      const generated = await generateQuestions(
        analysis,
        3,
        repoData,
        [],
        input.targetRole,
        options
      );
      return {
        questionCount: generated.length,
        difficultyLevels: new Set(generated.map((q) => q.difficulty)).size,
      };
    });
    if (!setupOK) continue;
    await measure(provider, 'followup', async (options) => {
      const q = await followUp(input.targetRole, questions.slice(0, 1), mixed[0], options);
      return { question: q.text };
    });
    for (const [name, texts] of quick ? cases.slice(0, 1) : cases) {
      if (!(await measure(provider, name, (options) => grade(name, texts, options)))) break;
    }
  }

  return success;
}
