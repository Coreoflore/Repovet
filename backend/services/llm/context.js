import { minimize, resumeEvidence } from '../../utils/redact.js';
import { AppError } from '../../utils/runtime.js';
export const budgets = {
  analysis: [10000, 4096],
  repository: [20000, 8192],
  questions: [12000, 4096],
  refinement: [6000, 3072],
  report: [20000, 12288],
  followup: [4000, 1024],
};
export function evidence({ resumeText, repoData = [], targetRole }) {
  return {
    target_role: minimize(targetRole),
    resume: resumeEvidence(resumeText).slice(0, 15000),
    repositories: repoData.map((r) => ({
      name: minimize(r.repository.name),
      languages: Object.keys(r.languages || {}).slice(0, 12),
      coverage: r.coverage,
      readme: minimize(r.readme).slice(0, 2400),
      files: Object.entries(r.keyFiles || {})
        .slice(0, 6)
        .map(([path, content]) => ({
          path: minimize(path),
          excerpt: minimize(content).slice(0, 1800),
        })),
      tree: (r.fileTree || []).slice(0, 35).map(minimize),
    })),
  };
}
// Estimate with o200k and leave headroom for provider tokenizer differences.
// Shrink individual fields rather than slicing JSON or losing later questions.
export async function pack(stage, system, payload) {
  const { countTokens } = await import('gpt-tokenizer');
  const limit = Math.floor(budgets[stage][0] * 0.9) - countTokens(system) - 150;
  for (let size = 16000; size >= 125; size = Math.floor(size / 2)) {
    const text = JSON.stringify(payload, (_, v) => {
      if (typeof v !== 'string') return v;
      const clean = minimize(v);
      if (clean.length <= size) return clean;
      const tail = Math.floor(size / 3);
      return clean.slice(0, size - tail) + ' […omitted…] ' + clean.slice(-tail);
    });
    if (countTokens(text, { disallowedSpecial: new Set() }) <= limit) return text;
  }
  throw new AppError(
    422,
    'CONTEXT_LIMIT',
    'There is too much project context. Try fewer repositories.'
  );
}
