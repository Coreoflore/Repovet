import { boundary } from './analysis.js';
export function questionPrompt(count, follow = false) {
  return (
    boundary +
    ' Return exactly ' +
    count +
    ' questions as {"questions":[{"text":"...","type":"technical","targets":["topic"],"difficulty":"medium"}]}. ' +
    'Each question is one conversational prompt of at most 45 words. Choose easy, medium or hard. Use distinct topics and vary difficulty when there is more than one question. Ground questions in the target role and specific project decisions. Explore trade-offs, correctness and how a result was tested. Connect resume claims to actual file evidence where available. Do not infer absent skills from partial repositories. Never mention unseen files, unrelated tools or metrics. ' +
    (follow
      ? 'Ask one NEW follow-up based on the last answer. Probe one missing detail or request a concrete example. Avoid all previously asked questions.'
      : 'End with a realistic scenario for the project. Avoid duplicates.')
  );
}
