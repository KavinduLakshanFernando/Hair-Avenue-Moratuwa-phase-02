import * as React from 'react';
import { useParams } from 'react-router-dom';
import { RefreshCw, Receipt, CalendarDays, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { cn } from '@/lib/utils';
import { colomboTodayIso, formatDisplayDate } from '@/features/employees/utils/colomboDate';
import { useEmployeePerformanceDetail } from '@/features/employees/api/employeePerformanceApi';
import { PaymentMixBadges, CustomerMixBadges } from '@/features/employees/components/PerformanceMixBadges';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';
import { ThemeToggle } from '@/features/theme';

export const CashierEmployeeSalesDetailPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId: string }>();
  const isCashierTerminal = useCashierTerminalLayout();
  const [date, setDate] = React.useState(() => colomboTodayIso());

  const [year, month] = React.useMemo(() => {
    const [y, m] = date.split('-').map(Number);
    return [y, m];
  }, [date]);

  const dayQuery = useEmployeePerformanceDetail(employeeId ?? '', {
    mode: 'DAY',
    date,
  });

  const monthQuery = useEmployeePerformanceDetail(employeeId ?? '', {
    mode: 'MONTH',
    year,
    month,
  });

  const isToday = date === colomboTodayIso();
  const daySales = Number(dayQuery.data?.summary?.invoiceSalesTotal ?? 0);
  const monthTotal = Number(monthQuery.data?.summary?.invoiceSalesTotal ?? 0);

  const isFetching = dayQuery.isFetching || monthQuery.isFetching;
  const refetch = () => {
    void dayQuery.refetch();
    void monthQuery.refetch();
  };

  return (
    <div className={cn('space-y-5', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      <CashierPortalBackButton label="Employees" to="/my-sales?tab=employees" />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-[#281B2A] dark:text-[#FAF0F5]">
            {dayQuery.data?.displayName || dayQuery.data?.fullName || 'Employee'}
          </h1>
          <p className="mt-1 text-xs text-[#85778A] dark:text-[#A895A5]">
            {dayQuery.data?.employeeCode ? (
              <span className="font-mono">{dayQuery.data.employeeCode}</span>
            ) : (
              'Performance detail'
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          <Button variant="outline" size="sm" onClick={refetch} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'mr-1.5 animate-spin' : 'mr-1.5'} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#F3E8EE] bg-white p-3 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
        <CalendarDays size={18} className="text-[#70204F] dark:text-[#DCB0CC]" aria-hidden />
        <label className="text-[10px] font-bold uppercase tracking-wide text-[#85778A] dark:text-[#A895A5]">
          Filter date
        </label>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] px-3 py-2 text-sm font-semibold text-[#281B2A] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5]"
        />
        <span className="text-xs text-[#85778A] dark:text-[#A895A5]">{formatDisplayDate(date)}</span>
      </div>

      {(dayQuery.isError || monthQuery.isError) && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertCircle size={18} className="shrink-0" />
          <p>Could not load performance for this employee.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border-2 border-[#70204F]/20 bg-white p-5 shadow-xs dark:border-[#9C2C6E]/30 dark:bg-[#1B111E]">
          <div className="flex items-center gap-2 text-[#70204F] dark:text-[#DCB0CC]">
            <Receipt size={18} />
            <span className="text-[10px] font-bold uppercase tracking-wide">
              {isToday ? "Today's sales" : 'Sales on selected day'}
            </span>
          </div>
          <p className="mt-3 text-3xl font-black tabular-nums text-[#281B2A] dark:text-white">
            {dayQuery.isLoading ? '…' : `LKR ${formatLkr(daySales)}`}
          </p>
          <p className="mt-1 text-xs text-[#85778A] dark:text-[#A895A5]">
            {dayQuery.data?.summary?.invoiceLineCount ?? 0} service lines ·{' '}
            {dayQuery.data?.summary?.invoiceCount ?? 0} invoices
          </p>
        </div>

        <div className="rounded-2xl border border-[#F3E8EE] bg-[#FAF8FA] p-5 shadow-xs dark:border-[#3D2444] dark:bg-[#26172A]">
          <div className="flex items-center gap-2 text-[#281B2A] dark:text-[#FAF0F5]">
            <CalendarDays size={18} className="text-[#70204F] dark:text-[#DCB0CC]" />
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#85778A]">Month total</span>
          </div>
          <p className="mt-3 text-3xl font-black tabular-nums text-[#281B2A] dark:text-white">
            {monthQuery.isLoading ? '…' : `LKR ${formatLkr(monthTotal)}`}
          </p>
          <p className="mt-1 text-xs text-[#85778A] dark:text-[#A895A5]">
            {monthQuery.data?.periodLabel ?? `${year}-${String(month).padStart(2, '0')}`} ·{' '}
            {monthQuery.data?.summary?.invoiceCount ?? 0} invoices
          </p>
        </div>
      </div>

      {dayQuery.data?.days?.[0] ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 dark:border-[#3D2444] dark:bg-[#1B111E]">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#85778A]">Payment mix (day)</p>
            <div className="mt-2">
              <PaymentMixBadges mix={dayQuery.data.days[0].paymentMix} />
            </div>
          </div>
          <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 dark:border-[#3D2444] dark:bg-[#1B111E]">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#85778A]">Customer type (day)</p>
            <div className="mt-2">
              <CustomerMixBadges mix={dayQuery.data.days[0].customerTypeMix} />
            </div>
          </div>
        </div>
      ) : !dayQuery.isLoading && daySales < 0.01 ? (
        <div className="rounded-2xl border border-dashed border-[#EBDDE8] bg-[#FAF8FA] p-8 text-center dark:border-[#3D2444] dark:bg-[#26172A]">
          <p className="text-sm font-semibold text-[#281B2A] dark:text-[#FAF0F5]">No sales on this day</p>
          <p className="mt-1 text-xs text-[#85778A]">No issued lines attributed to this stylist on {formatDisplayDate(date)}.</p>
        </div>
      ) : null}
    </div>
  );
};