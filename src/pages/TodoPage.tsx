import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  ListTodo,
  Plus,
  Star,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { CompactGlobalProblem, Difficulty, TodoProblemItem } from '../types';
import { getProblemKey } from '../types';
import { formatRelativeTime } from '../lib/format';
import { loadGlobalProblems } from '../lib/upstream';
import { DifficultyBadge } from '../components/DifficultyBadge';
import { FrequencyBar } from '../components/FrequencyBar';

type ReviewTab = 'todo' | 'starred' | 'attempted' | 'notes';
const DIFF_LABELS: Difficulty[] = ['Easy', 'Medium', 'Hard'];

export function TodoPage() {
  const {
    progress,
    companies,
    cycleProblemStatus,
    toggleStar,
    setNote,
    toggleTodoProblem,
    removeTodoProblem,
    addCustomTodo,
    toggleCustomTodo,
    removeCustomTodo,
    clearCompletedTodos,
    pendingTodoCount,
  } = useApp();

  const [tab, setTab] = useState<ReviewTab>('todo');
  const [newTask, setNewTask] = useState('');
  const [expandedNoteKey, setExpandedNoteKey] = useState<string | null>(null);
  const [globalProblems, setGlobalProblems] = useState<CompactGlobalProblem[] | null>(null);
  const [loadingGlobal, setLoadingGlobal] = useState(false);

  const companyNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of companies) map.set(c.slug, c.name);
    return map;
  }, [companies]);

  // Lazy-load global problem index ONLY when inspecting Starred/Attempted/Notes tabs
  useEffect(() => {
    if (tab === 'todo' || globalProblems) return;
    let active = true;
    setLoadingGlobal(true);
    loadGlobalProblems()
      .then((data) => {
        if (active) setGlobalProblems(data);
      })
      .finally(() => {
        if (active) setLoadingGlobal(false);
      });
    return () => {
      active = false;
    };
  }, [tab, globalProblems]);

  const todoProblemList = useMemo(
    () =>
      Object.values(progress.todoProblems).sort(
        (a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt),
      ),
    [progress.todoProblems],
  );

  const pendingProblems = useMemo(
    () => todoProblemList.filter((p) => progress.statuses[p.key] !== 'solved'),
    [todoProblemList, progress.statuses],
  );
  const completedProblems = useMemo(
    () => todoProblemList.filter((p) => progress.statuses[p.key] === 'solved'),
    [todoProblemList, progress.statuses],
  );

  const pendingTasks = useMemo(
    () => progress.customTodos.filter((t) => !t.done),
    [progress.customTodos],
  );
  const completedTasks = useMemo(
    () => progress.customTodos.filter((t) => t.done),
    [progress.customTodos],
  );

  const completedCount = completedProblems.length + completedTasks.length;

  const starredCount = useMemo(
    () => Object.values(progress.starred).filter(Boolean).length,
    [progress.starred],
  );
  const attemptedCount = useMemo(
    () => Object.values(progress.statuses).filter((s) => s === 'attempted').length,
    [progress.statuses],
  );
  const notesCount = useMemo(
    () => Object.values(progress.notes).filter((n) => n.trim()).length,
    [progress.notes],
  );

  // Build resolved list for Starred / Attempted / Notes tabs
  const resolvedReviewItems = useMemo<TodoProblemItem[]>(() => {
    if (tab === 'todo' || !globalProblems) return [];
    const items: TodoProblemItem[] = [];
    for (const p of globalProblems) {
      const key = getProblemKey({ id: p.id, url: p.u });
      const include =
        (tab === 'starred' && Boolean(progress.starred[key])) ||
        (tab === 'attempted' && progress.statuses[key] === 'attempted') ||
        (tab === 'notes' && Boolean(progress.notes[key]?.trim()));
      if (!include) continue;

      const existing = progress.todoProblems[key];
      const topCompany = p.c[0];
      items.push(
        existing || {
          key,
          id: p.id,
          title: p.t,
          url: p.u,
          difficulty: DIFF_LABELS[p.d],
          acceptance: p.a,
          companySlug: topCompany?.[0],
          companyName: topCompany ? companyNameMap.get(topCompany[0]) || topCompany[0] : undefined,
          frequency: topCompany?.[1],
          addedAt: '',
        },
      );
    }
    return items;
  }, [tab, globalProblems, progress, companyNameMap]);

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;
    addCustomTodo(newTask);
    setNewTask('');
  };

  const renderProblemCard = (item: TodoProblemItem, showRemoveFromTodo: boolean) => {
    const status = progress.statuses[item.key];
    const isStarred = Boolean(progress.starred[item.key]);
    const inTodo = Boolean(progress.todoProblems[item.key]);
    const note = progress.notes[item.key] || '';
    const noteOpen = expandedNoteKey === item.key;

    return (
      <div
        key={item.key}
        className={`rounded-2xl border bg-lc-surface p-4 shadow-card transition-colors ${
          status === 'solved' ? 'border-emerald-500/25 opacity-80' : 'border-lc-border'
        }`}
      >
        <div className="flex items-start gap-3">
          <button
            onClick={() => cycleProblemStatus(item.key)}
            title={
              status === 'solved'
                ? 'Solved (click to mark attempted)'
                : status === 'attempted'
                  ? 'Attempted (click to clear)'
                  : 'Click to mark solved'
            }
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all ${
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

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 text-sm font-semibold hover:text-amber-400 ${
                  status === 'solved' ? 'text-lc-secondary line-through' : 'text-lc-text'
                }`}
              >
                {item.id > 0 && (
                  <span className="font-mono text-xs font-normal text-lc-muted">#{item.id}</span>
                )}
                <span>{item.title}</span>
                <ExternalLink className="h-3 w-3 shrink-0 text-lc-muted" />
              </a>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <DifficultyBadge difficulty={item.difficulty} />
              <span className="font-mono text-[11px] tabular-nums text-lc-muted">
                {item.acceptance.toFixed(1)}%
              </span>
              {item.companySlug && (
                <Link
                  to={`/company/${encodeURIComponent(item.companySlug)}?q=${encodeURIComponent(item.title)}`}
                  className="inline-flex items-center gap-1 rounded-md border border-lc-border bg-lc-elevated px-2 py-0.5 text-[11px] font-medium text-lc-secondary hover:border-amber-500/40 hover:text-lc-text"
                >
                  {item.companyName || item.companySlug}
                </Link>
              )}
              {typeof item.frequency === 'number' && item.frequency > 0 && (
                <FrequencyBar value={item.frequency} size="compact" />
              )}
              {item.addedAt && (
                <span className="text-[11px] text-lc-muted">
                  added {formatRelativeTime(item.addedAt)}
                </span>
              )}
            </div>

            {note && !noteOpen && (
              <p className="mt-2 rounded-lg bg-lc-elevated/60 px-2.5 py-1.5 text-xs text-lc-secondary">
                {note}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {!showRemoveFromTodo && (
              <button
                onClick={() =>
                  toggleTodoProblem({
                    key: item.key,
                    id: item.id,
                    title: item.title,
                    url: item.url,
                    difficulty: item.difficulty,
                    acceptance: item.acceptance,
                    companySlug: item.companySlug,
                    companyName: item.companyName,
                    frequency: item.frequency,
                  })
                }
                title={inTodo ? 'Remove from To-Do' : 'Add to To-Do'}
                className={`rounded-lg p-1.5 transition-colors ${
                  inTodo
                    ? 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'
                    : 'text-lc-muted hover:bg-lc-elevated hover:text-lc-text'
                }`}
              >
                <ListTodo className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={() => toggleStar(item.key)}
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
              onClick={() => setExpandedNoteKey(noteOpen ? null : item.key)}
              title={note ? 'Edit note' : 'Add note'}
              className={`rounded-lg p-1.5 transition-colors ${
                note || noteOpen
                  ? 'text-sky-500 hover:bg-sky-500/10 dark:text-sky-400'
                  : 'text-lc-muted hover:bg-lc-elevated hover:text-lc-text'
              }`}
            >
              <StickyNote className="h-3.5 w-3.5" />
            </button>
            {showRemoveFromTodo && (
              <button
                onClick={() => removeTodoProblem(item.key)}
                title="Remove from To-Do list"
                className="rounded-lg p-1.5 text-lc-muted transition-colors hover:bg-rose-500/10 hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {noteOpen && (
          <div className="mt-3 border-t border-lc-border pt-3">
            <textarea
              value={note}
              onChange={(e) => setNote(item.key, e.target.value)}
              placeholder="Write key intuition, complexity, or edge cases..."
              rows={2}
              className="w-full resize-y rounded-xl border border-lc-border bg-lc-bg px-3 py-2 text-xs text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none"
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
      {/* Header Card */}
      <section className="rounded-3xl border border-lc-border bg-lc-surface p-6 shadow-card">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              <ListTodo className="h-3 w-3" />
              Saved in localStorage
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-lc-text sm:text-3xl">
              Study To-Do & Review
            </h1>
            <p className="mt-1 text-sm text-lc-secondary">
              Queue problems from any company list and add personal study tasks. Everything stays private in your browser and exports with your JSON backup.
            </p>
          </div>
          <div className="shrink-0 rounded-2xl border border-lc-border bg-lc-bg/70 px-4 py-3 text-center">
            <p className="font-mono text-2xl font-bold tabular-nums text-lc-text">
              {pendingTodoCount}
            </p>
            <p className="text-[10px] font-medium uppercase tracking-wider text-lc-muted">
              Pending
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-lc-border bg-lc-bg/70 p-1">
            {(
              [
                { id: 'todo', label: 'To-Do', count: pendingTodoCount },
                { id: 'starred', label: 'Starred', count: starredCount },
                { id: 'attempted', label: 'Attempted', count: attemptedCount },
                { id: 'notes', label: 'Notes', count: notesCount },
              ] as Array<{ id: ReviewTab; label: string; count: number }>
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-lc-elevated text-lc-text shadow-sm ring-1 ring-lc-border-strong'
                      : 'text-lc-secondary hover:text-lc-text'
                  }`}
                >
                  <span>{item.label}</span>
                  <span className="rounded-full bg-lc-surface px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-lc-muted">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          {tab === 'todo' && completedCount > 0 && (
            <button
              onClick={clearCompletedTodos}
              className="inline-flex items-center gap-1.5 rounded-xl border border-lc-border px-3 py-1.5 text-xs font-medium text-lc-secondary transition-colors hover:border-rose-500/40 hover:text-rose-400"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Clear completed ({completedCount})
            </button>
          )}
        </div>
      </section>

      {tab === 'todo' ? (
        <div className="mt-6 space-y-6">
          {/* Custom Study Tasks */}
          <section className="rounded-2xl border border-lc-border bg-lc-surface p-5 shadow-card">
            <h2 className="text-sm font-semibold text-lc-text">Custom Study Tasks</h2>
            <form onSubmit={handleAddTask} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="e.g. Revise Dijkstra template, practice 3 DP mediums..."
                className="h-10 flex-1 rounded-xl border border-lc-border bg-lc-bg/80 px-3.5 text-sm text-lc-text placeholder:text-lc-muted focus:border-amber-500/50 focus:outline-none focus:ring-2 focus:ring-amber-500/15"
              />
              <button
                type="submit"
                disabled={!newTask.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            {(pendingTasks.length > 0 || completedTasks.length > 0) && (
              <ul className="mt-4 space-y-2">
                {[...pendingTasks, ...completedTasks].map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-xl border border-lc-border bg-lc-bg/50 px-3.5 py-2.5"
                  >
                    <button
                      onClick={() => toggleCustomTodo(task.id)}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        task.done
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-400'
                          : 'border-lc-border-strong text-transparent hover:border-amber-500/60'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                    <span
                      className={`flex-1 text-sm ${
                        task.done ? 'text-lc-muted line-through' : 'text-lc-text'
                      }`}
                    >
                      {task.text}
                    </span>
                    <button
                      onClick={() => removeCustomTodo(task.id)}
                      aria-label="Delete task"
                      className="rounded-lg p-1 text-lc-muted transition-colors hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Queued LeetCode Problems */}
          <section>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className="text-sm font-semibold text-lc-text">
                Queued Problems ({pendingProblems.length} pending)
              </h2>
              <Link to="/" className="text-xs font-medium text-amber-600 hover:underline dark:text-amber-400">
                Browse companies →
              </Link>
            </div>

            {pendingProblems.length === 0 && completedProblems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-lc-border-strong bg-lc-surface/60 px-6 py-14 text-center">
                <ListTodo className="mx-auto h-7 w-7 text-lc-muted" />
                <p className="mt-3 text-sm font-medium text-lc-text">No problems queued yet</p>
                <p className="mt-1 text-xs text-lc-muted">
                  Click the <ListTodo className="inline h-3.5 w-3.5" /> icon next to any problem inside a company list or All Problems to add it here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingProblems.map((item) => renderProblemCard(item, true))}
                {completedProblems.length > 0 && (
                  <div className="pt-4">
                    <p className="mb-2.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-lc-muted">
                      Completed ({completedProblems.length})
                    </p>
                    <div className="space-y-2">
                      {completedProblems.map((item) => renderProblemCard(item, true))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="mt-6 space-y-2.5">
          {loadingGlobal ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="skeleton h-20 rounded-2xl border border-lc-border" />
              ))}
            </div>
          ) : resolvedReviewItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-lc-border-strong bg-lc-surface/60 px-6 py-14 text-center">
              <p className="text-sm font-medium text-lc-text">
                Nothing in {tab === 'starred' ? 'Starred' : tab === 'attempted' ? 'Attempted' : 'Notes'} yet.
              </p>
              <p className="mt-1 text-xs text-lc-muted">
                Mark problems as you study and they'll automatically show up here.
              </p>
            </div>
          ) : (
            resolvedReviewItems.map((item) => renderProblemCard(item, false))
          )}
        </section>
      )}
    </div>
  );
}
