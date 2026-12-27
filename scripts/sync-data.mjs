import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const COMPANIES_OUT_DIR = path.join(OUT_DIR, 'companies');
const CACHE_DIR = path.join(ROOT, '.cache', 'upstream-repo');

const UPSTREAM_OWNER = 'snehasishroy';
const UPSTREAM_REPO = 'leetcode-companywise-interview-questions';
const UPSTREAM_BRANCH = 'master';
const UPSTREAM_GIT_URL = `https://github.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}.git`;

const KNOWN_TIMEFRAME_ORDER = [
  'thirty-days',
  'three-months',
  'six-months',
  'more-than-six-months',
  'all',
];

const TIMEFRAME_LABELS = {
  'thirty-days': '30 Days',
  'three-months': '3 Months',
  'six-months': '6 Months',
  'more-than-six-months': '> 6 Months',
  all: 'All Time',
};

const ACRONYMS = new Set([
  'ai', 'amd', 'aws', 'bny', 'cgm', 'db', 'de', 'dji', 'dxc', 'ea', 'ey',
  'ge', 'gmi', 'hp', 'hpe', 'hsbc', 'ibm', 'icici', 'idfc', 'iit', 'ipg',
  'itc', 'jio', 'jp', 'jpmorgan', 'kpmg', 'lg', 'meta', 'ml', 'npci', 'ntt',
  'nvidia', 'okx', 'ola', 'oyo', 'palo', 'pnb', 'pwc', 'rbi', 'sap', 'sas',
  'sbi', 'sgi', 'tcs', 'ti', 'ubs', 'ukg', 'usaa', 'vm', 'vw', 'wipro',
]);

const SPECIAL_NAMES = {
  '1-mg': '1mg',
  '7-eleven': '7-Eleven',
  adobe: 'Adobe',
  airbnb: 'Airbnb',
  amazon: 'Amazon',
  amd: 'AMD',
  'american-express': 'American Express',
  apple: 'Apple',
  arcesium: 'Arcesium',
  atlassian: 'Atlassian',
  bloomberg: 'Bloomberg',
  bytedance: 'ByteDance',
  citadel: 'Citadel',
  coinbase: 'Coinbase',
  databricks: 'Databricks',
  datadog: 'Datadog',
  'de-shaw': 'D. E. Shaw',
  doordash: 'DoorDash',
  ebay: 'eBay',
  flipkart: 'Flipkart',
  'goldman-sachs': 'Goldman Sachs',
  google: 'Google',
  ibm: 'IBM',
  intuit: 'Intuit',
  'jane-street': 'Jane Street',
  jpmorgan: 'JPMorgan Chase',
  linkedin: 'LinkedIn',
  mastercard: 'Mastercard',
  meesho: 'Meesho',
  meta: 'Meta',
  microsoft: 'Microsoft',
  morganstanley: 'Morgan Stanley',
  'morgan-stanley': 'Morgan Stanley',
  netflix: 'Netflix',
  nvidia: 'NVIDIA',
  openai: 'OpenAI',
  oracle: 'Oracle',
  paypal: 'PayPal',
  phonepe: 'PhonePe',
  pinterest: 'Pinterest',
  razorpay: 'Razorpay',
  reddit: 'Reddit',
  robinhood: 'Robinhood',
  rubrik: 'Rubrik',
  salesforce: 'Salesforce',
  servicenow: 'ServiceNow',
  shopify: 'Shopify',
  snowflake: 'Snowflake',
  spotify: 'Spotify',
  stripe: 'Stripe',
  swiggy: 'Swiggy',
  tiktok: 'TikTok',
  uber: 'Uber',
  visa: 'Visa',
  walmart: 'Walmart',
  'walmart-labs': 'Walmart Labs',
  zomato: 'Zomato',
};

function formatCompanyName(slug) {
  if (SPECIAL_NAMES[slug]) return SPECIAL_NAMES[slug];
  return slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      if (ACRONYMS.has(lower)) return lower.toUpperCase();
      if (lower.length <= 2 && /^[a-z]+$/.test(lower)) return lower.toUpperCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

function formatTimeframeLabel(tf) {
  if (TIMEFRAME_LABELS[tf]) return TIMEFRAME_LABELS[tf];
  return tf
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/**
 * RFC 4180 CSV parser supporting quoted fields, escaped quotes, CRLF/LF, and BOM.
 */
function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  return rows;
}

function parsePercent(raw) {
  if (!raw) return 0;
  const num = Number.parseFloat(String(raw).replace(/[^0-9.\-]/g, ''));
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 10) / 10));
}

function normalizeDifficulty(raw) {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'easy') return 'Easy';
  if (val === 'medium' || val === 'med') return 'Medium';
  if (val === 'hard') return 'Hard';
  return 'Medium';
}

function normalizeSafeLeetCodeUrl(rawUrl, title) {
  let candidate = String(rawUrl || '').trim();
  if (!candidate && title) {
    const slug = String(title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    candidate = `https://leetcode.com/problems/${slug}/`;
  }
  if (!candidate) return '';
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'leetcode.com' && !hostname.endsWith('.leetcode.com')) return '';
    parsed.protocol = 'https:';
    if (!parsed.pathname.endsWith('/')) parsed.pathname += '/';
    return parsed.toString();
  } catch {
    return '';
  }
}

function parseProblemsCsv(csvText) {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const findCol = (...candidates) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idIdx = findCol('id', 'number', '#');
  const urlIdx = findCol('url', 'link');
  const titleIdx = findCol('title', 'name');
  const diffIdx = findCol('difficulty');
  const accIdx = findCol('acceptance');
  const freqIdx = findCol('frequency');

  const seen = new Set();
  const problems = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = (titleIdx >= 0 ? r[titleIdx] : '').trim();
    const rawUrl = (urlIdx >= 0 ? r[urlIdx] : '').trim();
    const rawId = (idIdx >= 0 ? r[idIdx] : '').trim();

    if (!title && !rawUrl) continue;

    const idNum = Number.parseInt(rawId, 10);
    const id = Number.isFinite(idNum) && idNum > 0 ? idNum : 0;

    const url = normalizeSafeLeetCodeUrl(rawUrl, title);
    if (!url) continue;

    const dedupeKey = id > 0 ? `id:${id}` : `url:${url.toLowerCase()}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    problems.push({
      id,
      title: title || url.split('/').filter(Boolean).pop() || 'Untitled',
      url,
      difficulty: normalizeDifficulty(diffIdx >= 0 ? r[diffIdx] : ''),
      acceptance: parsePercent(accIdx >= 0 ? r[accIdx] : ''),
      frequency: parsePercent(freqIdx >= 0 ? r[freqIdx] : ''),
    });
  }

  // Default order: highest frequency first, then problem ID ascending
  problems.sort((a, b) => b.frequency - a.frequency || a.id - b.id);
  return problems;
}

function runGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function ensureUpstreamRepo() {
  const localArgIdx = process.argv.indexOf('--local');
  if (localArgIdx !== -1 && process.argv[localArgIdx + 1]) {
    const customDir = path.resolve(process.argv[localArgIdx + 1]);
    console.log(`Using local upstream repo at: ${customDir}`);
    return customDir;
  }

  fs.mkdirSync(path.dirname(CACHE_DIR), { recursive: true });
  if (fs.existsSync(path.join(CACHE_DIR, '.git'))) {
    console.log('Updating cached upstream repository...');
    try {
      runGit(['fetch', '--depth=100', 'origin', UPSTREAM_BRANCH], CACHE_DIR);
      runGit(['reset', '--hard', `origin/${UPSTREAM_BRANCH}`], CACHE_DIR);
      return CACHE_DIR;
    } catch (err) {
      console.warn('Fetch failed, recreating shallow clone:', err.message);
      fs.rmSync(CACHE_DIR, { recursive: true, force: true });
    }
  }

  console.log(`Cloning ${UPSTREAM_GIT_URL} ...`);
  execFileSync(
    'git',
    ['clone', '--depth=100', '--single-branch', '--branch', UPSTREAM_BRANCH, UPSTREAM_GIT_URL, CACHE_DIR],
    { stdio: 'inherit' },
  );
  return CACHE_DIR;
}

function extractCommitDatesByCompany(repoDir) {
  const map = new Map();
  try {
    const log = runGit(
      ['log', '--max-count=100', '--format=__COMMIT__%H|%cI|%s', '--name-only'],
      repoDir,
    );
    let current = null;
    for (const rawLine of log.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('__COMMIT__')) {
        const payload = line.slice('__COMMIT__'.length);
        const [sha, date, ...msgParts] = payload.split('|');
        current = { sha, date, message: msgParts.join('|').trim() };
      } else if (current && line.includes('/')) {
        const folder = line.split('/')[0];
        if (folder && !map.has(folder)) {
          map.set(folder, current);
        }
      }
    }
  } catch (err) {
    console.warn('Could not read per-company git log:', err.message);
  }
  return map;
}

function parseHumanDateToIso(raw) {
  if (!raw) return null;
  const cleaned = String(raw)
    .replace(/\b(\d+)(st|nd|rd|th)\b/gi, '$1')
    .replace(/,/g, '')
    .trim();
  const parsed = new Date(cleaned);
  if (Number.isNaN(parsed.getTime())) return null;
  // Format as YYYY-MM-DD in local parsed calendar date (avoid UTC shift)
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function extractReadmeSnapshot(repoDir) {
  try {
    const readmePath = path.join(repoDir, 'README.md');
    if (!fs.existsSync(readmePath)) return { label: null, date: null };
    const text = fs.readFileSync(readmePath, 'utf8');
    // Matches: "snapshot as of **12th July 2026**." or "as of 12 July 2026"
    const match = text.match(/snapshot\s+as\s+of\s+\*{0,2}([^*.\n]+?)\*{0,2}(?:[.\n]|$)/i);
    if (!match) return { label: null, date: null };
    const label = match[1].trim();
    return {
      label,
      date: parseHumanDateToIso(label),
    };
  } catch {
    return { label: null, date: null };
  }
}

function extractCommitSnapshotLabel(message, fallbackLabel, commitDateIso) {
  if (message) {
    const match = message.match(/as\s+of\s+([^.\n(]+)/i);
    if (match) {
      let raw = match[1].trim();
      // If commit message omits year (e.g. "12 July"), append year from fallback or commit date
      if (!/\b20\d{2}\b/.test(raw)) {
        const yearMatch = (fallbackLabel || '').match(/\b(20\d{2})\b/);
        const fallbackYear = yearMatch
          ? yearMatch[1]
          : commitDateIso
            ? String(new Date(commitDateIso).getFullYear())
            : '';
        if (fallbackYear) raw = `${raw} ${fallbackYear}`;
      }
      return raw;
    }
  }
  return fallbackLabel || null;
}

function main() {
  const repoDir = ensureUpstreamRepo();

  let upstreamCommitSha = 'unknown';
  let upstreamCommitDate = new Date().toISOString();
  let upstreamCommitMessage = '';
  try {
    const head = runGit(['log', '-1', '--format=%H|%cI|%s'], repoDir);
    const [sha, date, ...msgParts] = head.split('|');
    upstreamCommitSha = sha || upstreamCommitSha;
    upstreamCommitDate = date || upstreamCommitDate;
    upstreamCommitMessage = msgParts.join('|').trim();
  } catch (err) {
    console.warn('Could not read HEAD commit info:', err.message);
  }

  const readmeSnapshot = extractReadmeSnapshot(repoDir);
  const companyCommits = extractCommitDatesByCompany(repoDir);

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(COMPANIES_OUT_DIR, { recursive: true });

  const entries = fs.readdirSync(repoDir, { withFileTypes: true });
  const companies = [];
  const discoveredTimeframes = new Set();
  const globalProblems = new Map();
  let totalEntries = 0;

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('.')) continue;

    const slug = entry.name;
    const companyDir = path.join(repoDir, slug);
    const files = fs
      .readdirSync(companyDir, { withFileTypes: true })
      .filter((f) => f.isFile() && f.name.toLowerCase().endsWith('.csv'));

    if (files.length === 0) continue;

    const timeframesData = {};
    const timeframeStats = {};
    let companyUniqueIds = new Set();

    for (const file of files) {
      const tf = path.basename(file.name, path.extname(file.name)).toLowerCase();
      const csvText = fs.readFileSync(path.join(companyDir, file.name), 'utf8');
      const problems = parseProblemsCsv(csvText);
      if (problems.length === 0) continue;

      discoveredTimeframes.add(tf);
      timeframesData[tf] = problems;

      let easy = 0;
      let medium = 0;
      let hard = 0;
      let maxFrequency = 0;

      for (const p of problems) {
        if (p.difficulty === 'Easy') easy += 1;
        else if (p.difficulty === 'Medium') medium += 1;
        else hard += 1;
        if (p.frequency > maxFrequency) maxFrequency = p.frequency;
        const pKey = p.id > 0 ? `id:${p.id}` : `url:${p.url.toLowerCase()}`;
        companyUniqueIds.add(pKey);
        totalEntries += 1;

        let globalEntry = globalProblems.get(pKey);
        if (!globalEntry) {
          globalEntry = {
            id: p.id,
            title: p.title,
            url: p.url,
            difficulty: p.difficulty,
            acceptance: p.acceptance,
            companiesMap: new Map(),
          };
          globalProblems.set(pKey, globalEntry);
        }
        const existingComp = globalEntry.companiesMap.get(slug);
        if (!existingComp) {
          globalEntry.companiesMap.set(slug, {
            slug,
            frequency: p.frequency,
            timeframes: [tf],
          });
        } else {
          if (p.frequency > existingComp.frequency) existingComp.frequency = p.frequency;
          if (!existingComp.timeframes.includes(tf)) existingComp.timeframes.push(tf);
        }
      }

      timeframeStats[tf] = {
        label: formatTimeframeLabel(tf),
        count: problems.length,
        easy,
        medium,
        hard,
        maxFrequency,
      };
    }

    const availableTimeframes = Object.keys(timeframesData).sort((a, b) => {
      const ia = KNOWN_TIMEFRAME_ORDER.indexOf(a);
      const ib = KNOWN_TIMEFRAME_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    if (availableTimeframes.length === 0) continue;

    // Pick canonical stats for directory card (prefer 'all', fallback to largest timeframe)
    const canonicalTf = timeframeStats.all
      ? 'all'
      : availableTimeframes.reduce((best, curr) =>
          timeframeStats[curr].count > timeframeStats[best].count ? curr : best,
        );
    const canonical = timeframeStats[canonicalTf];
    const commitInfo = companyCommits.get(slug);

    const companyCommitDate = commitInfo?.date || upstreamCommitDate;
    const companyCommitMessage = commitInfo?.message || upstreamCommitMessage;
    const companySnapshotLabel = extractCommitSnapshotLabel(
      companyCommitMessage,
      readmeSnapshot.label,
      companyCommitDate,
    );

    const companySummary = {
      slug,
      name: formatCompanyName(slug),
      totalCount: canonical.count,
      uniqueCount: companyUniqueIds.size,
      easy: canonical.easy,
      medium: canonical.medium,
      hard: canonical.hard,
      hasRecent: Boolean(timeframeStats['thirty-days']?.count),
      recentCount: timeframeStats['thirty-days']?.count || 0,
      lastUpdatedAt: companyCommitDate,
      lastCommitSha: commitInfo?.sha?.slice(0, 7) || upstreamCommitSha.slice(0, 7),
      lastCommitMessage: companyCommitMessage,
      snapshotLabel: companySnapshotLabel,
      availableTimeframes,
      timeframes: timeframeStats,
    };

    companies.push(companySummary);

    fs.writeFileSync(
      path.join(COMPANIES_OUT_DIR, `${slug}.json`),
      JSON.stringify({
        slug,
        name: companySummary.name,
        lastUpdatedAt: companySummary.lastUpdatedAt,
        lastCommitSha: companySummary.lastCommitSha,
        lastCommitMessage: companySummary.lastCommitMessage,
        snapshotLabel: companySummary.snapshotLabel,
        source: 'snapshot',
        availableTimeframes,
        timeframes: timeframeStats,
        problems: timeframesData,
      }),
    );
  }

  companies.sort((a, b) => b.totalCount - a.totalCount || a.name.localeCompare(b.name));

  const sortedTimeframes = [...discoveredTimeframes].sort((a, b) => {
    const ia = KNOWN_TIMEFRAME_ORDER.indexOf(a);
    const ib = KNOWN_TIMEFRAME_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });

  // Compact global problems index for cross-company search
  const problemsList = [...globalProblems.values()]
    .map((p) => {
      const comps = [...p.companiesMap.values()]
        .sort((a, b) => b.frequency - a.frequency || a.slug.localeCompare(b.slug))
        .map((c) => [c.slug, c.frequency, c.timeframes.includes('thirty-days') ? 1 : 0]);
      const maxFrequency = comps.reduce((max, c) => (c[1] > max ? c[1] : max), 0);
      return {
        id: p.id,
        t: p.title,
        u: p.url,
        d: p.difficulty === 'Easy' ? 0 : p.difficulty === 'Medium' ? 1 : 2,
        a: p.acceptance,
        mf: maxFrequency,
        c: comps,
      };
    })
    .sort((a, b) => b.c.length - a.c.length || b.mf - a.mf || a.id - b.id);

  const meta = {
    upstreamOwner: UPSTREAM_OWNER,
    upstreamRepo: UPSTREAM_REPO,
    upstreamBranch: UPSTREAM_BRANCH,
    upstreamUrl: `https://github.com/${UPSTREAM_OWNER}/${UPSTREAM_REPO}`,
    upstreamCommitSha,
    upstreamCommitDate,
    upstreamCommitMessage,
    upstreamSnapshotLabel: readmeSnapshot.label,
    upstreamSnapshotDate: readmeSnapshot.date,
    syncedAt: new Date().toISOString(),
    companyCount: companies.length,
    uniqueProblemCount: problemsList.length,
    totalEntries,
    timeframes: sortedTimeframes.map((key) => ({
      key,
      label: formatTimeframeLabel(key),
    })),
  };

  fs.writeFileSync(path.join(OUT_DIR, 'meta.json'), JSON.stringify(meta));
  fs.writeFileSync(path.join(OUT_DIR, 'companies.json'), JSON.stringify(companies));
  fs.writeFileSync(path.join(OUT_DIR, 'problems.json'), JSON.stringify(problemsList));

  console.log(
    `Synced ${companies.length} companies, ${problemsList.length} unique problems (${totalEntries} rows).`,
  );
  if (readmeSnapshot.label) {
    console.log(`Data snapshot: ${readmeSnapshot.label} (${readmeSnapshot.date || 'unparsed'})`);
  }
  console.log(`Upstream commit: ${upstreamCommitSha.slice(0, 7)} (${upstreamCommitDate})`);
  console.log(`Output written to: ${OUT_DIR}`);
}

main();
