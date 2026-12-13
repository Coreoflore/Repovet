import { useEffect, useState } from 'react';
import { ArrowUpRight, ChevronDown, Trash2 } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer.jsx';
import { describeSession } from './SessionHistory.jsx';

const list = (value) => (Array.isArray(value) ? value : []);
function Findings({ title, items, numbered = false }) {
  const Tag = numbered ? 'ol' : 'ul';
  return (
    <section className="min-w-0">
      <h3 className="heading mb-3">{title}</h3>
      {list(items).length ? (
        <Tag
          className={'pl-5 text-secondary space-y-2 ' + (numbered ? 'list-decimal' : 'list-disc')}
        >
          {items.map((item, i) => (
            <li key={i} className="pl-1">
              <MarkdownRenderer text={String(item)} />
            </li>
          ))}
        </Tag>
      ) : (
        <p className="hint">
          {title === 'Strengths'
            ? 'There wasn’t enough detail to identify a strength.'
            : 'No additional feedback in this section.'}
        </p>
      )}
    </section>
  );
}

function Quote({ text }) {
  return text ? (
    <blockquote className="mt-4 text-secondary italic max-w-[68ch]">“{text}”</blockquote>
  ) : null;
}

function Reviews({ reviews, questions, answers }) {
  return (
    <section className="rule pt-7 mt-8">
      <h2 className="heading">Answer review</h2>
      <p className="hint mt-2 mb-5">Each score reflects the detail and evidence in that answer.</p>
      {!reviews.length && <p>No individual scores were included in this report.</p>}
      {reviews.map((review, i) => {
        const number = Number(review.question_id);
        const index =
          review.question_id != null &&
          review.question_id !== '' &&
          Number.isInteger(number) &&
          number >= 0
            ? number
            : i;
        const question = questions[index]?.text?.trim() || '';
        const [summary, ...body] = question.split('\n');
        const startsWithCode = /^(```|~~~)/.test(summary);
        const response = answers.find((a) => String(a.questionId) === String(index))?.answerText;
        const score =
          review.score != null && Number.isFinite(Number(review.score))
            ? Math.max(0, Math.min(100, Number(review.score)))
            : null;
        return (
          <details key={index + '-' + i} open={i === 0} className="rule group">
            <summary className="flex gap-4 items-center py-5 hover:text-acid">
              <span className="flex-1 min-w-0">
                <span className="measure text-secondary">Question {index + 1}</span>
                {question && !startsWithCode && (
                  <span className="block mt-2 font-medium leading-relaxed">
                    {summary.replace(/^#+\s+|\*\*|`/g, '')}
                  </span>
                )}
              </span>
              {score !== null && (
                <span className="measure text-secondary">
                  <span className="text-lg text-paper">{score}</span>/100
                </span>
              )}
              <ChevronDown size={18} className="disclosure transition-transform" />
            </summary>
            <div className="pb-7 max-w-[70ch]">
              {body.length > 0 && (
                <MarkdownRenderer
                  text={startsWithCode ? question : body.join('\n')}
                  className="mb-5"
                />
              )}
              {response && (
                <details className="mb-3">
                  <summary className="quiet">
                    Your answer <ChevronDown size={16} className="disclosure" />
                  </summary>
                  <MarkdownRenderer text={response} className="my-3 text-secondary" />
                </details>
              )}
              <MarkdownRenderer text={review.feedback} />
              <Quote text={review.evidence_quote} />
              {list(review.strengths).length > 0 && (
                <div className="mt-5">
                  <Findings title="What worked" items={review.strengths} />
                </div>
              )}
              {list(review.gaps).length > 0 && (
                <div className="mt-5">
                  <Findings title="What to improve" items={review.gaps} />
                </div>
              )}
            </div>
          </details>
        );
      })}
    </section>
  );
}

function Evidence({ report }) {
  const project = report.undefended_project;
  const evidence = list(report.evidence);
  return (
    <>
      {project?.name && project.name !== 'No project identified' && (
        <section className="mb-7">
          <h3 className="heading">Revisit {project.name}</h3>
          <MarkdownRenderer text={project.reason} className="text-secondary mt-2" />
        </section>
      )}
      <h3 className="heading">Supporting evidence</h3>
      {!evidence.length && (
        <p className="text-secondary mt-3">This session didn’t include supporting excerpts.</p>
      )}
      {evidence.map((item, i) => (
        <article key={i} className="rule mt-5 pt-5 max-w-[70ch]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="font-semibold text-lg">{item.claim}</h4>
            <span className="measure text-secondary">
              {{ answer: 'Your answer', resume: 'Resume', github: 'GitHub' }[item.source] ||
                item.source}
            </span>
          </div>
          <MarkdownRenderer text={item.detail} />
          <Quote text={item.quote} />
        </article>
      ))}
    </>
  );
}

export default function ReportView({ session, history, onRestart, onDelete, onSwitch }) {
  const { finalReport: report, sessionId, targetRole } = session;
  const [view, setView] = useState(0);
  const quality = report.answer_quality;
  useEffect(() => {
    document.getElementById('report-title')?.focus({ preventScroll: true });
  }, []);
  const tabs = ['Feedback', 'Evidence'];
  return (
    <section className="workspace arrival">
      <div className="split mb-7">
        <h1 className="title" id="report-title" tabIndex={-1}>
          Interview report
        </h1>
        <button className="action" onClick={onRestart}>
          New interview <ArrowUpRight size={18} />
        </button>
      </div>
      <div className="split pb-6">
        <p className="text-secondary">{targetRole}</p>
        {history.some((item) => item.sessionId !== sessionId) && (
          <select
            aria-label="Switch report"
            className="field !w-auto max-w-full sm:max-w-xs sm:text-sm"
            value={sessionId}
            onChange={(e) => onSwitch(e.target.value)}
          >
            {!history.some((item) => item.sessionId === sessionId) && (
              <option value={sessionId}>Current report</option>
            )}
            {history.map((item) => (
              <option key={item.sessionId} value={item.sessionId}>
                {describeSession(item)} · {item.targetRole || 'Interview'}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="rule py-7 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0">
          <h2 className="hint">Recommended level</h2>
          <p className="mt-2 text-3xl sm:text-4xl tracking-tight text-acid font-semibold">
            {report.recommended_level || 'Needs further review'}
          </p>
        </div>
        {quality?.answered_count != null && (
          <div>
            <h2 className="hint">Answers with enough detail</h2>
            <p className="mt-2 font-mono text-3xl">
              {quality.substantive_count ?? 0}
              <span className="text-secondary text-xl"> / {quality.answered_count}</span>
            </p>
          </div>
        )}
      </div>
      <div className="flex gap-7 border-b border-line" role="tablist" aria-label="Report sections">
        {tabs.map((label, i) => (
          <button
            type="button"
            key={label}
            role="tab"
            id={'tab-' + i}
            aria-selected={view === i}
            aria-controls={'panel-' + i}
            tabIndex={view === i ? 0 : -1}
            onClick={() => setView(i)}
            onKeyDown={(e) => {
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
              e.preventDefault();
              const next = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : 1 - i;
              setView(next);
              document.getElementById('tab-' + next).focus();
            }}
            className={
              'py-4 font-medium border-b-2 ' +
              (view === i
                ? 'text-acid border-acid'
                : 'text-secondary border-transparent hover:text-paper')
            }
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="panel-0"
        aria-labelledby="tab-0"
        hidden={view !== 0}
        tabIndex={0}
        className="pt-7"
      >
        <div className="grid gap-7 sm:grid-cols-2">
          <Findings title="Strengths" items={report.strengths} />
          <Findings title="Gaps" items={report.gaps} />
        </div>
        <div className="rule pt-7 mt-8">
          <Findings title="What to practice next" items={report.next_steps} numbered />
        </div>
        <Reviews
          reviews={list(report.answer_reviews)}
          questions={list(session.questions)}
          answers={list(session.answers)}
        />
      </div>
      <div
        role="tabpanel"
        id="panel-1"
        aria-labelledby="tab-1"
        hidden={view !== 1}
        tabIndex={0}
        className="pt-7"
      >
        <Evidence report={report} />
      </div>
      <div className="rule mt-5 pt-5">
        <button className="quiet hover:!text-danger" onClick={onDelete}>
          <Trash2 size={16} />
          Delete session data
        </button>
      </div>
    </section>
  );
}
