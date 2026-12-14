import { MousePointer2, RefreshCw } from 'lucide-react';
import { detailCounts } from '../reportData.js';

// Move one chip through the stack. A sheet above it becomes a wireframe.
function ReportMark({ tab }) {
  const level = 1 - tab;
  return (
    <div className="report-mark" aria-hidden="true">
      <svg viewBox="0 0 160 160" fill="none" stroke="currentColor">
        <path d="M4 10h12M10 4v12M144 10h12M150 4v12M4 150h12M10 144v12M144 150h12M150 144v12" />
        <path d="M80 0v160M10 43v74M150 43v74" strokeDasharray="2 4" />
      </svg>
      <div className="report-model" style={{ '--level': level }}>
        {[-1, 0, 1].map((depth) => (
          <div
            key={depth}
            className="drawing-sheet"
            style={{ '--depth': depth }}
            data-state={depth === level ? 'active' : depth > level ? 'above' : 'below'}
          />
        ))}
        <div className="report-chip">
          <svg viewBox="0 0 100 100" fill="none">
            <path
              d="M8 22v-14h14M78 8h14v14M92 78v14H78M22 92H8V78"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path d="M23 18H77V82H23Z" fill="currentColor" />
            <path d="M32 62H68M32 70H54" stroke="var(--acid)" strokeWidth="3" />
            <path d="M35 54V40M45 54V31M55 54V38M65 54V26" stroke="var(--acid)" strokeWidth="6" />
          </svg>
        </div>
      </div>
    </div>
  );
}

function Level({ report, pending, tab }) {
  const counts = detailCounts(report.answer_quality);
  const level = pending
    ? 'Review pending'
    : report.recommended_level?.trim() || 'Needs further review';
  return (
    <section className="report-level">
      <h2 className="report-label">{pending ? 'Analysis status' : 'Recommended level'}</h2>
      <div className="level-graphic">
        <p
          className={
            'level-name ' + (level.length > 23 || /\S{10}/.test(level) ? 'long-level' : '')
          }
        >
          {level}
        </p>
        <ReportMark tab={tab} />
      </div>
      {counts && (
        <div className="detail-count">
          <p>
            <strong>
              {counts.detailed} of {counts.total}
            </strong>{' '}
            {counts.total === 1 ? 'answer passed' : 'answers passed'} the detail check
          </p>
          {counts.total <= 10 && (
            <div aria-hidden="true">
              {Array.from({ length: counts.total }, (_, i) => (
                <i key={i} className={i < counts.detailed ? 'filled' : ''} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ScorePlot({ rows, active, onSelect }) {
  const hasScores = rows.some((row) => row.score !== null);
  return (
    <section className="score-plot">
      <div className="split">
        <h2 className="heading">Score by question</h2>
        {hasScores && <span className="report-label text-secondary">Out of 100</span>}
      </div>
      {hasScores ? (
        <div className="plot-area">
          {[0, 50, 100].map((tick) => (
            <div key={tick} className="plot-tick" aria-hidden="true" style={{ bottom: tick + '%' }}>
              {tick}
            </div>
          ))}
          <div className="plot-columns">
            {rows.map(({ index, score }, i) => (
              <button
                key={index}
                className="plot-column"
                onClick={() => onSelect(i)}
                aria-label={
                  'Q' +
                  (index + 1) +
                  ' ' +
                  (score === null ? '— not scored' : score + ' out of 100') +
                  '. Review answer'
                }
                aria-current={active === i ? 'true' : undefined}
                style={{ '--height': (score ?? 0) + '%', '--delay': Math.min(i, 9) * 42 + 'ms' }}
              >
                <span className="bar-id">Q{index + 1}</span>{' '}
                <span aria-hidden="true" className="bar-score">
                  {score ?? '—'}
                </span>
                {score !== null && <span aria-hidden="true" className="bar-volume" />}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="hint my-auto">No individual scores were returned for this session.</p>
      )}
      {hasScores && (
        <p className="plot-caption">
          <MousePointer2 size={15} aria-hidden="true" />
          Select a question to review your answer.
        </p>
      )}
    </section>
  );
}

function RetryAnalysis({ recovery, rows }) {
  const reviewed = rows.filter((row) => row.score !== null && row.review?.feedback).length;
  return (
    <section className="retry-panel">
      <h2 className="heading">Finish your report</h2>
      <p className="hint">
        {reviewed
          ? `${reviewed} of ${rows.length} reviews are complete.`
          : 'The analysis ended before your answers were scored.'}{' '}
        Your answers are saved, so you can retry without repeating the interview.
      </p>
      <button className="secondary" onClick={recovery.retry} disabled={recovery.analyzing}>
        <RefreshCw className={recovery.analyzing ? 'busy' : ''} size={17} aria-hidden="true" />
        {recovery.analyzing ? 'Reviewing answers…' : 'Retry analysis'}
      </button>
      <p role="status" className="sr-only">
        {recovery.analyzing ? 'Reviewing saved answers' : ''}
      </p>
      {recovery.error && (
        <p className="text-danger text-sm" role="alert">
          {recovery.error}
        </p>
      )}
    </section>
  );
}

export default function ReportSummary({ report, rows, tab, active, onSelect, recovery }) {
  const partial = recovery && rows.some((row) => row.score !== null);
  return (
    <>
      <div className="report-summary">
        <Level report={report} pending={!!recovery} tab={tab} />
        {recovery && !partial ? (
          <RetryAnalysis recovery={recovery} rows={rows} />
        ) : (
          <ScorePlot rows={rows} active={active} onSelect={onSelect} />
        )}
      </div>
      {partial && <RetryAnalysis recovery={recovery} rows={rows} />}
    </>
  );
}
