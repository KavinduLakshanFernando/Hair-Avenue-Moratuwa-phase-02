import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, UserCircle2, Receipt, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { StaffManagementNav } from '@/components/layout/StaffManagementNav';
import { EmployeePerformanceNav } from '../components/EmployeePerformanceNav';
import { FilterToolbar, FilterToolbarRow, filterDateInputClass } from '@/components/shared/FilterToolbar';
import { PerformanceKpiCard } from '../components/PerformanceKpiCard';
import {
  CustomerMixBadges,
  PaymentMixBadges,
} from '../components/PerformanceMixBadges';
import { useDailyEmployeePerformance } from '../api/employeePerformanceApi';
import { colomboTodayIso, formatDisplayDate } from '../utils/colomboDate';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';

export const EmployeePerformancePage: React.FC = () => {
  const navigate = useNavigate();
  const [date, setDate] = React.useState(colomboTodayIso);
  const { data, isLoading, refetch, isFetching } = useDailyEmployeePerformance(date);

  const summary = data?.summary;

  return (
    <div className="space-y-4 pb-8">
      <StaffManagementNav />
      <PageHeader
        title="Employee performance"
        description="Issued sales and mix metrics by stylist for a business day (Asia/Colombo)."
      >
        <Button
          variant="outline"
          size="sm"
          className="border-[#EBDDE8]"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw size={14} className={isFetching ? 'animate-spin mr-1.5' : 'mr-1.5'} />
          Refresh
        </Button>
      </PageHeader>

      <EmployeePerformanceNav />

      <FilterToolbar>
        <FilterToolbarRow label="Date">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={filterDateInputClass}
          />
          <span className="text-xs text-slate-500 ml-0 sm:ml-2">
            Showing {formatDisplayDate(date)}
          </span>
        </FilterToolbarRow>
      </FilterToolbar>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <PerformanceKpiCard
          title="Invoices"
          value={`LKR ${formatLkr(Number(summary?.invoiceSalesTotal ?? 0))}`}
          subtitle={`${summary?.invoiceCount ?? 0} invoices · ${summary?.invoiceLineCount ?? 0} service lines`}
          tone="brand"
          icon={<Receipt size={16} className="text-[#70204F]" />}
        />
        <PerformanceKpiCard
          title="Paid advances"
          value={`LKR ${formatLkr(Number(summary?.advanceTotal ?? 0))}`}
          subtitle={`${summary?.advanceCount ?? 0} advances`}
          tone="slate"
          icon={<Wallet size={16} className="text-slate-400" />}
          footer="Payroll advances module is not enabled yet — values stay at zero until TASK payroll ships."
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-bold text-slate-900">Employee details</h2>
          <div className="flex flex-wrap gap-3 text-[10px] text-slate-500">
            <span>
              <span className="inline-block h-2 w-2 rounded-full bg-rose-200 mr-1" />
              Attendance not tracked yet
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[1000px]">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Employee</th>
                <th className="px-3 py-2.5">Attendance</th>
                <th className="px-3 py-2.5 text-right">Invoices</th>
                <th className="px-3 py-2.5">Payment method %</th>
                <th className="px-3 py-2.5">Customer type %</th>
                <th className="px-3 py-2.5 text-right">Sales (LKR)</th>
                <th className="px-3 py-2.5 text-right">Advances (LKR)</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Loading performance…
                  </td>
                </tr>
              )}
              {!isLoading && (data?.employees.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No performer data for this date.
                  </td>
                </tr>
              )}
              {data?.employees.map((row) => (
                <tr
                  key={row.employeeId}
                  className="hover:bg-slate-50/80 cursor-pointer"
                  onClick={() => navigate(`/employees/performance/${row.employeeId}`)}
                >
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2">
                      <UserCircle2 size={28} className="text-slate-300 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-900">
                          {row.displayName || row.fullName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {row.designationName ?? '—'} · {row.employeeCode}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                      Not tracked
                    </span>
                    <p className="mt-1 text-[10px] text-slate-400">IN — · OUT —</p>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-800">{row.invoiceCount}</td>
                  <td className="px-3 py-3">
                    <PaymentMixBadges mix={row.paymentMix} />
                  </td>
                  <td className="px-3 py-3">
                    <CustomerMixBadges mix={row.customerTypeMix} />
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-semibold text-sky-800">
                    {formatLkr(Number(row.invoiceSalesTotal))}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-slate-400">—</td>
                  <td className="px-3 py-3 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs text-[#70204F]"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/employees/performance/${row.employeeId}`);
                      }}
                    >
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};