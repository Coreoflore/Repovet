// Work only on provider-bound copies. Preserve submitted text for display.
export function minimize(text) {
  return String(text ?? '')
    .replace(/[\w.+-]{1,100}@[\w-]+(?:\.[\w-]+)+/gi, '[email]')
    .replace(/(?:\+?\d[\s().-]*){9,15}(?!\d)/g, '[phone]')
    .replace(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com)\/[^\s)]+/gi, '[profile]')
    .replace(
      /^(?:address|dob|date of birth|full name|name|location|phone|mobile|contact)\s*[:=-].*$/gim,
      '[contact]'
    )
    .replace(/(?:gh[pousr]_|github_pat_|nvapi-|gsk_|sk-)[\w-]{12,}/g, '[secret]')
    .replace(
      /((?:password|api[_-]?key|authorization|secret|access[_-]?token)\s*[:=]\s*).+$/gim,
      '$1[redacted]'
    );
}
export function resumeEvidence(raw) {
  const text = String(raw ?? '').trim();
  return minimize(
    text.replace(/^[^\n@]{1,80}\n/, (first) =>
      /^(?:skills|education|experience|projects|summary|objective)\b/i.test(first) ? first : ''
    )
  );
}
