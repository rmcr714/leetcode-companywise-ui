import type {
  CompanyData,
  CompanySummary,
  CompactGlobalProblem,
  MetaInfo,
  Problem,
  UpstreamCheckState,
} from '../types';
import { computeTimeframeStats, parseProblemsCsv } from './csv';
import {
  TIMEFRAME_ORDER,
  UPSTREAM_BRANCH,
  UPSTREAM_OWNER,
  UPSTREAM_REPO,
  extractSnapshotLabelFromMessage,
  formatCompanyName,
  formatTimeframeLabel,
  getCompanyRawCsvUrl,
} from './format';

const BASE = import.meta.env.BASE_URL || '/';
const UPSTREAM_CHECK_CACHE_KEY = 'cw:upstream-check:v1';
const UPSTREAM_CHECK_TTL_MS = 15 * 60 * 1000; // 15 minutes
const LIVE_COMPANY_CACHE_PREFIX = 'cw:live-csv:v1:';
const LIVE_COMPANY_TTL_MS = 30 * 60 * 1000; // 30 minutes

const memoryCache = {
  meta: null as MetaInfo | null,
  companies: null as CompanySummary[] | null,
  problems: null as CompactGlobalProblem[] | null,
  companyMap: new Map<string, CompanyData>(),
};

export async function loadMeta(): Promise<MetaInfo> {
  if (memoryCache.meta) return memoryCache.meta;
  const res = await fetch(`${BASE}data/meta.json`);
  if (!res.ok) {
    throw new Error('Could not load dataset metadata. Run `npm run sync` to populate snapshot.');
  }
  const data = (await res.json()) as MetaInfo;
  memoryCache.meta = data;
  return data;
}

export async function loadCompanies(): Promise<CompanySummary[]> {
  if (memoryCache.companies) return memoryCache.companies;
  const res = await fetch(`${BASE}data/companies.json`);
  if (!res.ok) throw new Error('Could not load company index.');
  const data = (await res.json()) as CompanySummary[];
  memoryCache.companies = data;
  return data;
}

export async function loadGlobalProblems(): Promise<CompactGlobalProblem[]> {
  if (memoryCache.problems) return memoryCache.problems;
  const res = await fetch(`${BASE}data/problems.json`);
  if (!res.ok) throw new Error('Could not load global problems index.');
  const data = (await res.json()) as CompactGlobalProblem[];
  memoryCache.problems = data;
  return data;
}

export async function loadCompanySnapshot(slug: string): Promise<CompanyData> {
  const cached = memoryCache.companyMap.get(slug);
  if (cached) return cached;

  // Check if a fresh live cache exists in localStorage first
  const liveCached = readLiveCompanyCache(slug);
  if (liveCached) {
    memoryCache.companyMap.set(slug, liveCached);
    return liveCached;
  }

  const res = await fetch(`${BASE}data/companies/${encodeURIComponent(slug)}.json`);
  if (!res.ok) {
    // Graceful fallback: try fetching live directly from GitHub!
    return refreshCompanyLive(slug, TIMEFRAME_ORDER);
  }
  const data = (await res.json()) as CompanyData;
  memoryCache.companyMap.set(slug, data);
  return data;
}

interface LiveCachePayload {
  cachedAt: number;
  data: CompanyData;
}

function readLiveCompanyCache(slug: string): CompanyData | null {
  try {
    const raw = localStorage.getItem(`${LIVE_COMPANY_CACHE_PREFIX}${slug}`);
    if (!raw) return null;
    const payload = JSON.parse(raw) as LiveCachePayload;
    if (Date.now() - payload.cachedAt > LIVE_COMPANY_TTL_MS) return null;
    return payload.data;
  } catch {
    return null;
  }
}

function writeLiveCompanyCache(slug: string, data: CompanyData): void {
  try {
    const payload: LiveCachePayload = { cachedAt: Date.now(), data };
    localStorage.setItem(`${LIVE_COMPANY_CACHE_PREFIX}${slug}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLiveCompanyCache(slug: string): void {
  try {
    localStorage.removeItem(`${LIVE_COMPANY_CACHE_PREFIX}${slug}`);
    memoryCache.companyMap.delete(slug);
  } catch {
    // ignore
  }
}

/**
 * Fetches live CSVs directly from raw.githubusercontent.com (no 60 req/hr API rate limit!)
 * and checks latest commit date for that company folder if available.
 */
export async function refreshCompanyLive(
  slug: string,
  candidateTimeframes: string[] = TIMEFRAME_ORDER,
): Promise<CompanyData> {
  const uniqueTfs = [...new Set(candidateTimeframes)];
  const fetchedEntries = await Promise.all(
    uniqueTfs.map(async (tf) => {
      try {
        const res = await fetch(getCompanyRawCsvUrl(slug, tf), { cache: 'no-store' });
        if (!res.ok) return null;
        const text = await res.text();
        const problems = parseProblemsCsv(text);
        if (problems.length === 0) return null;
        return { tf, problems };
      } catch {
        return null;
      }
    }),
  );

  const problemsByTf: Record<string, Problem[]> = {};
  const statsByTf: Record<string, ReturnType<typeof computeTimeframeStats>> = {};
  const availableTimeframes: string[] = [];

  for (const entry of fetchedEntries) {
    if (!entry) continue;
    availableTimeframes.push(entry.tf);
    problemsByTf[entry.tf] = entry.problems;
    statsByTf[entry.tf] = computeTimeframeStats(entry.tf, entry.problems);
  }

  availableTimeframes.sort((a, b) => {
    const ia = TIMEFRAME_ORDER.indexOf(a);
    const ib = TIMEFRAME_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  if (availableTimeframes.length === 0) {
    throw new Error(`No live CSV files found on GitHub for "${slug}".`);
  }

  // Try fetching latest commit timestamp & message for this folder (best effort, never fails refresh)
  let lastUpdatedAt = new Date().toISOString();
  let lastCommitSha = 'live';
  let lastCommitMessage: string | undefined;
  try {
    const commitRes = await fetch(
      `https://api.github.com/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/commits?path=${encodeURIComponent(slug)}&per_page=1&sha=${UPSTREAM_BRANCH}`,
    );
    if (commitRes.ok) {
      const commits = (await commitRes.json()) as Array<{
        sha?: string;
        commit?: {
          message?: string;
          committer?: { date?: string };
          author?: { date?: string };
        };
      }>;
      if (commits[0]) {
        lastCommitSha = commits[0].sha?.slice(0, 7) || 'live';
        lastUpdatedAt =
          commits[0].commit?.committer?.date || commits[0].commit?.author?.date || lastUpdatedAt;
        lastCommitMessage = (commits[0].commit?.message || '').split('\n')[0] || undefined;
      }
    }
  } catch {
    // Non-fatal
  }

  const snapshotLabel =
    extractSnapshotLabelFromMessage(lastCommitMessage, lastUpdatedAt) ||
    memoryCache.meta?.upstreamSnapshotLabel ||
    null;

  const existingSummary = memoryCache.companies?.find((c) => c.slug === slug);
  const companyData: CompanyData = {
    slug,
    name: existingSummary?.name || formatCompanyName(slug),
    lastUpdatedAt,
    lastCommitSha,
    lastCommitMessage,
    snapshotLabel,
    source: 'live',
    fetchedAt: new Date().toISOString(),
    availableTimeframes,
    timeframes: statsByTf,
    problems: problemsByTf,
  };

  memoryCache.companyMap.set(slug, companyData);
  writeLiveCompanyCache(slug, companyData);
  return companyData;
}

interface UpstreamCachePayload {
  cachedAt: number;
  state: UpstreamCheckState;
}

export async function checkUpstreamFreshness(
  snapshotSha: string,
  force = false,
): Promise<UpstreamCheckState> {
  if (!force) {
    try {
      const raw = localStorage.getItem(UPSTREAM_CHECK_CACHE_KEY);
      if (raw) {
        const payload = JSON.parse(raw) as UpstreamCachePayload;
        if (Date.now() - payload.cachedAt < UPSTREAM_CHECK_TTL_MS && payload.state) {
          return recomputeCheckStatus(payload.state, snapshotSha);
        }
      }
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetch(
      `https://api.github.com/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/commits?per_page=1&sha=${UPSTREAM_BRANCH}`,
      {
        headers: { Accept: 'application/vnd.github+json' },
      },
    );
    if (!res.ok) {
      if (res.status === 403 || res.status === 429) {
        return {
          status: 'error',
          checkedAt: new Date().toISOString(),
          error: 'GitHub API rate limit reached. Live CSV refresh still works anytime.',
        };
      }
      throw new Error(`GitHub returned ${res.status}`);
    }
    const commits = (await res.json()) as Array<{
      sha: string;
      commit?: {
        message?: string;
        committer?: { date?: string };
        author?: { date?: string };
      };
    }>;
    const latest = commits[0];
    if (!latest?.sha) {
      throw new Error('Empty commit list from GitHub');
    }

    const state: UpstreamCheckState = {
      status:
        latest.sha.toLowerCase() === snapshotSha.toLowerCase()
          ? 'up-to-date'
          : 'update-available',
      latestCommitSha: latest.sha,
      latestCommitDate:
        latest.commit?.committer?.date || latest.commit?.author?.date || new Date().toISOString(),
      latestCommitMessage: (latest.commit?.message || '').split('\n')[0],
      checkedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(
        UPSTREAM_CHECK_CACHE_KEY,
        JSON.stringify({ cachedAt: Date.now(), state }),
      );
    } catch {
      // ignore
    }
    return state;
  } catch (err) {
    return {
      status: 'error',
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : 'Unable to reach GitHub right now.',
    };
  }
}

function recomputeCheckStatus(state: UpstreamCheckState, snapshotSha: string): UpstreamCheckState {
  if (!state.latestCommitSha) return state;
  return {
    ...state,
    status:
      state.latestCommitSha.toLowerCase() === snapshotSha.toLowerCase()
        ? 'up-to-date'
        : 'update-available',
  };
}

/**
 * Checks GitHub Contents API for any brand-new company folders added after the snapshot.
 */
export async function discoverNewUpstreamCompanies(
  existingSlugs: Set<string>,
): Promise<CompanySummary[]> {
  const res = await fetch(
    `https://api.github.com/repos/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/contents?ref=${UPSTREAM_BRANCH}`,
  );
  if (!res.ok) {
    throw new Error(`Could not scan upstream folders (HTTP ${res.status}).`);
  }
  const entries = (await res.json()) as Array<{ name: string; type: string }>;
  const newDirs = entries.filter(
    (e) => e.type === 'dir' && !e.name.startsWith('.') && !existingSlugs.has(e.name),
  );

  return newDirs.map((dir) => ({
    slug: dir.name,
    name: formatCompanyName(dir.name),
    totalCount: 0,
    uniqueCount: 0,
    easy: 0,
    medium: 0,
    hard: 0,
    hasRecent: false,
    recentCount: 0,
    lastUpdatedAt: new Date().toISOString(),
    lastCommitSha: 'live',
    availableTimeframes: [...TIMEFRAME_ORDER],
    timeframes: Object.fromEntries(
      TIMEFRAME_ORDER.map((tf) => [
        tf,
        { label: formatTimeframeLabel(tf), count: 0, easy: 0, medium: 0, hard: 0, maxFrequency: 0 },
      ]),
    ),
  }));
}
