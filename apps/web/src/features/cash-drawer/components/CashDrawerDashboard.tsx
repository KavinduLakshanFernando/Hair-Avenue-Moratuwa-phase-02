import * as React from 'react';
import {
  Coins,
  ArrowDown,
  ArrowUpRight,
  Vault,
  Lock,
  Unlock,
  RefreshCw,
  Clock,
  User,
  AlertCircle,
  History,
  ReceiptText,
} from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { OpenDrawerDialog } from './OpenDrawerDialog';
import { CloseDrawerDialog } from './CloseDrawerDialog';
import { SessionReconciliationDialog } from './SessionReconciliationDialog';
import { CashCountDialog } from './CashCountDialog';
import { CashMovementTimeline } from './CashMovementTimeline';
import { SessionDailySummary } from './SessionDailySummary';
import { CardTerminalReconciliationPanel } from './CardTerminalReconciliationPanel';
import { SessionsHistoryTab } from './SessionsHistoryTab';
import { DEFAULT_CASH_DRAWER_POLICY, type CashDrawerPolicy } from '../constants/cash-drawer-policy';
import { cn } from '@/lib/utils';
import type {
  CashDrawerCurrentResponseDto,
  CashDrawerSessionResponseDto,
  CashDrawerReconciliationResponseDto,
} from '@/generated/api/model';

export interface CashDrawerDashboardProps {
  activeTab?: 'active' | 'history';
  onTabChange?: (tab: 'active' | 'history') => void;
  canReadHistory?: boolean;
  startDate?: string;
  endDate?: string;
  onDateChange?: (start: string, end: string) => void;
  dateFilterLabel?: string;
  isDateFiltered?: boolean;
  onResetToToday?: () => void;
}

function CashDrawerIcon({ className = 'w-5 h-5' }: { className?: string }) {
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

export const CashDrawerDashboard: React.FC<CashDrawerDashboardProps> = ({
  activeTab = 'active',
  onTabChange,
  canReadHistory = true,
  startDate,
  endDate,
  onDateChange,
  dateFilterLabel,
  isDateFiltered = false,
  onResetToToday,
}) => {
  const [currentData, setCurrentData] = React.useState<CashDrawerCurrentResponseDto | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Modals state
  const [isOpenDrawerOpen, setIsOpenDrawerOpen] = React.useState(false);
  const [isCloseDrawerOpen, setIsCloseDrawerOpen] = React.useState(false);
  const [completedReconciliation, setCompletedReconciliation] =
    React.useState<CashDrawerReconciliationResponseDto | null>(null);
  const [isCountOpen, setIsCountOpen] = React.useState(false);
  const [drawerPolicy, setDrawerPolicy] = React.useState<CashDrawerPolicy>(DEFAULT_CASH_DRAWER_POLICY);

  // Permissions
  const canOpenDrawer = usePermission('cash_drawer.open');
  const canCloseDrawer = usePermission('cash_drawer.close');
  const canManagerOverride = usePermission('cash_drawer.manager_override');

  const fetchCurrentSession = React.useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const res = await customAxiosInstance<{ success: boolean; data: CashDrawerCurrentResponseDto }>({
        url: '/api/v1/cash-drawer/current',
        method: 'GET',
      });

      const payload = res.data || (res as any);
      setCurrentData(payload);
      const policyFromApi = (payload as { policy?: CashDrawerPolicy })?.policy;
      if (policyFromApi) {
        setDrawerPolicy(policyFromApi);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch current cash drawer status.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchCurrentSession();
  }, [fetchCurrentSession]);

  const activeSession: CashDrawerSessionResponseDto | null = currentData?.session
    ? (currentData.session as CashDrawerSessionResponseDto)
    : null;
  const balance = activeSession?.balance;
  const availableCash = balance?.expectedCash ?? activeSession?.openingCash ?? 0;

  return (
    <div className="space-y-6">
      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={18} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchCurrentSession} className="text-xs h-7">
            Retry
          </Button>
        </div>
      )}

      {/* Main Drawer Status Card */}
      {isLoading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-xs">
          <RefreshCw size={24} className="mx-auto text-slate-400 animate-spin mb-3" />
          <p className="text-sm font-medium text-slate-500">Checking cash drawer status...</p>
        </div>
      ) : !currentData?.hasActiveSession || !activeSession ? (
        /* CLOSED STATE HERO */
        <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-[#FCFBF8] to-[#FAF5F8] p-8 text-center shadow-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#70204F] text-white shadow-sm">
            <Lock size={30} />
          </div>
          <h2 className="mt-4 text-xl font-bold tracking-tight text-slate-900">
            Main Salon Cash Drawer is Currently Closed
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">
            All canonical salon sections (Gents, Ladies, Weddings, Retail) share this single physical cash register. A cashier session must be opened to record cash payments and float movements.
          </p>

          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              type="button"
              disabled={!canOpenDrawer}
              onClick={() => setIsOpenDrawerOpen(true)}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold px-5 py-2.5 h-auto text-sm rounded-xl shadow-xs"
            >
              <Unlock size={18} className="mr-2" />
              Open Daily Cash Drawer Session
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={fetchCurrentSession}
              className="text-xs h-10 rounded-xl"
            >
              <RefreshCw size={14} className="mr-1.5" />
              Refresh Status
            </Button>
          </div>
          {!canOpenDrawer && (
            <p className="mt-3 text-xs text-amber-700">
              Your user account does not have permission to open cash drawer sessions. Contact an administrator.
            </p>
          )}
        </div>
      ) : (
        /* ACTIVE SESSION DASHBOARD - Reference Image 1 */
        <div className="space-y-6">
          {/* Active Session Hero Card */}
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs">
            {/* Subtle decor corner watermark */}
            <div className="absolute right-0 top-0 bottom-0 w-64 pointer-events-none opacity-40 bg-gradient-to-l from-[#FAF4F9] to-transparent flex items-center justify-end pr-4">
              <svg className="w-40 h-40 text-[#70204F]/10" viewBox="0 0 100 100" fill="currentColor">
                <circle cx="75" cy="40" r="30" />
                <path d="M40 80 Q 70 20 95 60" stroke="currentColor" strokeWidth="2" fill="none" />
              </svg>
            </div>

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                {/* Plum Register Icon Box */}
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#70204F] text-white shadow-sm shrink-0">
                  <CashDrawerIcon className="w-7 h-7" />
                </div>

                <div className="space-y-2">
                  <h2 className="sr-only">
                    Active Cash Drawer Session: {activeSession.sessionNumber}
                  </h2>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      ACTIVE CASH DRAWER SESSION
                    </span>
                    <div className="flex flex-wrap items-center gap-2.5 mt-0.5">
                      <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 font-mono">
                        {activeSession.sessionNumber}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] border border-[#A6F4C5] px-2.5 py-0.5 text-xs font-bold text-[#027A48]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#12B76A]" />
                        OPEN
                      </span>
                    </div>
                  </div>

                  {/* Metadata Row */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-500 pt-0.5">
                    <div className="flex items-center gap-2">
                      <User size={14} className="text-slate-400 shrink-0" />
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block leading-tight">Opened by</span>
                        <span className="font-bold text-slate-800">
                          {activeSession.openedBy.fullName}{' '}
                          <span className="text-slate-400 font-normal">({activeSession.openedBy.username})</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Clock size={14} className="text-slate-400 shrink-0" />
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block leading-tight">Started at</span>
                        <span className="font-bold text-slate-800">
                          {new Date(activeSession.openedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}{' '}
                          <span className="text-slate-400 font-normal">
                            ({new Date(activeSession.openedAt).toLocaleDateString()})
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Close Button on Right */}
              <div className="flex items-center gap-2 shrink-0">
                {(canCloseDrawer || canManagerOverride) && (
                  <Button
                    type="button"
                    onClick={() => setIsCloseDrawerOpen(true)}
                    className="bg-[#70204F] hover:bg-[#5C1B42] text-white text-xs font-semibold h-11 px-5 rounded-xl shadow-xs gap-2"
                  >
                    <Lock size={15} />
                    Close &amp; Reconcile Drawer
                  </Button>
                )}
              </div>
            </div>
          </div>

          <SessionDailySummary sessionId={activeSession.id} />
          <CardTerminalReconciliationPanel sessionId={activeSession.id} />

          {/* 4 KPI Metric Cards Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {/* Opening Cash Float */}
            <div className="rounded-2xl border border-[#F2ECE1] bg-[#FCFBF8] p-4 shadow-xs">
              <div className="flex items-center justify-between text-[#C59B51]">
                <Coins size={18} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">Opening Cash Float</p>
              <p className="mt-1 text-lg font-bold font-mono text-slate-900 tracking-tight">
                LKR{' '}
                {Number(activeSession.openingCash).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">Manually counted float</span>
            </div>

            {/* Total Cash In */}
            <div className="rounded-2xl border border-[#D1EEDB] bg-[#F4FAF6] p-4 shadow-xs">
              <div className="flex items-center justify-between text-emerald-600">
                <ArrowDown size={18} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">Total Cash In</p>
              <p className="mt-1 text-lg font-bold font-mono text-emerald-600 tracking-tight">
                +LKR{' '}
                {Number(balance?.totalCashIn ?? 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <span className="text-[11px] text-emerald-600/80 mt-1 block">Additions to register</span>
            </div>

            {/* Total Cash Out */}
            <div className="rounded-2xl border border-[#FEE4CE] bg-[#FFF9F3] p-4 shadow-xs">
              <div className="flex items-center justify-between text-amber-600">
                <ArrowUpRight size={18} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">Total Cash Out</p>
              <p className="mt-1 text-lg font-bold font-mono text-amber-600 tracking-tight">
                -LKR{' '}
                {Number(balance?.totalCashOut ?? 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <span className="text-[11px] text-amber-600/80 mt-1 block">Authorized payouts</span>
            </div>

            {/* Total Safe Drops */}
            <div className="rounded-2xl border border-[#E9D7FE] bg-[#F9F5FF] p-4 shadow-xs">
              <div className="flex items-center justify-between text-purple-600">
                <Vault size={18} />
              </div>
              <p className="mt-2 text-xs font-medium text-slate-500">Total Safe Drops</p>
              <p className="mt-1 text-lg font-bold font-mono text-purple-600 tracking-tight">
                -LKR{' '}
                {Number(balance?.totalCashDrop ?? 0).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
              <span className="text-[11px] text-purple-600/80 mt-1 block">Deposited to salon safe</span>
            </div>
          </div>

          {/* Table View Section: Live Movements vs Historical Sessions */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onTabChange?.('active')}
                  className={cn(
                    'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                    activeTab === 'active'
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50',
                  )}
                >
                  <ReceiptText size={14} />
                  <span>Live Movements (Active Session)</span>
                </button>

                {canReadHistory && (
                  <button
                    type="button"
                    onClick={() => onTabChange?.('history')}
                    className={cn(
                      'flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer',
                      activeTab === 'history'
                        ? 'bg-[#70204F] text-white shadow-xs'
                        : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50',
                    )}
                  >
                    <History size={14} />
                    <span>Historical Sessions &amp; Reconciliation Audit</span>
                    {isDateFiltered && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                          activeTab === 'history'
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FAF2F7] text-[#70204F] border border-[#EBDDE8]',
                        )}
                      >
                        {dateFilterLabel}
                      </span>
                    )}
                  </button>
                )}
              </div>

              {activeTab === 'history' && isDateFiltered && onResetToToday && (
                <button
                  type="button"
                  onClick={() => {
                    onResetToToday();
                    onTabChange?.('active');
                  }}
                  className="text-xs font-semibold text-[#70204F] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Return to Active Register &rarr;
                </button>
              )}
            </div>

            {activeTab === 'active' ? (
              <CashMovementTimeline sessionId={activeSession.id} />
            ) : (
              canReadHistory && (
                <SessionsHistoryTab
                  startDate={startDate}
                  endDate={endDate}
                  onDateChange={onDateChange}
                />
              )
            )}
          </div>
        </div>
      )}

      {/* When drawer is closed, allow viewing historical sessions audit below the hero if requested */}
      {(!currentData?.hasActiveSession || !activeSession) && !isLoading && canReadHistory && activeTab === 'history' && (
        <div className="space-y-4 pt-4 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <History size={16} className="text-[#70204F]" />
              Historical Sessions &amp; Reconciliation Audit
            </h3>
            {isDateFiltered && (
              <span className="rounded-full bg-[#FAF2F7] border border-[#EBDDE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#70204F]">
                Filtered: {dateFilterLabel}
              </span>
            )}
          </div>
          <SessionsHistoryTab
            startDate={startDate}
            endDate={endDate}
            onDateChange={onDateChange}
          />
        </div>
      )}

      {/* Open Drawer Dialog */}
      <OpenDrawerDialog
        isOpen={isOpenDrawerOpen}
        onClose={() => setIsOpenDrawerOpen(false)}
        onSuccess={fetchCurrentSession}
      />

      {/* Close Drawer Dialog */}
      {activeSession && (
        <CloseDrawerDialog
          isOpen={isCloseDrawerOpen}
          session={activeSession}
          onClose={() => setIsCloseDrawerOpen(false)}
          onSuccess={(recon) => {
            fetchCurrentSession();
            setCompletedReconciliation(recon);
          }}
        />
      )}

      {/* Post-closing Reconciliation Statement Modal */}
      <CashCountDialog
        isOpen={isCountOpen}
        policy={drawerPolicy}
        expectedCash={availableCash}
        onClose={() => setIsCountOpen(false)}
        onSuccess={fetchCurrentSession}
      />

      <SessionReconciliationDialog
        isOpen={Boolean(completedReconciliation)}
        sessionId={completedReconciliation?.sessionId || null}
        initialData={completedReconciliation}
        onClose={() => setCompletedReconciliation(null)}
      />
    </div>
  );
};

