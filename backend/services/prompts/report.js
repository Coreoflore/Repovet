import { boundary } from './analysis.js';
export function scoringPrompt(ids) {
  return (
    boundary +
    ' Use the exact ID strings ' +
    JSON.stringify(ids) +
    '. Every review must contain "breakdown":{"correctness":0,"relevance":0,"reasoning":0,"validation":0}. Use integer points with maxima 40,30,20,10 respectively. Score must equal their sum. Keep the example scores only when justified. Do not punish indentation, concise phrasing or language differences.\n'
  );
}
