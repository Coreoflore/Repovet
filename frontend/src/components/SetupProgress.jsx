import { useEffect, useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { watchSetup } from '../services/api.js';
import { Milestone } from './Shell.jsx';

const stages = [
  ['queued', 'In queue'],
  ['repositories', 'Read projects'],
  ['analysis', 'Review experience'],
  ['questions', 'Write questions'],
];
const descriptions = {
  queued: 'Waiting for an interview slot.',
  repositories: 'Checking the selected public repositories.',
  analysis: 'Identifying the decisions and skills in your projects.',
  questions: 'Writing and checking questions for your role.',
};
const storage = 'repovet:setup-request';
export function rememberJob(job) {
  try {
    if (job) sessionStorage.setItem(storage, JSON.stringify(job));
    else sessionStorage.removeItem(storage);
  } catch {
    /* Session storage is optional. */
  }
}
export function readJob() {
  try {
    const value = JSON.parse(sessionStorage.getItem(storage));
    return value?.key ? value : null;
  } catch {
    return null;
  }
}
export default function SetupProgress({ job, onReady, onFail }) {
  const [stage, setStage] = useState('queued');
  const [offline, setOffline] = useState(false);
  const [retry, setRetry] = useState(0);
  const callbacks = useRef({});
  callbacks.current = { onReady, onFail };
  useEffect(() => {
    if (!job) return;
    return watchSetup(
      job.key,
      (data) => {
        if (data.status === 'pending') {
          setStage(data.stage);
          return;
        }
        rememberJob(null);
        if (data.status === 'ready' || data.status === 'completed') callbacks.current.onReady(data);
        else
          callbacks.current.onFail(
            data.message || 'Could not prepare the interview. Please try again.'
          );
      },
      () => setOffline(true)
    );
  }, [job, retry]);
  const steps = stages.filter(([key]) => job?.repos || key !== 'repositories');
  const current = steps.findIndex(([key]) => key === stage);
  return (
    <div className="setup-progress">
      <Milestone
        id="setup-title"
        title={offline ? 'Setup paused' : 'Preparing your interview'}
        detail={
          offline
            ? 'Your session may still be processing. Check its progress again.'
            : descriptions[stage]
        }
      />
      <ol className="setup-track" aria-label="Setup progress">
        {steps.map(([key, name], i) => (
          <li key={key} aria-current={stage === key ? 'step' : undefined} data-done={i < current}>
            <span>{i < current ? <Check size={15} /> : String(i + 1).padStart(2, '0')}</span>
            {name}
          </li>
        ))}
      </ol>
      {offline && (
        <div className="flex justify-center mt-6 gap-6">
          <button
            type="button"
            className="action"
            onClick={() => {
              setOffline(false);
              setRetry((n) => n + 1);
            }}
          >
            Reconnect <RotateCcw size={16} />
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              rememberJob(null);
              onFail('Start a new setup when ready.');
            }}
          >
            Back to setup
          </button>
        </div>
      )}
    </div>
  );
}
