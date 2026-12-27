import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CommandPalette } from './components/CommandPalette';
import { Toasts } from './components/Toasts';
import { HomePage } from './pages/HomePage';
import { CompanyPage } from './pages/CompanyPage';
import { ProblemsPage } from './pages/ProblemsPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-lc-bg text-lc-text">
          <Header />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/company/:slug" element={<CompanyPage />} />
              <Route path="/problems" element={<ProblemsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
          <CommandPalette />
          <Toasts />
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
