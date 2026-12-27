import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Building2, Code2, ExternalLink, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CompactGlobalProblem } from '../types';
import { loadGlobalProblems } from '../lib/upstream';
import { CompanyBadge } from './CompanyBadge';
import { DifficultyBadge } from './DifficultyBadge';

const DIFF_MAP = ['Easy', 'Medium', 'Hard'] as const;

export function CommandPalette() {
  const { commandOpen, setCommandOpen, companies } = useApp();
  const [query, setQuery] = useState('');
  const [problems, setProblems] = useState<CompactGlobalProblem[] | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!commandOpen) return;
    setQuery('');
    window.setTimeout(() => inputRef.current?.focus(), 10);
    if (!problems) {
      loadGlobalProblems()
        .then(setProblems)
        .catch(() => setProblems([]));
    }
  }, [commandOpen, problems]);

  useEffect(() => {
    if (!commandOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCommandOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, setCommandOpen]);

  const trimmed = query.trim().toLowerCase();

  const matchedCompanies = useMemo(() => {
    if (!trimmed) return companies.slice(0, 6);
    return companies
      .filter((c) => c.name.toLowerCase().includes(trimmed) || c.slug.toLowerCase().includes(trimmed))
      .slice(0, 6);
  }, [companies, trimmed]);

  const matchedProblems = useMemo(() => {
    if (!problems || trimmed.length < 2) return [];
    const results: CompactGlobalProblem[] = [];
    for (let i = 0; i < problems.length && results.length < 8; i += 1) {
      const p = problems[i];
      if (p.t.toLowerCase().includes(trimmed) || String(p.id) === trimmed) {
        results.push(p);
      }
    }
    return results;
  }, [problems, trimmed]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm"
      onClick={() => setCommandOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-lc-border-strong bg-lc-surface shadow-popover"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-lc-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-amber-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a company or search any LeetCode problem by title or ID..."
            className="w-full bg-transparent text-sm text-lc-text placeholder:text-lc-muted focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="rounded-md p-1 text-lc-muted hover:bg-lc-hover hover:text-lc-text"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <kbd className="hidden rounded-md border border-lc-border bg-lc-elevated px-1.5 py-0.5 font-mono text-[10px] text-lc-muted sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {/* Companies Section */}
          {matchedCompanies.length > 0 && (
            <div className="mb-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-lc-muted">
                <Building2 className="h-3 w-3" />
                Companies
              </div>
              <div className="space-y-0.5">
                {matchedCompanies.map((c) => (
                  <button
                    key={c.slug}
                    onClick={() => {
                      setCommandOpen(false);
                      navigate(`/company/${c.slug}`);
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-lc-hover"
                  >
                    <div className="flex items-center gap-3">
                      <CompanyBadge slug={c.slug} name={c.name} size="sm" />
                      <div>
                        <p className="text-sm font-medium text-lc-text">{c.name}</p>
                        <p className="text-[11px] text-lc-muted">
                          {c.totalCount} questions · {c.easy}E / {c.medium}M / {c.hard}H
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-lc-muted" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Problems Section */}
          {matchedProblems.length > 0 && (
            <div className="border-t border-lc-border pt-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-lc-muted">
                <Code2 className="h-3 w-3" />
                Problems
              </div>
              <div className="space-y-0.5">
                {matchedProblems.map((p) => (
                  <a
                    key={`${p.id}-${p.u}`}
                    href={p.u}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-lc-hover"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-10 shrink-0 font-mono text-[11px] text-lc-muted tabular-nums">
                        {p.id > 0 ? `#${p.id}` : '—'}
                      </span>
                      <span className="truncate text-sm font-medium text-lc-text">{p.t}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden text-[11px] text-lc-muted sm:inline">
                        {p.c.length} co.
                      </span>
                      <DifficultyBadge difficulty={DIFF_MAP[p.d]} />
                      <ExternalLink className="h-3.5 w-3.5 text-lc-muted" />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}

          {trimmed && matchedCompanies.length === 0 && matchedProblems.length === 0 && (
            <div className="px-4 py-10 text-center text-sm text-lc-muted">
              No companies or problems matched “{query}”.
            </div>
          )}

          {!trimmed && (
            <div className="mt-1 border-t border-lc-border px-3 py-2.5 text-[11px] text-lc-muted">
              Tip: Type 2+ characters to search across all {problems?.length?.toLocaleString() || '3,300+'} LeetCode problems.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
