import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, RotateCcw } from 'lucide-react';
import { Header } from '../components/Shell.jsx';
import KeyModel from '../components/KeyModel.jsx';
import OnboardingForm from '../components/OnboardingForm.jsx';
import SessionHistory from '../components/SessionHistory.jsx';
import './landing.css';

const examples = [
  [
    'Browser',
    'What stops a second click from placing the same order twice?',
    'Walk through the time between pressing Enter and receiving the first response.',
  ],
  [
    'API',
    'What if the order succeeds but the response never arrives?',
    'Explain how your API would recognize a retry and return the original order.',
  ],
  [
    'Application',
    'What happens if the price changes during checkout?',
    'Decide where the price is checked and what the customer sees before paying.',
  ],
  [
    'Database',
    'Two people order the last item. Who gets it?',
    'Explain how your database keeps both orders from claiming the same stock.',
  ],
];

const end = examples.length + 1;

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return reduced;
}

export default function LandingPage({ history }) {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const story = useRef(null),
    stage = useRef(null),
    motion = useRef(null);
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  const [manual, setManual] = useState(false);
  const scrollMode = !reduced && !manual;
  const closing = step === end;
  const example = closing
    ? [
        'Your turn',
        'Now try your project.',
        'Choose a role and upload your resume. You can review the extracted text before we create your questions.',
      ]
    : examples[step - 1];

  function jump(id) {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: 'start', behavior: 'instant' });
    el?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (hash === '#reports' || hash === '#setup') jump(hash.slice(1));
  }, [hash]);
  useEffect(() => {
    const el = stage.current;
    const observer = new ResizeObserver(() => setManual(el.offsetHeight > window.innerHeight + 8));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!scrollMode) return;
    let id;
    function update() {
      const { top, height } = story.current.getBoundingClientRect();
      const distance = height - stage.current.offsetHeight;
      if (distance <= 0 || -top >= height) return;
      const position = Math.min(end, Math.max(0, (-top / distance) * end));
      motion.current?.(position);
      setStep(Math.round(position));
    }
    function schedule() {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      motion.current?.(0);
      cancelAnimationFrame(id);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [scrollMode]);
  function select(value) {
    const next = value < 0 ? end - 1 : value > end ? 0 : value;
    setStep(next);
    if (scrollMode) {
      const el = story.current;
      window.scrollTo({
        top: el.offsetTop + ((el.offsetHeight - stage.current.offsetHeight) * next) / end,
        behavior: 'instant',
      });
    } else if (stage.current.getBoundingClientRect().top < -90)
      stage.current.scrollIntoView({ block: 'start' });
  }
  return (
    <>
      <section
        ref={story}
        className={'day story ' + (scrollMode ? 'scroll-story' : '')}
        aria-label="Interview practice and interactive example"
      >
        <div ref={stage} className="hero-stage">
          <Header
            reset={() => select(0)}
            explore={() => select(1)}
            history={() => jump('reports')}
          />
          <div className="hero-main frame">
            <div className="hero-copy">
              <h1 className={step ? 'sr-only' : 'hero-title'}>
                Take your
                <br />
                project
                <br /> apart.
              </h1>
              <div aria-live="polite" aria-atomic="true">
                {example && (
                  <div key={step} className="question-reveal">
                    <div className="sample-line">
                      {closing ? (
                        'Your interview'
                      ) : (
                        <>
                          Example interview <span>/</span> Checkout
                        </>
                      )}
                    </div>
                    <h2>{example[1]}</h2>
                    <p>{example[2]}</p>
                  </div>
                )}
              </div>
              {!step && (
                <p>
                  Turn your resume into a practice interview. Add GitHub projects for questions
                  about your code. Get feedback on each answer.
                </p>
              )}
              <button className="start" onClick={() => jump('setup')}>
                Start an interview <ArrowUpRight size={23} strokeWidth={2.25} />
              </button>
            </div>
            <KeyModel
              motion={motion}
              step={closing ? 0 : step}
              advance={() => select(closing ? 1 : step + 1)}
              select={select}
              reduced={reduced}
            />
          </div>
          <div className="hero-rail frame">
            <button className="scroll-prompt" onClick={() => select(step + 1)}>
              {step >= 4 ? (
                <RotateCcw size={19} />
              ) : scrollMode ? (
                <ArrowDown size={20} />
              ) : (
                <ArrowRight size={20} />
              )}
              {closing
                ? 'Back to start'
                : step === 4
                  ? 'Reassemble'
                  : step
                    ? 'Next layer'
                    : scrollMode
                      ? 'Scroll to explore'
                      : 'Explore layers'}
            </button>
            <div className="rail-name" aria-hidden="true">
              <span className="hatch" />{' '}
              {step && !closing ? '0' + step + ' / ' + example[0] : 'Fig. 01 / Enter key'}
            </div>
            <div className="flex items-center gap-3 sm:gap-5">
              <div className="rail-track" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <i key={n} className={step === n ? 'current' : ''} />
                ))}
              </div>
              <div className="flex gap-1">
                <button aria-label="Previous layer" onClick={() => select(step - 1)}>
                  <ArrowLeft size={21} />
                </button>
                <button
                  aria-label={
                    closing ? 'Restart example' : step === 4 ? 'Reassemble key' : 'Next layer'
                  }
                  onClick={() => select(step + 1)}
                >
                  <ArrowRight size={21} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <OnboardingForm onSessionReady={(s) => navigate('/interview/' + s.sessionId)} />
      <SessionHistory
        items={history}
        onOpen={(item) => navigate('/report/' + item.sessionId)}
        onStart={() => jump('setup')}
      />
    </>
  );
}
