import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  Check,
  Clock,
  ExternalLink,
  GitCommitHorizontal,
  ListTodo,
  Radio,
  RefreshCw,
  Search,
  Shuffle,
  Star,
  StickyNote,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CompanyData, Difficulty, Problem } from '../types';
import { getProblemKey } from '../types';
import {
  TIMEFRAME_ORDER,
  formatExactDate,
  formatRelativeTime,
  formatShortDate,
  formatTimeframeLabel,
  getCompanyCsvUrl,
  getCompanyFolderUrl,
} from '../lib/format';
import {
  clearLiveCompanyCache,
  loadCompanySnapshot,
  refreshCompanyLive,
} from '../lib/upstream';
import { CompanyBadge } from '../components/CompanyBadge';
import { DifficultyBadge } from '../components/DifficultyBadge';
import { FrequencyBar } from '../components/FrequencyBar';
import { ProgressRing } from '../components/ProgressRing';
import { SelectDropdown } from '../components/SelectDropdown';

type SortKey = 'frequency' | 'id' | 'title' | 'difficulty' | 'acceptance';
type SortDir = 'asc' | 'desc';
type StatusFilter = 'all' | 'unsolved' | 'solved' | 'attempted' | 'starred';

const DIFF_RANK: Record<Difficulty, number> = { Easy: 0, Medium: 1, Hard: 2 };
const PAGE_SIZES = [50, 100, 0] as const; // 0 = All

export function CompanyPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    companies,
    progress,
    cycleProblemStatus,
    toggleStar,
    toggleTodoProblem,
    setNote,
    pushToast,
    upstreamCheck,
    registerCompanySummaryUpdate,
  } = useApp();

  const [companyData, setCompanyData] = useState<CompanyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedNoteKey, setExpandedNoteKey] = useState<string | null>(null);
  const [randomPick, setRandomPick] = useState<Problem | null>(null);
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState<number>(1);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // URL-synced filters
  const requestedTf = searchParams.get('tf') || '';
  const query = searchParams.get('q') || '';
  const diffFilter = (searchParams.get('diff') || 'all') as 'all' | Difficulty;
  const statusFilter = (searchParams.get('status') || 'all') as StatusFilter;
  const sortKey = (searchParams.get('sort') || 'frequency') as SortKey;
  const sortDir = (searchParams.get('dir') || 'desc') as SortDir;

  const updateParam = (patch: Record<string, string | null>) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (!v || v === 'all') next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: true },
    );
    setPage(1);
  };

  // Focus search on `/` shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Load company data (snapshot or cached live)
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        setError(null);
        setExpandedNoteKey(null);
        const data = await loadCompanySnapshot(slug);
        if (!active) return;
        setCompanyData(data);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load company list.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  const activeTimeframe = useMemo(() => {
    if (!companyData) return 'six-months';
    if (requestedTf && companyData.availableTimeframes.includes(requestedTf)) return requestedTf;
    if (companyData.availableTimeframes.includes('six-months')) return 'six-months';
    if (companyData.availableTimeframes.includes('all')) return 'all';
    return companyData.availableTimeframes[0] || 'all';
  }, [companyData, requestedTf]);

  const handleRefreshLive = async () => {
    try {
      setRefreshing(true);
      clearLiveCompanyCache(slug);
      const tfs = companyData?.availableTimeframes.length
        ? [...new Set([...companyData.availableTimeframes, ...TIMEFRAME_ORDER])]
        : TIMEFRAME_ORDER;
      const fresh = await refreshCompanyLive(slug, tfs);
      setCompanyData(fresh);

      const canonicalTf = fresh.timeframes.all
        ? 'all'
        : fresh.availableTimeframes[fresh.availableTimeframes.length - 1];
      const canonical = fresh.timeframes[canonicalTf];
      if (canonical) {
        registerCompanySummaryUpdate(slug, {
          totalCount: canonical.count,
          easy: canonical.easy,
          medium: canonical.medium,
          hard: canonical.hard,
          lastUpdatedAt: fresh.lastUpdatedAt,
          lastCommitSha: fresh.lastCommitSha,
          lastCommitMessage: fresh.lastCommitMessage,
          snapshotLabel: fresh.snapshotLabel,
          hasRecent: Boolean(fresh.timeframes['thirty-days']?.count),
          recentCount: fresh.timeframes['thirty-days']?.count || 0,
        });
      }
      pushToast(`Synced latest CSVs for ${fresh.name} live from GitHub!`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Live refresh failed.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const currentProblems = useMemo(() => {
    if (!companyData) return [];
    return companyData.problems[activeTimeframe] || [];
  }, [companyData, activeTimeframe]);

  // Solved breakdown for current timeframe
  const timeframeProgress = useMemo(() => {
    let solved = 0;
    let easySolved = 0;
    let mediumSolved = 0;
    let hardSolved = 0;
    let easyTotal = 0;
    let mediumTotal = 0;
    let hardTotal = 0;

    for (const p of currentProblems) {
      const key = getProblemKey(p);
      const isSolved = progress.statuses[key] === 'solved';
      if (p.difficulty === 'Easy') {
        easyTotal += 1;
        if (isSolved) easySolved += 1;
      } else if (p.difficulty === 'Medium') {
        mediumTotal += 1;
        if (isSolved) mediumSolved += 1;
      } else {
        hardTotal += 1;
        if (isSolved) hardSolved += 1;
      }
      if (isSolved) solved += 1;
    }
    return { solved, easySolved, mediumSolved, hardSolved, easyTotal, mediumTotal, hardTotal };
  }, [currentProblems, progress.statuses]);

  const filteredProblems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = currentProblems.filter((p) => {
      if (q && !p.title.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
      if (diffFilter !== 'all' && p.difficulty !== diffFilter) return false;

      const key = getProblemKey(p);
      const status = progress.statuses[key];
      if (statusFilter === 'solved' && status !== 'solved') return false;
      if (statusFilter === 'attempted' && status !== 'attempted') return false;
      if (statusFilter === 'unsolved' && status === 'solved') return false;
      if (statusFilter === 'starred' && !progress.starred[key]) return false;
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'frequency') return (a.frequency - b.frequency) * dir || a.id - b.id;
      if (sortKey === 'id') return (a.id - b.id) * dir;
      if (sortKey === 'title') return a.title.localeCompare(b.title) * dir;
      if (sortKey === 'difficulty') {
        return (DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty]) * dir || b.frequency - a.frequency;
      }
      return (a.acceptance - b.acceptance) * dir;
    });
  }, [currentProblems, query, diffFilter, statusFilter, progress, sortKey, sortDir]);

  const totalPages = pageSize === 0 ? 1 : Math.max(1, Math.ceil(filteredProblems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedProblems = useMemo(() => {
    if (pageSize === 0) return filteredProblems;
    const start = (safePage - 1) * pageSize;
    return filteredProblems.slice(start, start + pageSize);
  }, [filteredProblems, pageSize, safePage]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      updateParam({ sort: key, dir: sortDir === 'desc' ? 'asc' : 'desc' });
    } else {
      const defaultDir: SortDir = key === 'title' || key === 'id' || key === 'difficulty' ? 'asc' : 'desc';
      updateParam({ sort: key, dir: defaultDir });
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="h-3 w-3 opacity-40" />;
    return sortDir === 'asc' ? (
      <ArrowUp className="h-3 w-3 text-amber-400" />
    ) : (
      <ArrowDown className="h-3 w-3 text-amber-400" />
    );
  };

  const pickRandomProblem = () => {
    const unsolvedPool = filteredProblems.filter(
      (p) => progress.statuses[getProblemKey(p)] !== 'solved',
    );
    const pool = unsolvedPool.length > 0 ? unsolvedPool : filteredProblems;
    if (pool.length === 0) {
      pushToast('No matching problems to pick from.', 'info');
      return;
    }
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setRandomPick(chosen);
  };

  const summaryName = companies.find((c) => c.slug === slug)?.name || companyData?.name || slug;

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="skeleton h-40 rounded-3xl border border-lc-border" />
        <div className="skeleton mt-6 h-12 rounded-2xl border border-lc-border" />
        <div className="mt-4 space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="skeleton h-14 rounded-xl border border-lc-border" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !companyData) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-lc-border bg-lc-surface p-8">
          <h2 className="text-lg font-semibold text-lc-text">Could not load {summaryName}</h2>
          <p className="mt-2 text-sm text-lc-secondary">{error}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/"
              className="rounded-xl border border-lc-border px-4 py-2 text-xs font-medium text-lc-text hover:bg-lc-hover"
            >
              Back to Companies
            </Link>
            <button
              onClick={handleRefreshLive}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try live from GitHub
            </button>
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters = Boolean(query) || diffFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6">
      {/* Breadcrumb */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 font-medium text-lc-secondary transition-colors hover:text-lc-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Companies
        </Link>
        <div className="flex items-center gap-3 text-lc-muted">
          <a
            href={getCompanyFolderUrl(slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-lc-text"
          >
            GitHub folder
            <ExternalLink className="h-3 w-3" />
          </a>
          <a
            href={getCompanyCsvUrl(slug, activeTimeframe)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 hover:text-amber-400"
          >
            {activeTimeframe}.csv
            <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </div>

      {/* Company Header Card */}
      <section className="rounded-3xl border border-lc-border bg-lc-surface p-5 shadow-card sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <CompanyBadge slug={slug} name={companyData.name} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold tracking-tight text-lc-text sm:text-3xl">
                  {companyData.name}
                </h1>
                {companyData.source === 'live' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-400">
                    <Radio className="h-3 w-3" />
                    Live GitHub
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-lc-border bg-lc-elevated px-2.5 py-0.5 font-mono text-[10px] font-medium text-lc-muted">
                    <GitCommitHorizontal className="h-3 w-3" />
                    {companyData.lastCommitSha}
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-lc-secondary">
                {companyData.snapshotLabel && (
                  <span
                    className="inline-flex items-center gap-1.5"
                    title={companyData.lastCommitMessage ? `Commit message: ${companyData.lastCommitMessage}` : 'Snapshot date from upstream repo'}
                  >
                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                    Data as of{' '}
                    <strong className="text-lc-text">{companyData.snapshotLabel}</strong>
                  </span>
                )}
                <span
                  className="inline-flex items-center gap-1.5"
                  title={`GitHub commit date: ${formatExactDate(companyData.lastUpdatedAt)}${companyData.lastCommitMessage ? ` • "${companyData.lastCommitMessage}"` : ''}`}
                >
                  {!companyData.snapshotLabel && <Clock className="h-3.5 w-3.5 text-amber-400" />}
                  Pushed{' '}
                  <strong className="text-lc-text">
                    {formatShortDate(companyData.lastUpdatedAt)}
                  </strong>{' '}
                  <span className="hidden text-lc-muted sm:inline">
                    ({formatRelativeTime(companyData.lastUpdatedAt)})
                  </span>
                </span>
                {companyData.source === 'live' && companyData.fetchedAt && (
                  <span className="text-emerald-600 dark:text-emerald-400/90">
                    Fetched {formatRelativeTime(companyData.fetchedAt)}
                  </span>
                )}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  onClick={handleRefreshLive}
                  disabled={refreshing}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60 ${
                    upstreamCheck.status === 'update-available'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-300'
                      : 'border-lc-border-strong bg-lc-elevated text-lc-text hover:border-amber-500/40 hover:bg-lc-hover'
                  }`}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  {refreshing ? 'Fetching live CSV...' : 'Refresh live from GitHub'}
                </button>
                <button
                  onClick={pickRandomProblem}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-lc-border bg-lc-bg/70 px-3 py-1.5 text-xs font-medium text-lc-secondary transition-colors hover:border-lc-border-strong hover:text-lc-text"
                >
                  <Shuffle className="h-3.5 w-3.5 text-amber-400" />
                  Random unsolved
                </button>
              </div>
            </div>
          </div>

          {/* Solved Progress Breakdown */}
          <div className="flex items-center gap-5 rounded-2xl border border-lc-border bg-lc-bg/70 p-4">
            <ProgressRing
              value={timeframeProgress.solved}
              total={currentProblems.length}
              size={72}
              strokeWidth={6}
              label="solved"
            />
            <div className="min-w-[156px] space-y-2 text-xs">
              {(
                [
                  {
                    label: 'Easy',
                    solved: timeframeProgress.easySolved,
                    total: timeframeProgress.easyTotal,
                    color: 'bg-[#00b8a3]',
                    text: 'text-[color:var(--diff-easy)]',
                  },
                  {
                    label: 'Medium',
                    solved: timeframeProgress.mediumSolved,
                    total: timeframeProgress.mediumTotal,
                    color: 'bg-[#ffc01e]',
                    text: 'text-[color:var(--diff-medium)]',
                  },
                  {
                    label: 'Hard',
                    solved: timeframeProgress.hardSolved,
                    total: timeframeProgress.hardTotal,
                    color: 'bg-[#ff375f]',
                    text: 'text-[color:var(--diff-hard)]',
                  },
                ] as const
              ).map((row) => (
                <div key={row.label}>
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <span className={`font-medium ${row.text}`}>{row.label}</span>
                    <span className="font-mono text-[11px] tabular-nums text-lc-secondary">
                      <strong className="text-lc-text">{row.solved}</strong>/{row.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-lc-hover">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${row.color}`}
                      style={{ width: `${row.total ? (row.solved / row.total) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Timeframe Segmented Control */}
      <section className="mt-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-lc-border bg-lc-surface p-1.5">
        {companyData.availableTimeframes.map((tf) => {
          const stats = companyData.timeframes[tf];
          const active = tf === activeTimeframe;
          return (
            <button
              key={tf}
              onClick={() => updateParam({ tf })}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition-all ${
                active
                  ? 'bg-amber-500 text-zinc-950 shadow-sm shadow-amber-500/20'
                  : 'text-lc-secondary hover:bg-lc-hover hover:text-lc-text'
              }`}
            >
              <span>{stats?.label || formatTimeframeLabel(tf)}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                  active ? 'bg-zinc-950/15 text-zinc-950' : 'bg-lc-elevated text-lc-muted'
                }`}
              >
                {stats?.count ?? companyData.problems[tf]?.length ?? 0}
              </span>
            </button>
          );
        })}
      </section>

      {/* Filter Toolbar */}
      <section className="mt-4 flex flex-col gap-3 rounded-2xl border border-lc-border bg-lc-surface p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-lc-muted" />
          <input
            ref={searchInputRef}
            type="text"
            value={query}
            onChange={(e) => updateParam({ q: e.target.value || null })}
            placeholder="Search title or #ID... (press /)"
            className="h-9 w-full rounded-xl border border-lc-border bg-lc-bg/80 pl-9 pr-8 text-xs text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
          />
          {query && (
            <button
              onClick={() => updateParam({ q: null })}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-lc-muted hover:text-lc-text"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Difficulty Chips */}
          <div className="flex items-center gap-1 rounded-xl border border-lc-border bg-lc-bg/60 p-0.5">
            {(['all', 'Easy', 'Medium', 'Hard'] as const).map((d) => {
              const active = diffFilter === d;
              return (
                <button
                  key={d}
                  onClick={() => updateParam({ diff: d })}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    active
                      ? 'bg-lc-elevated text-lc-text shadow-sm'
                      : 'text-lc-muted hover:text-lc-text'
                  }`}
                >
                  {d === 'all' ? 'All Diff' : d}
                </button>
              );
            })}
          </div>

          <SelectDropdown
            value={statusFilter}
            onChange={(val) => updateParam({ status: val })}
            prefix="Status"
            ariaLabel="Filter by status"
            options={[
              { value: 'all', label: 'All' },
              { value: 'unsolved', label: 'Unsolved' },
              { value: 'solved', label: 'Solved' },
              { value: 'attempted', label: 'Attempted' },
              { value: 'starred', label: 'Starred' },
            ]}
          />

          {hasActiveFilters && (
            <button
              onClick={() => updateParam({ q: null, diff: null, status: null })}
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/10"
            >
              Reset
            </button>
          )}
        </div>
      </section>

      {/* Summary line */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-lc-muted">
        <span>
          Showing <strong className="text-lc-text">{pagedProblems.length}</strong> of{' '}
          <strong className="text-lc-text">{filteredProblems.length}</strong> questions
          {filteredProblems.length !== currentProblems.length && (
            <> (filtered from {currentProblems.length})</>
          )}
        </span>
        <div className="flex items-center gap-1.5">
          <span>Rows:</span>
          {PAGE_SIZES.map((sz) => (
            <button
              key={sz}
              onClick={() => {
                setPageSize(sz);
                setPage(1);
              }}
              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-medium transition-colors ${
                pageSize === sz
                  ? 'bg-lc-elevated text-lc-text ring-1 ring-lc-border-strong'
                  : 'text-lc-muted hover:text-lc-text'
              }`}
            >
              {sz === 0 ? 'All' : sz}
            </button>
          ))}
        </div>
      </div>

      {/* Desktop LeetCode-style Table */}
      <div className="mt-2.5 hidden overflow-hidden rounded-2xl border border-lc-border bg-lc-surface shadow-card md:block">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-lc-border bg-lc-elevated/50 text-[11px] font-semibold uppercase tracking-wider text-lc-muted">
                <th className="w-16 px-4 py-3 text-center">Status</th>
                <th className="w-16 px-2 py-3">
                  <button
                    onClick={() => toggleSort('id')}
                    className="inline-flex items-center gap-1 hover:text-lc-text"
                  >
                    # {renderSortIcon('id')}
                  </button>
                </th>
                <th className="px-3 py-3">
                  <button
                    onClick={() => toggleSort('title')}
                    className="inline-flex items-center gap-1 hover:text-lc-text"
                  >
                    Title {renderSortIcon('title')}
                  </button>
                </th>
                <th className="w-28 px-3 py-3">
                  <button
                    onClick={() => toggleSort('difficulty')}
                    className="inline-flex items-center gap-1 hover:text-lc-text"
                  >
                    Difficulty {renderSortIcon('difficulty')}
                  </button>
                </th>
                <th className="w-28 px-3 py-3 text-right">
                  <button
                    onClick={() => toggleSort('acceptance')}
                    className="ml-auto inline-flex items-center gap-1 hover:text-lc-text"
                  >
                    Acceptance {renderSortIcon('acceptance')}
                  </button>
                </th>
                <th className="w-40 px-4 py-3">
                  <button
                    onClick={() => toggleSort('frequency')}
                    className="inline-flex items-center gap-1 hover:text-lc-text"
                  >
                    Frequency {renderSortIcon('frequency')}
                  </button>
                </th>
                <th className="w-28 px-3 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lc-border/70">
              {pagedProblems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-sm text-lc-muted">
                    No questions match the current filters.
                  </td>
                </tr>
              ) : (
                pagedProblems.map((p, idx) => {
                  const key = getProblemKey(p);
                  const status = progress.statuses[key];
                  const isStarred = Boolean(progress.starred[key]);
                  const inTodo = Boolean(progress.todoProblems[key]);
                  const note = progress.notes[key] || '';
                  const noteOpen = expandedNoteKey === key;

                  return (
                    <Fragment key={key}>
                      <tr
                        className={`group transition-colors hover:bg-lc-hover/70 ${
                          idx % 2 === 1 ? 'bg-lc-bg/30' : ''
                        }`}
                      >
                        {/* Status toggle */}
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => cycleProblemStatus(key)}
                            title={
                              status === 'solved'
                                ? 'Solved (click to mark attempted)'
                                : status === 'attempted'
                                  ? 'Attempted (click to clear)'
                                  : 'Click to mark solved'
                            }
                            className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                              status === 'solved'
                                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                                : status === 'attempted'
                                  ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                                  : 'border-lc-border-strong text-transparent hover:border-emerald-500/60 hover:text-emerald-400/50'
                            }`}
                          >
                            {status === 'attempted' ? (
                              <Clock className="h-3.5 w-3.5" />
                            ) : (
                              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                            )}
                          </button>
                        </td>

                        {/* ID */}
                        <td className="px-2 py-3 font-mono text-xs tabular-nums text-lc-muted">
                          {p.id > 0 ? p.id : '—'}
                        </td>

                        {/* Title -> Direct LeetCode URL */}
                        <td className="px-3 py-3">
                          <a
                            href={p.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-medium text-lc-text transition-colors hover:text-amber-400"
                          >
                            <span>{p.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" />
                          </a>
                        </td>

                        {/* Difficulty */}
                        <td className="px-3 py-3">
                          <DifficultyBadge difficulty={p.difficulty} />
                        </td>

                        {/* Acceptance */}
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-lc-secondary">
                          {p.acceptance.toFixed(1)}%
                        </td>

                        {/* Signature LeetCode-style filled Frequency Container */}
                        <td className="px-4 py-3">
                          <FrequencyBar value={p.frequency} />
                        </td>

                        {/* To-Do + Star + Note */}
                        <td className="px-3 py-3">
                          <div className="flex items-center justify-center gap-0.5">
                            <button
                              onClick={() =>
                                toggleTodoProblem({
                                  key,
                                  id: p.id,
                                  title: p.title,
                                  url: p.url,
                                  difficulty: p.difficulty,
                                  acceptance: p.acceptance,
                                  companySlug: slug,
                                  companyName: companyData.name,
                                  frequency: p.frequency,
                                })
                              }
                              title={inTodo ? 'Remove from To-Do list' : 'Add to To-Do list'}
                              className={`rounded-lg p-1.5 transition-colors ${
                                inTodo
                                  ? 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'
                                  : 'text-lc-muted hover:bg-lc-elevated hover:text-lc-text'
                              }`}
                            >
                              <ListTodo className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => toggleStar(key)}
                              title={isStarred ? 'Remove bookmark' : 'Bookmark problem'}
                              className={`rounded-lg p-1.5 transition-colors ${
                                isStarred
                                  ? 'text-amber-400 hover:bg-amber-500/10'
                                  : 'text-lc-muted hover:bg-lc-elevated hover:text-lc-text'
                              }`}
                            >
                              <Star className={`h-3.5 w-3.5 ${isStarred ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              onClick={() => setExpandedNoteKey(noteOpen ? null : key)}
                              title={note ? 'Edit note' : 'Add quick note'}
                              className={`rounded-lg p-1.5 transition-colors ${
                                note || noteOpen
                                  ? 'text-sky-400 hover:bg-sky-500/10'
                                  : 'text-lc-muted hover:bg-lc-elevated hover:text-lc-text'
                              }`}
                            >
                              <StickyNote className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {noteOpen && (
                        <tr className="bg-lc-elevated/40">
                          <td colSpan={7} className="px-6 py-3">
                            <div className="flex flex-col gap-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-medium text-lc-secondary">
                                  Personal note for <strong className="text-lc-text">{p.title}</strong>
                                </span>
                                <span className="text-lc-muted">Auto-saved locally</span>
                              </div>
                              <textarea
                                value={note}
                                onChange={(e) => setNote(key, e.target.value)}
                                placeholder="Key intuition, time/space complexity, edge cases, or mistakes to remember..."
                                rows={2}
                                className="w-full resize-y rounded-xl border border-lc-border bg-lc-bg px-3 py-2 text-xs text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none"
                              />
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Card List */}
      <div className="mt-3 space-y-2.5 md:hidden">
        {pagedProblems.length === 0 ? (
          <div className="rounded-2xl border border-lc-border bg-lc-surface p-10 text-center text-xs text-lc-muted">
            No questions match the current filters.
          </div>
        ) : (
          pagedProblems.map((p) => {
            const key = getProblemKey(p);
            const status = progress.statuses[key];
            const isStarred = Boolean(progress.starred[key]);
            const inTodo = Boolean(progress.todoProblems[key]);
            return (
              <div
                key={key}
                className="rounded-2xl border border-lc-border bg-lc-surface p-3.5 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => cycleProblemStatus(key)}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                      status === 'solved'
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                        : status === 'attempted'
                          ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                          : 'border-lc-border-strong text-transparent'
                    }`}
                  >
                    {status === 'attempted' ? (
                      <Clock className="h-3.5 w-3.5" />
                    ) : (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 text-sm font-semibold text-lc-text hover:text-amber-400"
                    >
                      <span>
                        {p.id > 0 && <span className="mr-1.5 font-mono text-xs text-lc-muted">#{p.id}</span>}
                        {p.title}
                      </span>
                      <ExternalLink className="mt-1 h-3 w-3 shrink-0 text-lc-muted" />
                    </a>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <DifficultyBadge difficulty={p.difficulty} />
                        <span className="font-mono text-[11px] tabular-nums text-lc-muted">
                          {p.acceptance.toFixed(1)}%
                        </span>
                      </div>
                      <FrequencyBar value={p.frequency} />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      onClick={() =>
                        toggleTodoProblem({
                          key,
                          id: p.id,
                          title: p.title,
                          url: p.url,
                          difficulty: p.difficulty,
                          acceptance: p.acceptance,
                          companySlug: slug,
                          companyName: companyData.name,
                          frequency: p.frequency,
                        })
                      }
                      aria-label={inTodo ? 'Remove from To-Do' : 'Add to To-Do'}
                      className={`rounded-lg p-1.5 ${
                        inTodo ? 'text-amber-600 dark:text-amber-400' : 'text-lc-muted'
                      }`}
                    >
                      <ListTodo className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggleStar(key)}
                      aria-label={isStarred ? 'Remove bookmark' : 'Bookmark problem'}
                      className={`rounded-lg p-1.5 ${isStarred ? 'text-amber-400' : 'text-lc-muted'}`}
                    >
                      <Star className={`h-4 w-4 ${isStarred ? 'fill-current' : ''}`} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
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

      {/* Random Pick Modal */}
      {randomPick && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setRandomPick(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-lc-border-strong bg-lc-surface p-6 shadow-popover"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-400">
                <Shuffle className="h-3 w-3" />
                Random Pick
              </span>
              <button
                onClick={() => setRandomPick(null)}
                className="rounded-lg p-1 text-lc-muted hover:bg-lc-hover hover:text-lc-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-4 font-mono text-xs text-lc-muted">
              {randomPick.id > 0 ? `#${randomPick.id}` : companyData.name}
            </p>
            <h3 className="mt-1 text-xl font-bold text-lc-text">{randomPick.title}</h3>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <DifficultyBadge difficulty={randomPick.difficulty} />
              <span className="font-mono text-xs text-lc-secondary">
                Acc: {randomPick.acceptance.toFixed(1)}%
              </span>
              <FrequencyBar value={randomPick.frequency} />
            </div>
            <div className="mt-6 flex gap-2.5">
              <a
                href={randomPick.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                Open on LeetCode
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                onClick={pickRandomProblem}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-lc-border-strong bg-lc-elevated px-4 py-2.5 text-xs font-medium text-lc-text hover:bg-lc-hover"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Roll again
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
