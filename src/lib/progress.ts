import type { CustomTodoItem, ProblemStatus, TodoProblemItem, UserProgress } from '../types';

const STORAGE_KEY = 'cw:progress:v1';
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isSafeKey(key: string): boolean {
  return Boolean(key) && !FORBIDDEN_KEYS.has(key);
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const DEFAULT_PROGRESS: UserProgress = {
  statuses: {},
  starred: {},
  notes: {},
  todoProblems: {},
  customTodos: [],
};

function sanitizeTodoProblems(raw: unknown): Record<string, TodoProblemItem> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<string, TodoProblemItem> = {};
  for (const [k, v] of Object.entries(raw as Record<string, Partial<TodoProblemItem>>)) {
    if (!isSafeKey(k) || !v || typeof v !== 'object' || !v.title || !isSafeHttpUrl(v.url)) continue;
    const diff = v.difficulty === 'Easy' || v.difficulty === 'Hard' ? v.difficulty : 'Medium';
    result[k] = {
      key: typeof v.key === 'string' ? v.key : k,
      id: typeof v.id === 'number' && Number.isFinite(v.id) ? v.id : 0,
      title: String(v.title),
      url: String(v.url),
      difficulty: diff,
      acceptance: typeof v.acceptance === 'number' && Number.isFinite(v.acceptance) ? v.acceptance : 0,
      companySlug: typeof v.companySlug === 'string' ? v.companySlug : undefined,
      companyName: typeof v.companyName === 'string' ? v.companyName : undefined,
      frequency: typeof v.frequency === 'number' && Number.isFinite(v.frequency) ? v.frequency : undefined,
      addedAt: typeof v.addedAt === 'string' ? v.addedAt : new Date().toISOString(),
    };
  }
  return result;
}

function sanitizeCustomTodos(raw: unknown): CustomTodoItem[] {
  if (!Array.isArray(raw)) return [];
  const items: CustomTodoItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Partial<CustomTodoItem>;
    if (typeof e.id !== 'string' || typeof e.text !== 'string' || !e.text.trim()) continue;
    items.push({
      id: e.id,
      text: e.text.trim(),
      done: Boolean(e.done),
      createdAt: typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
    });
  }
  return items;
}

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      statuses: parsed.statuses && typeof parsed.statuses === 'object' ? parsed.statuses : {},
      starred: parsed.starred && typeof parsed.starred === 'object' ? parsed.starred : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      todoProblems: sanitizeTodoProblems(parsed.todoProblems),
      customTodos: sanitizeCustomTodos(parsed.customTodos),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function exportProgressFile(progress: UserProgress): void {
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    app: 'CompanyWise LeetCode Tracker',
    progress,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `companywise-progress-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedProgress(text: string): UserProgress {
  const parsed = JSON.parse(text) as { progress?: Partial<UserProgress> } & Partial<UserProgress>;
  const source = parsed.progress ?? parsed;
  const statuses: Record<string, ProblemStatus> = {};
  const starred: Record<string, boolean> = {};
  const notes: Record<string, string> = {};

  if (source.statuses && typeof source.statuses === 'object') {
    for (const [k, v] of Object.entries(source.statuses)) {
      if (isSafeKey(k) && (v === 'solved' || v === 'attempted')) statuses[k] = v;
    }
  }
  if (source.starred && typeof source.starred === 'object') {
    for (const [k, v] of Object.entries(source.starred)) {
      if (isSafeKey(k) && v === true) starred[k] = true;
    }
  }
  if (source.notes && typeof source.notes === 'object') {
    for (const [k, v] of Object.entries(source.notes)) {
      if (isSafeKey(k) && typeof v === 'string' && v.trim()) notes[k] = v;
    }
  }

  return {
    statuses,
    starred,
    notes,
    todoProblems: sanitizeTodoProblems(source.todoProblems),
    customTodos: sanitizeCustomTodos(source.customTodos),
  };
}
