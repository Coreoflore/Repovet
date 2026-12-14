import { needsReview } from './reportData.js';
import { useEffect, useState, lazy, Suspense } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Outlet,
  useOutletContext,
  Link,
  useLocation,
} from 'react-router-dom';
import { useDestination } from './navigation.jsx';
import './motion.css';
import LandingPage from './pages/LandingPage.jsx';
import { Header, Footer, Failure, Loading } from './components/Shell.jsx';

const InterviewPage = lazy(() => import('./pages/InterviewPage.jsx'));
const ReportPage = lazy(() => import('./pages/ReportPage.jsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.jsx'));
const historyStorageKey = 'repovet:history';
function compact(item) {
  const report = item.report || {};
  return {
    sessionId: item.sessionId,
    targetRole: item.targetRole,
    createdAt: item.createdAt,
    incomplete: item.incomplete ?? needsReview({ finalReport: report }),
    report: {
      recommended_level: report.recommended_level,
      answer_quality: report.answer_quality,
      answer_reviews: Array.isArray(report.answer_reviews)
        ? report.answer_reviews.map(({ question_id, score }) => ({ question_id, score }))
        : [],
    },
  };
}
function readHistory() {
  try {
    const value = JSON.parse(localStorage.getItem(historyStorageKey));
    return Array.isArray(value)
      ? value
          .filter((item) => item?.sessionId)
          .slice(0, 6)
          .map(compact)
      : [];
  } catch {
    return [];
  }
}

function AppContent() {
  const [history, setHistory] = useState(readHistory);
  const { pathname, hash } = useLocation();
  useDestination();
  const home = pathname === '/';
  const interview = pathname.startsWith('/interview/');
  useEffect(() => {
    const title = home
      ? hash === '#reports'
        ? 'Recent reports'
        : hash === '#setup'
          ? 'Set up your interview'
          : 'Practice your project interview'
      : interview
        ? 'Interview'
        : pathname.startsWith('/report/')
          ? pathname === '/report/sample'
            ? 'Sample interview report'
            : 'Interview report'
          : pathname === '/contact'
            ? 'Contact'
            : 'Page unavailable';
    document.title = 'Repovet | ' + title;
  }, [pathname, hash]);

  function updateHistory(items) {
    items = items.map(compact);
    setHistory(items);
    try {
      localStorage.setItem(historyStorageKey, JSON.stringify(items));
    } catch {
      /* Current-tab reports still work. */
    }
  }
  function replaceReport(id, report) {
    updateHistory(
      history.map((item) =>
        item.sessionId === id ? { ...item, report, incomplete: undefined } : item
      )
    );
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
      <Link
        to={home ? '#setup' : { pathname, hash: '#main' }}
        className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-3 focus:left-3 focus:bg-ink focus:text-paper focus:p-3"
      >
        {home ? 'Skip to interview setup' : 'Skip to content'}
      </Link>
      {!home && <Header key={pathname} />}
      <main id="main" className="flex-1" tabIndex={-1}>
        <Suspense fallback={<Loading>Opening Repovet…</Loading>}>
          <Outlet
            context={{
              history,
              onAddToHistory: add,
              onReplaceReport: replaceReport,
              onDeleteFromHistory: remove,
            }}
          />
        </Suspense>
      </main>
      {!interview && <Footer />}
    </div>
  );
}

function Home() {
  return <LandingPage history={useOutletContext().history} />;
}
function Session({ Page }) {
  const { pathname } = useLocation();
  return <Page key={pathname} {...useOutletContext()} />;
}
const router = createBrowserRouter([
  {
    path: '/',
    element: <AppContent />,
    children: [
      { index: true, element: <Home /> },
      { path: 'interview/:sessionId', element: <Session Page={InterviewPage} /> },
      { path: 'report/:sessionId', element: <Session Page={ReportPage} /> },
      { path: 'contact', element: <ContactPage /> },
      {
        path: '*',
        element: (
          <Failure title="Page unavailable" message="This link doesn’t match a page on Repovet." />
        ),
      },
    ],
  },
]);
export default function App() {
  return <RouterProvider router={router} />;
}
