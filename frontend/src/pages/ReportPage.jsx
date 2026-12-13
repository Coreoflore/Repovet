import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageLink as Link, usePageNavigate } from '../navigation.jsx';
import { deleteSession, getSession } from '../services/api.js';
import { Loading, Failure, Confirm } from '../components/Shell.jsx';
import ReportView from '../components/ReportView.jsx';

export default function ReportPage({ onDeleteFromHistory, history }) {
  const { sessionId } = useParams();
  const navigate = usePageNavigate();
  const [session, setSession] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  useEffect(() => {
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
  }, [sessionId, attempt]);
  async function remove() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteSession(sessionId);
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
      />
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
          deleted. You can’t undo this.
        </Confirm>
      )}
    </>
  );
}
