import type { Difficulty, Problem, TimeframeStats } from '../types';
import { formatTimeframeLabel } from './format';

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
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

function parsePercent(raw: string | undefined): number {
  if (!raw) return 0;
  const num = Number.parseFloat(raw.replace(/[^0-9.-]/g, ''));
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 10) / 10));
}

function normalizeDifficulty(raw: string | undefined): Difficulty {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'easy') return 'Easy';
  if (val === 'hard') return 'Hard';
  return 'Medium';
}

function normalizeSafeLeetCodeUrl(rawUrl: string, title: string): string {
  let candidate = rawUrl.trim();
  if (!candidate && title) {
    const slug = title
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

export function parseProblemsCsv(csvText: string): Problem[] {
  const rows = parseCsv(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const findCol = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idIdx = findCol('id', 'number', '#');
  const urlIdx = findCol('url', 'link');
  const titleIdx = findCol('title', 'name');
  const diffIdx = findCol('difficulty');
  const accIdx = findCol('acceptance');
  const freqIdx = findCol('frequency');

  const seen = new Set<string>();
  const problems: Problem[] = [];

  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = (titleIdx >= 0 ? r[titleIdx] : '')?.trim() || '';
    const rawUrl = (urlIdx >= 0 ? r[urlIdx] : '')?.trim() || '';
    const rawId = (idIdx >= 0 ? r[idIdx] : '')?.trim() || '';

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

  problems.sort((a, b) => b.frequency - a.frequency || a.id - b.id);
  return problems;
}

export function computeTimeframeStats(timeframe: string, problems: Problem[]): TimeframeStats {
  let easy = 0;
  let medium = 0;
  let hard = 0;
  let maxFrequency = 0;

  for (const p of problems) {
    if (p.difficulty === 'Easy') easy += 1;
    else if (p.difficulty === 'Medium') medium += 1;
    else hard += 1;
    if (p.frequency > maxFrequency) maxFrequency = p.frequency;
  }

  return {
    label: formatTimeframeLabel(timeframe),
    count: problems.length,
    easy,
    medium,
    hard,
    maxFrequency,
  };
}
