import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderSearch,
  GitCommitHorizontal,
  RefreshCw,
  RotateCcw,
  Upload,
  AlertTriangle,
  Clock,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatExactDate, formatRelativeTime } from '../lib/format';

interface SyncPopoverProps {
  onClose: () => void;
}

export function SyncPopover({ onClose }: SyncPopoverProps) {
  const {
    meta,
    upstreamCheck,
    refreshUpstreamCheck,
    scanNewCompanies,
    exportProgress,
    importProgress,
    resetProgress,
    solvedCount,
    starredCount,
    pushToast,
  } = useApp();
  const [scanning, setScanning] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleScan = async () => {
    try {
      setScanning(true);
      await scanNewCompanies();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Folder scan failed.', 'error');
    } finally {
      setScanning(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importProgress(file);
    e.target.value = '';
  };

  const isChecking = upstreamCheck.status === 'checking';
  const isOutdated = upstreamCheck.status === 'update-available';
  const isUpToDate = upstreamCheck.status === 'up-to-date';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-20 backdrop-blur-[2px] sm:justify-end sm:pr-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-lc-border-strong bg-lc-surface shadow-popover"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-lc-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <GitCommitHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-lc-text">Dataset & Live Sync</h3>
              <p className="text-[11px] text-lc-muted">Connected to upstream GitHub repository</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-lc-muted transition-colors hover:bg-lc-hover hover:text-lc-text"
            aria-label="Close sync panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Status Banner */}
          <div
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs ${
              isOutdated
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                : isUpToDate
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'border-lc-border bg-lc-elevated text-lc-secondary'
            }`}
          >
            {isOutdated ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : isUpToDate ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : (
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-lc-muted" />
            )}
            <div className="space-y-1">
              <p className="font-semibold text-lc-text">
                {isChecking
                  ? 'Checking upstream GitHub repository...'
                  : isOutdated
                    ? 'Newer updates found on GitHub'
                    : isUpToDate
                      ? 'Snapshot matches latest upstream commit'
                      : upstreamCheck.error || 'Freshness check idle'}
              </p>
              {isOutdated && upstreamCheck.latestCommitDate && (
                <p className="text-[11px] leading-relaxed text-lc-secondary">
                  Latest upstream push was{' '}
                  <span className="font-medium text-lc-text">
                    {formatRelativeTime(upstreamCheck.latestCommitDate)}
                  </span>{' '}
                  ({formatExactDate(upstreamCheck.latestCommitDate)}). Open any company and hit{' '}
                  <span className="font-medium text-amber-400">Refresh live</span> to pull the latest CSV immediately.
                </p>
              )}
              {isUpToDate && upstreamCheck.latestCommitDate && (
                <p className="text-[11px] text-lc-secondary">
                  Upstream last updated {formatRelativeTime(upstreamCheck.latestCommitDate)} ({formatExactDate(upstreamCheck.latestCommitDate)}).
                </p>
              )}
            </div>
          </div>

          {/* Metadata Grid */}
          {meta && (
            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-lc-border bg-lc-elevated/70 p-3">
                <span className="text-[10px] font-medium uppercase tracking-wider text-lc-muted">
                  Data Snapshot
                </span>
                <p className="mt-1 font-semibold text-lc-text">
                  {meta.upstreamSnapshotLabel || 'See commit msg'}
                </p>
                <p className="mt-0.5 text-[11px] text-lc-muted">
                  From upstream README
                </p>
              </div>
              <div className="rounded-xl border border-lc-border bg-lc-elevated/70 p-3">
                <span className="text-[10px] font-medium uppercase tracking-wider text-lc-muted">
                  GitHub Pushed
                </span>
                <p className="mt-1 font-semibold text-lc-text">
                  {formatRelativeTime(upstreamCheck.latestCommitDate || meta.upstreamCommitDate)}
                </p>
                <p className="mt-0.5 text-[11px] text-lc-muted">
                  {formatExactDate(upstreamCheck.latestCommitDate || meta.upstreamCommitDate)}
                </p>
              </div>
              <div className="rounded-xl border border-lc-border bg-lc-elevated/70 p-3">
                <span className="text-[10px] font-medium uppercase tracking-wider text-lc-muted">
                  Snapshot Synced
                </span>
                <p className="mt-1 font-semibold text-lc-text">
                  {formatRelativeTime(meta.syncedAt)}
                </p>
                <p className="mt-0.5 text-[11px] text-lc-muted">
                  Commit{' '}
                  <a
                    href={`${meta.upstreamUrl}/commit/${meta.upstreamCommitSha}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-amber-600 hover:underline dark:text-amber-400"
                  >
                    {meta.upstreamCommitSha.slice(0, 7)}
                  </a>
                </p>
              </div>
            </div>
          )}

          {(upstreamCheck.latestCommitMessage || meta?.upstreamCommitMessage) && (
            <div className="rounded-xl border border-lc-border bg-lc-elevated/40 px-3 py-2.5 text-[11px]">
              <span className="font-medium text-lc-muted">Latest commit: </span>
              <span className="text-lc-secondary">
                {upstreamCheck.latestCommitMessage || meta?.upstreamCommitMessage}
              </span>
            </div>
          )}

          {/* Sync Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => refreshUpstreamCheck(true)}
              disabled={isChecking}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
              Check GitHub now
            </button>
            <button
              onClick={handleScan}
              disabled={scanning}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-lc-border-strong bg-lc-elevated px-3.5 py-2 text-xs font-medium text-lc-text transition-colors hover:bg-lc-hover disabled:opacity-60"
            >
              <FolderSearch className={`h-3.5 w-3.5 ${scanning ? 'animate-pulse' : ''}`} />
              Scan new companies
            </button>
          </div>

          {meta && (
            <a
              href={meta.upstreamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-xl border border-lc-border px-3.5 py-2.5 text-xs text-lc-secondary transition-colors hover:border-lc-border-strong hover:bg-lc-hover hover:text-lc-text"
            >
              <span className="truncate font-mono text-[11px]">
                {meta.upstreamOwner}/{meta.upstreamRepo}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          )}

          {/* Local Study Progress Backup */}
          <div className="border-t border-lc-border pt-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h4 className="text-xs font-semibold text-lc-text">Your Study Progress Backup</h4>
              <span className="text-[11px] text-lc-muted">
                {solvedCount} solved · {starredCount} starred
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={exportProgress}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-lc-border bg-lc-elevated px-3 py-2 text-xs font-medium text-lc-text transition-colors hover:bg-lc-hover"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-lc-border bg-lc-elevated px-3 py-2 text-xs font-medium text-lc-text transition-colors hover:bg-lc-hover"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
              {!confirmReset ? (
                <button
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center justify-center rounded-xl border border-lc-border bg-lc-elevated px-3 py-2 text-xs text-lc-muted transition-colors hover:border-rose-500/40 hover:text-rose-400"
                  title="Reset local progress"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                  }}
                  className="inline-flex items-center justify-center rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-400 ring-1 ring-rose-500/40 hover:bg-rose-500/30"
                >
                  Confirm Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
