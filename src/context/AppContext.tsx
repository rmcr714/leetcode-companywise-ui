import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  CompanySummary,
  MetaInfo,
  ProblemStatus,
  TodoProblemItem,
  UpstreamCheckState,
  UserProgress,
} from '../types';
import {
  exportProgressFile,
  loadProgress,
  parseImportedProgress,
  saveProgress,
} from '../lib/progress';
import {
  checkUpstreamFreshness,
  discoverNewUpstreamCompanies,
  loadCompanies,
  loadMeta,
} from '../lib/upstream';

export interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

interface AppContextValue {
  meta: MetaInfo | null;
  companies: CompanySummary[];
  loading: boolean;
  error: string | null;
  progress: UserProgress;
  solvedCount: number;
  starredCount: number;
  pendingTodoCount: number;
  upstreamCheck: UpstreamCheckState;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  setProblemStatus: (key: string, status: ProblemStatus | null) => void;
  cycleProblemStatus: (key: string) => void;
  toggleStar: (key: string) => void;
  setNote: (key: string, note: string) => void;
  toggleTodoProblem: (item: Omit<TodoProblemItem, 'addedAt'>) => void;
  removeTodoProblem: (key: string) => void;
  addCustomTodo: (text: string) => void;
  toggleCustomTodo: (id: string) => void;
  removeCustomTodo: (id: string) => void;
  clearCompletedTodos: () => void;
  exportProgress: () => void;
  importProgress: (file: File) => Promise<void>;
  resetProgress: () => void;
  refreshUpstreamCheck: (force?: boolean) => Promise<void>;
  scanNewCompanies: () => Promise<number>;
  pushToast: (message: string, tone?: ToastItem['tone']) => void;
  toasts: ToastItem[];
  dismissToast: (id: number) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  registerCompanySummaryUpdate: (slug: string, patch: Partial<CompanySummary>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [meta, setMeta] = useState<MetaInfo | null>(null);
  const [companies, setCompanies] = useState<CompanySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());
  const [upstreamCheck, setUpstreamCheck] = useState<UpstreamCheckState>({ status: 'idle' });
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('cw:theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('cw:theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Global keyboard shortcut: Ctrl/Cmd + K opens command palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist progress changes
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Load initial static snapshot + perform cached upstream check
  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        setLoading(true);
        const [loadedMeta, loadedCompanies] = await Promise.all([loadMeta(), loadCompanies()]);
        if (!active) return;
        setMeta(loadedMeta);
        setCompanies(loadedCompanies);
        setError(null);

        // Background freshness check (cached for 15 min)
        setUpstreamCheck({ status: 'checking' });
        const check = await checkUpstreamFreshness(loadedMeta.upstreamCommitSha, false);
        if (active) setUpstreamCheck(check);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to initialize dataset.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, []);

  const refreshUpstreamCheck = useCallback(
    async (force = true) => {
      if (!meta) return;
      setUpstreamCheck((prev) => ({ ...prev, status: 'checking' }));
      const check = await checkUpstreamFreshness(meta.upstreamCommitSha, force);
      setUpstreamCheck(check);
      if (check.status === 'up-to-date') {
        pushToast('Dataset is already up to date with upstream GitHub repo.', 'success');
      } else if (check.status === 'update-available') {
        pushToast('Newer upstream commits detected! You can refresh any company live.', 'warning');
      } else if (check.status === 'error') {
        pushToast(check.error || 'Could not reach GitHub API.', 'error');
      }
    },
    [meta, pushToast],
  );

  const scanNewCompanies = useCallback(async () => {
    const existing = new Set(companies.map((c) => c.slug));
    const discovered = await discoverNewUpstreamCompanies(existing);
    if (discovered.length > 0) {
      setCompanies((prev) =>
        [...discovered, ...prev].sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name)),
      );
      pushToast(`Found ${discovered.length} new company folder(s) on GitHub!`, 'success');
    } else {
      pushToast('No new company folders found beyond the snapshot.', 'info');
    }
    return discovered.length;
  }, [companies, pushToast]);

  const registerCompanySummaryUpdate = useCallback(
    (slug: string, patch: Partial<CompanySummary>) => {
      setCompanies((prev) =>
        prev.map((c) => (c.slug === slug ? { ...c, ...patch } : c)),
      );
    },
    [],
  );

  const setProblemStatus = useCallback((key: string, status: ProblemStatus | null) => {
    setProgress((prev) => {
      const nextStatuses = { ...prev.statuses };
      if (status === null) delete nextStatuses[key];
      else nextStatuses[key] = status;
      return { ...prev, statuses: nextStatuses };
    });
  }, []);

  const cycleProblemStatus = useCallback((key: string) => {
    setProgress((prev) => {
      const curr = prev.statuses[key];
      const nextStatuses = { ...prev.statuses };
      if (!curr) nextStatuses[key] = 'solved';
      else if (curr === 'solved') nextStatuses[key] = 'attempted';
      else delete nextStatuses[key];
      return { ...prev, statuses: nextStatuses };
    });
  }, []);

  const toggleStar = useCallback((key: string) => {
    setProgress((prev) => {
      const nextStarred = { ...prev.starred };
      if (nextStarred[key]) delete nextStarred[key];
      else nextStarred[key] = true;
      return { ...prev, starred: nextStarred };
    });
  }, []);

  const setNote = useCallback((key: string, note: string) => {
    setProgress((prev) => {
      const nextNotes = { ...prev.notes };
      if (!note.trim()) delete nextNotes[key];
      else nextNotes[key] = note;
      return { ...prev, notes: nextNotes };
    });
  }, []);

  const toggleTodoProblem = useCallback(
    (item: Omit<TodoProblemItem, 'addedAt'>) => {
      setProgress((prev) => {
        const nextTodos = { ...prev.todoProblems };
        if (nextTodos[item.key]) {
          delete nextTodos[item.key];
          pushToast(`Removed "${item.title}" from To-Do list.`, 'info');
        } else {
          nextTodos[item.key] = { ...item, addedAt: new Date().toISOString() };
          pushToast(`Added "${item.title}" to To-Do list.`, 'success');
        }
        return { ...prev, todoProblems: nextTodos };
      });
    },
    [pushToast],
  );

  const removeTodoProblem = useCallback((key: string) => {
    setProgress((prev) => {
      const nextTodos = { ...prev.todoProblems };
      delete nextTodos[key];
      return { ...prev, todoProblems: nextTodos };
    });
  }, []);

  const addCustomTodo = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setProgress((prev) => ({
      ...prev,
      customTodos: [
        {
          id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed,
          done: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.customTodos,
      ],
    }));
  }, []);

  const toggleCustomTodo = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      customTodos: prev.customTodos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    }));
  }, []);

  const removeCustomTodo = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      customTodos: prev.customTodos.filter((t) => t.id !== id),
    }));
  }, []);

  const clearCompletedTodos = useCallback(() => {
    setProgress((prev) => {
      const nextTodos = { ...prev.todoProblems };
      for (const [k] of Object.entries(nextTodos)) {
        if (prev.statuses[k] === 'solved') delete nextTodos[k];
      }
      return {
        ...prev,
        todoProblems: nextTodos,
        customTodos: prev.customTodos.filter((t) => !t.done),
      };
    });
    pushToast('Cleared completed To-Do items.', 'info');
  }, [pushToast]);

  const exportProgress = useCallback(() => {
    exportProgressFile(progress);
    pushToast('Progress exported as JSON backup.', 'success');
  }, [progress, pushToast]);

  const importProgress = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const imported = parseImportedProgress(text);
        setProgress(imported);
        const solved = Object.values(imported.statuses).filter((s) => s === 'solved').length;
        pushToast(`Imported progress (${solved} solved problems).`, 'success');
      } catch {
        pushToast('Invalid backup JSON file.', 'error');
      }
    },
    [pushToast],
  );

  const resetProgress = useCallback(() => {
    setProgress({
      statuses: {},
      starred: {},
      notes: {},
      todoProblems: {},
      customTodos: [],
    });
    pushToast('Local progress cleared.', 'info');
  }, [pushToast]);

  const solvedCount = useMemo(
    () => Object.values(progress.statuses).filter((s) => s === 'solved').length,
    [progress.statuses],
  );

  const starredCount = useMemo(
    () => Object.values(progress.starred).filter(Boolean).length,
    [progress.starred],
  );

  const pendingTodoCount = useMemo(() => {
    const pendingProblems = Object.keys(progress.todoProblems).filter(
      (k) => progress.statuses[k] !== 'solved',
    ).length;
    const pendingTasks = progress.customTodos.filter((t) => !t.done).length;
    return pendingProblems + pendingTasks;
  }, [progress.todoProblems, progress.statuses, progress.customTodos]);

  const value = useMemo<AppContextValue>(
    () => ({
      meta,
      companies,
      loading,
      error,
      progress,
      solvedCount,
      starredCount,
      pendingTodoCount,
      upstreamCheck,
      theme,
      toggleTheme,
      setProblemStatus,
      cycleProblemStatus,
      toggleStar,
      setNote,
      toggleTodoProblem,
      removeTodoProblem,
      addCustomTodo,
      toggleCustomTodo,
      removeCustomTodo,
      clearCompletedTodos,
      exportProgress,
      importProgress,
      resetProgress,
      refreshUpstreamCheck,
      scanNewCompanies,
      pushToast,
      toasts,
      dismissToast,
      commandOpen,
      setCommandOpen,
      registerCompanySummaryUpdate,
    }),
    [
      meta,
      companies,
      loading,
      error,
      progress,
      solvedCount,
      starredCount,
      pendingTodoCount,
      upstreamCheck,
      theme,
      toggleTheme,
      setProblemStatus,
      cycleProblemStatus,
      toggleStar,
      setNote,
      toggleTodoProblem,
      removeTodoProblem,
      addCustomTodo,
      toggleCustomTodo,
      removeCustomTodo,
      clearCompletedTodos,
      exportProgress,
      importProgress,
      resetProgress,
      refreshUpstreamCheck,
      scanNewCompanies,
      pushToast,
      toasts,
      dismissToast,
      commandOpen,
      registerCompanySummaryUpdate,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
