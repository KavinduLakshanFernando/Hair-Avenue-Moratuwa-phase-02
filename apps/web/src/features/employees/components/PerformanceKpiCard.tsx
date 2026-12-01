import * as React from 'react';
import { cn } from '@/lib/utils';

export const PerformanceKpiCard: React.FC<{
  title: string;
  value: string;
  subtitle?: string;
  footer?: React.ReactNode;
  tone?: 'brand' | 'emerald' | 'sky' | 'slate';
  icon?: React.ReactNode;
}> = ({ title, value, subtitle, footer, tone = 'brand', icon }) => {
  const border: Record<string, string> = {
    brand: 'border-[#EBDDE8] bg-[#FFFCFE]',
    emerald: 'border-emerald-200 bg-emerald-50/40',
    sky: 'border-sky-200 bg-sky-50/40',
    slate: 'border-slate-200 bg-slate-50/60',
  };

  const valueTone: Record<string, string> = {
    brand: 'text-[#70204F]',
    emerald: 'text-emerald-800',
    sky: 'text-sky-800',
    slate: 'text-slate-800',
  };

  return (
    <div className={cn('rounded-xl border p-4 shadow-xs', border[tone])}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{title}</span>
        {icon}
      </div>
      <p className={cn('mt-2 text-2xl font-bold tabular-nums', valueTone[tone])}>{value}</p>
      {subtitle ? <p className="mt-1 text-xs text-slate-600">{subtitle}</p> : null}
      {footer ? <div className="mt-2 text-[11px] text-slate-500">{footer}</div> : null}
    </div>
  );
};