export const UPSTREAM_OWNER = 'snehasishroy';
export const UPSTREAM_REPO = 'leetcode-companywise-interview-questions';
export const UPSTREAM_BRANCH = 'master';
export const UPSTREAM_URL = `https://github.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}`;

export const TIMEFRAME_ORDER = [
  'thirty-days',
  'three-months',
  'six-months',
  'more-than-six-months',
  'all',
];

export const TIMEFRAME_LABELS: Record<string, string> = {
  'thirty-days': '30 Days',
  'three-months': '3 Months',
  'six-months': '6 Months',
  'more-than-six-months': '> 6 Months',
  all: 'All Time',
};

export const TOP_COMPANY_SLUGS = new Set([
  'google',
  'amazon',
  'meta',
  'microsoft',
  'apple',
  'netflix',
  'uber',
  'bloomberg',
  'goldman-sachs',
  'adobe',
  'atlassian',
  'oracle',
  'salesforce',
  'linkedin',
  'stripe',
  'airbnb',
  'doordash',
  'nvidia',
  'citadel',
  'jane-street',
  'databricks',
  'snowflake',
  'paypal',
  'intuit',
  'flipkart',
  'phonepe',
  'walmart-labs',
  'walmart',
  'coinbase',
  'de-shaw',
  'rubrik',
  'servicenow',
]);

export function formatTimeframeLabel(key: string): string {
  if (TIMEFRAME_LABELS[key]) return TIMEFRAME_LABELS[key];
  return key
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Unknown';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return 'Unknown';
  const diffSec = Math.round((Date.now() - ts) / 1000);
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'yesterday';
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth < 12) return `${diffMonth}mo ago`;
  const diffYear = Math.floor(diffDay / 365);
  return `${diffYear}y ago`;
}

export function formatExactDate(isoDate?: string): string {
  if (!isoDate) return 'Unknown date';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown date';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(isoDate?: string): string {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const AVATAR_PALETTES = [
  'from-amber-500/25 to-orange-600/25 text-amber-400 border-amber-500/30',
  'from-sky-500/25 to-blue-600/25 text-sky-400 border-sky-500/30',
  'from-emerald-500/25 to-teal-600/25 text-emerald-400 border-emerald-500/30',
  'from-violet-500/25 to-purple-600/25 text-violet-400 border-violet-500/30',
  'from-rose-500/25 to-pink-600/25 text-rose-400 border-rose-500/30',
  'from-cyan-500/25 to-teal-600/25 text-cyan-400 border-cyan-500/30',
  'from-indigo-500/25 to-blue-600/25 text-indigo-400 border-indigo-500/30',
  'from-fuchsia-500/25 to-purple-600/25 text-fuchsia-400 border-fuchsia-500/30',
];

export function getCompanyAvatarClass(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTES[hash % AVATAR_PALETTES.length];
}

export function getCompanyInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function getCompanyCsvUrl(slug: string, timeframe: string): string {
  return `https://github.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/blob/${UPSTREAM_BRANCH}/${encodeURIComponent(slug)}/${encodeURIComponent(timeframe)}.csv`;
}

export function getCompanyRawCsvUrl(slug: string, timeframe: string): string {
  return `https://raw.githubusercontent.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/${UPSTREAM_BRANCH}/${encodeURIComponent(slug)}/${encodeURIComponent(timeframe)}.csv`;
}

export function getCompanyFolderUrl(slug: string): string {
  return `https://github.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}/tree/${UPSTREAM_BRANCH}/${encodeURIComponent(slug)}`;
}

export function formatCompanyName(slug: string): string {
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => (part.length <= 2 ? part.toUpperCase() : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
}

export function extractSnapshotLabelFromMessage(
  message?: string,
  commitDateIso?: string,
): string | null {
  if (!message) return null;
  const match = message.match(/as\s+of\s+([^.\n(]+)/i);
  if (!match) return null;
  let label = match[1].trim();
  if (!/\b20\d{2}\b/.test(label) && commitDateIso) {
    const year = new Date(commitDateIso).getFullYear();
    if (Number.isFinite(year)) label = `${label} ${year}`;
  }
  return label;
}
