import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Clock,
  Flame,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  TOP_COMPANY_SLUGS,
  formatExactDate,
  formatRelativeTime,
  formatShortDate,
} from '../lib/format';
import { CompanyBadge } from '../components/CompanyBadge';
import { ProgressRing } from '../components/ProgressRing';

type FilterTab = 'all' | 'top' | 'recent' | 'updated';
type SortOption = 'count' | 'updated' | 'recent' | 'name';

const PAGE_STEP = 48;

export function HomePage() {
  const { meta, companies, loading, error, solvedCount, upstreamCheck, refreshUpstreamCheck } =
    useApp();

  const [query, setQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('count');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = companies.filter((c) => {
      if (q && !c.name.toLowerCase().includes(q) && !c.slug.toLowerCase().includes(q)) {
        return false;
      }
      if (filterTab === 'top' && !TOP_COMPANY_SLUGS.has(c.slug)) return false;
      if (filterTab === 'recent' && !c.hasRecent) return false;
      return true;
    });

    const sorted = [...list];
    if (filterTab === 'updated' || sortBy === 'updated') {
      sorted.sort(
        (a, b) =>
          Date.parse(b.lastUpdatedAt) - Date.parse(a.lastUpdatedAt) ||
          b.totalCount - a.totalCount,
      );
    } else if (sortBy === 'recent') {
      sorted.sort((a, b) => b.recentCount - a.recentCount || b.totalCount - a.totalCount);
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      sorted.sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name));
    }
    return sorted;
  }, [companies, query, filterTab, sortBy]);

  const visibleCompanies = filtered.slice(0, visibleCount);
  const latestUpdateDate = upstreamCheck.latestCommitDate || meta?.upstreamCommitDate;
  const recentActiveCount = useMemo(
    () => companies.filter((c) => c.hasRecent).length,
    [companies],
  );

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-8">
          <h2 className="text-lg font-semibold text-lc-text">Dataset not ready</h2>
          <p className="mt-2 text-sm text-lc-secondary">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      {/* Compact Hero */}
      <section className="hero-grid relative overflow-hidden rounded-3xl border border-lc-border bg-lc-surface p-6 shadow-card sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-400">
              <Sparkles className="h-3 w-3" />
              <span>Auto-synced with snehasishroy/leetcode-companywise-interview-questions</span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-lc-text sm:text-4xl">
              Company-wise LeetCode,{' '}
              <span className="bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
                neatly organized.
              </span>
            </h1>

            <p className="mt-2.5 text-sm leading-relaxed text-lc-secondary sm:text-[15px]">
              Browse interview questions by company and recency window with LeetCode-style frequency
              bars, direct problem links, local progress tracking, and live GitHub freshness checks.
            </p>

            {/* Quick stat chips */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-lc-border bg-lc-elevated/80 px-3 py-1.5">
                <span className="font-mono font-bold tabular-nums text-lc-text">
                  {meta ? meta.companyCount.toLocaleString() : '—'}
                </span>
                <span className="text-lc-muted">companies</span>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-lc-border bg-lc-elevated/80 px-3 py-1.5">
                <span className="font-mono font-bold tabular-nums text-lc-text">
                  {meta ? meta.uniqueProblemCount.toLocaleString() : '—'}
                </span>
                <span className="text-lc-muted">unique problems</span>
              </div>
              <div
                className="inline-flex items-center gap-1.5 rounded-xl border border-lc-border bg-lc-elevated/80 px-3 py-1.5"
                title={
                  latestUpdateDate
                    ? `Data snapshot: ${meta?.upstreamSnapshotLabel || 'Unknown'} • GitHub pushed: ${formatExactDate(latestUpdateDate)}`
                    : undefined
                }
              >
                <Clock className="h-3.5 w-3.5 text-amber-400" />
                {meta?.upstreamSnapshotLabel ? (
                  <>
                    <span className="text-lc-muted">Data snapshot</span>
                    <span className="font-semibold text-lc-text">{meta.upstreamSnapshotLabel}</span>
                    {latestUpdateDate && (
                      <span className="hidden text-lc-muted sm:inline">
                        · pushed {formatShortDate(latestUpdateDate)}
                      </span>
                    )}
                  </>
                ) : (
                  <>
                    <span className="text-lc-muted">GitHub pushed</span>
                    <span className="font-semibold text-lc-text">
                      {formatRelativeTime(latestUpdateDate)}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Progress Card */}
          <div className="flex shrink-0 items-center gap-4 rounded-2xl border border-lc-border bg-lc-bg/70 p-4 backdrop-blur-sm sm:p-5">
            <ProgressRing
              value={solvedCount}
              total={meta?.uniqueProblemCount || 1}
              size={76}
              strokeWidth={7}
              label="done"
            />
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wider text-lc-muted">
                Your Progress
              </p>
              <p className="font-mono text-2xl font-bold tabular-nums leading-none text-lc-text">
                {solvedCount}
                <span className="ml-1 text-xs font-medium text-lc-muted">
                  / {meta?.uniqueProblemCount?.toLocaleString() || '—'}
                </span>
              </p>
              <p className="text-[11px] text-lc-secondary">
                Saved privately in your browser
              </p>
            </div>
          </div>
        </div>

        {/* Newer upstream commits alert strip */}
        {upstreamCheck.status === 'update-available' && (
          <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs">
            <div className="flex items-center gap-2.5 text-amber-800 dark:text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse dark:bg-amber-400" />
              <span>
                The upstream GitHub repo was updated{' '}
                <strong className="text-lc-text">
                  {formatRelativeTime(upstreamCheck.latestCommitDate)}
                </strong>
                . Open any company and click{' '}
                <strong className="text-amber-700 dark:text-amber-400">Refresh live</strong> to pull the newest CSV immediately.
              </span>
            </div>
            <button
              onClick={() => refreshUpstreamCheck(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-2.5 py-1 font-medium text-amber-800 ring-1 ring-amber-500/35 hover:bg-amber-500/30 dark:text-amber-300"
            >
              <RefreshCw className="h-3 w-3" />
              Re-check
            </button>
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar */}
      <section className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-lc-border bg-lc-surface p-1.5">
          {(
            [
              { id: 'all', label: `All (${companies.length})` },
              { id: 'top', label: 'Top Tech' },
              { id: 'recent', label: `30d Active (${recentActiveCount})`, icon: Flame },
              { id: 'updated', label: 'Recently Updated' },
            ] as Array<{ id: FilterTab; label: string; icon?: typeof Flame }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setFilterTab(tab.id);
                  setVisibleCount(PAGE_STEP);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-lc-elevated text-lc-text shadow-sm ring-1 ring-lc-border-strong'
                    : 'text-lc-secondary hover:bg-lc-hover hover:text-lc-text'
                }`}
              >
                {Icon && <Icon className={`h-3.5 w-3.5 ${active ? 'text-amber-400' : 'text-lc-muted'}`} />}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search + Sort */}
        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <div className="relative flex-1 sm:w-64 lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lc-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setVisibleCount(PAGE_STEP);
              }}
              placeholder="Filter companies..."
              className="h-10 w-full rounded-xl border border-lc-border bg-lc-surface pl-9 pr-8 text-sm text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-lc-muted hover:text-lc-text"
                aria-label="Clear filter"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="relative flex items-center">
            <SlidersHorizontal className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-lc-muted" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 rounded-xl border border-lc-border bg-lc-surface pl-8 pr-7 text-xs font-medium text-lc-text focus:border-amber-500/50 focus:outline-none"
              aria-label="Sort companies"
            >
              <option value="count">Most Questions</option>
              <option value="recent">Most 30d Activity</option>
              <option value="updated">Recently Updated</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Results count */}
      {!loading && (
        <div className="mt-4 flex items-center justify-between text-xs text-lc-muted">
          <span>
            Showing <strong className="text-lc-text">{visibleCompanies.length}</strong> of{' '}
            <strong className="text-lc-text">{filtered.length}</strong> companies
          </span>
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-amber-400 hover:underline"
            >
              Clear search
            </button>
          )}
        </div>
      )}

      {/* Company Grid */}
      {loading ? (
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="skeleton h-36 rounded-2xl border border-lc-border" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-lc-border bg-lc-surface px-6 py-16 text-center">
          <p className="text-sm font-medium text-lc-text">No companies match “{query}”.</p>
          <p className="mt-1 text-xs text-lc-muted">
            Try another spelling or open the Sync popover to scan GitHub for newly added company folders.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCompanies.map((company) => {
              const total = company.totalCount || 1;
              const easyPct = (company.easy / total) * 100;
              const medPct = (company.medium / total) * 100;
              const hardPct = (company.hard / total) * 100;

              return (
                <Link
                  key={company.slug}
                  to={`/company/${encodeURIComponent(company.slug)}`}
                  className="group relative flex flex-col justify-between rounded-2xl border border-lc-border bg-lc-surface p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-500/40 hover:bg-lc-elevated/90"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CompanyBadge slug={company.slug} name={company.name} />
                      <div className="min-w-0">
                        <h2 className="truncate text-[14px] font-semibold text-lc-text group-hover:text-amber-400">
                          {company.name}
                        </h2>
                        <p className="mt-0.5 font-mono text-[11px] text-lc-muted tabular-nums">
                          {company.totalCount > 0
                            ? `${company.totalCount} questions`
                            : 'Live folder'}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-lc-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-400 group-hover:opacity-100" />
                  </div>

                  {/* Difficulty stacked bar */}
                  <div className="mt-4">
                    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-lc-hover">
                      {easyPct > 0 && (
                        <div
                          className="h-full bg-[#00b8a3]"
                          style={{ width: `${easyPct}%` }}
                          title={`Easy: ${company.easy}`}
                        />
                      )}
                      {medPct > 0 && (
                        <div
                          className="h-full bg-[#ffc01e]"
                          style={{ width: `${medPct}%` }}
                          title={`Medium: ${company.medium}`}
                        />
                      )}
                      {hardPct > 0 && (
                        <div
                          className="h-full bg-[#ff375f]"
                          style={{ width: `${hardPct}%` }}
                          title={`Hard: ${company.hard}`}
                        />
                      )}
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2 font-mono tabular-nums">
                        <span className="text-[color:var(--diff-easy)]">{company.easy}E</span>
                        <span className="text-[color:var(--diff-medium)]">{company.medium}M</span>
                        <span className="text-[color:var(--diff-hard)]">{company.hard}H</span>
                      </div>

                      {company.hasRecent ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/12 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-400">
                          <Flame className="h-2.5 w-2.5" />
                          {company.recentCount} in 30d
                        </span>
                      ) : (
                        <span
                          className="text-[10px] text-lc-muted"
                          title={`Last updated ${formatExactDate(company.lastUpdatedAt)}`}
                        >
                          {formatShortDate(company.lastUpdatedAt)}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {visibleCount < filtered.length && (
            <div className="mt-8 flex justify-center">
              <button
                onClick={() => setVisibleCount((prev) => prev + PAGE_STEP)}
                className="inline-flex items-center gap-2 rounded-xl border border-lc-border-strong bg-lc-surface px-5 py-2.5 text-xs font-semibold text-lc-text transition-colors hover:border-amber-500/40 hover:bg-lc-elevated"
              >
                Show more companies ({filtered.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
