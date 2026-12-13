// Question IDs in the API are zero-based strings. Reviews can be partial
// or arrive in a different order from the submitted answers.
export const list = (value) => (Array.isArray(value) ? value : []);
const integer = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
};

export function detailCounts(quality) {
  const total = integer(quality?.answered_count);
  const detailed = integer(quality?.substantive_count);
  return total && detailed !== null && detailed <= total ? { total, detailed } : null;
}

export function reviewRows(session) {
  const rows = new Map();
  function row(index) {
    if (!rows.has(index)) rows.set(index, { index, score: null });
    return rows.get(index);
  }
  const questions = list(session.questions);
  // Recent reports keep the report and count without the full question text.
  const total = detailCounts(session.finalReport?.answer_quality)?.total;
  const count = questions.length || (total <= 10 ? total : 0);
  for (let index = 0; index < count; index++) {
    row(index).question = questions[index];
  }
  for (const answer of list(session.answers)) {
    const index = integer(answer?.questionId);
    if (index !== null) row(index).answer = answer.answerText;
  }
  for (const review of list(session.finalReport?.answer_reviews)) {
    const index = integer(review?.question_id ?? review?.questionId);
    if (index === null || (questions.length && index >= questions.length)) continue;
    const target = row(index);
    target.review = review;
    const score = integer(review.score);
    target.score = score !== null && score <= 100 ? score : null;
  }
  return [...rows.values()].sort((a, b) => a.index - b.index);
}

export const planKey = (id) => 'repovet:plan:' + id;
