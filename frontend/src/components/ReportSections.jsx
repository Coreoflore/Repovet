import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Crosshair,
  FileText,
  GitBranch,
  MessageSquareText,
  ScanLine,
} from 'lucide-react';
import MarkdownRenderer, { QuoteContent } from './MarkdownRenderer.jsx';
import { list, planKey } from '../reportData.js';

function Findings({ title, items, improve = false }) {
  const Icon = improve ? Crosshair : CheckCircle2;
  return (
    <section className="findings">
      <h3 className="heading">{title}</h3>
      {list(items).length ? (
        <ul>
          {items.map((item, i) => (
            <li key={i}>
              <Icon
                aria-hidden="true"
                size={18}
                className={improve ? 'text-secondary' : 'text-acid'}
              />
              <MarkdownRenderer text={item} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">
          {improve
            ? 'No additional gaps were listed.'
            : 'No strengths were listed for this interview.'}
        </p>
      )}
    </section>
  );
}

function readChecks(id) {
  if (!id) return [];
  try {
    return list(JSON.parse(localStorage.getItem(planKey(id))));
  } catch {
    return [];
  }
}

function PracticePlan({ steps, sessionId }) {
  const [done, setDone] = useState(() =>
    [...new Set(readChecks(sessionId))].filter(
      (i) => Number.isInteger(i) && i >= 0 && i < steps.length
    )
  );
  const [storageError, setStorageError] = useState(false);
  function toggle(i) {
    const next = done.includes(i) ? done.filter((value) => value !== i) : [...done, i];
    setDone(next);
    if (!sessionId) return;
    try {
      if (next.length) localStorage.setItem(planKey(sessionId), JSON.stringify(next));
      else localStorage.removeItem(planKey(sessionId));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  if (!steps.length) return null;
  return (
    <section className="practice-plan">
      <div className="split">
        <h3 className="heading">Practice plan</h3>
        <span className="measure text-secondary" role="status">
          {done.length} / {steps.length} done
        </span>
      </div>
      <div className="plan-progress" aria-hidden="true">
        <span style={{ transform: 'scaleX(' + done.length / steps.length + ')' }} />
      </div>
      <ol>
        {steps.map((item, i) => (
          <li key={i}>
            <input
              type="checkbox"
              id={'practice-step-' + i}
              aria-labelledby={'practice-text-' + i}
              checked={done.includes(i)}
              onChange={() => toggle(i)}
            />
            <label className="plan-check" htmlFor={'practice-step-' + i}>
              <Check size={15} strokeWidth={3} aria-hidden="true" />
            </label>
            <div
              id={'practice-text-' + i}
              onClick={(event) => {
                if (!event.target.closest('a,pre') && !window.getSelection()?.toString()) toggle(i);
              }}
            >
              <MarkdownRenderer text={item} />
            </div>
          </li>
        ))}
      </ol>
      <p className="hint plan-status" role="status">
        {storageError
          ? 'Changes couldn’t be saved on this device.'
          : !sessionId
            ? 'Sample checklist. Changes reset when you leave.'
            : done.length === steps.length
              ? 'Plan complete. Try explaining the project again.'
              : 'Check off each step as you practice. Progress stays in this browser.'}
      </p>
    </section>
  );
}

export function Overview({ report, rows, onSelect, incomplete, sessionId }) {
  if (incomplete)
    return (
      <section className="saved-answers">
        <h3 className="heading">Saved answers</h3>
        <p className="hint mt-2 mb-5">You can read each response while you wait for feedback.</p>
        {rows.map((row, i) => (
          <button key={row.index} onClick={() => onSelect(i)}>
            <span className="report-label text-acid">Q{row.index + 1}</span>
            <span>{row.question?.text || 'Read answer'}</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        ))}
      </section>
    );
  return (
    <div className="report-columns">
      <div>
        <Findings title="What went well" items={report.strengths} />
        <Findings title="Where to improve" items={report.gaps} improve />
      </div>
      <PracticePlan steps={list(report.next_steps)} sessionId={sessionId} />
    </div>
  );
}

function Quote({ text }) {
  return text ? (
    <blockquote className="report-quote">
      “<QuoteContent text={text} />”
    </blockquote>
  ) : null;
}

function SubmittedAnswer({ answer }) {
  const [original, setOriginal] = useState(false);
  return (
    <>
      <div className="answer-subhead">
        <h4 className="font-semibold">Your answer</h4>
        {answer && (
          <button
            className="quiet"
            type="button"
            aria-pressed={original}
            onClick={() => setOriginal((previous) => !previous)}
          >
            {original ? 'Show formatted' : 'Show original'}
          </button>
        )}
      </div>
      {answer ? (
        <div className="submitted-answer">
          {original && <div className="original-answer">{answer}</div>}
          <div className={original ? 'print-formatted' : ''}>
            <MarkdownRenderer text={answer} formatAnswer />
          </div>
        </div>
      ) : (
        <p className="hint">Your response isn’t available in this report.</p>
      )}
    </>
  );
}

const criteria = [
  ['correctness', 'Technical accuracy', 40],
  ['relevance', 'Relevance', 30],
  ['reasoning', 'Reasoning', 20],
  ['validation', 'Testing and examples', 10],
];
function ScoreBreakdown({ points, score }) {
  if (
    !points ||
    !criteria.every(
      ([key, , max]) => Number.isInteger(points[key]) && points[key] >= 0 && points[key] <= max
    ) ||
    criteria.reduce((sum, [key]) => sum + points[key], 0) !== score
  )
    return null;
  return (
    <dl className="score-parts" aria-label="How your score adds up">
      {criteria.map(([key, name, max]) => (
        <div key={key}>
          <dt>{name}</dt>
          <dd>
            <span aria-hidden="true">
              <i style={{ width: (points[key] / max) * 100 + '%' }} />
            </span>
            <b>
              {points[key]}
              <span> / {max}</span>
            </b>
          </dd>
        </div>
      ))}
    </dl>
  );
}
function Answer({ row }) {
  const { index, question, score, answer, review } = row;
  return (
    <div className="report-columns">
      <div>
        <div className="answer-question">
          <h3 className="report-label text-secondary">
            Question {index + 1}
            {question?.type ? ' / ' + question.type : ''}
          </h3>
          {question?.text && <MarkdownRenderer text={question.text} className="heading mt-3" />}
        </div>
        <SubmittedAnswer answer={answer} />
      </div>
      <section className="answer-feedback">
        <div className="split mb-4">
          <h3 className="heading">Feedback</h3>
          {score !== null ? (
            <p className="measure text-secondary">
              <strong className="text-acid text-2xl font-normal">{score}</strong> / 100
            </p>
          ) : (
            <span className="hint">Not scored</span>
          )}
        </div>
        {review?.feedback ? (
          <>
            <ScoreBreakdown points={review.breakdown} score={score} />
            <MarkdownRenderer text={review.feedback} formatAnswer />
            <Quote text={review.evidence_quote} />
            {list(review.strengths).length > 0 && (
              <Findings title="What worked" items={review.strengths} />
            )}
            {list(review.gaps).length > 0 && (
              <Findings title="What to improve" items={review.gaps} improve />
            )}
          </>
        ) : (
          <p className="hint">Feedback is pending. Select Retry analysis to finish this review.</p>
        )}
      </section>
    </div>
  );
}

export function Answers({ rows, selected, onSelect }) {
  if (!rows.length) return <p className="hint">This report has no individual answers to review.</p>;
  return (
    <>
      <div className="answer-controls split">
        <select
          aria-label="Review question"
          className="field"
          value={selected}
          onChange={(e) => onSelect(Number(e.target.value))}
        >
          {rows.map(({ index, score }, i) => (
            <option key={index} value={i}>
              Question {index + 1} · {score === null ? 'Not scored' : score + '/100'}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            className="icon-button border border-edge"
            disabled={selected === 0}
            aria-label="Previous question"
            onClick={() => onSelect(selected - 1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            className="icon-button border border-edge"
            disabled={selected === rows.length - 1}
            aria-label="Next question"
            onClick={() => onSelect(selected + 1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
        <span role="status" className="sr-only">
          Reviewing question {rows[selected].index + 1}
        </span>
      </div>
      {rows.map((row, i) => (
        <article className="answer-review" hidden={i !== selected} key={row.index}>
          <Answer row={row} />
        </article>
      ))}
    </>
  );
}

const sources = {
  answer: ['Your answer', MessageSquareText],
  resume: ['Resume', FileText],
  github: ['GitHub', GitBranch],
};

export function Evidence({ report, evidence }) {
  const project = report.undefended_project;
  return (
    <>
      {project?.name && project.name !== 'No project identified' && (
        <section className="project-note">
          <p className="report-label flex gap-2 items-center text-acid">
            <ScanLine size={18} />
            Project to revisit
          </p>
          <h3 className="heading mt-3">{project.name}</h3>
          <MarkdownRenderer text={project.reason} className="text-secondary mt-2" />
        </section>
      )}
      {!evidence.length && <p className="hint">This session didn’t include supporting excerpts.</p>}
      {evidence.map((item, i) => {
        const [source, Icon] = Object.hasOwn(sources, item.source)
          ? sources[item.source]
          : [item.source || 'Source unavailable', FileText];
        return (
          <article key={i} className="evidence-item">
            <span className="report-label flex items-center gap-2 text-secondary">
              <Icon size={17} aria-hidden="true" />
              {source}
            </span>
            <div>
              <h3 className="heading mb-2">{item.claim}</h3>
              <MarkdownRenderer text={item.detail} className="text-secondary" />
              <Quote text={item.quote} />
            </div>
          </article>
        );
      })}
    </>
  );
}
