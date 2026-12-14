import PracticeProgress from './PracticeProgress.jsx';
import { ArrowUpRight, ArrowUp } from 'lucide-react';
import { detailCounts, needsReview, reviewRows } from '../reportData.js';
import { useLocation } from 'react-router-dom';
import { PageLink } from '../navigation.jsx';

export function describeSession(item) {
  const date = new Date(item.createdAt);
  return Number.isNaN(date.valueOf())
    ? 'Saved report'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function SampleLink() {
  return (
    <PageLink to="/report/sample" className="quiet">
      View sample report <ArrowUpRight size={17} />
    </PageLink>
  );
}

function Snapshot({ report }) {
  const counts = detailCounts(report?.answer_quality);
  const rows = reviewRows({ finalReport: report });
  return (
    <span className="flex items-center gap-6">
      {rows.some((row) => row.score !== null) && (
        <span
          aria-hidden="true"
          className="hidden md:flex items-end justify-end h-6 gap-[3px] w-20"
        >
          {rows.map(({ index, score }) => (
            <i
              key={index}
              className="bg-acid flex-1 max-w-2"
              style={{ height: (score ?? 0) + '%' }}
            />
          ))}
        </span>
      )}
      {counts && (
        <span className="hint">
          <span className="measure">
            {counts.detailed}/{counts.total}
          </span>{' '}
          detailed answers
        </span>
      )}
    </span>
  );
}

export default function SessionHistory({ items, onOpen, onStart }) {
  const focused = useLocation().hash === '#reports';
  return (
    <section tabIndex={-1} id="reports" className="workspace rule" aria-labelledby="reports-title">
      <div className="split mb-4">
        <h2 className="title" id="reports-title">
          Recent reports
        </h2>
        <PageLink to="/" className="quiet">
          Back to top <ArrowUp size={16} />
        </PageLink>
      </div>
      {!items.length ? (
        <div className="empty-reports rule">
          <svg className="report-stack" viewBox="0 0 180 146" fill="none" aria-hidden="true">
            {[2, 1, 0].map((i) => (
              <g key={i} style={{ '--depth': i }} stroke="currentColor" strokeWidth="1.6">
                <path d="M5 48 90 5l85 43-85 43z" fill="var(--ink)" />
                {!i && <path d="m59 37 49 25M45 44l32 16m-46-9 25 13" strokeWidth={3} />}
              </g>
            ))}
          </svg>
          <div>
            <h3 className="heading">No reports yet</h3>
            <p className="hint max-w-[42ch] mt-2">
              Finish an interview to see your feedback here. This browser keeps your six most recent
              reports.
            </p>
            <div className="flex items-center flex-wrap gap-x-5 gap-y-1 mt-5">
              <button className={focused ? 'action' : 'quiet'} onClick={onStart}>
                Set up an interview <ArrowUpRight size={17} />
              </button>
              <SampleLink />
            </div>
          </div>
        </div>
      ) : (
        <>
          <p className="hint mb-7">
            Up to six recent sessions from this browser. Open a session to review your answers.
          </p>
          <PracticeProgress items={items} />
          <ul className="history-list">
            {items.map((item, i) => {
              return (
                <li key={item.sessionId} style={{ '--row': i }} className="rule">
                  <button
                    type="button"
                    className="w-full group grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[9rem_minmax(0,1fr)_auto_auto] text-left gap-x-6 gap-y-2 items-center py-5"
                    onClick={() => onOpen(item)}
                  >
                    <span className="measure text-secondary">{describeSession(item)}</span>
                    <span className="min-w-0 row-start-2 sm:row-start-auto">
                      <span className="block [overflow-wrap:anywhere] text-lg font-semibold group-hover:text-acid">
                        {item.targetRole || 'Interview'}
                      </span>
                      <span className="hint [overflow-wrap:anywhere]">
                        {(item.incomplete ?? needsReview({ finalReport: item.report }))
                          ? 'Review incomplete'
                          : item.report?.recommended_level || 'View feedback'}
                      </span>
                    </span>
                    <Snapshot report={item.report} />
                    <ArrowUpRight
                      className="row-start-1 row-span-3 col-start-2 sm:row-span-1 sm:col-start-4 self-center group-hover:text-acid"
                      size={21}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap gap-x-6 mt-5">
            <button className="quiet" onClick={onStart}>
              New interview <ArrowUpRight size={17} />
            </button>
            <SampleLink />
          </div>
        </>
      )}
    </section>
  );
}
