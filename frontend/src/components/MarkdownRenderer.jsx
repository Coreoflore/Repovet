import ReactMarkdown from 'react-markdown';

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
    src ? <img src={src} alt={alt || ''} loading="lazy" referrerPolicy="no-referrer" /> : null,
};
export default function MarkdownRenderer({ text, className = '' }) {
  if (typeof text !== 'string') return null;
  return (
    <div className={'markdown ' + className}>
      <ReactMarkdown components={components}>{text}</ReactMarkdown>
    </div>
  );
}
