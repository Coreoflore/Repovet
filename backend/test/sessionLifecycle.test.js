import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import Groq from 'groq-sdk';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApp } from '../app.js';
import { fakeAI, input, replies } from './fixtures.js';
import Session from '../models/Session.js';
import Candidate from '../models/Candidate.js';
import Answer from '../models/Answer.js';
import { recoverLegacy } from '../services/recoverLegacy.js';
import { resumeJobs } from '../services/setupService.js';
import { buildSessionReport } from '../services/reportGenerationService.js';
import { sweep } from '../services/sessionCleanupService.js';
import { MongoStore } from '../middleware/rateLimits.js';
import { setTimeout as sleep } from 'node:timers/promises';

test(
  'complete session lifecycle on standalone MongoDB',
  { skip: !process.env.MONGOMS_SYSTEM_BINARY, timeout: 55000 },
  async (t) => {
    const mongo = await MongoMemoryServer.create({
      binary: {
        systemBinary: process.env.MONGOMS_SYSTEM_BINARY,
        version: process.env.MONGOMS_VERSION || '8.0.12',
      },
    });
    t.after(async () => {
      await mongoose.disconnect();
      await mongo.stop();
    });
    await mongoose.connect(mongo.getUri());
    await Session.init();
    process.env.GROQ_API_KEYS = 'mock-only';
    delete process.env.DISCORD_LOGS_WEBHOOK_URL;
    delete process.env.DISCORD_WEBHOOK_URL;
    const app = createApp(),
      browser = request.agent(app);

    let calls = 0,
      reportHook;
    t.mock.method(Groq.Chat.Completions.prototype, 'create', async (payload) => {
      calls++;
      const raw = fakeAI(payload);
      if (raw.answer_reviews && reportHook) await reportHook();
      return { choices: [{ message: { content: JSON.stringify(raw) } }] };
    });
    const created = await browser
      .post('/api/sessions')
      .send({ ...input, adaptive: true })
      .expect(201);
    assert.equal(calls, 2);
    const id = created.body.sessionId,
      path = '/api/sessions/' + id;
    const { ownerHash } = await Session.findById(id).lean();
    await t.test('ownership and order checks', async () => {
      await request(app).get(path).expect(404);
      await request(app).delete(path).expect(404);
      const stranger = request.agent(app);
      await stranger.get('/api/owner').expect(200);
      await stranger.get(path).expect(404);
      await stranger.post(path + '/report').expect(404);
      await browser
        .post(path + '/answer')
        .send({ questionId: '1', answerText: replies[1] })
        .expect(409);
      await browser.post(path + '/report').expect(400);
    });
    const answer = (i) =>
      browser.post(path + '/answer').send({ questionId: String(i), answerText: replies[i] });
    await t.test(
      'duplicate answer is idempotent, follow-up stays in the question budget',
      async () => {
        const first = await answer(0).expect(201);
        assert.equal(first.body.questions[1].type, 'follow-up');
        assert.equal(first.body.questions.length, 3);
        assert.equal((await answer(0)).body.answerId, first.body.answerId);
        assert.equal((await browser.get(path)).body.answeredCount, 1);
        await answer(1).expect(201);
        await answer(2).expect(201);
        assert.equal((await Session.findById(id)).answerRevision, 3);
      }
    );
    await t.test(
      'lease prevents competing reports, concurrent writes and stale quotes',
      async () => {
        const start = Promise.withResolvers(),
          end = Promise.withResolvers();
        reportHook = () => {
          start.resolve();
          return end.promise;
        };
        const before = calls;
        const first = browser.post(path + '/report').then((r) => r);
        await start.promise;
        try {
          await assert.rejects(buildSessionReport(ownerHash, id), { statusCode: 409 });
          await browser
            .post(path + '/answer')
            .send({ questionId: '0', answerText: replies[2] })
            .expect(409);
        } finally {
          end.resolve();
          reportHook = null;
        }
        const r = await first;
        assert.equal(r.status, 200, JSON.stringify(r.body));
        assert.equal(r.body.answer_reviews[0].evidence_quote, replies[0]);
        await answer(1).expect(409);
        await browser.post(path + '/report').expect(200);
        assert.equal(calls, before + 1);
        const data = (await browser.get(path)).body;
        assert.equal(data.reportNeedsRetry, false);
        assert.equal(data.status, 'completed');
        assert.equal(data.resumeText, undefined);
        assert.equal(data.ownerHash, undefined);
        assert.equal((await browser.get('/api/progress')).body.sessions[0].scores[0], 82);
        await browser.delete(path).expect(200);
        await browser.get(path).expect(404);
      }
    );
    await t.test(
      'durable setup, progress stream, idempotency and expired worker recovery',
      async () => {
        const key = crypto.randomUUID();
        const launch = () =>
          browser.post('/api/sessions/jobs').set('Idempotency-Key', key).send(input);
        const job = await launch().expect(202);
        const jobUrl = '/api/sessions/jobs/' + key;
        const stream = await browser.get(jobUrl + '/events').expect(200);
        assert.match(stream.text, /"status":"ready"/);
        assert.equal((await launch()).body.sessionId, job.body.sessionId);
        const stored = await Session.findById(job.body.sessionId);
        await Session.updateOne(
          { _id: stored.id },
          { $set: { status: 'pending', jobLeaseUntil: new Date(0), stage: 'questions' } }
        );
        await resumeJobs();
        for (let i = 0; i < 50 && (await Session.findById(stored.id)).status !== 'ready'; i++)
          await sleep(50);
        assert.equal((await browser.get(jobUrl)).body.status, 'ready');
        await Session.updateOne({ _id: stored.id }, { $set: { expiresAt: new Date(0) } });
        await browser.get('/api/sessions/' + stored.id).expect(404);
        await sweep();
        assert.equal(await Session.countDocuments(), 0);
      }
    );
    await t.test(
      'legacy sessions need verified recovery, resume at the first gap and delete related records',
      async () => {
        const legacyId = new mongoose.Types.ObjectId();
        const person = await Candidate.create({ resumeText: input.resumeText });
        await Session.collection.insertOne({
          _id: legacyId,
          candidateId: person._id,
          targetRole: input.targetRole,
          status: 'ready',
          questions: created.body.questions,
          updatedAt: new Date(),
        });
        await Answer.create({ sessionId: legacyId, questionId: '1', answerText: replies[1] });
        const url = '/api/sessions/' + legacyId;
        await browser.get(url).expect(404);
        await recoverLegacy(legacyId.toString(), ownerHash);
        await assert.rejects(recoverLegacy(legacyId.toString(), ownerHash));
        const loaded = await browser.get(url).expect(200);
        assert.equal(loaded.body.answeredCount, 0);
        assert.equal(loaded.body.answers[0].answerText, replies[1]);
        const saved = await browser
          .post(url + '/answer')
          .send({ questionId: '0', answerText: replies[0] })
          .expect(201);
        assert.equal(saved.body.nextQuestionIndex, 2);
        assert.equal((await browser.get(url)).body.answeredCount, 2);
        await browser.delete(url).expect(200);
        assert.equal(await Candidate.countDocuments(), 0);
        assert.equal(await Answer.countDocuments(), 0);
      }
    );
    await t.test('independent processes share rate limits', async () => {
      const a = new MongoStore('a', 60000),
        b = new MongoStore('a', 60000);
      assert.equal((await a.increment('user')).totalHits, 1);
      assert.equal((await b.increment('user')).totalHits, 2);
    });
  }
);
