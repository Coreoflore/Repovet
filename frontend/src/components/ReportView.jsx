import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, Printer, Trash2 } from 'lucide-react';
import { useReducedMotion } from '../navigation.jsx';
import { describeSession } from './SessionHistory.jsx';
import { reportEvidence, reviewRows } from '../reportData.js';
import ReportSummary from './ReportSummary.jsx';
import { Overview, Answers, Evidence } from './ReportSections.jsx';
import './report.css';

const tabs = ['Overview', 'Answers', 'Evidence'];

export default function ReportView({
  session,
  history,
  onRestart,
  onDelete,
  onSwitch,
  sample = false,
  recovery,
}) {
  const { finalReport: report, sessionId, targetRole } = session;
  const rows = useMemo(() => reviewRows(session), [session]);
  const [tab, setTab] = useState(0);
  const [selected, setSelected] = useState(0);
  const tabBar = useRef(null);
  const reduced = useReducedMotion();
  const entry = history.find((item) => item.sessionId === sessionId);
  const evidence = useMemo(() => reportEvidence(report, rows), [report, rows]);
  const counts = [null, rows.length, evidence.length];
  useEffect(() => {
    document.getElementById('report-title')?.focus({ preventScroll: true });
  }, []);

  function openReview(index) {
    setSelected(index);
    setTab(1);
    document.getElementById('tab-1').focus({ preventScroll: true });
    tabBar.current.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
  }

  function moveTab(e, i) {
    const next = {
      Home: 0,
      End: tabs.length - 1,
      ArrowLeft: (i + tabs.length - 1) % tabs.length,
      ArrowRight: (i + 1) % tabs.length,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setTab(next);
    document.getElementById('tab-' + next).focus();
  }

  return (
    <section className="report-page arrival" aria-labelledby="report-title">
      <div className="report-header">
        <div className="report-heading">
          <p className="report-label flex items-center gap-3 flex-wrap">
            <span className="hatch text-acid" aria-hidden="true" />
            {sample ? 'Sample interview report' : 'Interview report'}
            {entry?.createdAt && <span className="report-date">{describeSession(entry)}</span>}
          </p>
          <h1 className="title" tabIndex={-1} id="report-title">
            {targetRole || 'Practice session'}
          </h1>
        </div>
        <div className="report-actions">
          {history.some((item) => item.sessionId !== sessionId) && (
            <label className="switch-report">
              Switch report <ChevronDown size={15} aria-hidden="true" />
              <select
                aria-label="Switch report"
                value={sessionId}
                onChange={(e) => onSwitch(e.target.value)}
              >
                {!entry && (
                  <option value={sessionId}>{sample ? 'Sample report' : 'Current report'}</option>
                )}
                {history.map((item) => (
                  <option key={item.sessionId} value={item.sessionId}>
                    {describeSession(item)} · {item.targetRole || 'Interview'}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            className="quiet print-report"
            onClick={() => window.print()}
            aria-label="Print / PDF"
            title="Print or save as PDF"
          >
            <Printer size={17} />
            <span>Print / PDF</span>
          </button>
          <button className="action" onClick={onRestart}>
            New interview <ArrowUpRight size={17} />
          </button>
        </div>
      </div>

      <ReportSummary
        report={report}
        rows={rows}
        recovery={recovery}
        tab={tab}
        active={tab === 1 ? selected : null}
        onSelect={openReview}
      />
      <div className="report-tabs" ref={tabBar} role="tablist" aria-label="Report sections">
        {tabs.map((label, i) => (
          <button
            type="button"
            key={label}
            role="tab"
            id={'tab-' + i}
            aria-selected={tab === i}
            aria-controls={'panel-' + i}
            tabIndex={tab === i ? 0 : -1}
            onClick={() => setTab(i)}
            onKeyDown={(e) => moveTab(e, i)}
            className={
              'report-tab ' + (tab === i ? 'text-acid' : 'text-secondary hover:text-paper')
            }
          >
            {label}
            {counts[i] > 0 && <span aria-hidden="true">{counts[i]}</span>}
          </button>
        ))}
      </div>

      {tabs.map((label, i) => (
        <section
          key={label}
          role="tabpanel"
          id={'panel-' + i}
          aria-labelledby={'tab-' + i}
          hidden={tab !== i}
          tabIndex={0}
        >
          <h2 className="print-title sr-only">{label}</h2>
          {i === 0 && (
            <Overview
              report={report}
              rows={rows}
              onSelect={openReview}
              incomplete={!!recovery && !rows.some((row) => row.score !== null)}
              sessionId={sample ? null : sessionId}
            />
          )}
          {i === 1 && <Answers rows={rows} selected={selected} onSelect={setSelected} />}
          {i === 2 && <Evidence report={report} evidence={evidence} />}
        </section>
      ))}
      {!sample && (
        <div className="report-danger rule">
          <button
            className="quiet hover:!text-danger"
            disabled={recovery?.analyzing}
            onClick={onDelete}
          >
            <Trash2 size={16} /> Delete session data
          </button>
        </div>
      )}
    </section>
  );
}
