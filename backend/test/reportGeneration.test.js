import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import mongoose from 'mongoose';
import Groq from 'groq-sdk';
import router, { guardReportAgainstWeakAnswers } from '../routes/api.js';
import Session from '../models/Session.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { ownerHash } from '../middleware/sessionOwner.js';
import { generateFinalReport, normalizeFinalReport } from '../services/aiService.js';
import { hasCompleteReviews, reportContext } from '../services/reportService.js';
import { summarizeAnswerQuality } from '../services/answerService.js';

const answers = [
  'I split the API into billing and authentication modules so each team could test its own routes.',
  'I passed an error to the Express handler and checked the response in an integration test.',
  'I used a transaction to ensure the payment and order updates either both commit or both fail.',
].map((answerText, i) => ({ questionId: String(i), answerText }));
const quality = summarizeAnswerQuality(answers);
const session = {
  targetRole: 'Full-stack engineer',
  questions: [
    'How did you structure the API?',
    'How did you test failures?',
    'How did you avoid partial updates?',
  ].map((text) => ({ text })),
  candidate: { resumeText: 'Built a checkout API.' },
  answerQuality: quality,
};
const good = {
  recommended_level: 'Junior developer',
  strengths: ['You separated routing by domain.'],
  gaps: ['Explain what happens on rollback.'],
  next_steps: ['Write a failing transaction test.'],
  answer_reviews: answers.map(({ questionId, answerText }, i) => ({
    question_id: questionId,
    score: 71 + i,
    breakdown: { correctness: 30, relevance: 20, reasoning: 15, validation: 6 + i },
    feedback: 'Review the choice in question ' + (i + 1) + '.',
    evidence_quote: answerText,
  })),
  evidence: [],
};
const broken = {
  recommended_level: 'Insufficient evidence',
  answer_reviews: [],
  answer_quality: quality,
  gaps: ["0 answers did not provide enough substance to verify the candidate's claims."],
};

test('three detailed answers and zero model reviews never become a weakness', () => {
  assert.equal(quality.substantive_count, 3);
  const result = guardReportAgainstWeakAnswers(normalizeFinalReport({}), quality);
  assert.notEqual(result.recommended_level, 'Insufficient evidence');
  assert.deepEqual(result.gaps, []);
  assert.equal(hasCompleteReviews(result, 3), false);
  const low = guardReportAgainstWeakAnswers(
    { ...good, answer_reviews: good.answer_reviews.map((r) => ({ ...r, score: 30 })) },
    quality
  );
  assert.deepEqual(low.gaps, good.gaps);
});

test('large repositories and long early answers cannot displace later questions or answers', () => {
  const many = Array.from({ length: 10 }, (_, i) => ({
    questionId: String(i),
    answerText: 'start' + i + 'x'.repeat(49000) + 'end' + i,
  }));
  const data = reportContext(
    {
      ...session,
      questions: many.map((a) => ({ text: 'Q' + a.questionId })),
      repoData: [{ readme: 'R'.repeat(25000), keyFiles: { 'main.js': 'X'.repeat(50000) } }],
    },
    many.reverse()
  );
  assert.ok(JSON.stringify(data).length < 32000);
  assert.equal(data.interview.length, 10);
  data.interview.forEach(({ question_id, question, answer }, i) => {
    assert.equal(question_id, String(i));
    assert.equal(question, 'Q' + i);
    assert.ok(answer.startsWith('start' + i) && answer.endsWith('end' + i));
  });
});

test('one corrective prompt repairs missing reviews, reorders IDs and uses matching verbatim evidence', async () => {
  let calls = 0;
  const result = await generateFinalReport(session, answers, async (system, user) => {
    assert.deepEqual(
      JSON.parse(user).interview.map((x) => x.question_id),
      ['0', '1', '2']
    );
    if (++calls === 1) return broken;
    assert.match(system, /previous response was incomplete/);
    return { ...good, answer_reviews: [...good.answer_reviews].reverse() };
  });
  assert.equal(calls, 2);
  assert.deepEqual(
    result.answer_reviews.map((x) => x.score),
    [71, 72, 73]
  );
  assert.equal(result.evidence.length, 3);
  assert.equal(result.evidence[0].quote, answers[0].answerText);
});

test('reject malformed, duplicate or out-of-range IDs and missing marks, but preserve zero', async () => {
  for (const entry of [
    { question_id: 1 },
    { question_id: '99' },
    { question_id: '' },
    { score: null },
    { score: '' },
    { score: 101 },
    { score: false },
    { feedback: '' },
  ]) {
    const data = structuredClone(good);
    Object.assign(data.answer_reviews[0], entry);
    assert.equal(hasCompleteReviews(normalizeFinalReport(data, session, answers), 3), false);
  }
  const result = normalizeFinalReport(
    { report: { ...good, answer_reviews: good.answer_reviews.map((r) => ({ ...r, score: 0 })) } },
    session,
    answers
  );
  assert.equal(hasCompleteReviews(result, 3), true);
  let calls = 0;
  await assert.rejects(
    generateFinalReport(session, answers, async () => {
      calls++;
      return {};
    }),
    { code: 'INCOMPLETE_REPORT' }
  );
  assert.equal(calls, 2);
});

test('a quote cannot be borrowed from another answer or incorrectly attributed to a resume', () => {
  const data = structuredClone(good);
  data.answer_reviews[0].evidence_quote = answers[1].answerText;
  data.evidence = [
    { source: 'resume', claim: 'API', detail: 'Ownership', quote: answers[1].answerText },
  ];
  const result = normalizeFinalReport(data, session, answers);
  assert.equal(result.answer_reviews[0].evidence_quote, '');
  assert.equal(result.evidence[0].quote, '');
});

// Real router, isolated persistence and model. No live database, provider or webhook.
test('POST repairs the screenshot case, preserves data on failure and caches successful reviews', async (t) => {
  const id = '0123456789abcdef01234567';
  const token = 't'.repeat(43);
  const saved = {
    ...session,
    responses: answers,
    answerRevision: 3,
    reportRevision: 3,
    status: 'completed',
    finalReport: broken,
    updatedAt: new Date(),
  };
  let calls = 0,
    writes = 0;
  const original = process.env.GROQ_API_KEYS;
  process.env.GROQ_API_KEYS = 'report-fixture';
  t.after(() => {
    if (original === undefined) delete process.env.GROQ_API_KEYS;
    else process.env.GROQ_API_KEYS = original;
  });
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  t.after(() => {
    delete mongoose.connection.readyState;
  });
  t.mock.method(Session, 'findOne', (filter) => {
    assert.equal(filter.ownerHash, ownerHash(token));
    return {
      select() {
        return this;
      },
      lean: async () => ({ ...saved, _id: id }),
    };
  });
  t.mock.method(Session, 'updateOne', async (filter, change) => {
    assert.equal(filter._id, id);
    assert.equal(filter.ownerHash, ownerHash(token));
    if (change.$set?.finalReport) {
      assert.equal(filter.answerRevision, 3);
      assert.equal(filter.reportGenerationId, saved.reportGenerationId);
      writes++;
    }
    Object.assign(saved, change.$set);
    for (const key in change.$unset) delete saved[key];
    return { matchedCount: 1 };
  });
  t.mock.method(Groq.Chat.Completions.prototype, 'create', async () => {
    calls++;
    const content = calls === 1 ? 'invalid' : JSON.stringify(calls === 2 ? broken : good);
    return { choices: [{ message: { content } }] };
  });
  const app = express();
  app.use('/api', router);
  app.use(errorHandler);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  await once(server, 'listening');
  const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/sessions/' + id;
  const headers = { cookie: 'repovet-owner=' + token };
  const post = () => fetch(endpoint + '/report', { method: 'POST', headers });
  assert.equal((await (await fetch(endpoint, { headers })).json()).reportNeedsRetry, true);
  assert.equal((await post()).status, 502);
  assert.equal(calls, 2);
  assert.equal(writes, 0);
  assert.equal(saved.finalReport, broken);
  const result = await (await post()).json();
  assert.equal(result.answer_reviews.length, 3);
  assert.equal(result.answer_quality.substantive_count, 3);
  assert.equal(result.evidence.length, 3);
  assert.equal((await (await fetch(endpoint, { headers })).json()).reportNeedsRetry, false);
  assert.deepEqual(await (await post()).json(), result);
  assert.equal(calls, 3);
  assert.equal(writes, 1);
});
