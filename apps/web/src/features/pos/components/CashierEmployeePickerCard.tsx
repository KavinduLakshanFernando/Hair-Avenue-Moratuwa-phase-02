import * as React from 'react';
import { BarChart3, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CashierEmployeePickerCardProps {
  name: string;
  subtitle?: string;
  onClick: () => void;
  className?: string;
}

export const CashierEmployeePickerCard: React.FC<CashierEmployeePickerCardProps> = ({
  name,
  subtitle,
  onClick,
  className,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative flex min-h-[52px] w-full items-center gap-2.5 overflow-hidden rounded-xl border border-[#F3E8EE] bg-white px-3 py-3 text-left shadow-2xs transition-all',
        'hover:border-[#70204F]/50 hover:bg-[#FFFCFE] hover:shadow-sm',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/30',
        'dark:border-[#3D2444] dark:bg-[#1B111E] dark:hover:border-[#9C2C6E]/50',
        'after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:scale-x-0 after:bg-[#70204F] after:transition-transform group-hover:after:scale-x-100 dark:after:bg-[#9C2C6E]',
        className,
      )}
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
        <UserRound size={18} strokeWidth={2.2} aria-hidden />
      </div>
      <div className="min-w-0 flex-1 pr-1">
        <p className="line-clamp-2 text-[13px] font-bold leading-snug text-[#281B2A] dark:text-[#FAF0F5]">{name}</p>
        {subtitle ? (
          <p className="mt-0.5 truncate text-[10px] font-medium text-[#85778A] dark:text-[#A895A5]">{subtitle}</p>
        ) : null}
      </div>
      <BarChart3
        size={18}
        className="shrink-0 text-[#C4C9D1] transition-colors group-hover:text-[#70204F] dark:text-[#85778A] dark:group-hover:text-[#DCB0CC]"
        aria-hidden
      />
    </button>
  );
};