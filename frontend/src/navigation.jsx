import { useCallback, useLayoutEffect, useSyncExternalStore, useRef } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
const subscribe = (notify) => {
  preference.addEventListener('change', notify);
  return () => preference.removeEventListener('change', notify);
};
export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => preference.matches);
}

function transitionsEnabled() {
  return !preference.matches && typeof document.startViewTransition === 'function';
}

export function PageLink(props) {
  const reduced = useReducedMotion();
  return (
    <Link
      viewTransition={!reduced && typeof document.startViewTransition === 'function'}
      {...props}
    />
  );
}

export function usePageNavigate() {
  const navigate = useNavigate();
  return useCallback(
    (to, options) => navigate(to, { viewTransition: transitionsEnabled(), ...options }),
    [navigate]
  );
}

// Set the destination before the new snapshot. Scrolling through the pinned
// story would otherwise play every question on the way to the form.
export function useDestination() {
  const { pathname, hash, key } = useLocation();
  const lastKey = useRef(key);
  useLayoutEffect(() => {
    const anchor = pathname === '/' && ['#setup', '#reports'].includes(hash) ? hash.slice(1) : null;
    const scene =
      anchor || (pathname === '/' ? 'home' : pathname === '/contact' ? 'contact' : 'session');
    const root = document.documentElement;
    const changed = lastKey.current !== key;
    lastKey.current = key;
    delete root.dataset.stepMotion;
    root.dataset.from = root.dataset.scene || '';
    root.dataset.scene = scene;
    const theme = scene === 'home' ? '--acid' : '--ink';
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root)
      .getPropertyValue(theme)
      .trim();
    const target = anchor && document.getElementById(anchor);
    if (target) {
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
      target.focus({ preventScroll: true });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
      if (changed) {
        const focus = document.querySelector(scene === 'home' ? '.hero-header a' : '#main');
        focus?.focus({ preventScroll: true });
      }
    }
    // Keep a directional entry on browsers without snapshot transitions.
    if (!preference.matches && !document.startViewTransition && changed) {
      const panel = target || document.querySelector(scene === 'home' ? '.hero-stage' : '#main');
      panel?.animate(
        [
          {
            opacity: 0.2,
            transform: scene === 'contact' ? 'translateX(-44px)' : 'translateY(36px)',
          },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }
      );
    }
  }, [pathname, hash, key]);
}

// Form state changes don't visit a new URL. Capture both the form and its
// scroll position in the same update, including after a long file preview.
export function changeStep(direction, commit) {
  if (!transitionsEnabled()) {
    commit();
    return;
  }
  const root = document.documentElement;
  const transition = document.startViewTransition(() => {
    root.dataset.stepMotion = direction;
    flushSync(commit);
  });
  transition.finished.finally(() => {
    if (root.dataset.stepMotion === direction) delete root.dataset.stepMotion;
  });
}
