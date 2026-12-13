import { ArrowUpRight, ArrowUp } from 'lucide-react';
import { Link } from 'react-router-dom';

export function describeSession(item) {
  const date = new Date(item.createdAt);
  return Number.isNaN(date.valueOf())
    ? 'Saved report'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function SessionHistory({ items, onOpen, onStart }) {
  return (
    <section tabIndex={-1} id="reports" className="workspace rule" aria-labelledby="reports-title">
      <div className="split mb-4">
        <h2 className="title" id="reports-title">
          Recent reports
        </h2>
        <Link
          to="/"
          className="quiet"
          onClick={(e) => {
            e.preventDefault();
            window.scrollTo(0, 0);
            document.querySelector('header a')?.focus();
          }}
        >
          Back to top <ArrowUp size={16} />
        </Link>
      </div>
      {!items.length ? (
        <>
          <p className="text-secondary">
            Your last six reports will appear here on this browser after you finish an interview.
          </p>
          <button className="quiet mt-3" onClick={onStart}>
            Set up an interview <ArrowUpRight size={17} />
          </button>
        </>
      ) : (
        <>
          <p className="hint mb-7">
            Up to six recent sessions from this browser. Open a session to review your answers.
          </p>
          <ul>
            {items.map((item) => {
              const quality = item.report?.answer_quality;
              return (
                <li key={item.sessionId} className="rule">
                  <button
                    type="button"
                    className="w-full group grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[9rem_minmax(0,1fr)_auto_auto] text-left gap-x-6 gap-y-2 items-center py-5"
                    onClick={() => onOpen(item)}
                  >
                    <span className="measure text-secondary">{describeSession(item)}</span>
                    <span className="min-w-0 row-start-2 sm:row-start-auto">
                      <span className="block text-lg font-semibold group-hover:text-acid">
                        {item.targetRole || 'Interview'}
                      </span>
                      <span className="hint">
                        {item.report?.recommended_level || 'View feedback'}
                      </span>
                    </span>
                    {quality?.answered_count > 0 && (
                      <span className="hint flex flex-wrap gap-1">
                        <span className="measure">
                          {quality.substantive_count ?? 0}/{quality.answered_count}
                        </span>{' '}
                        detailed answers
                      </span>
                    )}
                    <ArrowUpRight
                      className="row-start-1 row-span-3 col-start-2 sm:row-span-1 sm:col-start-4 self-center group-hover:text-acid"
                      size={21}
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
