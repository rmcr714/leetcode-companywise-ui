import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Flame,
  ListTodo,
  Search,
  Star,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CompactGlobalProblem, Difficulty } from '../types';
import { getProblemKey } from '../types';
import { loadGlobalProblems } from '../lib/upstream';
import { DifficultyBadge } from '../components/DifficultyBadge';
import { FrequencyBar } from '../components/FrequencyBar';
import { SelectDropdown } from '../components/SelectDropdown';

const DIFF_LABELS: Difficulty[] = ['Easy', 'Medium', 'Hard'];
const PAGE_SIZE = 50;

export function ProblemsPage() {
  const { companies, progress, cycleProblemStatus, toggleStar, toggleTodoProblem } = useApp();
  const [problems, setProblems] = useState<CompactGlobalProblem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<'all' | Difficulty>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unsolved' | 'solved' | 'starred'>('all');
  const [recentOnly, setRecentOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'companies' | 'frequency' | 'acceptance' | 'id'>('companies');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const companyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of companies) map.set(c.slug, c.name);
    return map;
  }, [companies]);

  useEffect(() => {
    let active = true;
    loadGlobalProblems()
      .then((data) => {
        if (active) setProblems(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = problems.filter((p) => {
      if (q && !p.t.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
      if (diffFilter !== 'all' && DIFF_LABELS[p.d] !== diffFilter) return false;
      if (recentOnly && !p.c.some((c) => c[2] === 1)) return false;
      const key = getProblemKey({ id: p.id, url: p.u });
      const status = progress.statuses[key];
      if (statusFilter === 'solved' && status !== 'solved') return false;
      if (statusFilter === 'unsolved' && status === 'solved') return false;
      if (statusFilter === 'starred' && !progress.starred[key]) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'frequency') {
      sorted.sort((a, b) => b.mf - a.mf || b.c.length - a.c.length);
    } else if (sortBy === 'acceptance') {
      sorted.sort((a, b) => b.a - a.a);
    } else if (sortBy === 'id') {
      sorted.sort((a, b) => a.id - b.id);
    } else {
      sorted.sort((a, b) => b.c.length - a.c.length || b.mf - a.mf);
    }
    return sorted;
  }, [problems, query, diffFilter, recentOnly, statusFilter, progress, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      <div className="rounded-3xl border border-lc-border bg-lc-surface p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-400">
              <Building2 className="h-3 w-3" />
              Cross-Company Explorer
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-lc-text sm:text-3xl">
              All Interview Problems
            </h1>
            <p className="mt-1.5 text-sm text-lc-secondary">
              Search across all{' '}
              <strong className="text-lc-text">{problems.length.toLocaleString()}</strong> unique
              problems and click any row to inspect which companies asked it.
            </p>
          </div>
          <p className="font-mono text-xs tabular-nums text-lc-muted">
            {filtered.length.toLocaleString()} results
          </p>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 lg:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lc-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search problem title or #ID (e.g. LRU Cache, 146)..."
              className="h-10 w-full rounded-xl border border-lc-border bg-lc-bg/80 pl-9 pr-8 text-xs text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-lc-muted hover:text-lc-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-lc-border bg-lc-bg/60 p-0.5">
              {(['all', 'Easy', 'Medium', 'Hard'] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    setDiffFilter(d);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                    diffFilter === d
                      ? 'bg-lc-elevated text-lc-text shadow-sm'
                      : 'text-lc-muted hover:text-lc-text'
                  }`}
                >
                  {d === 'all' ? 'All' : d}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                setRecentOnly((prev) => !prev);
                setPage(1);
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[11px] font-medium transition-colors ${
                recentOnly
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                  : 'border-lc-border bg-lc-bg/70 text-lc-secondary hover:text-lc-text'
              }`}
            >
              <Flame className="h-3 w-3" />
              Asked in 30d
            </button>

            <SelectDropdown
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              prefix="Status"
              ariaLabel="Filter by status"
              options={[
                { value: 'all', label: 'All' },
                { value: 'unsolved', label: 'Unsolved' },
                { value: 'solved', label: 'Solved' },
                { value: 'starred', label: 'Starred' },
              ]}
            />

            <SelectDropdown
              value={sortBy}
              onChange={(val) => setSortBy(val)}
              ariaLabel="Sort problems"
              options={[
                { value: 'companies', label: 'Most Companies' },
                { value: 'frequency', label: 'Peak Frequency' },
                { value: 'acceptance', label: 'Acceptance' },
                { value: 'id', label: 'Problem #' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Results Table */}
      <div className="mt-5 overflow-hidden rounded-2xl border border-lc-border bg-lc-surface shadow-card">
        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="skeleton h-12 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-lc-border bg-lc-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-lc-muted">
                  <th className="w-14 px-3 py-3 text-center">Status</th>
                  <th className="w-16 px-2 py-3">#</th>
                  <th className="px-3 py-3">Problem</th>
                  <th className="w-24 px-3 py-3">Difficulty</th>
                  <th className="hidden w-24 px-3 py-3 text-right sm:table-cell">Acceptance</th>
                  <th className="w-36 px-3 py-3">Peak Freq</th>
                  <th className="w-32 px-4 py-3 text-right">Companies</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-lc-border/70">
                {visible.map((p) => {
                  const key = getProblemKey({ id: p.id, url: p.u });
                  const status = progress.statuses[key];
                  const isStarred = Boolean(progress.starred[key]);
                  const inTodo = Boolean(progress.todoProblems[key]);
                  const isOpen = expandedKey === key;

                  return (
                    <Fragment key={key}>
                      <tr className="transition-colors hover:bg-lc-hover/70">
                        <td className="px-3 py-3 text-center">
                          <button
                            onClick={() => cycleProblemStatus(key)}
                            className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full border ${
                              status === 'solved'
                                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                                : status === 'attempted'
                                  ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                                  : 'border-lc-border-strong text-transparent hover:border-emerald-500/60'
                            }`}
                          >
                            {status === 'attempted' ? (
                              <Clock className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            )}
                          </button>
                        </td>
                        <td className="px-2 py-3 font-mono text-xs tabular-nums text-lc-muted">
                          {p.id > 0 ? p.id : '—'}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <a
                              href={p.u}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-medium text-lc-text hover:text-amber-400"
                            >
                              <span>{p.t}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 text-lc-muted" />
                            </a>
                            <button
                              onClick={() =>
                                toggleTodoProblem({
                                  key,
                                  id: p.id,
                                  title: p.t,
                                  url: p.u,
                                  difficulty: DIFF_LABELS[p.d],
                                  acceptance: p.a,
                                  companySlug: p.c[0]?.[0],
                                  companyName: p.c[0]
                                    ? companyNameMap.get(p.c[0][0]) || p.c[0][0]
                                    : undefined,
                                  frequency: p.c[0]?.[1],
                                })
                              }
                              title={inTodo ? 'Remove from To-Do list' : 'Add to To-Do list'}
                              className={`rounded p-0.5 ${
                                inTodo
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-lc-muted/40 hover:text-lc-text'
                              }`}
                            >
                              <ListTodo className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => toggleStar(key)}
                              className={`rounded p-0.5 ${
                                isStarred ? 'text-amber-400' : 'text-lc-muted/40 hover:text-lc-text'
                              }`}
                            >
                              <Star className={`h-3 w-3 ${isStarred ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <DifficultyBadge difficulty={DIFF_LABELS[p.d]} />
                        </td>
                        <td className="hidden px-3 py-3 text-right font-mono text-xs tabular-nums text-lc-secondary sm:table-cell">
                          {p.a.toFixed(1)}%
                        </td>
                        <td className="px-3 py-3">
                          <FrequencyBar value={p.mf} size="compact" />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setExpandedKey(isOpen ? null : key)}
                            className="inline-flex items-center gap-1 rounded-lg border border-lc-border bg-lc-elevated px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums text-lc-text transition-colors hover:border-amber-500/40"
                          >
                            {p.c.length}
                            <ChevronDown
                              className={`h-3 w-3 text-lc-muted transition-transform ${
                                isOpen ? 'rotate-180 text-amber-400' : ''
                              }`}
                            />
                          </button>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr className="bg-lc-elevated/40">
                          <td colSpan={7} className="px-5 py-4">
                            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-lc-muted">
                              Asked at {p.c.length} companies (sorted by frequency)
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {p.c.slice(0, 36).map(([slug, freq, recent]) => (
                                <Link
                                  key={slug}
                                  to={`/company/${encodeURIComponent(slug)}?q=${encodeURIComponent(p.t)}`}
                                  className="inline-flex items-center gap-2 rounded-xl border border-lc-border bg-lc-surface px-2.5 py-1.5 text-xs transition-colors hover:border-amber-500/40 hover:bg-lc-hover"
                                >
                                  <span className="font-medium text-lc-text">
                                    {companyNameMap.get(slug) || slug}
                                  </span>
                                  {recent === 1 && (
                                    <span title="Asked in last 30 days">
                                      <Flame className="h-3 w-3 text-amber-400" />
                                    </span>
                                  )}
                                  <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-amber-400">
                                    {freq.toFixed(0)}%
                                  </span>
                                </Link>
                              ))}
                              {p.c.length > 36 && (
                                <span className="inline-flex items-center px-2 py-1 text-[11px] text-lc-muted">
                                  +{p.c.length - 36} more
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-lc-border bg-lc-surface px-4 py-3 text-xs">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="rounded-lg border border-lc-border px-3 py-1.5 font-medium text-lc-text hover:bg-lc-hover disabled:opacity-40"
          >
            Previous
          </button>
          <span className="font-mono tabular-nums text-lc-secondary">
            Page <strong className="text-lc-text">{safePage}</strong> / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="rounded-lg border border-lc-border px-3 py-1.5 font-medium text-lc-text hover:bg-lc-hover disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
