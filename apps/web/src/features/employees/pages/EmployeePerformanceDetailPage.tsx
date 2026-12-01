import * as React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Eye, Clock3, Receipt, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { FilterSegmentGroup } from '@/components/shared/FilterSegmentGroup';
import { FilterToolbar, FilterToolbarRow, filterDateInputClass } from '@/components/shared/FilterToolbar';
import { PerformanceKpiCard } from '../components/PerformanceKpiCard';
import { CustomerMixBadges, PaymentMixBadges } from '../components/PerformanceMixBadges';
import { useEmployeePerformanceDetail } from '../api/employeePerformanceApi';
import { colomboTodayIso, formatDisplayDate } from '../utils/colomboDate';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';

export const EmployeePerformanceDetailPage: React.FC = () => {
  const { employeeId } = useParams<{ employeeId: string }>();
  const [mode, setMode] = React.useState<'DAY' | 'MONTH'>('MONTH');
  const [date, setDate] = React.useState(colomboTodayIso);
  const now = new Date();
  const [year, setYear] = React.useState(now.getFullYear());
  const [month, setMonth] = React.useState(now.getMonth() + 1);

  const { data, isLoading, refetch, isFetching } = useEmployeePerformanceDetail(employeeId ?? '', {
    mode,
    date: mode === 'DAY' ? date : undefined,
    year: mode === 'MONTH' ? year : undefined,
    month: mode === 'MONTH' ? month : undefined,
  });

  const monthOptions = React.useMemo(() => {
    const items: { value: string; label: string }[] = [];
    for (let i = 0; i < 12; i += 1) {
      const d = new Date(Date.UTC(year, i, 1));
      items.push({
        value: String(i + 1),
        label: d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }),
      });
    }
    return items;
  }, [year]);

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center gap-2 text-sm">
        <Link
          to="/employees/performance"
          className="inline-flex items-center gap-1 text-slate-600 hover:text-[#70204F]"
        >
          <ArrowLeft size={16} />
          Back
        </Link>
      </div>

      <PageHeader
        title={data?.displayName || data?.fullName || 'Employee'}
        description="Employee performance"
      >
        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw size={14} className={isFetching ? 'animate-spin mr-1.5' : 'mr-1.5'} />
          Refresh
        </Button>
      </PageHeader>

      <FilterToolbar>
        <FilterToolbarRow label="Filter">
          <div className="flex flex-wrap items-center gap-3">
            <FilterSegmentGroup
              aria-label="Period mode"
              value={mode}
              onChange={(v) => setMode(v as 'DAY' | 'MONTH')}
              options={[
                { value: 'DAY', label: 'Day' },
                { value: 'MONTH', label: 'Month' },
              ]}
            />
            {mode === 'DAY' ? (
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={filterDateInputClass}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                <select
                  className={filterDateInputClass}
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                >
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  className={filterDateInputClass}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                >
                  {[year - 1, year, year + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {data?.rangeStart && data.rangeEnd ? (
              <span className="text-xs text-slate-500">
                Showing: {formatDisplayDate(data.rangeStart.slice(0, 10))}
                {mode === 'MONTH' ? ` → ${formatDisplayDate(data.rangeEnd.slice(0, 10))}` : ''}
              </span>
            ) : null}
          </div>
        </FilterToolbarRow>
      </FilterToolbar>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <PerformanceKpiCard
          title="Invoices"
          value={`LKR ${formatLkr(Number(data?.summary.invoiceSalesTotal ?? 0))}`}
          subtitle={`${data?.summary.invoiceCount ?? 0} invoices`}
          tone="brand"
          icon={<Receipt size={16} className="text-[#70204F]" />}
        />
        <PerformanceKpiCard
          title="Paid advances"
          value={`LKR ${formatLkr(Number(data?.summary.advanceTotal ?? 0))}`}
          subtitle={`${data?.summary.advanceCount ?? 0} advances`}
          tone="emerald"
          icon={<Wallet size={16} className="text-emerald-600" />}
          footer="Advances tracking pending payroll module."
        />
        <PerformanceKpiCard
          title="Attendance"
          value="Not tracked"
          subtitle="Present / half-day metrics will appear when attendance ships."
          tone="slate"
          icon={<Clock3 size={16} className="text-slate-400" />}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[960px]">
            <thead className="bg-slate-50 text-[10px] font-semibold uppercase tracking-wide text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-3 py-2.5">Attendance</th>
                <th className="px-3 py-2.5 text-right">Invoices</th>
                <th className="px-3 py-2.5 text-right">Total (LKR)</th>
                <th className="px-3 py-2.5 text-right">Advances</th>
                <th className="px-3 py-2.5">Payment type %</th>
                <th className="px-3 py-2.5">Customer type %</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Loading…
                  </td>
                </tr>
              )}
              {!isLoading && (data?.days.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No issued sales in this period.
                  </td>
                </tr>
              )}
              {data?.days.map((day) => (
                <tr key={day.date} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-medium text-slate-800">
                    {formatDisplayDate(day.date)}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="text-[10px] text-slate-400">Not tracked</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono">{day.invoiceCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold text-sky-800">
                    {formatLkr(Number(day.invoiceSalesTotal))}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-400">—</td>
                  <td className="px-3 py-2.5">
                    <PaymentMixBadges mix={day.paymentMix} />
                  </td>
                  <td className="px-3 py-2.5">
                    <CustomerMixBadges mix={day.customerTypeMix} />
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <Button variant="ghost" size="sm" className="h-8 text-xs" disabled>
                      <Eye size={14} className="mr-1" />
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