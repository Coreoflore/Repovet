// This is a reading view only. The submission, scoring input and quotes stay verbatim.
// '&amp;' is the rich editor's spelling of a literal '&' in Markdown.
const section =
  /^(\d{1,2}[.)]\s+[A-Z](?:[\w/() +–-]|&(?:amp;)?){1,76}?)(?:(?<=[a-z)])(?=I\s+[a-z]|We\s+[a-z]|Rather\s+|The\s+[a-z]|This\s+[a-z])|(?<=\)) +(?=[A-Z]))/;
const label =
  /(^|[.!?:]\s*)((?:[A-Z][\w/-]* +){0,4}(?:&(?:amp;)? +)?[A-Z][\w/-]*(?: +\([A-Za-z -]+\))?:)(?=[ \t]+[A-Z0-9])/g;
// Accept common interview signposts even when an answer is all lowercase.
const signpost =
  /(^|[.!?]\s*)((?:problem|approach|solution|trade-?offs?|results?|impact|testing|example|challenges?|next steps):)(?=[ \t]+\S)/gi;
const markdownLine =
  /^(?: {4}|\t| {0,3}(?:#{1,6} |>|[*+-] |\|))|(?:\x60|\*\*|__|~~|\]\(|https?:\/\/|<[^>]*>)/i;
const codeStart =
  /^(?:#include\s*[<"]|(?:const|let|var|def|class|function|public|private|import|export|async|return)\s.+[={:;]|(?:int|void|bool|string|float|double)\s+\w+\s*\(|(?:SELECT|INSERT INTO|CREATE TABLE)\s)/;

// Require a recognizable declaration plus actual code structure. Use the
// same check for text pasted into the editor and older, plain-text answers.
export function isCodeSnippet(text) {
  const rows = text.trimEnd().split(/\r?\n/);
  return (
    rows.length > 1 &&
    codeStart.test(rows[0]) &&
    rows.some((row) => /[;{}]\s*$|^ +\S/.test(row)) &&
    !rows.some((row) => /^\s*(?:~~~|\x60{3})/.test(row))
  );
}

function paragraphs(line) {
  if (line.length < 380) return line;
  let last = 0;
  // Only break prose at sentence boundaries. Keep technical names, decimals
  // and abbreviations such as "Node.js", "3.12" and "e.g." intact.
  return line.replace(/[.!?] +(?=[A-Z][a-z]|I\b)/g, (match, index) => {
    if (
      index - last < 200 ||
      line.length - index < 75 ||
      /\b(?:e\.g|i\.e|etc|vs|Mr|Dr)$/.test(line.slice(Math.max(0, index - 6), index))
    )
      return match;
    last = index;
    return match[0] + '\n\n';
  });
}

function emphasize(_, prefix, name) {
  return prefix.trimEnd() + (prefix ? '\n\n' : '') + '**' + name + '**';
}

function readableLine(line) {
  if (!line.trim() || markdownLine.test(line)) return line;
  if (/(?:^| )[•●] +/.test(line)) {
    return line.replace(/^ *[•●] +/, '- ').replace(/ +[•●] +/g, '\n- ');
  }
  const parts = line.split(/(?<=[.!?])(?<!\d\.) *(?=\d{1,2}[.)] +[A-Z])/);
  if (parts.length === 1 && /^\d{1,2}[.)] /.test(line) && !section.test(line)) return line;
  return parts
    .map((part) => {
      const heading = part.match(section);
      const body = heading ? part.slice(heading[0].length) : part;
      const spaced = body
        .replace(
          /([.!?])(?=I [a-z]|We [a-z]|The [a-z]|This [a-z]|Each [a-z]|Keeping [a-z])/g,
          '$1 '
        )
        .replace(signpost, emphasize)
        .replace(label, emphasize);
      const formatted = spaced.split('\n\n').map(paragraphs).join('\n\n');
      return heading ? '#### ' + heading[1] + '\n\n' + formatted : formatted;
    })
    .join('\n\n');
}

export function formatForReading(text) {
  if (typeof text !== 'string') return '';
  const lines = text.split(/\r?\n/);
  const result = [];
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (fence) {
      result.push(line);
      if (fence.test(line)) fence = null;
      continue;
    }
    const marker = line.match(/^ {0,3}(\x60{3,}|~{3,})/);
    if (marker) {
      fence = new RegExp('^ {0,3}' + marker[1][0] + '{' + marker[1].length + ',}\\s*$');
      result.push(line);
    } else if (codeStart.test(line) && (!i || !lines[i - 1].trim())) {
      let end = i + 1;
      while (end < lines.length && lines[end].trim()) end++;
      const snippet = lines.slice(i, end);
      if (isCodeSnippet(snippet.join('\n'))) {
        result.push('~~~', ...snippet, '~~~');
        i = end - 1;
      } else result.push(line);
    } else {
      const formatted = readableLine(line);
      if (formatted !== line && formatted.startsWith('#### ') && result.at(-1)?.trim())
        result.push('');
      result.push(formatted);
    }
  }
  return result.join('\n');
}
