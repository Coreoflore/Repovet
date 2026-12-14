const commonAnswerWords = new Set([
  'a',
  'about',
  'after',
  'again',
  'also',
  'am',
  'and',
  'because',
  'before',
  'by',
  'for',
  'from',
  'had',
  'have',
  'i',
  'in',
  'into',
  'it',
  'my',
  'of',
  'ok',
  'okay',
  'on',
  'or',
  'our',
  'project',
  'so',
  'that',
  'the',
  'their',
  'then',
  'they',
  'this',
  'through',
  'to',
  'used',
  'was',
  'we',
  'when',
  'with',
  'would',
]);

// A layout change must not affect the score. Treat code as evidence and
// leave ambiguous or concise technical answers for the rubric to judge.
export function evaluateAnswerText(answerText) {
  const raw = typeof answerText === 'string' ? answerText.trim() : '';
  const text = raw
    .replace(/\[([^\]]{1,512})\]\([^)]+\)/g, '$1')
    .replace(/[\x60*_~>#]/g, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLowerCase();
  const words = text.match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || [];
  const phrase = words.join(' ').replaceAll('’', "'");
  const flags = [];
  const code =
    /\x60{3}[\w-]*\s*[\s\S]*?[=(){};][\s\S]*?\x60{3}|=>|[a-z_]\w*\s*\([^)]*\)\s*[;{]|[a-z_]\w*\s*(?:===?|[+*/-]=|>=|<=)\s*\w+/i.test(
      raw
    );
  if (
    !words.length ||
    (!code &&
      /^(?:i (?:don't|do not|dont) (?:really |fucking )*know(?: so yeah)?|idk|dunno|no idea|no clue|not sure|i am not sure|dont know|skip|pass)$/.test(
        phrase
      ))
  )
    flags.push('weak_answer');
  if (!code && words.length && words.every((w) => /^(.)\1{4,}$/u.test(w)))
    flags.push('repeated_characters');
  if (!code && words.length >= 5 && new Set(words).size === 1) flags.push('repeated_words');
  if (
    !code &&
    words.length > 0 &&
    words.every((w) => /^(?:asdf\w*|qwerty\w*|zxcv\w*|poiuy\w*|lkjh\w*|fdsa\w*)$/.test(w))
  )
    flags.push('unlikely_language');
  if (!code && words.length <= 3 && words.every((w) => commonAnswerWords.has(w)))
    flags.push('too_short');
  const substantive = !flags.length;
  return { accepted: substantive, substantive, score: substantive ? 100 : 0, flags };
}

export function summarizeAnswerQuality(answers) {
  const evaluated = answers.map((answer) => ({
    ...answer,
    quality: evaluateAnswerText(answer.answerText),
  }));
  const weakAnswers = evaluated.filter(({ quality }) => !quality.substantive);

  return {
    answered_count: evaluated.length,
    substantive_count: evaluated.length - weakAnswers.length,
    weak_count: weakAnswers.length,
    weak_questions: weakAnswers.map(({ questionId, quality }) => ({
      questionId,
      flags: quality.flags,
    })),
  };
}
