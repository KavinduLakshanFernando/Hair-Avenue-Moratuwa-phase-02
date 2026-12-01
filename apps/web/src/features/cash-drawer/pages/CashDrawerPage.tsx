import * as React from 'react';
import {
  History,
  RefreshCw,
  Layers,
  ArrowLeft,
  Calendar,
  ChevronDown,
  Check,
  RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { cn } from '@/lib/utils';
import { CashDrawerDashboard } from '../components/CashDrawerDashboard';
import { resolveBusinessDateRange, type BusinessDatePreset } from '@/lib/businessDateRange';
import { formatInSalonDateKey } from '@/lib/dateUtils';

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

type TabKey = 'active' | 'history';

const PRESET_OPTIONS: { id: BusinessDatePreset; label: string }[] = [
  { id: 'TODAY', label: 'Today' },
  { id: 'YESTERDAY', label: 'Yesterday' },
  { id: 'THIS_WEEK', label: 'This Week' },
  { id: 'THIS_MONTH', label: 'This Month' },
  { id: 'ALL', label: 'All Dates' },
  { id: 'CUSTOM', label: 'Custom' },
];

export const CashDrawerPage: React.FC = () => {
  const isCashierTerminal = useCashierTerminalLayout();
  const canReadHistory = usePermission('cash_drawer.view_history');
  const [activeTab, setActiveTab] = React.useState<TabKey>('active');
  const [refreshKey, setRefreshKey] = React.useState(0);

  // Date range filtering state
  const [datePreset, setDatePreset] = React.useState<BusinessDatePreset>('TODAY');
  const [filterStartDate, setFilterStartDate] = React.useState<string>('');
  const [filterEndDate, setFilterEndDate] = React.useState<string>('');
  const [customStart, setCustomStart] = React.useState<string>('');
  const [customEnd, setCustomEnd] = React.useState<string>('');
  const [isDateDropdownOpen, setIsDateDropdownOpen] = React.useState(false);
  const dateDropdownRef = React.useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dateDropdownRef.current && !dateDropdownRef.current.contains(e.target as Node)) {
        setIsDateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const todayFormatted = React.useMemo(() => {
    return new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Colombo' });
  }, []);

  const dateFilterLabel = React.useMemo(() => {
    if (datePreset === 'TODAY') {
      return `Business date: Today (${todayFormatted})`;
    }
    if (datePreset === 'YESTERDAY') {
      return 'Business date: Yesterday';
    }
    if (datePreset === 'THIS_WEEK') {
      return 'Date range: This week';
    }
    if (datePreset === 'THIS_MONTH') {
      return 'Date range: This month';
    }
    if (datePreset === 'ALL') {
      return 'Date range: All dates';
    }
    if (filterStartDate && filterEndDate) {
      return `Date range: ${filterStartDate} to ${filterEndDate}`;
    }
    if (filterStartDate) {
      return `Date range: From ${filterStartDate}`;
    }
    if (filterEndDate) {
      return `Date range: To ${filterEndDate}`;
    }
    return 'Custom date range';
  }, [datePreset, todayFormatted, filterStartDate, filterEndDate]);

  const handleSelectPreset = (preset: BusinessDatePreset) => {
    setDatePreset(preset);
    if (preset === 'CUSTOM') {
      return;
    }
    if (preset === 'ALL') {
      setFilterStartDate('');
      setFilterEndDate('');
      if (canReadHistory) setActiveTab('history');
      setIsDateDropdownOpen(false);
      return;
    }
    if (preset === 'TODAY') {
      setFilterStartDate('');
      setFilterEndDate('');
      setIsDateDropdownOpen(false);
      return;
    }
    const bounds = resolveBusinessDateRange({ preset });
    const startKey = bounds.start ? formatInSalonDateKey(bounds.start) : '';
    const endKey = bounds.end ? formatInSalonDateKey(bounds.end) : '';
    setFilterStartDate(startKey);
    setFilterEndDate(endKey);
    if (canReadHistory) setActiveTab('history');
    setIsDateDropdownOpen(false);
  };

  const handleApplyCustom = () => {
    if (!customStart && !customEnd) return;
    setDatePreset('CUSTOM');
    setFilterStartDate(customStart);
    setFilterEndDate(customEnd);
    if (canReadHistory) setActiveTab('history');
    setIsDateDropdownOpen(false);
  };

  const handleResetToToday = () => {
    setDatePreset('TODAY');
    setFilterStartDate('');
    setFilterEndDate('');
    setCustomStart('');
    setCustomEnd('');
    setIsDateDropdownOpen(false);
  };

  const toolbarActions = (
    <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto justify-end">
          {/* Interactive Date Range Selector Component */}
          <div ref={dateDropdownRef} className="relative z-30">
            <button
              type="button"
              onClick={() => setIsDateDropdownOpen((prev) => !prev)}
              aria-label="Filter cash drawer date range"
              aria-expanded={isDateDropdownOpen}
              className={cn(
                'inline-flex items-center gap-1.5 text-xs font-medium rounded-xl border px-3.5 py-2 shadow-xs transition-colors cursor-pointer',
                datePreset !== 'TODAY'
                  ? 'bg-[#FAF2F7] text-[#70204F] border-[#EBDDE8] font-semibold'
                  : 'text-slate-600 border-slate-200 bg-white hover:bg-slate-50',
              )}
            >
              <Calendar
                className={cn('w-3.5 h-3.5', datePreset !== 'TODAY' ? 'text-[#70204F]' : 'text-slate-400')}
              />
              <span>{dateFilterLabel}</span>
              <ChevronDown
                size={13}
                className={cn(
                  'transition-transform',
                  isDateDropdownOpen ? 'rotate-180' : '',
                  datePreset !== 'TODAY' ? 'text-[#70204F]' : 'text-slate-400',
                )}
              />
            </button>

            {isDateDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-72 sm:w-80 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl animate-in fade-in zoom-in-95 duration-100 z-50">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                  <span className="text-xs font-bold text-slate-900">Select Date Range</span>
                  {datePreset !== 'TODAY' && (
                    <button
                      type="button"
                      onClick={handleResetToToday}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#70204F] hover:underline"
                    >
                      <RotateCcw size={11} />
                      Reset to Today
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 mb-2">
                  {PRESET_OPTIONS.map((item) => {
                    const isSelected = datePreset === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectPreset(item.id)}
                        className={cn(
                          'flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors text-left',
                          isSelected
                            ? 'bg-[#F6EAF2] text-[#70204F] font-bold'
                            : 'text-slate-700 hover:bg-slate-50',
                        )}
                      >
                        <span>{item.label}</span>
                        {isSelected && <Check size={12} className="text-[#70204F]" />}
                      </button>
                    );
                  })}
                </div>

                {datePreset === 'CUSTOM' && (
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <div className="text-[11px] font-medium text-slate-500">Custom Date Range:</div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <span className="block text-[10px] text-slate-400 mb-0.5">From:</span>
                        <input
                          type="date"
                          value={customStart}
                          onChange={(e) => setCustomStart(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                      </div>
                      <div className="flex-1">
                        <span className="block text-[10px] text-slate-400 mb-0.5">To:</span>
                        <input
                          type="date"
                          value={customEnd}
                          onChange={(e) => setCustomEnd(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                        />
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleApplyCustom}
                      className="w-full h-8 rounded-lg bg-[#70204F] hover:bg-[#5C1B42] text-white text-xs font-semibold"
                    >
                      Apply Range Filter
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {canReadHistory && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setActiveTab(activeTab === 'active' ? 'history' : 'active')}
              className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium h-9 px-3.5 shadow-xs gap-1.5"
            >
              {activeTab === 'history' ? (
                <>
                  <ArrowLeft size={14} />
                  Active Register
                </>
              ) : (
                <>
                  <History size={14} className="text-slate-500" />
                  View History
                </>
              )}
            </Button>
          )}

      <Button
        variant="outline"
        size="sm"
        onClick={() => setRefreshKey((k) => k + 1)}
        className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium h-9 px-3.5 shadow-xs gap-1.5"
      >
        <RefreshCw size={14} className="text-slate-500" />
        Refresh
      </Button>
    </div>
  );

  return (
    <div className={cn('space-y-6', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      {isCashierTerminal ? (
        <div className="flex flex-col gap-3">
          <CashierPortalBackButton />
          <div className="flex flex-wrap items-center justify-end gap-2">{toolbarActions}</div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#70204F] text-white shadow-xs shrink-0 mt-0.5">
              <CashRegisterHeaderIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Cash Drawer Management
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF2F7] border border-[#EBDDE8] px-3 py-0.5 text-xs font-semibold text-[#70204F]">
                  <Layers size={13} className="text-[#70204F]" />
                  Shared Counter Register
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Manage daily cash operations, reconciliation and closing for Hair Avenue.
              </p>
            </div>
          </div>
          {toolbarActions}
        </div>
      )}

      {/* Main Content: Dashboard with Top Cards always visible */}
      <CashDrawerDashboard
        key={refreshKey}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        canReadHistory={canReadHistory}
        startDate={filterStartDate}
        endDate={filterEndDate}
        onDateChange={(start, end) => {
          setFilterStartDate(start);
          setFilterEndDate(end);
          if (!start && !end) {
            setDatePreset('ALL');
          } else {
            setDatePreset('CUSTOM');
            setCustomStart(start);
            setCustomEnd(end);
          }
        }}
        dateFilterLabel={dateFilterLabel}
        isDateFiltered={datePreset !== 'TODAY'}
        onResetToToday={handleResetToToday}
      />
    </div>
  );
};

