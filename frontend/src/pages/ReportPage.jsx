import Recovery from '../components/Recovery.jsx';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageLink as Link, usePageNavigate } from '../navigation.jsx';
import { deleteSession, getSession, requestReport } from '../services/api.js';
import { Loading, Failure, Confirm } from '../components/Shell.jsx';
import { sampleReport } from '../sampleReport.js';
import { needsReview, planKey } from '../reportData.js';
import ReportView from '../components/ReportView.jsx';

export default function ReportPage({ onDeleteFromHistory, onReplaceReport, history }) {
  const { sessionId } = useParams();
  const navigate = usePageNavigate();
  const sample = sessionId === 'sample';
  const [session, setSession] = useState(sample ? sampleReport : null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [retryError, setRetryError] = useState('');
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (sample) return;
    let active = true;
    setError('');
    getSession(sessionId)
      .then((data) => {
        if (active) setSession(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [sessionId, attempt, sample]);
  async function retryAnalysis() {
    if (sample || analyzing || !needsReview(session)) return;
    setAnalyzing(true);
    setRetryError('');
    try {
      const finalReport = await requestReport(sessionId);
      if (!mounted.current) return;
      if (needsReview({ questions: session.questions, finalReport })) {
        setRetryError('The review is still incomplete. Your saved answers are unchanged.');
        return;
      }
      if (
        JSON.stringify(finalReport.next_steps) !== JSON.stringify(session.finalReport.next_steps)
      ) {
        try {
          localStorage.removeItem(planKey(sessionId));
        } catch {
          // Storage can be unavailable in private browsing.
        }
      }
      setSession({ ...session, finalReport, reportNeedsRetry: false });
      onReplaceReport(sessionId, finalReport);
    } catch {
      if (mounted.current)
        setRetryError('Analysis couldn’t finish. Your answers are saved. Try again in a moment.');
    } finally {
      if (mounted.current) setAnalyzing(false);
    }
  }
  async function remove() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteSession(sessionId);
      try {
        localStorage.removeItem(planKey(sessionId));
      } catch {
        // Storage may be blocked. The server has already confirmed deletion.
      }
      onDeleteFromHistory(sessionId);
      navigate('/#reports', { replace: true });
    } catch (e) {
      setDeleteError('Couldn’t delete this session. ' + e.message);
      setDeleting(false);
    }
  }
  if (error)
    return (
      <Failure
        title="Couldn’t open this report"
        message={error}
        retry={() => setAttempt((n) => n + 1)}
      >
        <Recovery />
      </Failure>
    );
  if (!session) return <Loading>Opening report…</Loading>;
  if (!session.finalReport)
    return (
      <Failure
        title="Report pending"
        message="Return to your interview to finish the session and request your report."
      >
        <Link className="action" to={'/interview/' + sessionId}>
          Open interview
        </Link>
      </Failure>
    );
  return (
    <>
      <ReportView
        key={needsReview(session) ? 'pending' : 'complete'}
        recovery={
          !sample && needsReview(session)
            ? { retry: retryAnalysis, analyzing, error: retryError }
            : null
        }
        sample={sample}
        session={session}
        history={history}
        onRestart={() => navigate('/#setup')}
        onSwitch={(id) => navigate('/report/' + id)}
        onDelete={() => {
          setDeleteError('');
          setConfirm(true);
        }}
      />
      {confirm && (
        <Confirm
          title="Delete this session?"
          confirm="Delete session"
          cancel="Keep report"
          onClose={() => setConfirm(false)}
          onConfirm={remove}
          pending={deleting}
          error={deleteError}
        >
          Your resume text, interview answers and report for this session will be permanently
          deleted. This also clears your practice checklist in this browser. You can’t undo this.
        </Confirm>
      )}
    </>
  );
}
