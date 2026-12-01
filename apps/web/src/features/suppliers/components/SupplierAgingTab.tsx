import * as React from 'react';
import { CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SupplierApAgingReport } from '../types/supplier.types';

interface SupplierAgingTabProps {
  report: SupplierApAgingReport | null;
  isLoading: boolean;
  onPaySupplier: (supplierId: string) => void;
}

export const SupplierAgingTab: React.FC<SupplierAgingTabProps> = ({
  report,
  isLoading,
  onPaySupplier,
}) => {
  if (isLoading) {
    return <div className="py-16 text-center text-xs text-slate-500">Generating AP aging analytics...</div>;
  }

  if (!report) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 py-12 text-center text-xs text-slate-500">
        No accounts payable aging data available.
      </div>
    );
  }

  const { grandTotal, suppliers } = report;

  return (
    <div className="space-y-6">
      {/* 5 Aging Summary Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Outstanding</p>
          <p className="text-lg font-bold text-slate-900 mt-1">
            LKR {grandTotal.totalOutstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">Total open liabilities</p>
        </div>

        <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">Current (Not Due)</p>
          <p className="text-lg font-bold text-emerald-700 mt-1">
            LKR {grandTotal.currentAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-emerald-600/70 mt-0.5">Within credit terms</p>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">1–30 Days Overdue</p>
          <p className="text-lg font-bold text-amber-700 mt-1">
            LKR {grandTotal.days1To30Amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-amber-600/70 mt-0.5">Mildly overdue</p>
        </div>

        <div className="rounded-lg border border-orange-200 bg-orange-50/50 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-orange-800">31–60 Days Overdue</p>
          <p className="text-lg font-bold text-orange-700 mt-1">
            LKR {grandTotal.days31To60Amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-orange-600/70 mt-0.5">Over 1 month overdue</p>
        </div>

        <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-rose-800">60+ Days Overdue</p>
          <p className="text-lg font-bold text-rose-700 mt-1">
            LKR {grandTotal.days60PlusAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-rose-600/70 mt-0.5">Critical overdue</p>
        </div>

        <div className="rounded-lg border border-pink-200 bg-pink-50/60 p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-pink-800">Total Overdue</p>
          <p className="text-lg font-bold text-pink-700 mt-1">
            LKR {grandTotal.totalOverdueAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-[10px] text-pink-600/70 mt-0.5">Requires settlement</p>
        </div>
      </div>

      {/* Supplier Breakdown Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Supplier Aging Breakdown ({suppliers.length})
          </h3>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase border-b">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Supplier Name</th>
                <th className="px-4 py-3">Terms</th>
                <th className="px-4 py-3 text-right text-emerald-800">Current</th>
                <th className="px-4 py-3 text-right text-amber-800">1–30 Days</th>
                <th className="px-4 py-3 text-right text-orange-800">31–60 Days</th>
                <th className="px-4 py-3 text-right text-rose-800">60+ Days</th>
                <th className="px-4 py-3 text-right text-slate-900">Total Outstanding</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {suppliers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
                    All supplier accounts are fully settled. Zero outstanding balance!
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.supplierId} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono font-semibold text-pink-700">
                      {s.supplierCode}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {s.supplierName}
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-medium">
                      {s.creditPeriodDays} days
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-emerald-700">
                      {s.aging.currentAmount > 0
                        ? s.aging.currentAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-amber-700">
                      {s.aging.days1To30Amount > 0
                        ? s.aging.days1To30Amount.toLocaleString('en-US', { minimumFractionDigits: 2 })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-orange-700">
                      {s.aging.days31To60Amount > 0
                        ? s.aging.days31To60Amount.toLocaleString('en-US', { minimumFractionDigits: 2 })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-700">
                      {s.aging.days60PlusAmount > 0
                        ? s.aging.days60PlusAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900 text-sm">
                      LKR {s.aging.totalOutstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onPaySupplier(s.supplierId)}
                        className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50 gap-1"
                      >
                        <CreditCard size={12} /> Settle
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
