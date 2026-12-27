import type { ProblemStatus, UserProgress } from '../types';

const STORAGE_KEY = 'cw:progress:v1';

const DEFAULT_PROGRESS: UserProgress = {
  statuses: {},
  starred: {},
  notes: {},
};

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    return {
      statuses: parsed.statuses && typeof parsed.statuses === 'object' ? parsed.statuses : {},
      starred: parsed.starred && typeof parsed.starred === 'object' ? parsed.starred : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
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
    version: 1,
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
      if (v === 'solved' || v === 'attempted') statuses[k] = v;
    }
  }
  if (source.starred && typeof source.starred === 'object') {
    for (const [k, v] of Object.entries(source.starred)) {
      if (v === true) starred[k] = true;
    }
  }
  if (source.notes && typeof source.notes === 'object') {
    for (const [k, v] of Object.entries(source.notes)) {
      if (typeof v === 'string' && v.trim()) notes[k] = v;
    }
  }

  return { statuses, starred, notes };
}
