import * as React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { RefreshCw, Receipt, UserCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { cn } from '@/lib/utils';
import { colomboTodayIso, formatDisplayDate } from '@/features/employees/utils/colomboDate';
import {
  useActiveEmployeesDirectory,
  useDailyEmployeePerformance,
  useMyEmployeePerformance,
} from '@/features/employees/api/employeePerformanceApi';
import { PaymentMixBadges } from '@/features/employees/components/PerformanceMixBadges';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';
import { ThemeToggle } from '@/features/theme';
import { parseEmployeeList } from '@/features/employees/utils/parseEmployeeList';
import type { EmployeeResponseDto } from '@/generated/api/model';
import {
  CashierEmployeeSalesTabs,
  type CashierEmployeeSalesTab,
} from '../components/CashierEmployeeSalesTabs';
import { CashierEmployeePickerCard } from '../components/CashierEmployeePickerCard';

function parseTab(raw: string | null, canTeam: boolean): CashierEmployeeSalesTab {
  if (raw === 'employees' && canTeam) return 'employees';
  if (raw === 'mine') return 'mine';
  if (raw === 'daily' && canTeam) return 'daily';
  return canTeam ? 'daily' : 'mine';
}

export const CashierEmployeeSalesHubPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isCashierTerminal = useCashierTerminalLayout();
  const canViewTeam = usePermission('employees.read');
  const showMineTab = true;

  const tab = parseTab(searchParams.get('tab'), canViewTeam);
  const setTab = (next: CashierEmployeeSalesTab) => {
    setSearchParams({ tab: next }, { replace: true });
  };

  const [date, setDate] = React.useState(colomboTodayIso);

  const teamQuery = useDailyEmployeePerformance(date);
  const mineQuery = useMyEmployeePerformance({ mode: 'DAY', date });
  const employeesQuery = useActiveEmployeesDirectory({
    enabled: canViewTeam && tab === 'employees',
  });

  const employeeCards = React.useMemo((): { id: string; name: string; subtitle?: string }[] => {
    const fromMaster = parseEmployeeList(employeesQuery.data);
  const sorted = [...fromMaster].sort((a, b) =>
      (a.displayName || a.fullName).localeCompare(b.displayName || b.fullName, undefined, {
        sensitivity: 'base',
      }),
    );

    if (sorted.length > 0) {
      return sorted.map((e: EmployeeResponseDto) => ({
        id: e.id,
        name: e.displayName || e.fullName,
        subtitle: e.designation?.name ?? e.employeeCode,
      }));
    }

    return (teamQuery.data?.employees ?? []).map((row) => ({
      id: row.employeeId,
      name: row.displayName || row.fullName,
      subtitle: row.designationName ?? row.employeeCode,
    }));
  }, [employeesQuery.data, teamQuery.data?.employees]);

  const teamRows = React.useMemo(() => {
    const rows = teamQuery.data?.employees ?? [];
    return [...rows].sort((a, b) => Number(b.invoiceSalesTotal) - Number(a.invoiceSalesTotal));
  }, [teamQuery.data?.employees]);

  const activeRefetch =
    tab === 'mine' ? mineQuery.refetch : tab === 'daily' ? teamQuery.refetch : employeesQuery.refetch;
  const isFetching =
    tab === 'mine'
      ? mineQuery.isFetching
      : tab === 'daily'
        ? teamQuery.isFetching
        : employeesQuery.isFetching;

  const teamSummary = teamQuery.data?.summary;
  const mineData = mineQuery.data;
  const dayRow = mineData?.days?.[0];

  return (
    <div className={cn('space-y-5', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      <CashierPortalBackButton />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-[#281B2A] dark:text-[#FAF0F5]">
            Employee performance
          </h1>
          <p className="mt-1 text-xs text-[#85778A] dark:text-[#A895A5]">
            View employee performance details — daily salon totals or per stylist.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          <Button variant="outline" size="sm" onClick={() => void activeRefetch()} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'mr-1.5 animate-spin' : 'mr-1.5'} />
            Refresh
          </Button>
        </div>
      </div>

      <CashierEmployeeSalesTabs
        value={tab}
        onChange={setTab}
        showTeamTabs={canViewTeam}
        showMineTab={showMineTab}
      />

      {(tab === 'daily' || tab === 'mine') && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#F3E8EE] bg-white p-3 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
          <label className="text-[10px] font-bold uppercase tracking-wide text-[#85778A] dark:text-[#A895A5]">
            Business day
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] px-3 py-2 text-sm font-semibold text-[#281B2A] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5]"
          />
          <span className="text-xs text-[#85778A] dark:text-[#A895A5]">{formatDisplayDate(date)} (Colombo)</span>
        </div>
      )}

      {tab === 'daily' && canViewTeam && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
              <div className="flex items-center gap-2 text-[#70204F] dark:text-[#DCB0CC]">
                <Receipt size={18} />
                <span className="text-[10px] font-bold uppercase tracking-wide">Salon total</span>
              </div>
              <p className="mt-2 text-2xl font-black tabular-nums text-[#281B2A] dark:text-white">
                {teamQuery.isLoading ? '…' : `LKR ${formatLkr(Number(teamSummary?.invoiceSalesTotal ?? 0))}`}
              </p>
              <p className="text-[11px] text-[#85778A] dark:text-[#A895A5]">
                {teamSummary?.invoiceCount ?? 0} invoices · {teamSummary?.invoiceLineCount ?? 0} lines
              </p>
            </div>
            <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
              <div className="flex items-center gap-2 text-[#70204F] dark:text-[#DCB0CC]">
                <UserCircle2 size={18} />
                <span className="text-[10px] font-bold uppercase tracking-wide">Stylists with sales</span>
              </div>
              <p className="mt-2 text-2xl font-black tabular-nums text-[#281B2A] dark:text-white">
                {teamQuery.isLoading ? '…' : teamRows.filter((r) => Number(r.invoiceSalesTotal) > 0).length}
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#F3E8EE] bg-white shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
            <div className="border-b border-[#F3E8EE] px-4 py-3 dark:border-[#3D2444]">
              <h2 className="text-sm font-extrabold text-[#281B2A] dark:text-[#FAF0F5]">Employee-wise sales</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-[#FAF5F8] text-[10px] font-bold uppercase tracking-wide text-[#85778A] dark:bg-[#26172A] dark:text-[#A895A5]">
                  <tr>
                    <th className="px-3 py-2.5">Employee</th>
                    <th className="px-3 py-2.5 text-right">Lines</th>
                    <th className="px-3 py-2.5 text-right">Invoices</th>
                    <th className="px-3 py-2.5 text-right">Sales (LKR)</th>
                    <th className="px-3 py-2.5">Payment mix</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8EE] dark:divide-[#3D2444]">
                  {teamQuery.isLoading && (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-[#85778A]">
                        Loading…
                      </td>
                    </tr>
                  )}
                  {!teamQuery.isLoading &&
                    teamRows.map((row) => {
                      const sales = Number(row.invoiceSalesTotal);
                      return (
                        <tr
                          key={row.employeeId}
                          className="cursor-pointer hover:bg-[#FAF5F8] dark:hover:bg-[#26172A]"
                          onClick={() => navigate(`/my-sales/employee/${row.employeeId}`)}
                        >
                          <td className="px-3 py-3 font-bold text-[#281B2A] dark:text-[#FAF0F5]">
                            {row.displayName || row.fullName}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">{row.invoiceLineCount}</td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums">{row.invoiceCount}</td>
                          <td className="px-3 py-3 text-right font-mono text-sm font-black text-[#70204F] dark:text-[#DCB0CC]">
                            {formatLkr(sales)}
                          </td>
                          <td className="px-3 py-3">
                            {sales > 0.009 ? (
                              <PaymentMixBadges mix={row.paymentMix} />
                            ) : (
                              <span className="text-[#85778A]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'employees' && canViewTeam && (
        <>
          {employeesQuery.isLoading && employeeCards.length === 0 ? (
            <p className="py-16 text-center text-sm text-[#85778A] dark:text-[#A895A5]">Loading employees…</p>
          ) : employeesQuery.isError ? (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
              <AlertCircle size={18} className="shrink-0" />
              <p>Could not load employee list. Try Refresh or use Daily statistics.</p>
            </div>
          ) : employeeCards.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#85778A] dark:text-[#A895A5]">
              No active employees found in the directory.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {employeeCards.map((emp) => (
                <CashierEmployeePickerCard
                  key={emp.id}
                  name={emp.name}
                  subtitle={emp.subtitle}
                  onClick={() => navigate(`/my-sales/employee/${emp.id}`)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'mine' && (
        <>
          {mineQuery.isError ? (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertCircle size={18} className="shrink-0" />
              <p>Unable to load your sales. Try again or contact support.</p>
            </div>
          ) : (
            <>
              {!mineQuery.isLoading && !mineData?.employeeId ? (
                <div className="mb-3 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
                  <AlertCircle size={18} className="shrink-0" />
                  <p>
                    Your login is not linked to an employee profile. Ask an administrator to link your user
                    account to see attributed sales here.
                  </p>
                </div>
              ) : null}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-xs dark:border-[#3D2444] dark:bg-[#1B111E]">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#85778A]">Today&apos;s sales</p>
                <p className="mt-2 text-2xl font-black tabular-nums text-[#281B2A] dark:text-white">
                  {mineQuery.isLoading
                    ? '…'
                    : `LKR ${formatLkr(Number(mineData?.summary?.invoiceSalesTotal ?? 0))}`}
                </p>
                <p className="text-[11px] text-[#85778A]">
                  {mineData?.summary?.invoiceLineCount ?? 0} lines · {mineData?.summary?.invoiceCount ?? 0} invoices
                </p>
              </div>
              {dayRow ? (
                <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 dark:border-[#3D2444] dark:bg-[#1B111E]">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#85778A]">Payment mix</p>
                  <div className="mt-2">
                    <PaymentMixBadges mix={dayRow.paymentMix} />
                  </div>
                </div>
              ) : null}
            </div>
            </>
          )}
        </>
      )}
    </div>
  );
};