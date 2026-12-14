import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import { createApp } from '../app.js';
import { resume, input } from './fixtures.js';
import { session, answer } from '../validators/requests.js';
import { parseRepositoryUrl, fetchRepoMetadata } from '../services/githubService.js';
import { contactMessage } from '../services/mailService.js';
import { config } from '../config/env.js';
import { extractResumeText } from '../services/uploadService.js';

test('server validation preserves frontend limits without coercing malformed fields', () => {
  assert.equal(
    session.parse({
      ...input,
      repoUrls: ['http://github.com/demo/project.git', 'https://github.com/demo/project'],
    }).repoUrls.length,
    1
  );
  assert.equal(
    session.safeParse({ ...input, repoUrls: Array(6).fill('https://github.com/demo/test') })
      .success,
    false
  );
  assert.equal(session.safeParse({ ...input, questionCount: '3' }).success, false);
  for (const value of [null, false, {}, ' ', '2.5'])
    assert.equal(answer.safeParse({ questionId: value, answerText: 'valid' }).success, false);
  assert.equal(answer.parse({ questionId: 0, answerText: 'x'.repeat(50000) }).questionId, '0');
  assert.throws(() => config({ LLM_REQUEST_TIMEOUT_MS: 'abc' }));
});
test('upload boundary handles text PDF, DOCX, invalid signatures and absent files', async () => {
  const app = createApp();
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText(resume, { x: 25, y: 790, size: 11, lineHeight: 18 });
  const data = Buffer.from(await pdf.save());
  const result = await request(app).post('/api/upload-resume').attach('resume', data, 'resume.pdf');
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.ok(
    result.body.resumeText.includes('Checkout') || result.body.resumeText.includes('checkout')
  );
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
  );
  zip.file(
    'word/document.xml',
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      resume
        .split('\n')
        .map((t) => '<w:p><w:r><w:t>' + t + '</w:t></w:r></w:p>')
        .join('') +
      '</w:body></w:document>'
  );
  const docx = await zip.generateAsync({ type: 'nodebuffer' });
  const doc = await request(app).post('/api/upload-resume').attach('resume', docx, 'resume.docx');
  assert.equal(doc.status, 200, JSON.stringify(doc.body));
  assert.match(doc.body.resumeText, /checkout/);
  await request(app)
    .post('/api/upload-resume')
    .attach('resume', Buffer.from('wrong format'), 'resume.pdf')
    .expect(400);
  await request(app).post('/api/upload-resume').attach('resume', data, 'resume.txt').expect(400);
  await request(app).post('/api/upload-resume').expect(400);
  await assert.rejects(
    extractResumeText({ buffer: Buffer.from('PK\x03\x04oops'), originalname: 'test.docx' }),
    { code: 'INVALID_RESUME' }
  );
});
test('public repository metadata is checked before sampling and caching', async (t) => {
  for (const url of [
    '',
    'https://github.com/demo/project/subdir',
    'https://example.org/owner/repo',
  ])
    assert.equal(parseRepositoryUrl(url), null);
  const calls = [];
  let hidden = true;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url);
    assert.equal(new URL(url).origin, 'https://api.github.com');
    assert.equal(options.redirect, 'error');
    if (url.endsWith('/languages')) return Response.json({ JavaScript: 500 });
    if (url.includes('/git/trees/'))
      return Response.json({
        truncated: true,
        tree: ['node_modules/fixture/index.js', 'dist/app.js', '.env.example', 'src/main.js'].map(
          (path) => ({ type: 'blob', path, size: 20 })
        ),
      });
    if (url.includes('/contents/') || url.endsWith('/readme')) return new Response('Example');
    return Response.json({
      name: 'project',
      full_name: 'demo/project',
      default_branch: 'main',
      private: hidden,
      pushed_at: 'sample',
    });
  });
  const url = 'https://github.com/demo/project';
  await assert.rejects(fetchRepoMetadata(url), { code: 'REPO_PRIVATE' });
  assert.equal(calls.length, 1);
  hidden = false;
  const repo = await fetchRepoMetadata(url);
  assert.deepEqual(Object.keys(repo.keyFiles), ['src/main.js']);
  assert.ok(repo.coverage.truncated);
  const before = calls.length;
  await fetchRepoMetadata(url);
  assert.equal(calls.length, before + 1);
});
test('errors are JSON, contact delivery failures remain explicit, and no user HTML is rendered', async () => {
  delete process.env.EMAIL_PASS;
  delete process.env.DISCORD_WEBHOOK_URL;
  const form = { name: 'Alex', email: 'alex@example.org', message: 'My question' };
  assert.equal(contactMessage(form).html, undefined);
  const app = createApp();
  await request(app).get('/api/not-a-route').expect(404).expect('Content-Type', /json/);
  await request(app).get('/api/health').set('Origin', 'https://example.org').expect(403);
  const health = await request(app).get('/api/health').expect(200);
  assert.ok(health.headers['x-request-id']);
  assert.ok(!health.headers['x-powered-by']);
  await request(app)
    .post('/api/contact')
    .send({ ...form, name: {} })
    .expect(400);
  const result = await request(app).post('/api/contact').send(form).expect(500);
  assert.equal(result.body.code, 'MAIL_FAILED');
  assert.ok(!JSON.stringify(result.body).includes(form.email));
});
