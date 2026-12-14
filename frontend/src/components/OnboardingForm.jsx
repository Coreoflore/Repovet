import { useState, useLayoutEffect, useRef } from 'react';
import SetupProgress, { readJob, rememberJob } from './SetupProgress.jsx';
import { beginSetup, uploadResume } from '../services/api.js';

import {
  CirclePlay,
  ArrowUp,
  ArrowRight,
  ArrowLeft,
  Upload,
  Check,
  Plus,
  X,
  ChevronDown,
  FileText,
  Minus,
  GitBranch,
  LoaderCircle,
} from 'lucide-react';

import { PageLink, changeStep } from '../navigation.jsx';

const roles = [
  'Full-Stack Engineer',
  'Backend Engineer',
  'Frontend Engineer',
  'DevOps / Platform Engineer',
  'Site Reliability Engineer (SRE)',
  'Cloud / Infrastructure Architect',
  'Mobile Engineer (iOS / Android)',
  'AI / Machine Learning Engineer',
  'Data Engineer',
  'Data Scientist',
  'Cybersecurity / Security Engineer',
  'QA / Test Automation Engineer',
  'Embedded Systems / Firmware Engineer',
  'Systems Software Engineer',
  'Technical Product Manager',
  'Engineering Manager / Tech Lead',
];

function RoleField({ value, change, error }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const shown = roles.filter((role) => role.toLowerCase().includes(value.trim().toLowerCase()));
  function select(role) {
    change(role);
    setOpen(false);
    setActive(-1);
  }
  function keyDown(e) {
    if (e.key === 'Escape') {
      setOpen(false);
      setActive(-1);
      return;
    }
    if (e.key === 'Enter' && open && shown.length) {
      e.preventDefault();
      select(shown[active] ?? value.trim());
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key) && shown.length) {
      e.preventDefault();
      setOpen(true);
      const i =
        e.key === 'ArrowDown'
          ? (active + 1) % shown.length
          : active <= 0
            ? shown.length - 1
            : active - 1;
      setActive(i);
      requestAnimationFrame(() =>
        document.getElementById('role-' + i)?.scrollIntoView({ block: 'nearest' })
      );
    }
  }
  return (
    <div className="min-w-0">
      <label className="label" htmlFor="role">
        Target role
      </label>
      <div className="relative">
        <input
          id="role"
          required
          role="combobox"
          className="field pr-10"
          value={value}
          placeholder="e.g. Backend Engineer"
          autoComplete="off"
          maxLength={100}
          aria-controls="roles"
          aria-autocomplete="list"
          aria-expanded={open && shown.length > 0}
          aria-activedescendant={open && active >= 0 ? 'role-' + active : undefined}
          aria-invalid={!!error}
          aria-describedby="role-info"
          onKeyDown={keyDown}
          onChange={(e) => {
            change(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle role suggestions"
          className="absolute inset-y-0 right-0 w-11 grid place-items-center"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            document.getElementById('role').focus();
            setOpen(!open);
          }}
        >
          <ChevronDown size={18} />
        </button>
        <ul
          role="listbox"
          id="roles"
          aria-label="Suggested roles"
          hidden={!open || !shown.length}
          className="absolute z-10 top-full mt-1 max-h-56 overflow-y-auto w-full rounded-md bg-field border border-edge p-1"
        >
          {shown.map((role, i) => (
            <li
              role="option"
              id={'role-' + i}
              aria-selected={active === i}
              key={role}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => select(role)}
              onMouseMove={() => setActive(i)}
              className={
                'px-3 py-3 text-sm cursor-pointer rounded-sm ' +
                (active === i ? 'bg-acid text-ink' : 'hover:bg-line')
              }
            >
              {role}
            </li>
          ))}
        </ul>
      </div>
      <div id="role-info" className={error ? 'error' : 'hint mt-2'}>
        {error || 'Choose a role or type your own.'}
      </div>
    </div>
  );
}

function fileIssue(file) {
  if (!file) return 'Choose your resume first.';
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Use a PDF or DOCX file.';
  if (!file.size) return 'This file is empty. Choose a different resume.';
  if (file.size > 10 * 1024 * 1024) return 'Choose a resume up to 10 MB.';
  return '';
}
function repoIssue(value) {
  if (!value.trim()) return '';
  try {
    const url = new URL(value.trim());
    if (
      ['https:', 'http:'].includes(url.protocol) &&
      url.hostname === 'github.com' &&
      !url.username &&
      !url.password &&
      /^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)
    )
      return '';
  } catch {
    /* Show the same example for malformed links. */
  }
  return 'Paste a full link like https://github.com/owner/project.';
}

export default function OnboardingForm({ onSessionReady, onWarmUp }) {
  const [file, setFile] = useState(null);
  const [repoUrls, setRepoUrls] = useState(['']);
  const [targetRole, setRole] = useState('');
  const [questionCount, setCount] = useState(6);
  const [parsed, setParsed] = useState('');
  const [errors, setErrors] = useState({});
  const [job, setJob] = useState(readJob);
  const [status, setStatus] = useState(job ? 'building' : 'edit');
  const [adaptive, setAdaptive] = useState(false);
  function setupError(message) {
    setJob(null);
    setErrors({ request: message });
    setStatus(parsed ? 'review' : 'edit');
  }
  const [drag, setDrag] = useState(false);
  const section = useRef(null);
  const upload = useRef(null);
  const last = useRef(status);
  const review = status === 'review';
  const reading = status === 'reading';
  const repos = repoUrls.map((r) => r.trim()).filter(Boolean);
  useLayoutEffect(() => {
    if (status !== 'reading' && last.current !== status) {
      section.current.scrollIntoView({ block: 'start' });
      section.current.focus({ preventScroll: true });
    }
    last.current = status;
  }, [status]);
  function choose(next) {
    if (!next || reading) return;
    setFile(next);
    setParsed('');
    setErrors((prev) => ({ ...prev, resume: fileIssue(next), request: '' }));
  }
  function updateRepos(next, focus) {
    setRepoUrls(next);
    setErrors((prev) => ({ resume: prev.resume, role: prev.role, length: prev.length }));
    if (focus != null)
      requestAnimationFrame(() => document.getElementById('repo-' + focus)?.focus());
  }
  async function submit(e) {
    e.preventDefault();
    if (reading || status === 'building') return;
    const issues = {};
    const count = Number(questionCount);
    if (fileIssue(file)) issues.resume = fileIssue(file);
    if (!targetRole.trim()) issues.role = 'Enter the role you want to practice for.';
    if (!Number.isInteger(count) || count < 3 || count > 10)
      issues.length = 'Choose 3 to 10 whole questions.';
    repoUrls.forEach((url, i) => {
      if (repoIssue(url)) issues['repo-' + i] = repoIssue(url);
    });
    setErrors(issues);
    if (Object.keys(issues).length) {
      const id = Object.keys(issues)[0];
      document.getElementById(id)?.focus();
      return;
    }
    if (!review) {
      try {
        if (!parsed) {
          setStatus('reading');
          const { resumeText } = await uploadResume(file);
          if (!resumeText?.trim())
            throw new Error('No text found. Choose a resume with selectable text.');
          setParsed(resumeText);
        }
        changeStep('next', () => setStatus('review'));
      } catch (error) {
        setErrors({ resume: error.message });
        setStatus('edit');
        requestAnimationFrame(() => upload.current?.focus());
      }
      return;
    }
    setStatus('building');
    if (!globalThis.crypto?.randomUUID) {
      setupError('Open the site over HTTPS or localhost to start an interview.');
      return;
    }
    const pending = { key: crypto.randomUUID(), repos: repos.length > 0 };
    try {
      rememberJob(pending);
      await beginSetup(
        {
          resumeText: parsed,
          repoUrls: repos,
          targetRole: targetRole.trim(),
          questionCount: count,
          adaptive,
        },
        pending.key
      );
      setJob(pending);
    } catch (error) {
      if (!error.status) {
        setJob(pending);
        return;
      }
      rememberJob(null);
      setupError(error.message);
    }
  }
  return (
    <section
      ref={section}
      id="setup"
      tabIndex={-1}
      aria-labelledby="setup-title"
      className="workspace scroll-mt-0"
    >
      {status === 'building' ? (
        <SetupProgress job={job} onReady={onSessionReady} onFail={setupError} />
      ) : (
        <form noValidate onSubmit={submit} data-step={review ? 'review' : 'edit'}>
          <div className="split mb-7 setup-heading">
            <h2 className="title" id="setup-title">
              {review ? 'Check your resume' : 'Set up your interview'}
            </h2>
            <div className="flex items-center justify-between gap-6 max-sm:w-full">
              <span className="measure text-secondary" key={review ? 'two' : 'one'}>
                {review ? '02' : '01'} / 02
              </span>
              <PageLink className="quiet" to="/">
                Home <ArrowUp size={16} />
              </PageLink>
            </div>
          </div>
          {review ? (
            <div className="arrival rule pt-6">
              <p className="mb-2 font-medium">
                {targetRole} · {questionCount} questions
              </p>
              <p className="hint">{repos.length ? repos.join(' · ') : 'Resume only'}</p>
              <div className="split mt-6">
                <span className="flex items-center gap-2 min-w-0">
                  <FileText size={18} className="text-acid" />
                  <span className="truncate">{file.name}</span>
                </span>
                <button
                  type="button"
                  className="quiet"
                  onClick={() =>
                    changeStep('back', () => {
                      setStatus('edit');
                      setFile(null);
                      setParsed('');
                      setErrors({});
                      requestAnimationFrame(() => upload.current?.focus());
                    })
                  }
                >
                  Change file
                </button>
              </div>
              <pre
                className="my-3 p-4 max-h-64 overflow-auto whitespace-pre-wrap break-words bg-field rounded-md font-sans leading-relaxed text-sm"
                tabIndex={0}
                aria-label="Extracted resume"
              >
                {parsed.slice(0, 5000)}
              </pre>
              <p className="hint">
                {parsed.length > 5000 ? 'Preview shows the first 5,000 characters. ' : ''}Starting
                the interview saves the full resume text with your session. You can delete the
                session from your report. Use this browser to reopen it. The AI provider receives
                excerpts for your questions and feedback.
              </p>
              <label className="adaptive-choice">
                <input
                  type="checkbox"
                  checked={adaptive}
                  onChange={(e) => setAdaptive(e.target.checked)}
                />
                <span>
                  <strong>Ask follow-up questions</strong>
                  <span className="hint block mt-1">
                    Use your answers to tailor the next question. Your interview stays at{' '}
                    {questionCount} questions.
                  </span>
                </span>
              </label>
              {errors.request && (
                <p role="alert" className="error">
                  {errors.request} Check your details or try again.
                </p>
              )}
            </div>
          ) : (
            <fieldset disabled={reading} className="min-w-0">
              {errors.request && (
                <p className="error mb-4" role="alert">
                  {errors.request}
                </p>
              )}
              <div className="rule pt-6">
                <label className="label" htmlFor="resume">
                  Resume
                </label>
                <p className="hint mb-3" id="upload-hint">
                  Choose a PDF or DOCX up to 10 MB. We’ll upload it to extract the text when you
                  select Review resume.
                </p>
                <label
                  className={
                    'flex items-center justify-between gap-3 rounded-md border border-dashed p-5 cursor-pointer hover:border-acid focus-within:outline focus-within:outline-2 focus-within:outline-acid ' +
                    (drag
                      ? 'bg-field border-acid'
                      : errors.resume
                        ? 'border-danger'
                        : 'border-edge')
                  }
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDrag(true);
                  }}
                  onDragLeave={() => setDrag(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDrag(false);
                    choose(e.dataTransfer.files[0]);
                  }}
                >
                  <input
                    type="file"
                    id="resume"
                    aria-required="true"
                    ref={upload}
                    className="sr-only"
                    accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={(e) => {
                      choose(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    aria-invalid={!!errors.resume}
                    aria-describedby={'upload-hint' + (errors.resume ? ' file-error' : '')}
                  />
                  <span className="min-w-0 flex gap-3 items-center">
                    {file && !errors.resume ? (
                      <Check className="text-acid file-check" size={21} />
                    ) : (
                      <Upload size={20} />
                    )}
                    <span className="truncate">
                      {file ? (
                        file.name
                      ) : (
                        <>
                          <span className="hidden sm:inline">Drop your resume here</span>
                          <span className="sm:hidden">PDF or DOCX</span>
                        </>
                      )}
                    </span>
                  </span>
                  <span className="text-sm shrink-0 font-medium underline underline-offset-4">
                    {file ? 'Change' : 'Browse'}
                  </span>
                </label>
                {errors.resume && (
                  <p role="alert" id="file-error" className="error">
                    {errors.resume}
                  </p>
                )}
              </div>
              <div className="grid gap-5 my-7 sm:grid-cols-[minmax(0,1fr)_200px] sm:gap-9">
                <RoleField
                  value={targetRole}
                  change={(role) => {
                    setRole(role);
                    setErrors({ ...errors, role: '' });
                  }}
                  error={errors.role}
                />
                <div>
                  <label htmlFor="length" className="label">
                    Questions
                  </label>
                  <div className="flex gap-1 items-center">
                    <button
                      type="button"
                      className="icon-button border border-edge"
                      disabled={Number(questionCount) <= 3}
                      aria-label="Fewer questions"
                      onClick={() => {
                        setCount(Math.max(3, Math.min(10, Math.floor(+questionCount) - 1)));
                        setErrors({ ...errors, length: '' });
                      }}
                    >
                      <Minus size={17} />
                    </button>
                    <input
                      type="number"
                      min="3"
                      max="10"
                      step="1"
                      className="field text-center font-mono max-w-24"
                      id="length"
                      required
                      aria-invalid={!!errors.length}
                      aria-describedby="length-info"
                      value={questionCount}
                      onChange={(e) => {
                        setCount(e.target.value);
                        setErrors({ ...errors, length: '' });
                      }}
                    />
                    <button
                      type="button"
                      className="icon-button border border-edge"
                      disabled={Number(questionCount) >= 10}
                      aria-label="More questions"
                      onClick={() => {
                        setCount(Math.min(10, Math.max(3, Math.ceil(+questionCount) + 1)));
                        setErrors({ ...errors, length: '' });
                      }}
                    >
                      <Plus size={17} />
                    </button>
                  </div>
                  <p id="length-info" className={errors.length ? 'error' : 'hint mt-2'}>
                    {errors.length || 'Choose 3 to 10.'}
                  </p>
                </div>
              </div>
              <div className="rule pt-6">
                <p className="label">
                  GitHub repositories <span className="text-secondary font-normal">(optional)</span>
                </p>
                <p id="repo-hint" className="hint mb-3">
                  Add up to five public repositories for questions about your code.
                </p>
                {repoUrls.map((url, i) => {
                  const id = 'repo-' + i;
                  return (
                    <div className="mb-2 repository-row" key={i}>
                      <div className="flex gap-2 items-center">
                        <div className="relative flex-1 min-w-0">
                          <GitBranch size={18} className="absolute left-3 top-4 text-secondary" />
                          <input
                            id={id}
                            type="url"
                            autoComplete="off"
                            aria-label={'GitHub repository ' + (i + 1)}
                            aria-invalid={!!errors[id]}
                            aria-describedby={'repo-hint' + (errors[id] ? ' ' + id + '-error' : '')}
                            placeholder="https://github.com/you/repo"
                            className="field pl-10 font-mono sm:text-sm py-3.5"
                            value={url}
                            onBlur={() => setErrors((prev) => ({ ...prev, [id]: repoIssue(url) }))}
                            onChange={(e) => {
                              setRepoUrls(repoUrls.map((r, j) => (i === j ? e.target.value : r)));
                              setErrors({ ...errors, [id]: '' });
                            }}
                          />
                        </div>
                        {(url || repoUrls.length > 1) && (
                          <button
                            className="icon-button"
                            type="button"
                            aria-label={'Remove repository ' + (i + 1)}
                            onClick={() =>
                              updateRepos(
                                repoUrls.length === 1 ? [''] : repoUrls.filter((_, j) => j !== i),
                                Math.max(0, i - 1)
                              )
                            }
                          >
                            <X size={18} />
                          </button>
                        )}
                      </div>
                      {errors[id] && (
                        <p id={id + '-error'} className="error">
                          {errors[id]}
                        </p>
                      )}
                    </div>
                  );
                })}
                {repoUrls.length < 5 && (
                  <button
                    type="button"
                    className="quiet"
                    onClick={() => updateRepos([...repoUrls, ''], repoUrls.length)}
                  >
                    <Plus size={16} />
                    Add another repository
                  </button>
                )}
              </div>
            </fieldset>
          )}
          <div className="split rule mt-5 pt-5">
            {review ? (
              <button
                type="button"
                className="quiet"
                onClick={() =>
                  changeStep('back', () => {
                    setStatus('edit');
                    setErrors({});
                  })
                }
              >
                <ArrowLeft size={16} />
                Edit details
              </button>
            ) : (
              <div role="status" className="hint">
                {reading ? (
                  'Extracting text from your resume…'
                ) : (
                  <button type="button" className="quiet" onClick={onWarmUp} aria-haspopup="dialog">
                    <CirclePlay size={18} /> Warm up without a resume
                  </button>
                )}
              </div>
            )}
            <button className="action w-full sm:w-auto" type="submit" disabled={reading}>
              {reading ? 'Reading resume' : review ? 'Start interview' : 'Review resume'}
              {reading ? <LoaderCircle size={18} className="busy" /> : <ArrowRight size={19} />}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
