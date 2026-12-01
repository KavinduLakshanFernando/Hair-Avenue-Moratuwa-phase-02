import * as React from 'react';
import { cn } from '@/lib/utils';

export const filterSearchClass =
  'w-full h-9 rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#70204F]/35 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/12';

export const filterSelectClass =
  'h-9 min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 px-3 text-xs text-slate-700 focus:border-[#70204F]/35 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/12';

export const filterDateInputClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-[#70204F]/35 focus:outline-none focus:ring-2 focus:ring-[#70204F]/12';

export function FilterToolbar({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FilterToolbarRow({
  label,
  children,
  trailing,
  className,
  noBorder,
}: {
  label?: string;
  children: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
  noBorder?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3',
        !noBorder && 'border-b border-slate-100 last:border-b-0',
        className,
      )}
    >
      {label ? (
        <span className="w-full shrink-0 text-xs font-medium text-slate-500 sm:w-[4.5rem]">
          {label}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">{children}</div>
      {trailing ? <div className="shrink-0 sm:ml-auto">{trailing}</div> : null}
    </div>
  );
}