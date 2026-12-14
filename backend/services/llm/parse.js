export function invalid() {
  return Object.assign(new Error('Invalid model response.'), { code: 'INVALID_JSON' });
}
export function messagesFor(instructions, data) {
  if (
    typeof instructions !== 'string' ||
    !instructions.trim() ||
    typeof data !== 'string' ||
    !data.trim()
  )
    throw invalid();
  // Each pass is stateless. Never reinsert a previous model message or hidden reasoning.
  return [
    { role: 'system', content: instructions },
    { role: 'user', content: data },
  ];
}
export function parseJson(content) {
  if (
    typeof content !== 'string' ||
    content.length > 150000 ||
    /<\/?(?:think|reasoning)>/i.test(content)
  )
    throw invalid();
  const trimmed = content.trim();
  const wrapped = trimmed.match(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i);
  let result;
  try {
    result = JSON.parse(wrapped ? wrapped[1] : trimmed);
  } catch {
    throw invalid();
  }
  if (!result || typeof result !== 'object' || Array.isArray(result)) throw invalid();
  return result;
}
export async function readCompletion(response) {
  // Only final content and token totals leave this boundary.
  let content = '',
    finish,
    usage;
  if (response?.[Symbol.asyncIterator]) {
    for await (const chunk of response) {
      const choice = chunk.choices?.[0];
      content += choice?.delta?.content ?? '';
      finish = choice?.finish_reason ?? finish;
      usage = chunk.usage ?? usage;
      if (content.length > 150000) throw invalid();
    }
  } else {
    const choice = response?.choices?.[0];
    content = choice?.message?.content;
    finish = choice?.finish_reason;
    usage = response?.usage;
  }
  if (finish && finish !== 'stop') throw invalid();
  return {
    value: parseJson(content),
    input: usage?.prompt_tokens,
    output: usage?.completion_tokens,
  };
}
