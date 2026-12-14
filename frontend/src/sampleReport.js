import { checkout } from './checkout.js';

// An illustrated example for the same checkout scenario as the warm-up.
// Never sent to the session API or saved in recent reports.
const examples = [
  [
    checkout[0].text,
    'I disabled the order button as soon as the form was submitted. Keyboard: I also checked the pending state in the submit handler so hitting Enter twice had the same protection.',
    82,
    'You covered both the mouse and keyboard paths. A refresh clears browser state, so explain how the server detects another request for the same order.',
    'You guarded the submit handler as well as the button.',
    'Describe a retry after a page refresh.',
  ],
  [
    checkout[1].text,
    'I would just retry.',
    31,
    'A timeout leaves the outcome unknown. Send the same checkout ID on the retry and describe how the API returns the first order instead of charging twice.',
    null,
    'The retry needs a stable checkout ID.',
  ],
  [
    checkout[2].text,
    'The server recalculates the cart before creating the order. If the price changed, I return the updated total and ask the customer to confirm it before charging their card.',
    88,
    'You made the server authoritative and left the final decision with the customer. Say where you store the confirmed price.',
    'You explained what the customer sees when a price changes.',
    'Explain how the final price stays consistent through payment.',
  ],
  [
    checkout[3].text,
    'I used an update that only succeeds when stock is positive. Sold Out: If the affected row count is zero, we tell the customer the item is unavailable. Transaction: I wrapped that update and the order insert in one transaction.',
    94,
    'The conditional update prevents competing buyers from reserving the same unit. Add a test showing what happens when the order insert fails.',
    'You connected the database result to the customer experience.',
    'Describe the rollback test.',
  ],
  [
    'How did you know the new checkout flow was faster?',
    'I timed it locally before and after the change and saw a shorter response time. I haven’t compared the numbers under production traffic.',
    57,
    'Keep the honest caveat. Describe the data size, number of runs and latency percentile so another engineer can repeat the comparison.',
    'You separated local results from production performance.',
    'The benchmark conditions are missing.',
  ],
  [
    'How would you test the last-item checkout under contention?',
    'I would start two checkout requests together against one available item. I’d assert that one order succeeds, the other fails, and there is exactly one order in the database with zero units left.',
    86,
    'You checked the responses and the stored state. Use a synchronization point so the test reliably exercises concurrent requests.',
    'You verified the final inventory and the order count.',
    'Explain how the requests are synchronized.',
  ],
];

export const sampleReport = {
  sessionId: 'sample',
  status: 'completed',
  targetRole: 'Backend Engineer',
  questions: examples.map(([text]) => ({ text })),
  answers: examples.map(([, answerText], index) => ({ questionId: String(index), answerText })),
  finalReport: {
    recommended_level: 'Junior developer',
    answer_quality: { substantive_count: 5, answered_count: 6 },
    strengths: [
      'You explained how a conditional stock update keeps two buyers from claiming the last item.',
      'You connected server-side price checks to what the customer sees before paying.',
    ],
    gaps: [
      'A plain retry could create a second order after a timeout. Explain how the API recognizes a repeat request.',
      'Your speed comparison needs a repeatable benchmark and a traffic level.',
    ],
    next_steps: [
      'Sketch the request and retry with the same checkout ID.',
      'Write a test that fails the order insert and checks that stock is restored.',
      'Measure checkout latency before and after the change using the same test data.',
    ],
    undefended_project: {
      name: 'Checkout service',
      reason:
        'Rehearse the case where payment succeeds but the browser never receives a response. Show how the customer can safely retry.',
    },
    answer_reviews: examples.map(([, answer, score, feedback, strength, gap], index) => ({
      question_id: String(index),
      score,
      breakdown: [
        [34, 25, 15, 8],
        [14, 11, 5, 1],
        [37, 27, 16, 8],
        [39, 29, 18, 8],
        [23, 19, 12, 3],
        [36, 25, 16, 9],
      ].map(([correctness, relevance, reasoning, validation]) => ({
        correctness,
        relevance,
        reasoning,
        validation,
      }))[index],
      feedback,
      strengths: strength ? [strength] : [],
      gaps: [gap],
      evidence_quote: answer.split('. ')[0] + (answer.includes('. ') ? '.' : ''),
    })),
    evidence: [
      {
        claim: 'Concurrent stock reservations',
        source: 'answer',
        detail: 'The answer describes the condition that protects the last unit.',
        quote: 'I used an update that only succeeds when stock is positive.',
      },
      {
        claim: 'Checkout performance',
        source: 'resume',
        detail:
          'The resume mentions a speed improvement. Your answer describes only a local timing test.',
        quote: 'Improved the response time of the checkout service.',
      },
      {
        claim: 'Order retry behavior',
        source: 'github',
        detail:
          'The project describes retrying a request. Your answer still needs to explain what keeps retries safe.',
        quote: 'The checkout client retries a timed-out request once.',
      },
    ],
  },
};
