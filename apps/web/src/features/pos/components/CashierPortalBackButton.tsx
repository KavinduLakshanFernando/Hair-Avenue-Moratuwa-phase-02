import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface CashierPortalBackButtonProps {
  /** Pill label — default matches POS section hub */
  label?: string;
  /** Router destination when `onClick` is not provided */
  to?: string;
  onClick?: () => void;
  className?: string;
  'aria-label'?: string;
}

/**
 * Cashier portal back control — pill “← Landing” aligned to page upper-left.
 */
export const CashierPortalBackButton: React.FC<CashierPortalBackButtonProps> = ({
  label = 'Landing',
  to = '/pos',
  onClick,
  className,
  'aria-label': ariaLabel,
}) => {
  const navigate = useNavigate();

  const handleClick = () => {
    if (onClick) {
      onClick();
      return;
    }
    navigate(to);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel ?? `Back to ${label}`}
      title={ariaLabel ?? `Back to ${label}`}
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FAF0F5] px-4 py-2 text-sm font-bold text-[#70204F] shadow-2xs transition-colors',
        'hover:bg-[#F3E8EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/30',
        'dark:bg-[#26172A] dark:text-[#DCB0CC] dark:hover:bg-[#331E38] dark:focus-visible:ring-[#9C2C6E]/40',
        className,
      )}
    >
      <ArrowLeft size={16} strokeWidth={2.5} aria-hidden />
      <span>{label}</span>
    </button>
  );
};