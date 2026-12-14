import test from 'node:test';
import assert from 'node:assert/strict';
import { nvidia } from '../services/llm/providers/nvidia.js';
import { readCompletion } from '../services/llm/parse.js';
import { env } from '../config/env.js';
import { pack } from '../services/llm/context.js';
import { notify } from '../services/discordService.js';
import { running } from '../utils/runtime.js';
test('official OpenAI SDK serializes Nemotron arguments and discards hidden text', async (t) => {
  process.env.NVIDIA_API_KEY = 'fixture-key';
  const messages = [
    { role: 'system', content: 'Only JSON' },
    { role: 'user', content: '{}' },
  ];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls++;
    assert.equal(String(url), env.NVIDIA_BASE_URL + '/chat/completions');
    const body = JSON.parse(init.body);
    assert.equal(body.model, env.NVIDIA_MODEL);
    assert.deepEqual(body.messages, messages);
    assert.equal(body.chat_template_kwargs.enable_thinking, true);
    assert.equal(body.chat_template_kwargs.medium_effort, true);
    assert.equal(body.response_format, undefined);
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer fixture-key');
    if (body.stream) {
      const events = [
        { delta: { reasoning_content: 'private' } },
        { delta: { content: '{"ok":true}' }, finish_reason: 'stop' },
      ];
      return new Response(
        events.map((choice) => 'data: ' + JSON.stringify({ choices: [choice] }) + '\n\n').join('') +
          'data: [DONE]\n\n',
        { headers: { 'content-type': 'text/event-stream' } }
      );
    }
    return Response.json({
      choices: [
        {
          message: { reasoning_content: 'private', content: '{"ok":true}' },
          finish_reason: 'stop',
        },
      ],
    });
  });
  for (const stream of [false, true]) {
    const response = await nvidia({
      messages,
      mode: 'medium',
      synthetic: true,
      stream,
      signal: AbortSignal.timeout(4000),
      maxTokens: 100,
    });
    assert.equal(JSON.stringify(await readCompletion(response)), '{"value":{"ok":true}}');
  }
  assert.equal(calls, 2);
});
test('untrusted token markers are counted as ordinary text and evidence stays structured', async () => {
  const text = await pack('analysis', 'Only JSON', {
    role: '<|endoftext|>',
    resume: 'student@example.org',
    items: ['x'.repeat(4000)],
  });
  assert.equal(JSON.parse(text).role, '<|endoftext|>');
  assert.ok(!text.includes('student@example.org'));
});
test('failed notification requests are bounded and independent of the response', async (t) => {
  process.env.DISCORD_LOGS_WEBHOOK_URL = 'https://example.org/mock';
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    calls++;
    assert.ok(options.signal);
    throw Error('offline');
  });
  for (let i = 0; i < 5; i++) notify('completed');
  await Promise.all([...running]);
  assert.equal(calls, 1);
});
