import * as React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { cn } from '@/lib/utils';

export interface ThemeToggleProps {
  variant?: 'pill' | 'icon';
  className?: string;
  showLabel?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  variant = 'pill',
  className,
  showLabel = true,
}) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  if (variant === 'icon') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-full border transition-all cursor-pointer shadow-2xs shrink-0',
          isDark
            ? 'border-[#3D2444] bg-[#26172A] text-amber-300 hover:bg-[#331E38] hover:text-amber-200'
            : 'border-[#EBDDE8] bg-white text-[#70204F] hover:bg-[#FAF5F8]',
          className,
        )}
      >
        {isDark ? (
          <Sun size={15} strokeWidth={2.2} className="transition-transform duration-300 rotate-0" />
        ) : (
          <Moon size={15} strokeWidth={2.2} className="transition-transform duration-300 rotate-0" />
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      title={isDark ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
      className={cn(
        'group inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all shadow-2xs shrink-0 cursor-pointer whitespace-nowrap',
        isDark
          ? 'border-[#3D2444] bg-[#26172A] text-[#FAF0F5] hover:bg-[#331E38] hover:border-[#6B3258]'
          : 'border-[#EBDDE8] bg-white text-[#281B2A] hover:bg-[#FAF5F8] hover:border-[#DCB0CC]',
        className,
      )}
    >
      <div
        className={cn(
          'flex h-5 w-5 items-center justify-center rounded-full transition-colors',
          isDark
            ? 'bg-amber-400/20 text-amber-300'
            : 'bg-[#FAF0F5] text-[#70204F]',
        )}
      >
        {isDark ? (
          <Sun size={12} strokeWidth={2.4} />
        ) : (
          <Moon size={12} strokeWidth={2.4} />
        )}
      </div>
      {showLabel && (
        <span className="text-[11px] font-bold tracking-tight">
          {isDark ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
    </button>
  );
};
