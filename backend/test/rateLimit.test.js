import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import express from 'express';
import { limiter } from '../middleware/rateLimits.js';
test('the isolated rate limit returns 429 and Retry-After without contacting the running application', async () => {
  delete process.env.DISCORD_LOGS_WEBHOOK_URL;
  const app = express();
  app.use(limiter('test', 2, 5));
  app.get('/', (_, res) => res.json({ ok: true }));
  await request(app).get('/').expect(200);
  await request(app).get('/').expect(200);
  const res = await request(app).get('/').expect(429);
  assert.equal(res.body.code, 'RATE_LIMITED');
  assert.ok(Number(res.headers['retry-after']) > 0);
});
