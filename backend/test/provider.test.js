import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { runJson } from '../services/llm/client.js';
import { readCompletion, parseJson } from '../services/llm/parse.js';
import { thinking, nvidia } from '../services/llm/providers/nvidia.js';
import { retryDelay } from '../services/llm/retry.js';
import { gate } from '../services/llm/concurrency.js';
import { generateQuestions, generateCandidateAnalysis } from '../services/aiService.js';
import { minimize } from '../utils/redact.js';
const ok = { choices: [{ message: { content: '{"ok":true}', reasoning_content: 'internal' } }] };
const schema = z.strictObject({ ok: z.boolean() });
test('raw and streaming responses discard all internal reasoning', async () => {
  async function* stream() {
    yield { choices: [] };
    for (const delta of [
      { reasoning_content: 'private' },
      { content: '{"ok":' },
      { content: 'true}' },
    ])
      yield { choices: [{ delta }] };
  }
  for (const response of [ok, stream()])
    assert.equal(JSON.stringify(await readCompletion(response)), '{"value":{"ok":true}}');
  assert.equal(parseJson('```json\n{"ok":true}\n```').ok, true);
  for (const v of ['{"ok":true}{}', '{"ok":true} end', '[]', '<think>private</think>{"ok":true}'])
    assert.throws(() => parseJson(v));
});
test('NVIDIA trial gate and mode mapping', async () => {
  assert.deepEqual(thinking('medium'), { enable_thinking: true, medium_effort: true });
  assert.equal(thinking('none').enable_thinking, false);
  assert.equal(thinking('high').medium_effort, false);
  if (process.env.NVIDIA_ACCESS_MODE !== 'approved')
    await assert.rejects(nvidia({}), { code: 'TRIAL_ONLY' });
});
test('bounded transient retries, static roles and no retries on auth errors', async () => {
  let n = 0;
  const transport = async ({ messages }) => {
    assert.deepEqual(
      messages.map((m) => m.role),
      ['system', 'user']
    );
    if (!n++) throw Object.assign(Error(), { status: 503 });
    return ok;
  };
  assert.equal((await runJson('analysis', 'schema', {}, schema, { transport })).ok, true);
  assert.equal(n, 2);
  n = 0;
  await assert.rejects(
    runJson('report', 'schema', {}, schema, {
      transport: async () => {
        n++;
        throw Object.assign(Error(), { status: 401 });
      },
    })
  );
  assert.equal(n, 1);
  assert.equal(
    retryDelay({ headers: { 'retry-after': '3' } }, 0, () => 0),
    3000
  );
});
test('one malformed response gets one corrective pass and no invented fields', async () => {
  let calls = 0;
  await assert.rejects(
    generateCandidateAnalysis('Resume', [], 'Role', [], {
      ask: async () => {
        calls++;
        return {};
      },
    }),
    { code: 'INCOMPLETE_AI' }
  );
  assert.equal(calls, 2);
});
test('valid questions skip refinement while missing counts and duplicates are repaired or rejected', async () => {
  const good = [
    'How did you test the queue?',
    'What was the tradeoff with postgres?',
    'Which requests required a retry?',
  ].map((text, i) => ({
    text,
    type: 'technical',
    targets: ['API'],
    difficulty: i ? 'medium' : 'easy',
  }));
  for (const count of [0, 1, 3]) {
    let calls = 0;
    const result = await generateQuestions({}, 3, [], [], 'My role', {
      ask: async (system, user) => {
        assert.ok(!system.includes('My role'));
        assert.ok(user.includes('My role'));
        return { questions: ++calls === 1 ? good.slice(0, count) : good };
      },
    });
    assert.equal(result.length, 3);
    assert.equal(calls, count === 3 ? 1 : 2);
  }
  let calls = 0;
  const result = await generateQuestions({}, 3, [], [], 'role', {
    ask: async () => ({ questions: ++calls === 1 ? [good[0], good[0], good[2]] : good }),
  });
  assert.equal(calls, 2);
  assert.deepEqual(result, good);
  await assert.rejects(
    generateQuestions({}, 3, [], [], 'role', { ask: async () => ({ questions: 'bad' }) })
  );
});
test('minimize contact information and keep admission bounded', async () => {
  assert.ok(!minimize('alex@example.org +91 98765 43210').includes('alex'));
  const run = gate(1, 0, 500);
  let release;
  const current = run(() => new Promise((resolve) => (release = resolve)));
  await assert.rejects(
    run(async () => {}),
    { code: 'BUSY' }
  );
  release();
  await current;
});
