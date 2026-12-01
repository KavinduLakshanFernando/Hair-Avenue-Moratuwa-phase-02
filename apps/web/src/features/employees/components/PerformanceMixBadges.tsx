import * as React from 'react';
import { cn } from '@/lib/utils';

type PaymentMix = {
  cashPercent: number;
  cardPercent: number;
  bankTransferPercent: number;
};

type CustomerMix = {
  appointmentPercent: number;
  walkInPercent: number;
};

const pill =
  'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide';

export const PaymentMixBadges: React.FC<{ mix: PaymentMix; className?: string }> = ({
  mix,
  className,
}) => {
  const items = [
    { key: 'CASH', pct: mix.cashPercent, className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    { key: 'CARD', pct: mix.cardPercent, className: 'bg-sky-50 text-sky-800 border-sky-200' },
    {
      key: 'BANK',
      pct: mix.bankTransferPercent,
      className: 'bg-violet-50 text-violet-800 border-violet-200',
    },
  ].filter((i) => i.pct > 0);

  if (items.length === 0) {
    return <span className="text-[11px] text-slate-400">—</span>;
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {items.map((i) => (
        <span key={i.key} className={cn(pill, i.className)}>
          {i.key} {i.pct}%
        </span>
      ))}
    </div>
  );
};

export const CustomerMixBadges: React.FC<{ mix: CustomerMix; className?: string }> = ({
  mix,
  className,
}) => {
  const items = [
    {
      key: 'Appointment',
      pct: mix.appointmentPercent,
      className: 'bg-[#F6EAF2] text-[#70204F] border-[#EBDDE8]',
    },
    {
      key: 'Walk-in',
      pct: mix.walkInPercent,
      className: 'bg-slate-50 text-slate-700 border-slate-200',
    },
  ].filter((i) => i.pct > 0);

  if (items.length === 0) {
    return <span className="text-[11px] text-slate-400">—</span>;
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {items.map((i) => (
        <span key={i.key} className={cn(pill, i.className)}>
          {i.key} {i.pct}%
        </span>
      ))}
    </div>
  );
};