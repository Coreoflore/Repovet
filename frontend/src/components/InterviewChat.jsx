import { useEffect, useMemo, useState } from 'react';
import MarkdownRenderer from './MarkdownRenderer.jsx';
import {
  ArrowRight,
  Check,
  Volume2,
  Square,
  LoaderCircle,
  Eye,
  PencilLine,
  RotateCcw,
} from 'lucide-react';
import { Confirm, Milestone } from './Shell.jsx';

function draftKey(sessionId, questionIndex) {
  return `repovet:draft:${sessionId}:${questionIndex}`;
}

function readDraft(sessionId, questionIndex) {
  try {
    return window.localStorage.getItem(draftKey(sessionId, questionIndex)) || '';
  } catch {
    return '';
  }
}

function removeDraft(sessionId, questionIndex) {
  try {
    window.localStorage.removeItem(draftKey(sessionId, questionIndex));
  } catch {
    // Draft persistence is optional.
  }
}

function ReadAloud({ question }) {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [voices, setVoices] = useState([]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const update = () => setVoices(speech.getVoices());
    update();
    speech.addEventListener('voiceschanged', update);
    return () => {
      speech.cancel();
      speech.removeEventListener('voiceschanged', update);
    };
  }, []);
  const preferredVoice = useMemo(() => {
    const maleKeywords = [
      'male',
      'guy',
      'david',
      'mark',
      'george',
      'ryan',
      'thomas',
      'stefan',
      'christopher',
      'eric',
      'james',
      'richard',
    ];

    const scoredVoices = voices
      .filter((v) => v.lang.toLowerCase().startsWith('en'))
      .map((v) => {
        let score = 0;
        const name = v.name.toLowerCase();
        if (maleKeywords.some((keyword) => name.includes(keyword))) score += 200;
        if (name.includes('natural')) score += 100;
        if (name.includes('google') || name.includes('siri')) score += 50;
        if (v.lang.toLowerCase() === 'en-us') score += 10;
        else if (v.lang.toLowerCase() === 'en-gb') score += 5;
        return { voice: v, score };
      })
      .sort((a, b) => b.score - a.score);

    return scoredVoices.length > 0 ? scoredVoices[0].voice : null;
  }, [voices]);

  function handleSpeak() {
    setNotice('');
    if (!window.speechSynthesis) {
      setNotice('Read aloud isn’t available in this browser.');
      return;
    }

    if (isPlayingAudio) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(false);
      return;
    }

    window.speechSynthesis.cancel();

    const cleanText = (question?.text || '')
      .replace(/[`*_#~\[\]]/g, '')
      .replace(/https?:\/\/[^\s]+/g, 'link');

    const utterance = new SpeechSynthesisUtterance(cleanText);

    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.rate = 0.9;
    utterance.pitch = 0.97;

    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = (e) => {
      setIsPlayingAudio(false);
      if (!['canceled', 'interrupted'].includes(e.error))
        setNotice('Couldn’t play this question. Check your voice settings and try again.');
    };

    setIsPlayingAudio(true);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div className="sm:text-right">
      <button className="quiet" type="button" aria-pressed={isPlayingAudio} onClick={handleSpeak}>
        {isPlayingAudio ? <Square size={16} /> : <Volume2 size={18} />}
        {isPlayingAudio ? 'Stop reading' : 'Read aloud'}
      </button>
      {notice && (
        <p role="status" className="hint max-w-xs">
          {notice}
        </p>
      )}
    </div>
  );
}

export default function InterviewChat({
  questions,
  sessionId,
  targetRole,
  onAnswer,
  onFinish,
  onCancel,
  initialIndex = 0,
}) {
  const [index, setIndex] = useState(initialIndex);
  const [answer, setAnswer] = useState(() => readDraft(sessionId, initialIndex));
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [exit, setExit] = useState(false);
  const [exitError, setExitError] = useState('');
  const question = questions[index];
  const total = questions.length;
  const last = index === total - 1;
  const reporting = busy === 'report';

  useEffect(() => {
    function requestExit() {
      if (!busy) {
        setExitError('');
        setExit(true);
      }
    }
    window.addEventListener('requestExitInterview', requestExit);
    return () => window.removeEventListener('requestExitInterview', requestExit);
  }, [busy]);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.getElementById('current-question')?.focus({ preventScroll: true });
  }, [index, reporting]);
  useEffect(() => {
    if (!question) return;
    try {
      if (answer.trim()) localStorage.setItem(draftKey(sessionId, index), answer);
      else localStorage.removeItem(draftKey(sessionId, index));
      setDraft(answer.trim() ? 'Draft saved on this device' : '');
    } catch {
      setDraft('Draft storage unavailable. Keep this tab open.');
    }
  }, [index, answer, question, sessionId]);

  async function finish() {
    setError('');
    setBusy('report');
    window.scrollTo(0, 0);
    try {
      await onFinish();
    } catch (e) {
      setError(e.message);
      setBusy('');
    }
  }
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    if (!answer.trim()) {
      setError('Write an answer before continuing.');
      document.getElementById('answer')?.focus();
      return;
    }
    setError('');
    setBusy('saving');
    try {
      await onAnswer(String(index), answer.trim());
    } catch (e) {
      setError(e.message);
      setBusy('');
      return;
    }
    removeDraft(sessionId, index);
    setPreview(false);
    setDraft('');
    setAnswer(readDraft(sessionId, index + 1));
    setIndex(index + 1);
    if (last) await finish();
    else setBusy('');
  }
  async function discard() {
    setExitError('');
    setBusy('delete');
    try {
      await onCancel();
    } catch (e) {
      setExitError('Couldn’t delete the interview. ' + e.message);
      setBusy('');
    }
  }
  return (
    <section className="workspace !pt-8 sm:!pt-12" aria-label="Practice interview">
      {busy === 'report' ? (
        <Milestone
          title="Reviewing your answers"
          detail="Your answers are saved. We’re preparing your feedback."
        />
      ) : !question ? (
        <div className="py-12 arrival">
          <h1 className="title" id="current-question" tabIndex={-1}>
            All answers saved
          </h1>
          <p className="mt-4 text-secondary">
            Your {total} answers are ready for review. You can generate your report without
            submitting them again.
          </p>
          {error && (
            <p className="error" role="alert">
              Couldn’t generate the report. {error}
            </p>
          )}
          <button type="button" onClick={finish} className="action mt-7">
            {error ? 'Retry report' : 'Generate report'}
            <RotateCcw size={18} />
          </button>
        </div>
      ) : (
        <>
          <div className="split">
            <h1 className="font-semibold text-lg max-w-full" tabIndex={-1} id="current-question">
              {targetRole || 'Practice interview'}
            </h1>
            <div aria-live="polite" className="measure text-secondary">
              Question <span className="text-acid">{index + 1}</span> of {total}
            </div>
          </div>
          <div className="flex gap-1.5 mt-4 mb-6 sm:mb-9" aria-hidden="true">
            {questions.map((_, i) => (
              <div
                key={i}
                className={
                  'progress-step h-1 flex-1 rounded-sm bg-line ' + (i <= index ? 'reached' : '')
                }
              />
            ))}
          </div>
          <div key={index} className="arrival">
            <div className="split mb-2">
              <span className="text-secondary text-sm capitalize">
                {question.type || 'Technical'}
                {question.difficulty && ' · ' + question.difficulty}
              </span>
              <ReadAloud question={question} />
            </div>
            <h2 className="sr-only">Question {index + 1}</h2>
            <MarkdownRenderer
              text={question.text}
              className="text-xl sm:text-2xl !leading-[1.42] tracking-[-.018em] font-medium"
            />
            {question.targets?.length > 0 && (
              <p className="hint mt-4">Topics to cover · {question.targets.join(', ')}</p>
            )}
          </div>
          <form className="mt-8" onSubmit={submit}>
            <div className="split mb-2">
              <label className="font-medium" htmlFor="answer">
                Your answer
              </label>
              <button
                type="button"
                className="quiet"
                aria-pressed={preview}
                disabled={!answer.trim() || !!busy}
                onClick={() => setPreview(!preview)}
              >
                {preview ? <PencilLine size={16} /> : <Eye size={16} />}
                {preview ? 'Edit answer' : 'Preview Markdown'}
              </button>
            </div>
            <textarea
              id="answer"
              aria-required="true"
              className="field resize-y leading-7 min-h-44"
              rows={6}
              hidden={preview}
              value={answer}
              disabled={!!busy}
              maxLength={50000}
              aria-describedby="draft-status"
              aria-invalid={!!error && !answer.trim()}
              placeholder="Explain your approach, the trade-offs and what happened."
              onChange={(e) => {
                setAnswer(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form.requestSubmit();
                }
              }}
            />
            {preview && (
              <div className="min-h-44 border border-line p-4 rounded-md arrival">
                <MarkdownRenderer text={answer} />
              </div>
            )}
            <div className="split mt-2 text-sm text-secondary" id="draft-status">
              <span className="flex gap-1.5 items-center" role="status">
                {draft.startsWith('Draft saved') && <Check size={15} />}
                {draft}
              </span>
              <span className="font-mono text-xs">{answer.length.toLocaleString()} / 50,000</span>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-end gap-5">
              <span className="text-sm text-secondary hidden sm:inline">Ctrl / ⌘ + Enter</span>
              <button className="action w-full sm:w-auto" disabled={!!busy} type="submit">
                {busy === 'saving' ? 'Saving answer…' : last ? 'Finish interview' : 'Submit answer'}
                {busy === 'saving' ? (
                  <LoaderCircle size={18} className="busy" />
                ) : (
                  <ArrowRight size={18} />
                )}
              </button>
            </div>
          </form>
        </>
      )}
      {exit && (
        <Confirm
          title="Delete this interview?"
          confirm="Delete and exit"
          cancel="Keep practicing"
          onClose={() => setExit(false)}
          onConfirm={discard}
          error={exitError}
          pending={busy === 'delete'}
        >
          Exiting permanently deletes the session, your resume text and your answers. You can’t undo
          this.
        </Confirm>
      )}
    </section>
  );
}
