import { useEffect, useState } from 'react';
import { getProgress } from '../services/api.js';
import { detailCounts } from '../reportData.js';
export default function PracticeProgress({ items }) {
  const [reports, setReports] = useState([]);
  useEffect(() => {
    if (items.length < 2) return;
    let current = true;
    getProgress()
      .then((data) => {
        if (current) setReports(data.sessions);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [items]);
  const history = (
    reports.length
      ? reports
      : items.map((item) => ({ ...item, quality: item.report?.answer_quality }))
  )
    .map((item) => ({ ...item, count: detailCounts(item.quality) }))
    .filter((s) => s.count)
    .slice(0, 6)
    .reverse();
  if (history.length < 2) return null;
  return (
    <div className="practice-trend">
      <div>
        <h3 className="heading">Answer detail over time</h3>
        <p className="hint mt-2">Answers with enough detail to review, from oldest to newest.</p>
      </div>
      <ol aria-label="Detailed answers by session">
        {history.map(({ sessionId, targetRole, count, createdAt }) => {
          const label =
            targetRole +
            ' · ' +
            new Date(createdAt).toLocaleDateString() +
            ' · ' +
            count.detailed +
            ' of ' +
            count.total +
            ' detailed';
          return (
            <li key={sessionId} title={label} aria-label={label}>
              <div>
                <i style={{ height: (count.detailed / count.total) * 100 + '%' }} />
              </div>
              <span>
                {count.detailed}/{count.total}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
