export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export type ProblemStatus = 'solved' | 'attempted';

export interface Problem {
  id: number;
  title: string;
  url: string;
  difficulty: Difficulty;
  acceptance: number;
  frequency: number;
}

export interface TimeframeStats {
  label: string;
  count: number;
  easy: number;
  medium: number;
  hard: number;
  maxFrequency: number;
}

export interface CompanySummary {
  slug: string;
  name: string;
  totalCount: number;
  uniqueCount: number;
  easy: number;
  medium: number;
  hard: number;
  hasRecent: boolean;
  recentCount: number;
  lastUpdatedAt: string;
  lastCommitSha: string;
  lastCommitMessage?: string;
  snapshotLabel?: string | null;
  availableTimeframes: string[];
  timeframes: Record<string, TimeframeStats>;
}

export interface CompanyData {
  slug: string;
  name: string;
  lastUpdatedAt: string;
  lastCommitSha: string;
  lastCommitMessage?: string;
  snapshotLabel?: string | null;
  source: 'snapshot' | 'live';
  fetchedAt?: string;
  availableTimeframes: string[];
  timeframes: Record<string, TimeframeStats>;
  problems: Record<string, Problem[]>;
}

/** Compact tuple returned by public/data/problems.json */
export interface CompactGlobalProblem {
  id: number;
  /** Title */
  t: string;
  /** URL */
  u: string;
  /** Difficulty: 0=Easy, 1=Medium, 2=Hard */
  d: 0 | 1 | 2;
  /** Acceptance % */
  a: number;
  /** Max Frequency % across companies */
  mf: number;
  /** Array of [companySlug, frequency, isRecent30d(0|1)] */
  c: Array<[string, number, 0 | 1]>;
}

export interface MetaInfo {
  upstreamOwner: string;
  upstreamRepo: string;
  upstreamBranch: string;
  upstreamUrl: string;
  upstreamCommitSha: string;
  upstreamCommitDate: string;
  upstreamCommitMessage: string;
  upstreamSnapshotLabel?: string | null;
  upstreamSnapshotDate?: string | null;
  syncedAt: string;
  companyCount: number;
  uniqueProblemCount: number;
  totalEntries: number;
  timeframes: Array<{ key: string; label: string }>;
}

export interface UpstreamCheckState {
  status: 'idle' | 'checking' | 'up-to-date' | 'update-available' | 'error';
  latestCommitSha?: string;
  latestCommitDate?: string;
  latestCommitMessage?: string;
  checkedAt?: string;
  error?: string;
}

export interface TodoProblemItem {
  key: string;
  id: number;
  title: string;
  url: string;
  difficulty: Difficulty;
  acceptance: number;
  companySlug?: string;
  companyName?: string;
  frequency?: number;
  addedAt: string;
}

export interface CustomTodoItem {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
}

export interface UserProgress {
  statuses: Record<string, ProblemStatus>;
  starred: Record<string, boolean>;
  notes: Record<string, string>;
  todoProblems: Record<string, TodoProblemItem>;
  customTodos: CustomTodoItem[];
}

export function getProblemKey(p: { id: number; url: string }): string {
  if (p.id && p.id > 0) return `id:${p.id}`;
  return `url:${p.url.toLowerCase().replace(/\/+$/, '')}`;
}
