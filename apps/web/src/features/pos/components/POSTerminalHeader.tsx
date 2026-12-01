import * as React from 'react';
import {
  Calendar,
  LogOut,
  User as UserIcon,
  Banknote,
  Coins,
  ChevronDown,
} from 'lucide-react';
import { useCashDrawerControllerGetCurrentSession } from '@/generated/api/cash-drawer/cash-drawer';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/context/AuthContext';
import { ThemeToggle } from '@/features/theme';

interface POSTerminalHeaderProps {
  currentTimeStr: string;
  /** Full landing screen (section picker) vs in-terminal billing workspace */
  variant?: 'landing' | 'workspace';
  shortTimeStr?: string;
  /** Section picker: show cashier name + sign out; billing workspace: header only */
  showCashierSessionActions?: boolean;
  useShortClock?: boolean;
  /** Billing workspace: return to POS section home (Ladies / Gents / Retail). */
  onBrandClick?: () => void;
}

export const POSTerminalHeader: React.FC<POSTerminalHeaderProps> = ({
  currentTimeStr,
  variant = 'workspace',
  shortTimeStr,
  showCashierSessionActions = true,
  useShortClock = false,
  onBrandClick,
}) => {
  const { user, logout } = useAuth();
  const { data: drawerCurrent } = useCashDrawerControllerGetCurrentSession({
    query: { staleTime: 30_000, refetchInterval: 60_000 },
  });
  const drawerOpen = drawerCurrent?.hasActiveSession === true;
  const isLanding = variant === 'landing';
  const displayTime = isLanding && useShortClock && shortTimeStr ? shortTimeStr : currentTimeStr;

  const liveFormattedDateTime = React.useMemo(() => {
    const now = new Date();
    const datePart = now.toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = now.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    return `${datePart} – ${timePart}`;
  }, [currentTimeStr]);

  if (isLanding) {
    return (
      <header
        className="mb-3 flex shrink-0 flex-col gap-2.5 rounded-2xl border border-[#F3E8EE] bg-white px-3.5 py-2.5 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E] sm:gap-3 sm:px-5 sm:py-3"
        data-pos-landing-header
      >
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-[#EBDDE8] dark:border-white/20 p-1 shadow-xs overflow-hidden">
                <img
                  src="/hair-avanue-logo.png"
                  alt="Hair Avenue"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="leading-tight shrink-0">
                <h1 className="text-sm font-black tracking-tight text-[#281B2A] dark:text-white leading-none">
                  Hair Avenue
                </h1>
                <p className="text-[9px] font-extrabold tracking-widest text-[#85778A] dark:text-[#DCB0CC] uppercase mt-0.5">
                  SALON
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-bold shadow-2xs ${
                drawerOpen
                  ? 'border-[#A3E6CD] bg-[#E8F8F0] text-[#1D7A58] dark:border-[#1E5C43] dark:bg-[#0E3525] dark:text-[#6EE7B7]'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
              }`}
            >
              <Coins size={13} className={drawerOpen ? 'text-[#1D7A58] dark:text-[#6EE7B7]' : 'text-rose-600 dark:text-rose-400'} />
              <span>Drawer: {drawerOpen ? 'OPEN' : 'CLOSED'}</span>
            </span>

            <div className="hidden sm:flex items-center gap-1.5 rounded-full border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF5F8]/60 dark:bg-[#26172A] px-3.5 py-1 text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] shadow-2xs">
              <Calendar size={13} className="text-[#70204F] dark:text-[#DCB0CC]" />
              <span className="tabular-nums">{liveFormattedDateTime}</span>
            </div>

            <ThemeToggle variant="icon" />

            <div className="flex items-center gap-2 rounded-full border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF5F8]/60 dark:bg-[#26172A] pl-1 pr-3 py-1 shadow-2xs">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#281B2A] dark:bg-[#3D2444] text-white shadow-xs">
                <UserIcon size={14} />
              </div>
              <div className="hidden lg:block text-left text-xs leading-none">
                <p className="font-bold text-[#281B2A] dark:text-[#FAF0F5]">{user?.fullName || 'System Administrator'}</p>
                <p className="text-[10px] font-semibold text-[#85778A] dark:text-[#A895A5] mt-0.5">Cashier</p>
              </div>
              <ChevronDown size={12} className="text-[#85778A] dark:text-[#A895A5] ml-0.5 hidden sm:block" />
            </div>

            {showCashierSessionActions && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => void logout()}
                title="Sign Out"
                className="h-10 w-10 rounded-full text-[#85778A] dark:text-[#A895A5] hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300"
              >
                <LogOut size={18} />
              </Button>
            )}
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="mb-2 flex shrink-0 flex-col gap-2.5 rounded-2xl border border-[#F3E8EE] bg-white px-3 py-2.5 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E] min-[1366px]:px-4 sm:gap-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={onBrandClick}
            disabled={!onBrandClick}
            title={onBrandClick ? 'Back to POS home' : undefined}
            className={`flex items-center gap-2 rounded-lg text-left transition-colors ${
              onBrandClick ? 'cursor-pointer hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/40' : 'cursor-default'
            }`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-[#EBDDE8] dark:border-white/20 p-1 overflow-hidden shadow-xs">
              <img src="/hair-avanue-logo.png" alt="Hair Avenue" className="h-full w-full object-contain" />
            </div>
            <span className="text-sm font-black tracking-tight text-[#70204F] dark:text-white">Hair Avenue</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-2.5">
          <span
            className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
              drawerOpen
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            <Banknote size={11} />
            Drawer: {drawerOpen ? 'OPEN' : 'CLOSED'}
          </span>

          <div className="flex items-center gap-1.5 rounded-full border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF5F8]/50 dark:bg-[#26172A] px-3 py-1 text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] shadow-2xs">
            <Calendar size={13} className="text-[#70204F] dark:text-[#DCB0CC]" />
            <time dateTime={new Date().toISOString()} className="tabular-nums">
              {displayTime}
            </time>
          </div>

          <ThemeToggle variant="icon" />

          <div className="flex items-center gap-2 pl-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#281B2A] dark:bg-[#3D2444] text-white shadow-xs">
              <UserIcon size={14} />
            </div>
            <div className="hidden text-left lg:block leading-tight">
              <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">{user?.fullName || 'Kashee'}</p>
              <p className="text-[10px] font-semibold text-[#85778A] dark:text-[#A895A5]">Cashier</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};