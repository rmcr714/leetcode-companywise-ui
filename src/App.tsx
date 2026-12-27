import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { Toasts } from './components/Toasts';
import { HomePage } from './pages/HomePage';

// Route-level code splitting: keeps the initial JS bundle minimal
const CompanyPage = lazy(() =>
  import('./pages/CompanyPage').then((m) => ({ default: m.CompanyPage })),
);
const ProblemsPage = lazy(() =>
  import('./pages/ProblemsPage').then((m) => ({ default: m.ProblemsPage })),
);
const TodoPage = lazy(() =>
  import('./pages/TodoPage').then((m) => ({ default: m.TodoPage })),
);
const CommandPalette = lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);

function RouteFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="skeleton h-36 rounded-3xl border border-lc-border" />
      <div className="mt-5 space-y-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton h-14 rounded-xl border border-lc-border" />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-lc-bg text-lc-text">
          <Header />
          <main className="flex-1">
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/company/:slug" element={<CompanyPage />} />
                <Route path="/problems" element={<ProblemsPage />} />
                <Route path="/todo" element={<TodoPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </main>
          <Footer />
          <Suspense fallback={null}>
            <CommandPalette />
          </Suspense>
          <Toasts />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
