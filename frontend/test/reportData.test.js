import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detailCounts, reviewRows } from '../src/reportData.js';

test('a partial review stays with its question when answers arrive out of order', () => {
  const rows = reviewRows({
    questions: [{ text: 'First' }, { text: 'Second' }, { text: 'Third' }],
    answers: [
      { questionId: '2', answerText: 'C' },
      { questionId: '0', answerText: 'A' },
      { questionId: '1', answerText: 'B' },
    ],
    finalReport: {
      answer_reviews: [
        { question_id: '2', score: 100 },
        { question_id: '0', score: 0 },
        { question_id: '5', score: 97 },
      ],
    },
  });
  assert.deepEqual(
    rows.map(({ question, answer, score }) => [question.text, answer, score]),
    [
      ['First', 'A', 0],
      ['Second', 'B', null],
      ['Third', 'C', 100],
    ]
  );
});

test('missing IDs or invalid scores never turn into marks for question one', () => {
  const rows = reviewRows({
    questions: [{}, {}, {}],
    finalReport: {
      answer_reviews: [
        { question_id: '', score: 89 },
        { score: 99 },
        { question_id: '0', score: null },
        { question_id: '1', score: -2 },
        { question_id: '2', score: 101 },
      ],
    },
  });
  assert.deepEqual(
    rows.map((row) => row.score),
    [null, null, null]
  );
  assert.deepEqual(reviewRows({}), []);
});

test('history previews leave a gap for questions with no returned review', () => {
  const rows = reviewRows({
    finalReport: {
      answer_quality: { answered_count: 3, substantive_count: 2 },
      answer_reviews: [{ question_id: '1', score: '78' }],
    },
  });
  assert.deepEqual(
    rows.map((row) => row.score),
    [null, 78, null]
  );
});

test('a count of zero detailed answers differs from an unavailable count', () => {
  assert.deepEqual(detailCounts({ answered_count: 3, substantive_count: 0 }), {
    total: 3,
    detailed: 0,
  });
  assert.equal(detailCounts({ answered_count: 3 }), null);
  assert.equal(detailCounts({ answered_count: 3, substantive_count: 4 }), null);
  assert.equal(detailCounts(null), null);
});
