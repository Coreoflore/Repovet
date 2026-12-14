import { runJson } from './llm/client.js';
import { evidence } from './llm/context.js';
import { analysis, questionSet, reportSchema } from './llm/schemas.js';
import { analysisPrompt } from './prompts/analysis.js';
import { questionPrompt } from './prompts/questions.js';
import { scoringPrompt } from './prompts/report.js';
import {
  reportContext,
  reportInstructions,
  normalizeFinalReport,
  prepareReport,
} from './reportService.js';
import { env } from '../config/env.js';
export { normalizeFinalReport };

export async function generateCandidateAnalysis(
  resumeText,
  repoData,
  targetRole,
  _urls,
  options = {}
) {
  return runJson(
    repoData.length ? 'repository' : 'analysis',
    analysisPrompt,
    evidence({ resumeText, repoData, targetRole }),
    analysis,
    options
  );
}

function tokens(s) {
  return new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
}
export function similar(a, b) {
  const x = tokens(a),
    y = tokens(b);
  const overlap = [...x].filter((t) => y.has(t)).length;
  return overlap / Math.max(1, x.size + y.size - overlap) > 0.72;
}
export function questionIssue(questions) {
  if (questions.some((q, i) => questions.slice(0, i).some((prev) => similar(q.text, prev.text))))
    return 'Replace duplicate questions with distinct ones.';
  if (questions.length >= 3 && new Set(questions.map((q) => q.difficulty)).size < 2)
    return 'Include at least two difficulty levels.';
  return '';
}
export async function generateQuestions(
  analysisJson,
  count = env.QUESTION_COUNT,
  repoData = [],
  _urls,
  targetRole = 'Software Engineer',
  options = {}
) {
  if (!Number.isInteger(count) || count < 3 || count > 10)
    throw Error('Question count must be between 3 and 10.');
  const prompt = questionPrompt(count);
  const payload = { ...evidence({ repoData, targetRole }), analysis: analysisJson };
  const { questions } = await runJson('questions', prompt, payload, questionSet(count), options);
  const issue = questionIssue(questions);
  if (!issue) return questions;
  return (
    await runJson(
      'refinement',
      prompt + ' ' + issue,
      { target_role: targetRole, previous: questions, analysis: analysisJson },
      questionSet(count),
      { ...options, check: (r) => questionIssue(r.questions) }
    )
  ).questions;
}
export async function followUp(role, previous, answer, options = {}) {
  const { questions } = await runJson(
    'followup',
    questionPrompt(1, true),
    {
      target_role: role,
      previous: previous.map((q) => q.text),
      last_answer: answer.slice(0, 6000),
    },
    questionSet(1),
    {
      ...options,
      check: (r) =>
        previous.some((q) => similar(q.text, r.questions[0].text))
          ? 'Choose a different question.'
          : '',
    }
  );
  return { ...questions[0], type: 'follow-up' };
}
export async function generateFinalReport(session, answers, ask, options = {}) {
  const context = reportContext(session, answers);
  const ids = context.interview.map((q) => q.question_id);
  const result = await runJson(
    'report',
    scoringPrompt(ids) + reportInstructions(ids),
    context,
    reportSchema(ids.length),
    { ...options, ask }
  );
  return prepareReport(
    normalizeFinalReport(result, session, answers),
    answers,
    session.answerQuality
  );
}
