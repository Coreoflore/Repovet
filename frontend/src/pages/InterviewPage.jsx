import Recovery from '../components/Recovery.jsx';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { usePageNavigate } from '../navigation.jsx';
import { getSession, saveAnswer, requestReport, deleteSession } from '../services/api.js';
import InterviewChat from '../components/InterviewChat.jsx';
import { Loading, Failure } from '../components/Shell.jsx';

export default function InterviewPage({ onAddToHistory, onDeleteFromHistory }) {
  const { sessionId } = useParams();
  const navigate = usePageNavigate();
  const [session, setSession] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    setError('');
    getSession(sessionId)
      .then((data) => {
        if (!active) return;
        if (data.status === 'completed') navigate('/report/' + sessionId, { replace: true });
        else setSession(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [sessionId, attempt, navigate]);
  useEffect(() => {
    if (!session?.questions?.length) {
      const leave = () => navigate('/');
      window.addEventListener('requestExitInterview', leave);
      return () => window.removeEventListener('requestExitInterview', leave);
    }
  }, [session, navigate]);
  async function finish() {
    const report = await requestReport(sessionId);
    onAddToHistory({
      sessionId,
      targetRole: session.targetRole,
      createdAt: new Date().toISOString(),
      report,
    });
    navigate('/report/' + sessionId, { replace: true });
  }
  async function cancel() {
    await deleteSession(sessionId);
    onDeleteFromHistory(sessionId);
    try {
      session.questions.forEach((_, i) =>
        localStorage.removeItem('repovet:draft:' + sessionId + ':' + i)
      );
    } catch {
      /* Draft storage may be blocked. */
    }
    navigate('/', { replace: true });
  }
  const retry = () => {
    setSession(null);
    setAttempt((n) => n + 1);
  };
  if (error)
    return (
      <Failure title="Couldn’t load this interview" message={error} retry={retry}>
        <Recovery />
      </Failure>
    );
  if (!session) return <Loading>Loading your interview…</Loading>;
  if (!session.questions?.length)
    return (
      <Failure
        title="No questions available"
        message="Reload this interview or start a new one from home."
        retry={retry}
      />
    );
  return (
    <InterviewChat
      questions={session.questions}
      sessionId={sessionId}
      targetRole={session.targetRole}
      initialIndex={session.answeredCount || 0}
      onAnswer={async (id, text) => {
        const saved = await saveAnswer(sessionId, id, text);
        if (saved.questions) setSession((prev) => ({ ...prev, questions: saved.questions }));
        return saved;
      }}
      onFinish={finish}
      onCancel={cancel}
    />
  );
}
