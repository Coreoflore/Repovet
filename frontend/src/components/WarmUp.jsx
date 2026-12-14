import { lazy, Suspense, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, Check, X, PencilLine, RotateCcw } from 'lucide-react';
import { checkout } from '../checkout.js';
import { useReducedMotion } from '../navigation.jsx';

const AnswerEditor = lazy(() => import('./AnswerEditor.jsx'));
const MarkdownRenderer = lazy(() => import('./MarkdownRenderer.jsx'));

export default function WarmUp({ index, onChoose, onClose, onStart }) {
  const dialog = useRef(null);
  const result = useRef(null);
  const reduced = useReducedMotion();
  const [answers, setAnswers] = useState({});
  const [comparing, setComparing] = useState(false);
  // Keep the last question in the closing sheet until it leaves the top layer.
  const lastQuestion = useRef(0);
  const current = index ?? lastQuestion.current;
  const question = checkout[current];
  const answer = answers[current] || '';
  const last = current === checkout.length - 1;

  useLayoutEffect(() => {
    if (index === null) return;
    lastQuestion.current = index;
    const el = dialog.current;
    if (!el.open) el.showModal();
    else if (!el.contains(document.activeElement) || document.activeElement === el)
      document.getElementById('practice-title')?.focus({ preventScroll: true });
    el.scrollTop = 0;
    setComparing(false);
  }, [index]);

  function compare(event) {
    event.preventDefault();
    if (!answer.trim() || answer.length > 50000) return;
    setComparing(true);
  }

  useLayoutEffect(() => {
    if (!comparing || !result.current) return;
    result.current.focus({ preventScroll: true });
    result.current.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'nearest' });
  }, [comparing, reduced]);

  return (
    <dialog
      className="warm-up"
      ref={dialog}
      aria-labelledby="warm-title practice-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialog.current && e.clientX < dialog.current.getBoundingClientRect().left)
          dialog.current.close();
      }}
    >
      <div className="practice-bar split">
        <span id="warm-title" className="measure uppercase flex items-center gap-3">
          <span className="hatch text-acid" />
          Checkout warm-up
        </span>
        <button
          className="icon-button"
          aria-label="Close warm-up"
          onClick={() => dialog.current.close()}
        >
          <X size={22} />
        </button>
      </div>
      <div className="practice-body">
        <p className="hint">
          Four practice questions. Compare your answers with examples. Your writing stays on this
          page.
        </p>
        <div className="practice-steps" aria-label="Practice questions" role="group">
          {checkout.map(({ layer }, i) => (
            <button
              key={layer}
              aria-label={
                'Question 0' + (i + 1) + ', ' + layer + (answers[i]?.trim() ? ', answered' : '')
              }
              aria-pressed={current === i}
              onClick={() => onChoose(i)}
            >
              <span>0{i + 1}</span>
              {answers[i]?.trim() && <Check size={15} aria-hidden="true" />}
            </button>
          ))}
        </div>
        <div key={current} className="practice-question">
          <h2 className="title" id="practice-title" tabIndex={-1}>
            {question.layer}
          </h2>
          <p
            aria-live="polite"
            className="mt-4 text-xl sm:text-2xl tracking-tight font-medium"
            id="warm-question"
          >
            {question.text}
          </p>
          {comparing ? (
            <div className="mt-7">
              <div className="split">
                <h3 className="font-medium">Your answer</h3>
                <button
                  className="quiet"
                  onClick={() => {
                    setComparing(false);
                    requestAnimationFrame(() =>
                      (
                        document.getElementById('practice-answer-source') ||
                        document.getElementById('practice-answer')
                      )?.focus()
                    );
                  }}
                >
                  <PencilLine size={16} /> Edit answer
                </button>
              </div>
              <div className="hint max-h-48 overflow-auto" tabIndex={0}>
                <Suspense fallback={answer}>
                  <MarkdownRenderer text={answer} formatAnswer />
                </Suspense>
              </div>
              <section
                className="comparison rule mt-6 pt-5 arrival"
                ref={result}
                tabIndex={-1}
                aria-label="Answer comparison"
              >
                <h3 className="font-medium text-acid">One possible answer</h3>
                <p className="mt-2 leading-relaxed">{question.example}</p>
                <h3 className="font-medium mt-6">Follow-up</h3>
                <p className="mt-2 text-secondary">{question.followUp}</p>
                <div className="split mt-8">
                  {last ? (
                    <>
                      <button className="quiet" onClick={() => onChoose(0)}>
                        <RotateCcw size={16} /> Revisit answers
                      </button>
                      <button
                        className="action"
                        onClick={() => {
                          dialog.current.close();
                          onStart();
                        }}
                      >
                        Set up an interview <ArrowRight size={18} />
                      </button>
                    </>
                  ) : (
                    <button className="action ml-auto" onClick={() => onChoose(current + 1)}>
                      Next question <ArrowRight size={18} />
                    </button>
                  )}
                </div>
              </section>
            </div>
          ) : (
            <form className="mt-7" onSubmit={compare}>
              {index !== null && (
                <Suspense
                  fallback={
                    <div
                      className="skeleton h-44"
                      role="status"
                      aria-label="Loading answer editor"
                    />
                  }
                >
                  <AnswerEditor
                    id="practice-answer"
                    description="warm-question"
                    placeholder={question.hint}
                    value={answer}
                    onChange={(text) => setAnswers((old) => ({ ...old, [current]: text }))}
                  />
                </Suspense>
              )}
              <div className="split mt-5">
                <button
                  type="button"
                  className="quiet"
                  onClick={() => onChoose((current + 1) % checkout.length)}
                >
                  {last ? 'First question' : 'Skip question'}
                </button>
                <button className="action" disabled={!answer.trim() || answer.length > 50000}>
                  Compare answer <ArrowRight size={18} />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
