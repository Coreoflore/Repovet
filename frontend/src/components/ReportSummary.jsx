import { MousePointer2 } from 'lucide-react';
import { detailCounts } from '../reportData.js';

// Three offset sheets mirror the stack in the wordmark. The top sheet
// carries the report glyph, separate from the real score plot.
function ReportMark() {
  return (
    <svg className="report-mark" viewBox="0 0 198 192" fill="none" aria-hidden="true">
      <defs>
        <pattern
          id="engraving"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(30)"
        >
          <path d="M0 0V4" stroke="currentColor" strokeWidth="1.6" />
        </pattern>
      </defs>
      <g stroke="currentColor" strokeWidth="1.2">
        <path d="M7 13h12m-6-6v12M179 13h12m-6-6v12M7 179h12m-6-6v12M179 179h12m-6-6v12" />
        <path strokeDasharray="2 4" d="M99 1v189M12 40v106M186 40v106" />
        <path fill="url(#engraving)" stroke="none" d="m12 134 87-45 87 45-87 46z" />
        {[2, 1, 0].map((n) => (
          <g className="drawing-sheet" key={n} style={{ '--sheet': n }} strokeLinejoin="round">
            <path fill="currentColor" d="m12 55 87 45 87-45v6l-87 45-87-45z" />
            <path fill="var(--acid)" strokeWidth="2.2" d="m12 55 87-45 87 45-87 45z" />
            <path d="m24 55 75-39 75 39-75 39z" />
            {n === 0 && (
              <g transform="matrix(1 .52 -1 .52 99 55)">
                <path fill="currentColor" d="M-27 -31H27V31H-27z" />
                <path stroke="var(--acid)" strokeWidth="3.5" d="M-19 21H18M-19 13H4" />
                <path
                  stroke="var(--acid)"
                  strokeWidth="6"
                  d="M-14 4V-9M-4 4V-19M6 4V-12M16 4V-23"
                />
              </g>
            )}
            <path stroke="var(--acid)" strokeWidth="1.6" d="m23 64 10 5m3 1.5 4 2" />
          </g>
        ))}
      </g>
    </svg>
  );
}

function Level({ report }) {
  const counts = detailCounts(report.answer_quality);
  const level = report.recommended_level?.trim() || 'Needs further review';
  return (
    <section className="report-level">
      <h2 className="report-label">Recommended level</h2>
      <div className="level-graphic">
        <p
          className={
            'level-name ' + (level.length > 23 || /\S{10}/.test(level) ? 'long-level' : '')
          }
        >
          {level}
        </p>
        <ReportMark />
      </div>
      {counts && (
        <div className="detail-count">
          <p>
            <strong>
              {counts.detailed} of {counts.total}
            </strong>{' '}
            {counts.total === 1 ? 'answer had' : 'answers had'} enough detail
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

export default function ReportSummary({ report, rows, active, onSelect }) {
  return (
    <div className="report-summary">
      <Level report={report} />
      <ScorePlot rows={rows} active={active} onSelect={onSelect} />
    </div>
  );
}
