import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeAI, questions } from './fixtures.js';

// Test files run in independent processes. Do not load local .env or connect to a service.
process.env.LLM_PROVIDER = 'groq';
process.env.LLM_REVIEW_PROVIDER = 'nvidia';
process.env.NVIDIA_ACCESS_MODE = 'trial';
process.env.GROQ_API_KEY = 'groq-fixture-key';
process.env.NVIDIA_API_KEY = 'nvidia-fixture-key';
const { config, env } = await import('../config/env.js');
const { aiReady, providerFor, runJson } = await import('../services/llm/client.js');
const { analysis } = await import('../services/llm/schemas.js');
const { benchmark } = await import('../scripts/compareModels.js');

test('review override selects only repository analysis and grading', () => {
  for (const stage of ['repository', 'report']) {
    assert.equal(providerFor(stage), 'nvidia');
    assert.equal(providerFor(stage, config({})), 'groq');
  }
  for (const stage of ['analysis', 'questions', 'refinement', 'followup'])
    assert.equal(providerFor(stage), 'groq');
  assert.equal(
    providerFor('report', config({ LLM_PROVIDER: 'nvidia', LLM_REVIEW_PROVIDER: '' })),
    'nvidia'
  );
  assert.throws(() => config({ LLM_REVIEW_PROVIDER: 'invalid' }));
  assert.equal(aiReady(config({})), true);
  assert.equal(aiReady(), false);
  assert.equal(aiReady({ ...env, NVIDIA_ACCESS_MODE: 'approved' }), true);
});

test('trial review routes never transmit interview data', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => {
    throw Error('Unexpected request');
  });
  for (const stage of ['repository', 'report']) {
    await assert.rejects(runJson(stage, 'Only JSON', { input: 'synthetic test' }, analysis), {
      code: 'TRIAL_ONLY',
    });
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('the comparison pins each SDK, generates different questions and grades identical inputs', async (t) => {
  const reports = [],
    calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const host = new URL(url).hostname;
    calls.push(host);
    const payload = JSON.parse(init.body);
    const data = JSON.parse(payload.messages[1].content);
    const response = fakeAI(payload);
    if (data.interview) reports.push(data.interview);
    if (response.questions && !data.last_answer)
      response.questions = response.questions.map((q) => ({
        ...q,
        text: q.text + ' (' + host + ')',
      }));
    return Response.json({
      choices: [
        {
          message: { content: JSON.stringify(response), reasoning_content: 'hidden-fixture' },
          finish_reason: 'stop',
        },
      ],
    });
  });
  const rows = [];
  assert.equal(await benchmark('compare', { quick: true, emit: (row) => rows.push(row) }), true);
  assert.deepEqual(calls, [
    ...Array(4).fill('api.groq.com'),
    ...Array(4).fill('integrate.api.nvidia.com'),
  ]);
  assert.equal(reports.length, 2);
  assert.deepEqual(reports[0], reports[1]);
  assert.deepEqual(
    reports[0].map((q) => q.question),
    questions.map((q) => q.text)
  );
  assert.equal(rows.length, 6);
  assert.ok(rows.every((row) => row.metrics.every((metric) => metric.provider === row.provider)));
  assert.ok(rows.filter((row) => row.name === 'mixed').every((row) => row.verifiedQuotes === 3));
  assert.doesNotMatch(JSON.stringify(rows), /hidden-fixture|fixture-key/);
});
