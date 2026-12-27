import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectDropdownProps<T extends string> {
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  prefix?: string;
  ariaLabel?: string;
  icon?: React.ReactNode;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
}

export function SelectDropdown<T extends string>({
  value,
  options,
  onChange,
  prefix,
  ariaLabel,
  icon,
  size = 'sm',
  align = 'right',
}: SelectDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const active = options.find((o) => o.value === value) || options[0];

  const triggerDims =
    size === 'md' ? 'h-10 rounded-xl px-3 text-xs' : 'h-8 rounded-xl px-2.5 text-[11px]';

  return (
    <div ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`inline-flex items-center gap-1.5 border font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/20 ${triggerDims} ${
          open
            ? 'border-amber-500/50 bg-lc-elevated text-lc-text'
            : 'border-lc-border bg-lc-surface text-lc-text hover:border-lc-border-strong hover:bg-lc-elevated'
        }`}
      >
        {icon && <span className="text-lc-muted">{icon}</span>}
        {prefix && <span className="text-lc-muted">{prefix}:</span>}
        <span className="whitespace-nowrap">{active?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-lc-muted transition-transform duration-150 ${
            open ? 'rotate-180 text-amber-500 dark:text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`absolute z-40 mt-1.5 min-w-[160px] overflow-hidden rounded-xl border border-lc-border-strong bg-lc-surface p-1 shadow-popover ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  selected
                    ? 'bg-amber-500/12 font-semibold text-amber-700 dark:text-amber-400'
                    : 'text-lc-text hover:bg-lc-hover'
                }`}
              >
                <span className="whitespace-nowrap">{opt.label}</span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
