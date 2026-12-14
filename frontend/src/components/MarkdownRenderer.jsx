import { memo } from 'react';
import remarkBreaks from 'remark-breaks';
import { formatForReading } from '../answerFormat.js';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './answerBody.css';
const markdownPlugins = [[remarkGfm, { singleTilde: false }]];

const answerPlugins = [...markdownPlugins, remarkBreaks];

const components = {
  // The pre element owns scrolling for every fenced block, including unlabelled code.
  pre: ({ children, node }) => {
    const language = node.children[0]?.properties?.className
      ?.find((c) => c.startsWith('language-'))
      ?.slice(9);
    return (
      <pre
        tabIndex={0}
        role="region"
        aria-label={language ? language + ' code block' : 'Code block'}
        data-lang={language}
      >
        {children}
      </pre>
    );
  },
  a: ({ href, children }) => (
    <a href={href} rel="noopener noreferrer" target="_blank">
      {children}
    </a>
  ),
  h1: ({ children }) => <h3>{children}</h3>,
  h2: ({ children }) => <h3>{children}</h3>,
  img: ({ src, alt }) =>
    src ? (
      <a href={src} rel="noopener noreferrer" target="_blank">
        {alt || 'Open image'}
      </a>
    ) : null,
};
function MarkdownRenderer({ text, className = '', formatAnswer = false }) {
  if (typeof text !== 'string') return null;
  return (
    <div className={'markdown ' + (formatAnswer ? 'answer-body ' : '') + className}>
      <ReactMarkdown
        remarkPlugins={formatAnswer ? answerPlugins : markdownPlugins}
        components={components}
      >
        {formatAnswer ? formatForReading(text) : text}
      </ReactMarkdown>
    </div>
  );
}

// Quotes use inline formatting only. Never fetch resources embedded in an excerpt.
export function QuoteContent({ text }) {
  return (
    <ReactMarkdown
      remarkPlugins={markdownPlugins}
      allowedElements={['strong', 'em', 'del', 'code', 'br']}
      unwrapDisallowed
    >
      {text}
    </ReactMarkdown>
  );
}
export default memo(MarkdownRenderer);
