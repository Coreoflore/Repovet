import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAnswerText } from '../services/answerService.js';
import { guardReportAgainstWeakAnswers } from '../services/assessment.js';
import { summarizeAnswerQuality } from '../services/answerService.js';
test('meaningful code and Markdown indentation never cap a score', () => {
  for (const n of [2, 8, 20]) {
    const answerText =
      'I used a transaction to ensure the payment and order updates either both commit or both fail.\n\n```js\nif (isPaid) {\n' +
      ' '.repeat(n) +
      'createOrder();\n}\n```';
    const quality = summarizeAnswerQuality([{ questionId: '0', answerText }]);
    assert.equal(quality.substantive_count, 1);
    assert.equal(
      guardReportAgainstWeakAnswers({ answer_reviews: [{ question_id: '0', score: 91 }] }, quality)
        .answer_reviews[0].score,
      91
    );
  }
});
test('concise, multilingual and qualified replies remain assessable', () => {
  for (const text of [
    'मैंने डेटाबेस में लेनदेन का इस्तेमाल किया।',
    'PostgreSQL prevents concurrent updates.',
    'I do not know the exact number, but I measured latency.',
    'x += 2;',
    '**Cache invalidation**',
  ]) {
    const result = evaluateAnswerText(text);
    assert.ok(result.substantive, text);
    assert.equal(result.accepted, result.substantive);
  }
  for (const text of ['IDK', 'No idea', '**pass**', 'aaaaaaa', 'the the the the the'])
    assert.equal(evaluateAnswerText(text).substantive, false, text);
});

test('short filler alone is distinct from a concrete technical term', () => {
  for (const text of ['OK, I am', 'okay so I', 'we used the']) {
    assert.equal(evaluateAnswerText(text).substantive, false, text);
  }
  for (const text of ['I used Redis', 'HTTP 409', 'OK, I am using transactions']) {
    assert.equal(evaluateAnswerText(text).substantive, true, text);
  }
});
