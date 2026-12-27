import { ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatExactDate } from '../lib/format';

export function Footer() {
  const { meta } = useApp();

  return (
    <footer className="border-t border-lc-border bg-lc-surface/40">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-lc-muted sm:flex-row sm:items-center sm:px-6">
        <div className="space-y-1">
          <p>
            Data sourced from{' '}
            <a
              href={
                meta?.upstreamUrl ||
                'https://github.com/snehasishroy/leetcode-companywise-interview-questions'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-lc-secondary hover:text-amber-400"
            >
              snehasishroy/leetcode-companywise-interview-questions
              <ExternalLink className="h-3 w-3" />
            </a>
          </p>
          <p className="text-[11px]">
            All problem links open directly on LeetCode. No problem statements are scraped or hosted.
          </p>
        </div>

        {meta && (
          <div className="flex flex-col items-start gap-0.5 text-[11px] sm:items-end">
            <span>
              Snapshot commit{' '}
              <a
                href={`${meta.upstreamUrl}/commit/${meta.upstreamCommitSha}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-amber-400 hover:underline"
              >
                {meta.upstreamCommitSha.slice(0, 7)}
              </a>
            </span>
            <span>Synced {formatExactDate(meta.syncedAt)}</span>
          </div>
        )}
      </div>
    </footer>
  );
}
