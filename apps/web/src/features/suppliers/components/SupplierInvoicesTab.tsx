import * as React from 'react';
import {
  Search,
  CreditCard,
  Ban,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SupplierInvoice } from '../types/supplier.types';

interface SupplierInvoicesTabProps {
  invoices: SupplierInvoice[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  overdueOnly: boolean;
  onOverdueOnlyChange: (val: boolean) => void;
  onRecordBill?: () => void;
  onPayInvoice: (inv: SupplierInvoice) => void;
  onCancelInvoice: (inv: SupplierInvoice) => void;
}

export const SupplierInvoicesTab: React.FC<SupplierInvoicesTabProps> = ({
  invoices,
  isLoading,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  overdueOnly,
  onOverdueOnlyChange,
  onPayInvoice,
  onCancelInvoice,
}) => {
  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search by bill #, reference code or supplier..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-xs focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs bg-white focus:border-pink-600 focus:outline-hidden"
          >
            <option value="ALL">All Statuses</option>
            <option value="UNPAID">Unpaid Only</option>
            <option value="PARTIALLY_PAID">Partially Paid</option>
            <option value="PAID">Fully Paid</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <label className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-md border border-rose-200 cursor-pointer">
            <input
              type="checkbox"
              checked={overdueOnly}
              onChange={(e) => onOverdueOnlyChange(e.target.checked)}
              className="rounded text-pink-600 focus:ring-pink-500"
            />
            <AlertTriangle size={14} />
            <span>Overdue Bills Only</span>
          </label>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase border-b">
            <tr>
              <th className="px-4 py-3">Internal Code</th>
              <th className="px-4 py-3">Vendor Bill #</th>
              <th className="px-4 py-3">Supplier Name</th>
              <th className="px-4 py-3">Invoice Date</th>
              <th className="px-4 py-3">Due Date &amp; Aging</th>
              <th className="px-4 py-3 text-right">Total (LKR)</th>
              <th className="px-4 py-3 text-right">Paid (LKR)</th>
              <th className="px-4 py-3 text-right">Outstanding (LKR)</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500">
                  Loading supplier bills...
                </td>
              </tr>
            ) : invoices.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-500">
                  No invoices found matching criteria.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 font-mono font-medium text-pink-700">
                    {inv.referenceCode}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-800 font-medium">
                    {inv.supplierName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {inv.invoiceDate}
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-800">{inv.dueDate}</span>
                    {inv.isOverdue && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <Clock size={10} /> {inv.daysOverdue}d overdue
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-600">
                    {inv.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">
                    {inv.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    <span className={inv.outstandingAmount > 0 ? 'text-pink-700' : 'text-slate-400'}>
                      {inv.outstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        inv.status === 'PAID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : inv.status === 'PARTIALLY_PAID'
                            ? 'bg-amber-100 text-amber-800'
                            : inv.status === 'CANCELLED'
                              ? 'bg-slate-100 text-slate-500 line-through'
                              : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {inv.status !== 'PAID' && inv.status !== 'CANCELLED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onPayInvoice(inv)}
                          className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                        >
                          <CreditCard size={12} className="mr-1" /> Settle
                        </Button>
                      )}
                      {inv.status === 'UNPAID' && inv.allocations.length === 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onCancelInvoice(inv)}
                          title="Cancel Invoice"
                          className="h-7 px-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Ban size={14} />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
