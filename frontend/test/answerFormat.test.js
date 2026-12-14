import assert from 'node:assert/strict';
import test from 'node:test';
import { formatForReading, isCodeSnippet } from '../src/answerFormat.js';

test('recovers pasted headings and adjacent labels without rewriting the answer', () => {
  const raw = [
    '1. Project Organization (Scalability & Maintainability)Rather than folders, I use modules.Clean Layering: Routes call services.',
    '2. RoutingI mount each router once.3. Middleware PipelineI validate first.Authentication & Authorization: Tokens expire.4. Centralized Error HandlingI pass the error to the handler.',
  ].join('\n');
  const formatted = formatForReading(raw);
  assert.deepEqual(formatted.match(/^#### .+$/gm), [
    '#### 1. Project Organization (Scalability & Maintainability)',
    '#### 2. Routing',
    '#### 3. Middleware Pipeline',
    '#### 4. Centralized Error Handling',
  ]);
  assert.ok(formatted.includes('modules.\n\n**Clean Layering:** Routes'));
  assert.ok(formatted.includes('**Authentication & Authorization:** Tokens'));
  assert.equal(formatted.replace(/[#*\s]/g, ''), raw.replace(/\s/g, ''));
  assert.equal(formatForReading(raw.replaceAll('&', '&amp;')), formatted.replaceAll('&', '&amp;'));
  assert.equal(formatForReading(formatted), formatted);
});

test('separates long prose at sentence boundaries and leaves a short answer alone', () => {
  const sentence =
    'I added a database constraint to enforce uniqueness even when requests arrive at the same time.';
  const paragraph = Array(6).fill(sentence).join(' ');
  assert.equal(formatForReading(sentence), sentence);
  const result = formatForReading(paragraph);
  assert.match(result, /\.\n\nI added/);
  assert.equal(result.replaceAll('\n\n', ' '), paragraph);
  assert.equal(
    formatForReading('problem: duplicate clicks. solution: a unique key. result: one order.'),
    '**problem:** duplicate clicks.\n\n**solution:** a unique key.\n\n**result:** one order.'
  );
});

test('recognizes bullets and leaves ordered lists, versions, addresses and indentation intact', () => {
  assert.equal(
    formatForReading('Checks: • retry • failure\n● success'),
    'Checks:\n- retry\n- failure\n- success'
  );
  for (const value of [
    '1. When I started, I had no tests.\n2. I added tests.\n3. Run the suite.',
    'I use Node.js 20.12. The score was 98.2. Good enough.',
    'I use https://example.com/status.2. No change.',
    '    1. RoutingI use a proxy.\n    Result: No edits here.',
    '### A heading\n#### A subheading\n- **Bold** text\n> Result: A quote.',
    'A `const` declaration. Result: A literal.',
    'Link: [Result: Data](https://example.org/result)',
    '| Step | Outcome |\n| --- | --- |\n| Result: Cool | OK |',
  ])
    assert.equal(formatForReading(value), value);
});

test('fenced and unclosed snippets are opaque even with a shorter fence inside', () => {
  const text = [
    '````js',
    '1. RoutingI call a function.',
    '```',
    'Result: Ready.',
    '````',
    '~~~',
    'Problem: Leave this alone.',
  ].join('\n');
  assert.equal(formatForReading(text), text);
});

test('recognizes a multiline code paste and keeps literal operators and indentation', () => {
  const code = 'function available(count) {\n  return count > 0 && count < 5;\n}';
  assert.equal(isCodeSnippet(code), true);
  assert.equal(formatForReading('My check\n\n' + code), 'My check\n\n~~~\n' + code + '\n~~~');
  assert.equal(isCodeSnippet('I return x * y * z.\nThis is the product.'), false);
  assert.equal(isCodeSnippet('const a = true;\n'), false);
  assert.equal(isCodeSnippet('const a = true;\n~~~\ntext'), false);
  assert.equal(formatForReading(undefined), '');
});
