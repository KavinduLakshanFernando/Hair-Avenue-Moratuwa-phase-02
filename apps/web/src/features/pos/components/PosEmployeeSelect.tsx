import * as React from 'react';
import { ChevronDown, Check, UserRound } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface PosEmployeeSelectOption {
  id: string;
  label: string;
}

interface PosEmployeeSelectProps {
  value: string;
  onChange: (employeeId: string) => void;
  options: PosEmployeeSelectOption[];
  placeholder?: string;
  /** Highlight trigger when no employee chosen yet */
  needsAttention?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Cashier cart employee picker — styled to match POS cart inputs (light + dark).
 */
export const PosEmployeeSelect: React.FC<PosEmployeeSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Select Employee',
  needsAttention = false,
  className,
  'aria-label': ariaLabel,
}) => {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === value);
  const showAttention = needsAttention && !value;

  React.useEffect(() => {
    if (!open) return;
    const onDocPointer = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative min-w-0', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel ?? placeholder}
        className={cn(
          'flex h-9 w-full items-center justify-between gap-2 rounded-xl border bg-white px-2.5 text-left text-sm shadow-2xs transition-colors dark:bg-[#26172A]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/25 dark:focus-visible:ring-[#9C2C6E]/30',
          open && !showAttention && 'border-[#70204F] ring-2 ring-[#70204F]/15 dark:border-[#9C2C6E] dark:ring-[#9C2C6E]/20',
          showAttention
            ? 'border-amber-300 bg-amber-50/90 text-[#281B2A] dark:border-amber-600/50 dark:bg-amber-950/25 dark:text-amber-100'
            : 'border-[#EBDDE8] text-[#281B2A] hover:border-[#70204F]/40 dark:border-[#3D2444] dark:text-[#FAF0F5] dark:hover:border-[#9C2C6E]/50',
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <UserRound
            size={15}
            className={cn(
              'shrink-0',
              showAttention
                ? 'text-amber-600 dark:text-amber-400'
                : value
                  ? 'text-[#70204F] dark:text-[#DCB0CC]'
                  : 'text-[#85778A] dark:text-[#A895A5]',
            )}
            aria-hidden
          />
          <span className={cn('truncate font-semibold', !selected && 'font-medium text-[#85778A] dark:text-[#A895A5]')}>
            {selected?.label ?? placeholder}
          </span>
        </span>
        <ChevronDown
          size={15}
          className={cn(
            'shrink-0 text-[#85778A] transition-transform dark:text-[#A895A5]',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label={ariaLabel ?? placeholder}
          className={cn(
            'absolute left-0 right-0 top-[calc(100%+4px)] z-50 max-h-52 overflow-y-auto',
            'rounded-xl border border-[#EBDDE8] bg-white py-1 shadow-lg dark:border-[#3D2444] dark:bg-[#26172A] dark:shadow-xl',
          )}
        >
          {options.length === 0 ? (
            <li className="px-3 py-2.5 text-xs font-medium text-[#85778A] dark:text-[#A895A5]">No employees available</li>
          ) : (
            options.map((opt) => {
              const isSelected = opt.id === value;
              return (
                <li key={opt.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex w-full min-h-[40px] items-center justify-between gap-2 px-3 text-left text-sm transition-colors',
                      isSelected
                        ? 'bg-[#FAF0F5] font-semibold text-[#70204F] dark:bg-[#3D2444]/60 dark:text-[#DCB0CC]'
                        : 'font-medium text-[#281B2A] hover:bg-[#FAF5F8] focus-visible:bg-[#FAF5F8] focus-visible:outline-none dark:text-[#FAF0F5] dark:hover:bg-[#2A1B2F] dark:focus-visible:bg-[#2A1B2F]',
                    )}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected ? (
                      <Check size={14} className="shrink-0 text-[#70204F] dark:text-[#DCB0CC]" aria-hidden />
                    ) : null}
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </div>
  );
};