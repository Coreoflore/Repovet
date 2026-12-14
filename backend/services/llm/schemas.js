import { z } from 'zod';
const line = z.string().trim().min(1).max(1200);
const findings = z.array(line).max(12);
export const analysis = z
  .strictObject({
    skills_claimed: findings,
    skills_evidenced: findings,
    projects: findings,
    flags: findings,
  })
  .refine((a) => a.projects.length + a.skills_claimed.length > 0);
const question = z.strictObject({
  text: line.min(12).max(600),
  type: line.max(60),
  targets: z.array(line.max(100)).min(1).max(4),
  difficulty: z.enum(['easy', 'medium', 'hard']),
});
export function questionSet(count) {
  return z.strictObject({ questions: z.array(question).length(count) });
}
export const weights = { correctness: 40, relevance: 30, reasoning: 20, validation: 10 };
export const points = z.strictObject(
  Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, z.number().int().min(0).max(v)]))
);
export function reportSchema(count, quality) {
  const capped = new Set(
    (Array.isArray(quality?.weak_questions) ? quality.weak_questions : []).map((a) =>
      String(a?.questionId)
    )
  );
  const review = z
    .strictObject({
      question_id: z.string().regex(/^[0-9]$/),
      score: z.number().int().min(0).max(100),
      feedback: line,
      strengths: findings.default([]),
      gaps: findings.default([]),
      evidence_quote: z.string().max(500).default(''),
      breakdown: points.optional(),
    })
    .refine((r) =>
      r.breakdown
        ? Object.values(r.breakdown).reduce((a, b) => a + b, 0) === r.score
        : capped.has(r.question_id) && r.score <= 40
    );
  return z
    .strictObject({
      recommended_level: line.max(100),
      strengths: findings,
      gaps: findings,
      next_steps: findings.min(1),
      undefended_project: z
        .strictObject({ name: z.string().max(200), reason: z.string().max(1200) })
        .optional(),
      answer_reviews: z.array(review).length(count),
      evidence: z
        .array(
          z.strictObject({
            source: z.enum(['answer', 'github', 'resume']),
            claim: line,
            detail: line,
            quote: z.string().max(500),
          })
        )
        .max(3)
        .default([]),
    })
    .refine(
      (r) =>
        r.gaps.length + r.strengths.length > 0 &&
        new Set(r.answer_reviews.map((v) => v.question_id)).size === count &&
        r.answer_reviews.every((v) => Number(v.question_id) < count)
    );
}
