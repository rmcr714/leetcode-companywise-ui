import { Suspense, lazy, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Building2, Code2, ListTodo, Moon, Search, Sun } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeTime } from '../lib/format';

const SyncPopover = lazy(() =>
  import('./SyncPopover').then((m) => ({ default: m.SyncPopover })),
);

export function Header() {
  const { meta, upstreamCheck, theme, toggleTheme, setCommandOpen, solvedCount, pendingTodoCount } =
    useApp();
  const [syncOpen, setSyncOpen] = useState(false);
  const location = useLocation();

  const isCompanies = location.pathname === '/' || location.pathname.startsWith('/company/');
  const isProblems = location.pathname === '/problems';
  const isTodo = location.pathname === '/todo';

  const latestDate = upstreamCheck.latestCommitDate || meta?.upstreamCommitDate;
  const dotColor =
    upstreamCheck.status === 'update-available'
      ? 'bg-amber-400 animate-pulse'
      : upstreamCheck.status === 'up-to-date'
        ? 'bg-emerald-400'
        : upstreamCheck.status === 'checking'
          ? 'bg-sky-400 animate-pulse'
          : 'bg-zinc-400';

  const statusLabel =
    upstreamCheck.status === 'update-available'
      ? 'Update available'
      : meta?.upstreamSnapshotLabel
        ? `Data: ${meta.upstreamSnapshotLabel}`
        : latestDate
          ? `Pushed ${formatRelativeTime(latestDate)}`
          : 'Sync status';

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-lc-border bg-lc-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-5">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-zinc-950 shadow-sm shadow-amber-500/20">
                <Code2 className="h-5 w-5 stroke-[2.4]" />
              </div>
              <div className="leading-none">
                <span className="block text-[15px] font-bold tracking-tight text-lc-text">
                  Company<span className="text-amber-400">Wise</span>
                </span>
                <span className="mt-0.5 hidden text-[10px] font-medium tracking-wide text-lc-muted sm:block">
                  LeetCode Tracker
                </span>
              </div>
            </Link>

            {/* Primary nav */}
            <nav className="hidden items-center gap-1 rounded-xl border border-lc-border bg-lc-surface/80 p-1 md:flex">
              <Link
                to="/"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isCompanies
                    ? 'bg-lc-elevated text-lc-text shadow-sm'
                    : 'text-lc-secondary hover:text-lc-text'
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                Companies
              </Link>
              <Link
                to="/problems"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isProblems
                    ? 'bg-lc-elevated text-lc-text shadow-sm'
                    : 'text-lc-secondary hover:text-lc-text'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                All Problems
              </Link>
              <Link
                to="/todo"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  isTodo
                    ? 'bg-lc-elevated text-lc-text shadow-sm'
                    : 'text-lc-secondary hover:text-lc-text'
                }`}
              >
                <ListTodo className="h-3.5 w-3.5" />
                To-Do
                {pendingTodoCount > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-amber-700 dark:text-amber-400">
                    {pendingTodoCount}
                  </span>
                )}
              </Link>
            </nav>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            {/* Search Palette Button */}
            <button
              onClick={() => setCommandOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-lc-border bg-lc-surface px-3 text-xs text-lc-muted transition-colors hover:border-lc-border-strong hover:text-lc-text sm:w-52 lg:w-64"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden flex-1 truncate text-left sm:inline">Search company or problem...</span>
              <kbd className="hidden rounded border border-lc-border bg-lc-elevated px-1.5 py-0.5 font-mono text-[10px] text-lc-muted lg:inline-block">
                ⌘K
              </kbd>
            </button>

            {/* Live Upstream Freshness Pill */}
            <button
              onClick={() => setSyncOpen(true)}
              className={`inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-xs font-medium transition-colors ${
                upstreamCheck.status === 'update-available'
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-300'
                  : 'border-lc-border bg-lc-surface text-lc-secondary hover:border-lc-border-strong hover:text-lc-text'
              }`}
              title="View dataset freshness, sync info, and progress backup"
            >
              <span className={`h-2 w-2 rounded-full ${dotColor}`} />
              <span className="hidden whitespace-nowrap sm:inline">{statusLabel}</span>
            </button>

            {/* Solved mini pill */}
            {solvedCount > 0 && (
              <div
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 font-mono text-xs font-semibold tabular-nums text-emerald-400 xl:inline-flex"
                title="Total unique problems marked solved"
              >
                {solvedCount} solved
              </div>
            )}

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-lc-border bg-lc-surface text-lc-secondary transition-colors hover:border-lc-border-strong hover:text-lc-text"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav strip */}
        <div className="flex items-center gap-2 border-t border-lc-border/60 px-4 py-2 md:hidden">
          <Link
            to="/"
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium ${
              isCompanies ? 'bg-lc-elevated text-lc-text' : 'text-lc-secondary'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            Companies
          </Link>
          <Link
            to="/problems"
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium ${
              isProblems ? 'bg-lc-elevated text-lc-text' : 'text-lc-secondary'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            All Problems
          </Link>
          <Link
            to="/todo"
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium ${
              isTodo ? 'bg-lc-elevated text-lc-text' : 'text-lc-secondary'
            }`}
          >
            <ListTodo className="h-3.5 w-3.5" />
            To-Do
            {pendingTodoCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none tabular-nums text-amber-700 dark:text-amber-400">
                {pendingTodoCount}
              </span>
            )}
          </Link>
        </div>
      </header>

      {syncOpen && (
        <Suspense fallback={null}>
          <SyncPopover onClose={() => setSyncOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
