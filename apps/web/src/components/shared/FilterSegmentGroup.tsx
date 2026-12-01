import * as React from 'react';
import { cn } from '@/lib/utils';

export type FilterSegmentOption<T extends string = string> = {
  value: T;
  label: string;
  icon?: React.ReactNode;
};

export interface FilterSegmentGroupProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: FilterSegmentOption<T>[];
  /** Allow horizontal scroll when options overflow (e.g. date presets). */
  scrollable?: boolean;
  className?: string;
  'aria-label'?: string;
}

const trayClass =
  'inline-flex max-w-full gap-0.5 rounded-lg border border-slate-200/90 bg-slate-100/70 p-0.5';

const buttonBase =
  'inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/30';

export function FilterSegmentGroup<T extends string = string>({
  value,
  onChange,
  options,
  scrollable = false,
  className,
  'aria-label': ariaLabel,
}: FilterSegmentGroupProps<T>) {
  return (
    <div
      className={cn(
        scrollable && 'overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(trayClass, scrollable && 'min-w-max')}
      >
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={cn(
                buttonBase,
                active
                  ? 'bg-[#70204F] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-white/80 hover:text-slate-900',
              )}
            >
              {opt.icon}
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}