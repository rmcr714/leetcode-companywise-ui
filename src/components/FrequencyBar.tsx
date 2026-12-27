interface FrequencyBarProps {
  value: number;
  size?: 'default' | 'compact';
  showLabel?: boolean;
}

/**
 * LeetCode-style filled capsule frequency indicator.
 * Uses a dual-layer clipped label so text stays razor-sharp at every percentage (0–100%)
 * across both dark and light themes with zero muddy fill-edge overlap.
 */
export function FrequencyBar({ value, size = 'default', showLabel = true }: FrequencyBarProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const visualWidth = clamped > 0 ? Math.max(clamped, 4) : 0;
  const label = `${clamped.toFixed(clamped % 1 === 0 ? 0 : 1)}%`;

  const fillStyle =
    clamped >= 75
      ? 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-[0_0_12px_rgba(255,161,22,0.28)]'
      : clamped >= 45
        ? 'bg-gradient-to-r from-amber-500/90 to-amber-400'
        : clamped >= 20
          ? 'bg-amber-500/75'
          : 'bg-amber-500/55';

  if (size === 'compact') {
    return (
      <div
        className="inline-flex items-center gap-2"
        title={`Interview frequency: ${clamped.toFixed(1)}%`}
      >
        <div
          className="relative h-2 w-16 overflow-hidden rounded-full border border-lc-border/70"
          style={{ backgroundColor: 'var(--freq-track)' }}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${fillStyle}`}
            style={{ width: `${visualWidth}%` }}
          />
        </div>
        {showLabel && (
          <span className="w-10 text-right font-mono text-[11px] font-medium tabular-nums text-lc-secondary">
            {clamped.toFixed(0)}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="group relative inline-flex w-[128px] items-center"
      title={`Asked frequency: ${clamped.toFixed(1)}%`}
    >
      <div
        className="relative h-[24px] w-full overflow-hidden rounded-full border border-lc-border transition-colors group-hover:border-amber-500/45"
        style={{ backgroundColor: 'var(--freq-track)' }}
      >
        {/* Base unfilled layer label */}
        <div className="absolute inset-0 flex items-center justify-between px-2.5">
          <span className="font-mono text-[11px] font-semibold tabular-nums tracking-tight text-lc-text">
            {label}
          </span>
          <span className="flex items-center gap-[3px] opacity-30">
            {[25, 50, 75].map((mark) => (
              <span key={mark} className="h-2 w-[1.5px] rounded-full bg-current text-lc-muted" />
            ))}
          </span>
        </div>

        {/* Filled bar + clipped high-contrast label */}
        {visualWidth > 0 && (
          <div
            className={`absolute inset-0 rounded-full transition-all duration-500 ease-out ${fillStyle}`}
            style={{ clipPath: `inset(0 ${100 - visualWidth}% 0 0)` }}
          >
            <div className="flex h-full w-full items-center justify-between px-2.5">
              <span className="font-mono text-[11px] font-bold tabular-nums tracking-tight text-zinc-950">
                {label}
              </span>
              <span className="flex items-center gap-[3px] opacity-40">
                {[25, 50, 75].map((mark) => (
                  <span key={mark} className="h-2 w-[1.5px] rounded-full bg-zinc-950/60" />
                ))}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
