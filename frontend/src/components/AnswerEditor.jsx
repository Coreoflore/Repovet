import { useLayoutEffect, useRef, useState } from 'react';
import { Editor } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { Markdown } from '@tiptap/markdown';
import {
  Bold,
  Italic,
  Strikethrough,
  Heading,
  List,
  ListOrdered,
  Quote,
  Code,
  SquareCode,
  Link2,
  Undo2,
  Redo2,
  RemoveFormatting,
  Eye,
  PencilLine,
  X,
  Check,
  Unlink,
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer.jsx';
import { isCodeSnippet } from '../answerFormat.js';
import './editor.css';

const commands = [
  [
    ['bold', Bold, 'Bold', 'Ctrl+B', (chain) => chain.toggleBold()],
    ['italic', Italic, 'Italic', 'Ctrl+I', (chain) => chain.toggleItalic()],
    ['strike', Strikethrough, 'Strikethrough', 'Ctrl+Shift+S', (chain) => chain.toggleStrike()],
    ['heading', Heading, 'Heading', '', (chain) => chain.toggleHeading({ level: 3 })],
  ],
  [
    ['bulletList', List, 'Bullet list', 'Ctrl+Shift+8', (chain) => chain.toggleBulletList()],
    [
      'orderedList',
      ListOrdered,
      'Numbered list',
      'Ctrl+Shift+7',
      (chain) => chain.toggleOrderedList(),
    ],
    ['blockquote', Quote, 'Quote', 'Ctrl+Shift+B', (chain) => chain.toggleBlockquote()],
    ['link', Link2, 'Link', 'Ctrl+K'],
  ],
  [
    ['code', Code, 'Inline code', 'Ctrl+E', (chain) => chain.toggleCode()],
    ['codeBlock', SquareCode, 'Code block', 'Ctrl+Alt+C', (chain) => chain.toggleCodeBlock()],
    [
      'clear',
      RemoveFormatting,
      'Clear formatting',
      '',
      (chain) => chain.unsetAllMarks().clearNodes(),
    ],
  ],
  [
    ['undo', Undo2, 'Undo', 'Ctrl+Z', (chain) => chain.undo()],
    ['redo', Redo2, 'Redo', 'Ctrl+Shift+Z', (chain) => chain.redo()],
  ],
];

function Tools({ editor, openLink, disabled }) {
  const [, refresh] = useState(0);
  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const update = () => refresh((n) => n + 1);
    editor.on('transaction', update);
    return () => editor.off('transaction', update);
  }, [editor]);
  return (
    <div className="editor-tools" role="group" aria-label="Format answer">
      {commands.map((group) => (
        <div className="tool-group" key={group[0][0]}>
          {group.map(([id, Icon, label, shortcut, action]) => {
            const history = id === 'undo' || id === 'redo';
            const unavailable =
              !editor ||
              editor.isDestroyed ||
              disabled ||
              (history && !editor.can()[id]()) ||
              (editor?.isActive('codeBlock') && !history && id !== 'codeBlock' && id !== 'clear');
            return (
              <button
                key={id}
                type="button"
                className="editor-tool"
                aria-label={label}
                title={label + (shortcut ? ' (' + shortcut + ')' : '')}
                aria-pressed={
                  history || id === 'clear'
                    ? undefined
                    : !!editor && !editor.isDestroyed && editor.isActive(id)
                }
                disabled={unavailable}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => (id === 'link' ? openLink() : action(editor.chain().focus()).run())}
              >
                <Icon size={17} aria-hidden="true" strokeWidth={id === 'bold' ? 2.6 : 1.9} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function LinkField({ editor, onClose }) {
  const current = editor.getAttributes('link').href || '';
  const [url, setUrl] = useState(current);
  const [error, setError] = useState('');
  const input = useRef(null);
  useLayoutEffect(() => input.current?.select(), []);
  function close() {
    onClose();
    editor.commands.focus();
  }
  function apply() {
    let href;
    try {
      const parsed = new URL(url.trim());
      if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) throw new Error();
      href = parsed.href;
    } catch {
      setError('Enter a full web address starting with https:// or http://, or a mailto link.');
      input.current?.focus();
      return;
    }
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!current && editor.state.selection.empty) {
      chain
        .insertContent({
          type: 'text',
          text: url.trim(),
          marks: [{ type: 'link', attrs: { href } }],
        })
        .run();
    } else chain.setLink({ href }).run();
    close();
  }
  return (
    <div
      className="editor-link"
      role="group"
      aria-label="Edit link"
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        if (event.key === 'Escape' || (event.key === 'Enter' && event.target === input.current)) {
          event.preventDefault();
          event.stopPropagation();
          if (event.key === 'Escape') close();
          else apply();
        }
      }}
    >
      <input
        ref={input}
        className="field"
        type="text"
        inputMode="url"
        aria-label="Link address"
        placeholder="https://example.com"
        value={url}
        onChange={(e) => {
          setUrl(e.target.value);
          setError('');
        }}
      />
      <button className="editor-tool" type="button" onClick={apply} aria-label="Apply link">
        <Check size={18} />
      </button>
      {current && (
        <button
          type="button"
          className="editor-tool"
          aria-label="Remove link"
          onClick={() => {
            editor.commands.unsetLink({ extendEmptyMarkRange: true });
            close();
          }}
        >
          <Unlink size={17} />
        </button>
      )}
      <button className="editor-tool" type="button" onClick={close} aria-label="Cancel link">
        <X size={17} />
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

// Tables, images, task lists and raw tags have no matching node in StarterKit.
// Keep them in source mode so a round trip can't silently drop part of a draft.
function loadRichText(editor, text) {
  try {
    if (text) {
      const parser = editor.markdown.instance;
      let unsafe = false;
      parser.walkTokens(parser.lexer(text), (token) => {
        if (token.task || ['table', 'image', 'html'].includes(token.type)) unsafe = true;
      });
      if (unsafe) return false;
    }
    const doc = text
      ? editor.markdown.parse(text)
      : { type: 'doc', content: [{ type: 'paragraph' }] };
    editor.schema.nodeFromJSON(doc).check();
    return editor
      .chain()
      .setMeta('addToHistory', false)
      .setContent(doc, { emitUpdate: false })
      .run();
  } catch {
    return false;
  }
}

// Each question mounts its own editor and undo history. Only Markdown crosses
// the draft/API boundary. Looking at a draft must not reserialize its contents.
export default function AnswerEditor({
  id,
  value,
  onChange,
  disabled = false,
  invalid = false,
  description,
  placeholder,
}) {
  const host = useRef(null);
  const source = useRef(null);
  const initial = useRef(value);
  const serialized = useRef(value);
  const change = useRef(onChange);
  const [editor, setEditor] = useState(null);
  const [mode, setMode] = useState('rich');
  const [link, setLink] = useState(false);
  const [sourceOnly, setSourceOnly] = useState(false);
  const [preview, setPreview] = useState(false);
  const rich = mode === 'rich';
  useLayoutEffect(() => {
    change.current = onChange;
  }, [onChange]);

  useLayoutEffect(() => {
    const instance = new Editor({
      element: host.current,
      extensions: [
        StarterKit.configure({
          underline: false,
          link: { openOnClick: false, autolink: false, linkOnPaste: false },
          trailingNode: false,
        }),
        Markdown.configure({ markedOptions: { breaks: true } }),
      ],
      // An expression like "x * y * z" must stay intact on paste.
      enablePasteRules: ['bold', 'strike', 'code'],
      injectCSS: false,
      editorProps: {
        attributes: {
          id,
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-required': 'true',
          'aria-labelledby': id + '-label',
          'aria-describedby': description,
          'aria-placeholder': placeholder,
          'data-placeholder': placeholder,
          class: 'answer-input markdown',
        },
        handlePaste(view, event) {
          const text = event.clipboardData?.getData('text/plain');
          if (!text || view.state.selection.$from.parent.type.spec.code || !isCodeSnippet(text))
            return false;
          return instance.commands.insertContent({
            type: 'codeBlock',
            content: [{ type: 'text', text: text.replace(/\r\n/g, '\n') }],
          });
        },
        handleKeyDown(view, event) {
          if (event.isComposing || view.composing || !(event.ctrlKey || event.metaKey))
            return false;
          if (event.key === 'Enter') {
            view.dom.closest('form')?.requestSubmit();
            return true;
          }
          if (event.key.toLowerCase() === 'k' && !instance.isActive('codeBlock')) {
            setLink(true);
            return true;
          }
          return false;
        },
      },
      onUpdate({ editor: current }) {
        const text = current.state.doc.textContent.trim() ? current.getMarkdown() : '';
        serialized.current = text;
        change.current(text);
      },
    });
    if (initial.current && !loadRichText(instance, initial.current)) {
      setSourceOnly(true);
      setMode('markdown');
      serialized.current = '';
    }
    setEditor(instance);
    return () => instance.destroy();
  }, [id, description, placeholder]);

  useLayoutEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.setEditable(!disabled, false);
    editor.view.dom.setAttribute('aria-invalid', String(invalid));
  }, [editor, disabled, invalid]);

  function selectMode(next, reading) {
    setLink(false);
    if (next === 'rich' && !reading && serialized.current !== value) {
      if (!loadRichText(editor, value)) {
        setSourceOnly(true);
        source.current?.focus();
        return;
      }
      setSourceOnly(false);
      serialized.current = value;
    }
    setMode(next);
    setPreview(reading);
    if (!reading)
      requestAnimationFrame(() => {
        if (next === 'rich') editor?.commands.focus();
        else source.current?.focus();
      });
  }

  return (
    <div className="answer-editor">
      <div className="answer-label">
        <span
          id={id + '-label'}
          className="font-medium"
          onClick={() => {
            if (!preview) rich ? editor?.commands.focus() : source.current?.focus();
          }}
        >
          Your answer
        </span>
        <div className="editor-modes">
          {!preview && (
            <button
              type="button"
              className="quiet"
              disabled={!editor || disabled}
              onClick={() => selectMode(rich ? 'markdown' : 'rich', false)}
            >
              {rich ? 'Markdown' : 'Rich text'}
            </button>
          )}
          <button
            type="button"
            className="quiet"
            disabled={disabled || !value.trim()}
            onClick={() => selectMode(mode, !preview)}
            aria-pressed={preview}
          >
            {preview ? <PencilLine size={15} /> : <Eye size={16} />}
            {preview ? 'Edit answer' : 'Preview'}
          </button>
        </div>
      </div>
      <div className="editor-frame" aria-invalid={invalid}>
        <div hidden={!rich || preview}>
          <Tools editor={editor} disabled={disabled} openLink={() => setLink((old) => !old)} />
          {link && <LinkField editor={editor} onClose={() => setLink(false)} />}
          <div ref={host} data-empty={!value.trim()} />
        </div>
        {!rich && !preview && (
          <textarea
            className="answer-input source-input"
            id={id + '-source'}
            ref={source}
            aria-labelledby={id + '-label'}
            aria-required="true"
            aria-invalid={invalid}
            aria-describedby={description}
            value={value}
            disabled={disabled}
            rows={7}
            placeholder={placeholder}
            maxLength={50000}
            onChange={(e) => {
              onChange(e.target.value);
              setSourceOnly(false);
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                e.currentTarget.form.requestSubmit();
              }
            }}
          />
        )}
        {preview && (
          <div className="answer-preview" role="region" aria-label="Answer preview" tabIndex={0}>
            <MarkdownRenderer text={value} formatAnswer />
          </div>
        )}
      </div>
      {sourceOnly && !preview && (
        <p className="hint mt-2" role="status">
          This answer uses formatting that only Markdown can preserve. You can keep editing here and
          use Preview.
        </p>
      )}
      {value.length > 50000 && (
        <p className="error" role="alert">
          Shorten your answer to 50,000 characters, including formatting.
        </p>
      )}
    </div>
  );
}
