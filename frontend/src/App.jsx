import { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import { Header, Footer, Failure, Loading } from './components/Shell.jsx';

const InterviewPage = lazy(() => import('./pages/InterviewPage.jsx'));
const ReportPage = lazy(() => import('./pages/ReportPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const historyStorageKey = 'repovet:history';
function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(historyStorageKey));
    return Array.isArray(value) ? value.filter((item) => item?.sessionId).slice(0, 6) : [];
  } catch {
    return [];
  }
}

function AppContent() {
  const [history, setHistory] = useState(readHistory);
  const { pathname, hash } = useLocation();
  const home = pathname === '/';
  const interview = pathname.startsWith('/interview/');
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    const title = home
      ? 'Practice your project interview'
      : interview
        ? 'Interview'
        : pathname.startsWith('/report/')
          ? 'Interview report'
          : pathname === '/contact'
            ? 'Contact'
            : 'Page unavailable';
    document.title = 'Repovet | ' + title;
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(
      document.documentElement
    )
      .getPropertyValue(home && !hash ? '--acid' : '--ink')
      .trim();
  }, [pathname, hash]);

  function updateHistory(items) {
    setHistory(items);
    try {
      localStorage.setItem(historyStorageKey, JSON.stringify(items));
    } catch {
      /* Current-tab reports still work. */
    }
  }
  function remove(id) {
    updateHistory(history.filter((item) => item.sessionId !== id));
  }
  function add(entry) {
    updateHistory(
      [entry, ...history.filter((item) => item.sessionId !== entry.sessionId)].slice(0, 6)
    );
  }
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href={home ? '#setup' : '#main'}
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-3 focus:left-3 focus:bg-ink focus:text-paper focus:p-3"
      >
        {home ? 'Skip to interview setup' : 'Skip to content'}
      </a>
      {!home && <Header key={pathname} />}
      <main id="main" className="flex-1" tabIndex={-1}>
        <Suspense fallback={<Loading>Opening Repovet…</Loading>}>
          <Routes>
            <Route path="/" element={<LandingPage history={history} />} />
            <Route
              path="/interview/:sessionId"
              element={
                <InterviewPage key={pathname} onAddToHistory={add} onDeleteFromHistory={remove} />
              }
            />
            <Route
              path="/report/:sessionId"
              element={<ReportPage key={pathname} onDeleteFromHistory={remove} history={history} />}
            />
            <Route path="/contact" element={<ContactPage />} />
            <Route
              path="*"
              element={
                <Failure
                  title="Page unavailable"
                  message="This link doesn’t match a page on Repovet."
                />
              }
            />
          </Routes>
        </Suspense>
      </main>
      {!interview && <Footer />}
    </div>
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
