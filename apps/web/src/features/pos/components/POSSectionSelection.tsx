import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Coins,
  Loader2,
  History,
  Clock,
  Timer,
  User,
  Gift,
  TrendingUp,
} from 'lucide-react';
import {
  useCashDrawerControllerGetCurrentSession,
  getCashDrawerControllerGetCurrentSessionQueryKey,
} from '@/generated/api/cash-drawer/cash-drawer';
import { OpenDrawerDialog } from '@/features/cash-drawer/components/OpenDrawerDialog';
import { CloseDrawerDialog } from '@/features/cash-drawer/components/CloseDrawerDialog';
import { SessionReconciliationDialog } from '@/features/cash-drawer/components/SessionReconciliationDialog';
import { useAnyPermission } from '@/features/access-control/hooks/useAnyPermission';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { type PosBillingSectionCode } from '../types/posTerminal';
import type { CashDrawerSessionResponseDto } from '@/generated/api/model';
import { useAuth } from '@/features/auth/context/AuthContext';

interface Props {
  onSelectSection: (code: PosBillingSectionCode) => void;
  cartItemCount?: number;
}

/* ==========================================================================
   Custom Icons & Artwork Matching Reference Design
   ========================================================================== */

function CashRegisterHeaderIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="13" width="18" height="8" rx="2" />
      <path d="M5 13V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7" />
      <rect x="7" y="7" width="10" height="3" rx="1" />
      <line x1="8" y1="17" x2="16" y2="17" />
    </svg>
  );
}

function CashDrawerRadiantIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none">
      <line x1="24" y1="4" x2="24" y2="9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="14" y1="7" x2="17" y2="11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="34" y1="7" x2="31" y2="11" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="7" y1="15" x2="12" y2="17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="41" y1="15" x2="36" y2="17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M14 18L11 27H37L34 18H14Z" fill="currentColor" opacity="0.85" />
      <rect x="9" y="27" width="30" height="15" rx="3" fill="currentColor" />
      <line x1="13" y1="31" x2="35" y2="31" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
      <circle cx="24" cy="35" r="2" fill="white" />
    </svg>
  );
}

function CashDrawerBigRadiantIcon({ className = 'w-20 h-20' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none">
      <line x1="32" y1="4" x2="32" y2="11" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <line x1="17" y1="8" x2="22" y2="14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <line x1="47" y1="8" x2="42" y2="14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <line x1="8" y1="18" x2="14" y2="21" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <line x1="56" y1="18" x2="50" y2="21" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 23L15 36H49L45 23H19Z" fill="currentColor" opacity="0.9" />
      <rect x="12" y="36" width="40" height="20" rx="4" fill="currentColor" />
      <line x1="17" y1="40" x2="47" y2="40" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <circle cx="32" cy="46" r="2.5" fill="white" />
      <polygon points="31,46 33,46 33.5,50 30.5,50" fill="white" />
    </svg>
  );
}

function WomanSilhouetteWatermark({ className = 'w-72 h-72' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 280"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Outer flowing hair waves */}
      <path
        d="M140 20 C185 20 220 50 220 100 C220 160 170 190 195 260"
        strokeWidth="3"
        strokeOpacity="0.4"
      />
      <path
        d="M120 30 C155 25 185 40 195 70 C205 110 160 140 175 210 C180 240 170 265 160 280"
        strokeWidth="3.5"
        strokeOpacity="0.5"
      />
      <path
        d="M100 45 C125 40 145 45 155 65 C170 95 140 120 148 165 C152 205 138 240 128 260"
        strokeWidth="2.5"
        strokeOpacity="0.4"
      />
      {/* Delicate face profile outline */}
      <path
        d="M105 85 C100 95 90 105 85 110 C88 115 92 118 90 125 C85 128 80 130 82 135 C85 138 95 140 100 150 C105 160 100 175 105 190"
        strokeWidth="3"
        strokeOpacity="0.5"
      />
      {/* Cascading front curls */}
      <path
        d="M80 70 C60 90 55 120 65 145 C75 170 60 195 50 215 C45 225 50 245 60 255"
        strokeWidth="3.5"
        strokeOpacity="0.45"
      />
      <path
        d="M95 60 C80 75 75 95 80 115 C85 135 70 160 65 180 C60 200 70 215 75 230"
        strokeWidth="2.5"
        strokeOpacity="0.35"
      />
    </svg>
  );
}

function SilkTopRibbonWave() {
  return (
    <svg
      className="absolute top-0 right-0 w-[650px] h-48 text-[#F8E2EE]/40 dark:text-[#3D1A33]/25 pointer-events-none select-none z-0"
      viewBox="0 0 650 180"
      fill="none"
      preserveAspectRatio="none"
    >
      <path
        d="M0,40 C180,120 360,10 520,70 C580,95 620,60 650,40 L650,0 L0,0 Z"
        fill="currentColor"
        opacity="0.6"
      />
      <path
        d="M120,0 C260,80 420,20 650,90 L650,0 Z"
        fill="currentColor"
        opacity="0.4"
      />
    </svg>
  );
}

function SilkBottomWave() {
  return (
    <svg
      className="absolute bottom-0 right-0 w-[600px] h-32 text-[#F8E2EE]/60 dark:text-[#3D1A33]/30 pointer-events-none select-none z-0"
      viewBox="0 0 600 140"
      fill="none"
      preserveAspectRatio="none"
    >
      <path
        d="M0,90 C150,140 300,30 450,80 C530,105 570,60 600,70 L600,140 L0,140 Z"
        fill="currentColor"
      />
      <path
        d="M80,110 C240,50 400,135 600,85 L600,140 L80,140 Z"
        fill="currentColor"
        opacity="0.55"
      />
    </svg>
  );
}

/* ==========================================================================
   Section Card Definitions Matching Reference Design
   ========================================================================== */

const SECTION_CONFIG: Record<
  PosBillingSectionCode,
  {
    title: string;
    subtitle: string;
    image: string;
  }
> = {
  LADIES: {
    title: 'Ladies',
    subtitle: 'Hair, Beauty & More',
    image: '/pos-banners/ladies-banner.png',
  },
  GENTS: {
    title: 'Gents',
    subtitle: 'Hair & Grooming',
    image: '/pos-banners/gents-banner.png',
  },
  RETAIL: {
    title: 'Retail',
    subtitle: 'Products & Merchandise',
    image: '/pos-banners/retail-banner.png',
  },
};

/* ==========================================================================
   Main Component: Dual State Screen (Shift Closed vs Shift Open)
   ========================================================================== */

export const POSSectionSelection: React.FC<Props> = ({ onSelectSection, cartItemCount = 0 }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Drawer status queries & mutations
  const {
    data: drawerCurrent,
    isLoading: isDrawerLoading,
    refetch: refetchDrawer,
  } = useCashDrawerControllerGetCurrentSession({
    query: { staleTime: 10_000, refetchInterval: 30_000 },
  });

  const hasActiveSession = Boolean(
    (drawerCurrent as any)?.hasActiveSession ?? (drawerCurrent as any)?.data?.hasActiveSession,
  );
  const activeSession: CashDrawerSessionResponseDto | null =
    (drawerCurrent as any)?.session ?? (drawerCurrent as any)?.data?.session ?? null;

  // Dialog state
  const [isOpenDrawerOpen, setIsOpenDrawerOpen] = React.useState(false);
  const [isCloseDrawerOpen, setIsCloseDrawerOpen] = React.useState(false);
  const [reconciliationData, setReconciliationData] = React.useState<any>(null);
  const canAccessExpenses = useAnyPermission([
    'expenses.read',
    'expenses.create',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  ]);

  // Sections data
  const { data: sectionsData, isLoading: isSectionsLoading, isError: isSectionsError } = useSectionsControllerFindAll();
  const sections: Array<{ id: string; name: string; code: string; isActive?: boolean }> = Array.isArray(
    sectionsData,
  )
    ? (sectionsData as Array<{ id: string; name: string; code: string; isActive?: boolean }>)
    : (sectionsData as unknown as { data?: Array<{ id: string; name: string; code: string; isActive?: boolean }> })
        ?.data ?? [];

  const cards = React.useMemo(() => {
    const byCode = new Map(sections.filter((s) => s.isActive !== false).map((s) => [s.code, s]));
    return (['LADIES', 'GENTS', 'RETAIL'] as PosBillingSectionCode[])
      .map((code) => {
        const row = byCode.get(code);
        return row ? { code, name: row.name } : null;
      })
      .filter(Boolean) as { code: PosBillingSectionCode; name: string }[];
  }, [sections]);

  const handleDrawerSuccess = React.useCallback(() => {
    refetchDrawer();
    const queryKey = typeof getCashDrawerControllerGetCurrentSessionQueryKey === 'function'
      ? getCashDrawerControllerGetCurrentSessionQueryKey()
      : ['/api/v1/cash-drawer/current'];
    queryClient.invalidateQueries({ queryKey });
  }, [refetchDrawer, queryClient]);

  // Compute shift timing
  const { shiftOpenedTime, shiftDuration } = React.useMemo(() => {
    if (!activeSession?.openedAt) {
      return { shiftOpenedTime: '10:34 AM', shiftDuration: '1h 26m' };
    }
    const opened = new Date(activeSession.openedAt);
    const timeStr = opened.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - opened.getTime());
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return {
      shiftOpenedTime: timeStr,
      shiftDuration: `${hours}h ${mins}m`,
    };
  }, [activeSession?.openedAt]);

  // Loading state when checking drawer
  if (isDrawerLoading && !drawerCurrent) {
    return (
      <div className="flex flex-1 items-center justify-center p-12">
        <Loader2 className="h-8 w-8 animate-spin text-[#70204F]" />
      </div>
    );
  }

  /* ==========================================================================
     SCREEN 1: Cash Drawer is NOT Open
     ========================================================================== */
  if (!hasActiveSession) {
    return (
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[28px] border border-[#F3E8EE] dark:border-[#3D2444] bg-gradient-to-br from-[#FFF9FB] via-[#FAF1F6] to-[#FCEEF5] dark:from-[#1A101C] dark:via-[#150D17] dark:to-[#1B111E] p-6 text-center shadow-xs">
        <SilkBottomWave />

        {/* Centered Shift Start Card Content */}
        <div className="relative z-10 flex flex-col items-center max-w-xl mx-auto py-6 sm:py-8">
          <div className="w-12 h-1.5 bg-[#70204F] dark:bg-[#9C2C6E] rounded-full mb-3" />
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-[#70204F] dark:text-[#DCB0CC]">
            Hair Avenue POS System
          </h1>
          <p className="text-xs sm:text-sm md:text-base font-semibold text-[#85778A] dark:text-[#A895A5] mt-2 mb-6">
            Salon Sales • Services • Retail • Payments • Cash Management
          </p>

          {/* Big Radiant Icon Circle */}
          <div className="my-4 flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-full bg-[#FAF0F5] dark:bg-[#26172A] border-2 border-[#F3E8EE] dark:border-[#3D2444] shadow-xs relative">
            <CashDrawerBigRadiantIcon className="w-20 h-20 text-[#70204F] dark:text-[#DCB0CC]" />
          </div>

          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#281B2A] dark:text-[#FAF0F5]">
            Start Your Shift
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#85778A] dark:text-[#A895A5] max-w-md">
            Please open the cash drawer to begin today's POS operations.
          </p>

          <button
            type="button"
            onClick={() => setIsOpenDrawerOpen(true)}
            className="mt-6 inline-flex items-center gap-3 rounded-full bg-[#70204F] hover:bg-[#58153C] dark:bg-[#9C2C6E] dark:hover:bg-[#80225A] text-white px-8 py-3.5 text-sm sm:text-base font-bold shadow-md hover:shadow-lg transition-all duration-200 transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
          >
            <CashRegisterHeaderIcon className="w-5 h-5 text-white" />
            <span>Open Cash Drawer</span>
            <span className="text-lg">→</span>
          </button>
        </div>

        {/* Modal: Open Cash Drawer */}
        <OpenDrawerDialog
          isOpen={isOpenDrawerOpen}
          onClose={() => setIsOpenDrawerOpen(false)}
          onSuccess={() => {
            setIsOpenDrawerOpen(false);
            handleDrawerSuccess();
          }}
        />
      </div>
    );
  }

  /* ==========================================================================
     SCREEN 2: Cash Drawer IS Open (Exact Match to User Reference Design)
     ========================================================================== */
  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-start overflow-y-auto px-2 py-1.5 sm:px-4 sm:py-2.5 lg:px-6">
      {/* Background Silk Waves */}
      <SilkTopRibbonWave />
      <SilkBottomWave />

      {/* Top Hero Section: Title + Shift Open Badge + Close Drawer Button + Woman Watermark */}
      <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-2 pt-0 shrink-0">
        {/* Woman Silhouette Watermark in Hero Background */}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 text-[#70204F]/[0.08] dark:text-[#E8D5E3]/[0.04] pointer-events-none select-none hidden lg:block -mr-4">
          <WomanSilhouetteWatermark className="w-64 h-64" />
        </div>

        {/* Left Side: System Title with Plum Accent Line */}
        <div className="relative z-10">
          <div className="w-10 h-1.5 bg-[#70204F] dark:bg-[#9C2C6E] rounded-full mb-2.5" />
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#70204F] dark:text-[#DCB0CC]">
            Hair Avenue <span className="text-[#281B2A] dark:text-[#FAF0F5]">POS System</span>
          </h1>
        </div>

        {/* Right Side: Shift Open Badge & Close Drawer Button */}
        <div className="relative z-10 flex items-center gap-3.5 shrink-0">
          {/* Shift Open Badge */}
          <div className="flex items-center gap-3 rounded-2xl bg-white dark:bg-[#1B111E] border border-[#F3E8EE] dark:border-[#3D2444] px-4 py-2.5 shadow-2xs">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC]">
              <CashDrawerRadiantIcon className="w-5 h-5 text-[#70204F] dark:text-[#DCB0CC]" />
            </div>
            <div className="text-left">
              <p className="text-xs font-black text-[#281B2A] dark:text-[#FAF0F5] leading-tight">
                Shift Open
              </p>
              <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 leading-tight mt-0.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
                Cash Drawer Open
              </p>
            </div>
          </div>

          {/* Close Cash Drawer Button */}
          <button
            type="button"
            onClick={() => setIsCloseDrawerOpen(true)}
            className="inline-flex items-center gap-2.5 rounded-2xl bg-[#70204F] hover:bg-[#58153C] dark:bg-[#9C2C6E] dark:hover:bg-[#80225A] text-white px-5 sm:px-6 py-3 text-xs sm:text-sm font-bold shadow-xs transition-all active:scale-[0.98] cursor-pointer"
          >
            <CashRegisterHeaderIcon className="w-4 h-4 text-white" />
            <span>Close Cash Drawer</span>
          </button>
        </div>
      </div>

      {/* Main section cards + quick nav grouped (reduces vertical gap) */}
      <div className="relative z-10 mt-5 w-full shrink-0 sm:mt-8 md:mt-10">
        {isSectionsLoading && (
          <div className="flex h-60 w-full items-center justify-center">
            <Loader2 className="h-10 w-10 animate-spin text-[#70204F]" />
          </div>
        )}
        {isSectionsError && (
          <div className="w-full rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 p-4 text-center text-sm font-semibold text-rose-700 dark:text-rose-300">
            Could not load salon sections. Please check your network connection.
          </div>
        )}

        {!isSectionsLoading && !isSectionsError && (
          <div className="grid w-full grid-cols-1 gap-5 md:grid-cols-3 lg:gap-6">
            {cards.map(({ code }) => {
              const cfg = SECTION_CONFIG[code] || SECTION_CONFIG.GENTS;
              return (
                <button
                  type="button"
                  key={code}
                  onClick={() => onSelectSection(code)}
                  className="group relative flex w-full flex-row items-stretch overflow-hidden rounded-[26px] border border-[#F3E8EE] bg-white text-left shadow-[0_4px_24px_rgba(112,32,79,0.04)] transition-all duration-300 hover:border-[#70204F]/40 hover:shadow-[0_12px_36px_rgba(112,32,79,0.09)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#70204F]/50 dark:border-[#3D2444] dark:bg-[#1B111E] dark:hover:border-[#9C2C6E] h-[215px] sm:h-[235px]"
                >
                  {/* Left Side: Crisp High-Resolution Photo */}
                  <div className="relative w-[48%] h-full shrink-0 overflow-hidden bg-[#FAF0F5] dark:bg-[#26172A] rounded-l-[25px]">
                    <img
                      src={cfg.image}
                      alt={cfg.title}
                      className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  </div>

                  {/* Right Side: Content & Action */}
                  <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-5 text-center bg-white dark:bg-[#1B111E] z-10">
                    <h3 className="text-2xl font-black tracking-tight text-[#281B2A] transition-colors group-hover:text-[#70204F] dark:text-[#FAF0F5] dark:group-hover:text-[#DCB0CC]">
                      {cfg.title}
                    </h3>
                  </div>
                </button>
              );
            })}

            {/* Preserved cart indicator */}
            {cartItemCount > 0 && (
              <div className="col-span-1 text-center md:col-span-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1 text-xs font-bold text-amber-900 shadow-xs">
                  {cartItemCount} item{cartItemCount !== 1 ? 's' : ''} currently preserved in cart
                </span>
              </div>
            )}

            {/* Bottom Quick Navigation Dock — same width as section cards row */}
            <div className="col-span-1 w-full min-w-0 md:col-span-3">
              <div className="flex w-full flex-wrap items-stretch justify-center gap-2 rounded-2xl border border-[#F3E8EE] bg-white p-2.5 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E] sm:gap-3 sm:p-3 md:flex-nowrap md:justify-between">
                {/* Action 1: Previous Sales History (Highlighted Plum Button) */}
                <button
                  type="button"
                  onClick={() => navigate('/invoices')}
                  className="group relative flex min-h-[52px] min-w-[min(100%,240px)] flex-1 items-center gap-3 rounded-xl bg-[#70204F] px-5 py-3 text-white shadow-xs transition-all hover:bg-[#58153C] dark:bg-[#9C2C6E] dark:hover:bg-[#80225A] cursor-pointer sm:px-6 md:min-w-0 md:flex-none"
                >
                  <History size={18} strokeWidth={2.2} className="text-white" />
                  <div className="text-left leading-tight">
                    <p className="text-xs font-bold text-white">Previous Sales</p>
                    <p className="text-[10px] text-white/80">History & Receipts</p>
                  </div>
                </button>

                {/* Action 2: Vouchers */}
                <button
                  type="button"
                  onClick={() => navigate('/vouchers')}
                  className="flex min-h-[52px] min-w-[calc(50%-0.25rem)] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] cursor-pointer sm:min-w-[140px] md:min-w-0 md:flex-none md:px-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
                    <Gift size={20} strokeWidth={2} />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">Vouchers</p>
                    <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">Issue & Manage</p>
                  </div>
                </button>

                {/* Action 3: Cash Drawer */}
                <button
                  type="button"
                  onClick={() => navigate('/cash-drawer')}
                  className="flex min-h-[52px] min-w-[calc(50%-0.25rem)] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] cursor-pointer sm:min-w-[140px] md:min-w-0 md:flex-none md:px-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
                    <CashRegisterHeaderIcon className="w-5 h-5 text-[#70204F] dark:text-[#DCB0CC]" />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">Cash Drawer</p>
                    <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">Shift & Reconciliation</p>
                  </div>
                </button>

                {/* Action 4: Appointments */}
                <button
                  type="button"
                  onClick={() => navigate('/appointments')}
                  className="flex min-h-[52px] min-w-[calc(50%-0.25rem)] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] cursor-pointer sm:min-w-[140px] md:min-w-0 md:flex-none md:px-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
                    <Calendar size={18} strokeWidth={2} />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">Appointments</p>
                    <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">View & Manage</p>
                  </div>
                </button>

                {canAccessExpenses ? (
                  <button
                    type="button"
                    onClick={() => navigate('/expenses')}
                    className="flex min-h-[52px] min-w-[calc(50%-0.25rem)] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] cursor-pointer sm:min-w-[140px] md:min-w-0 md:flex-none md:px-4"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
                      <Coins size={18} strokeWidth={2} />
                    </div>
                    <div className="leading-tight">
                      <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">Expenses</p>
                      <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">Record & history</p>
                    </div>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => navigate('/my-sales')}
                  className="flex min-h-[52px] min-w-[calc(50%-0.25rem)] flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[#FAF5F8] dark:hover:bg-[#26172A] cursor-pointer sm:min-w-[140px] md:min-w-0 md:flex-none md:px-4"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F] dark:bg-[#26172A] dark:text-[#DCB0CC]">
                    <TrendingUp size={18} strokeWidth={2} />
                  </div>
                  <div className="leading-tight">
                    <p className="text-xs font-bold text-[#281B2A] dark:text-[#FAF0F5]">Employee sales</p>
                    <p className="text-[10px] text-[#85778A] dark:text-[#A895A5]">By stylist · daily</p>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Bar: Current Shift Status Matching Reference Design */}
      <div className="relative z-10 mt-auto pt-4 shrink-0">
        <div className="relative overflow-hidden rounded-2xl border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] px-6 py-3.5 shadow-xs flex items-center justify-between text-xs">
          {/* Subtle wave in bottom-right corner of current shift bar */}
          <svg
            className="absolute bottom-0 right-0 h-full w-48 text-[#F8E2EE]/40 dark:text-[#3D1A33]/30 pointer-events-none select-none z-0"
            viewBox="0 0 200 60"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M0,45 C60,20 120,60 200,30 L200,60 L0,60 Z"
              fill="currentColor"
            />
          </svg>

          {/* Current Shift Indicator */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="w-1.5 h-6 bg-[#70204F] dark:bg-[#9C2C6E] rounded-full" />
            <span className="font-extrabold text-[#281B2A] dark:text-[#FAF0F5] text-sm tracking-tight">
              Current Shift
            </span>
          </div>

          {/* Cashier Info */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC]">
              <User size={15} />
            </div>
            <div className="leading-tight">
              <span className="text-[10px] font-semibold text-[#85778A] dark:text-[#A895A5] block">Cashier</span>
              <span className="font-bold text-[#281B2A] dark:text-[#FAF0F5]">
                {activeSession?.openedBy?.fullName || user?.fullName || 'System Administrator'}
              </span>
            </div>
          </div>

          {/* Shift Opened At */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC]">
              <Clock size={15} />
            </div>
            <div className="leading-tight">
              <span className="text-[10px] font-semibold text-[#85778A] dark:text-[#A895A5] block">Opened At</span>
              <span className="font-bold text-[#281B2A] dark:text-[#FAF0F5]">{shiftOpenedTime}</span>
            </div>
          </div>

          {/* Shift Duration */}
          <div className="relative z-10 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC]">
              <Timer size={15} />
            </div>
            <div className="leading-tight">
              <span className="text-[10px] font-semibold text-[#85778A] dark:text-[#A895A5] block">Duration</span>
              <span className="font-bold text-[#281B2A] dark:text-[#FAF0F5]">{shiftDuration}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Close Drawer Dialog */}
      <CloseDrawerDialog
        isOpen={isCloseDrawerOpen}
        session={activeSession}
        onClose={() => setIsCloseDrawerOpen(false)}
        onSuccess={(recon) => {
          setIsCloseDrawerOpen(false);
          setReconciliationData(recon);
          handleDrawerSuccess();
        }}
      />

      {/* Modal: Session Reconciliation Summary upon Closing */}
      {reconciliationData && (
        <SessionReconciliationDialog
          isOpen={Boolean(reconciliationData)}
          sessionId={reconciliationData?.sessionId ?? activeSession?.id ?? null}
          initialData={reconciliationData}
          onClose={() => setReconciliationData(null)}
        />
      )}

    </div>
  );
};
