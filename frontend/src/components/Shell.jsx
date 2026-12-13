import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, ArrowLeft, History, Menu, X, LoaderCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { PageLink as Link, usePageNavigate } from '../navigation.jsx';

export const community = 'https://discord.gg/RdYcnzF6RS';

export function Brand({ onClick }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="wordmark flex min-h-11 items-center gap-2 text-[1.625rem] font-bold tracking-[-.04em]"
      aria-label="Repovet home"
    >
      <svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true" fill="currentColor">
        <path d="M0 10 18 1l18 9-18 9zm0 8 5-2.5 13 6.6 13-6.6 5 2.5-18 9zm0 8 5-2.5 13 6.6 13-6.6 5 2.5-18 9z" />
      </svg>
      Repovet
    </Link>
  );
}

export function Header({ explore, history, reset }) {
  const home = !!explore;
  const { pathname } = useLocation();
  const inSession = pathname.startsWith('/interview/');
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const nav = useRef(null);
  useEffect(() => {
    if (!open) return;
    function close(e) {
      if (e.key === 'Escape') {
        setOpen(false);
        toggle.current?.focus();
      }
    }
    function outside(e) {
      if (!nav.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);
  const exit = (e) => {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('requestExitInterview'));
  };
  return (
    <header className={home ? 'hero-header' : 'border-b border-line'}>
      <div className="frame flex items-center justify-between h-[72px] sm:h-20">
        <Brand
          onClick={
            home
              ? (e) => {
                  e.preventDefault();
                  reset();
                }
              : inSession
                ? exit
                : undefined
          }
        />
        {home ? (
          <nav ref={nav} aria-label="Main">
            <button
              ref={toggle}
              className="menu-toggle w-11 h-11 sm:hidden grid place-items-center"
              aria-expanded={open}
              aria-controls="home-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
            <div
              id="home-menu"
              className={'home-menu ' + (open ? 'is-open' : '')}
              onClick={() => setOpen(false)}
            >
              <button onClick={explore}>How it works</button>
              <Link to="/report/sample">Sample report</Link>
              <button onClick={history}>
                <History size={17} />
                Recent reports
              </button>
              <Link to="/contact">
                Contact <ArrowUpRight size={17} />
              </Link>
            </div>
          </nav>
        ) : inSession ? (
          <button className="quiet" onClick={exit}>
            Exit interview <X size={17} />
          </button>
        ) : (
          <nav className="flex items-center gap-1 sm:gap-9">
            {pathname.startsWith('/report/') && (
              <Link className="quiet min-w-11" aria-label="Recent reports" to="/#reports">
                <History size={18} />
                <span className="hidden sm:inline">Recent reports</span>
              </Link>
            )}
            <Link to="/" className="quiet min-w-11" aria-label="Home">
              <ArrowLeft size={17} />
              <span className="hidden min-[355px]:inline">Home</span>
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-line text-sm text-secondary">
      <div className="frame split py-5">
        <span>Repovet by Team Cadence</span>
        <div className="flex gap-6">
          <a className="quiet" href={community} target="_blank" rel="noopener noreferrer">
            Discord <ArrowUpRight size={15} />
          </a>
          <Link to="/contact" className="quiet">
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function Loading({ children }) {
  return (
    <div role="status" className="workspace space-y-5">
      <p className="flex gap-3 items-center font-medium">
        <LoaderCircle className="busy text-acid" size={20} />
        {children}
      </p>
      <div className="skeleton h-9 w-3/4" />
      <div className="skeleton h-4 w-1/2" />
      <div className="skeleton h-32" />
    </div>
  );
}

export function Failure({ title, message, retry, children }) {
  const navigate = usePageNavigate();
  return (
    <section className="workspace">
      <h1 className="title">{title}</h1>
      <p role="alert" className="text-secondary my-6">
        {message}
      </p>
      <div className="flex flex-wrap items-center gap-5">
        {retry && (
          <button className="action" onClick={retry}>
            Try again
          </button>
        )}
        {children}
        <button className={retry || children ? 'quiet' : 'action'} onClick={() => navigate('/')}>
          <ArrowLeft size={18} />
          Back home
        </button>
      </div>
    </section>
  );
}

export function Confirm({ title, children, confirm, cancel, onClose, onConfirm, pending, error }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      onCancel={(e) => {
        e.preventDefault();
        if (!pending) onClose();
      }}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-description"
    >
      <h2 className="heading" id="confirm-title">
        {title}
      </h2>
      <p className="mt-3 text-secondary leading-relaxed" id="confirm-description">
        {children}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="flex justify-end flex-wrap gap-3 mt-6">
        <button type="button" className="secondary" disabled={pending} onClick={onClose}>
          {cancel}
        </button>
        <button
          type="button"
          className="action press danger"
          disabled={pending}
          onClick={onConfirm}
        >
          {pending ? 'Deleting…' : confirm}
        </button>
      </div>
    </dialog>
  );
}

export function Milestone({ id, title, detail }) {
  return (
    <div role="status" className="py-16 text-center arrival">
      <svg
        width="80"
        height="90"
        viewBox="0 0 80 90"
        className="mx-auto mb-8 text-acid"
        aria-hidden="true"
      >
        {[2, 1, 0].map((i) => (
          <path
            key={i}
            d="M5 27 40 9l35 18-35 18z"
            className="plate"
            style={{ '--offset': i * 17 + 'px', animationDelay: -i * 0.17 + 's' }}
            fill={i ? 'var(--ink)' : 'currentColor'}
            stroke="currentColor"
            strokeWidth={2}
          />
        ))}
      </svg>
      <h2 className="title" id={id}>
        {title}
      </h2>
      <p className="mt-5 text-secondary">{detail}</p>
    </div>
  );
}
