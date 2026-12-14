export const resume = [
  'Sam Example',
  'example@example.net',
  'EDUCATION',
  'Technology Institute 2025',
  'EXPERIENCE',
  'Software Engineer 2024',
  '- I built a checkout application using JavaScript and a database.',
  '- I checked concurrent updates and retries for payment submission.',
  'PROJECTS',
  'I created a service to test database transactions and report latency.',
].join('\n');
export const questions = [
  'How did you prevent a duplicate order?',
  'What happens when the database is unavailable?',
  'How did you measure latency?',
].map((text, i) => ({
  text,
  targets: ['Reliability'],
  difficulty: i ? 'medium' : 'easy',
  type: 'technical',
}));
export const replies = [
  'I used a unique checkout ID and verified the result with two simultaneous requests.',
  'I used a transaction and confirmed the second insert rolled back correctly.',
  'I measured the time for a representative set of requests using a load test.',
];
export const input = {
  resumeText: resume,
  questionCount: 3,
  targetRole: 'Backend Engineer',
  repoUrls: [],
};
export function fakeAI({ messages }) {
  const prompt = messages[0].content,
    data = JSON.parse(messages[1].content);
  if (data.interview)
    return {
      recommended_level: 'Junior developer',
      strengths: ['Concrete decisions'],
      gaps: ['Add measurements'],
      next_steps: ['Repeat the test with concurrent requests.'],
      answer_reviews: data.interview.map(({ answer, question_id }) => ({
        question_id,
        feedback: 'You described your approach. Explain the trade-off next.',
        score: 82,
        breakdown: { correctness: 34, relevance: 25, reasoning: 15, validation: 8 },
        evidence_quote: answer,
      })),
    };
  if (data.last_answer)
    return {
      questions: [
        {
          ...questions[1],
          text: 'What would happen if the same checkout ID arrived again after a timeout?',
        },
      ],
    };
  if (prompt.includes('questions as')) return { questions };
  return {
    skills_claimed: ['JavaScript'],
    skills_evidenced: [],
    projects: ['Checkout application'],
    flags: [],
  };
}
