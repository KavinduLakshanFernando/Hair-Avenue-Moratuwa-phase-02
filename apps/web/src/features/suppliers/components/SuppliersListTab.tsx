import * as React from 'react';
import {
  Search,
  FileText,
  CreditCard,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Supplier } from '../types/supplier.types';

interface SuppliersListTabProps {
  suppliers: Supplier[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  onAddSupplier?: () => void;
  onEditSupplier: (supplier: Supplier) => void;
  onToggleStatus: (supplier: Supplier) => void;
  onDeleteSupplier: (supplier: Supplier) => void;
  onRecordBill: (supplier: Supplier) => void;
  onDisbursePayment: (supplier: Supplier) => void;
  onViewStatement: (supplier: Supplier) => void;
}

export const SuppliersListTab: React.FC<SuppliersListTabProps> = ({
  suppliers,
  isLoading,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onEditSupplier,
  onToggleStatus,
  onDeleteSupplier,
  onRecordBill,
  onDisbursePayment,
  onViewStatement,
}) => {
  return (
    <div className="space-y-4">
      {/* Search and Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search by name, code, contact or phone..."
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
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Suppliers Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase border-b">
            <tr>
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Supplier Name &amp; Contact</th>
              <th className="px-4 py-3">Credit Terms</th>
              <th className="px-4 py-3 text-right">Total Invoiced</th>
              <th className="px-4 py-3 text-right">Total Settled</th>
              <th className="px-4 py-3 text-right">Outstanding (LKR)</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  Loading suppliers...
                </td>
              </tr>
            ) : suppliers.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  No suppliers found matching the criteria.
                </td>
              </tr>
            ) : (
              suppliers.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 font-mono font-semibold text-pink-700">
                    {s.supplierCode}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{s.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {s.contactPerson ? `${s.contactPerson} • ` : ''}{s.phone}
                      {s.email ? ` • ${s.email}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium text-slate-800">{s.creditPeriodDays} days</span>
                    {s.creditLimit ? (
                      <p className="text-[11px] text-slate-400">
                        Limit: LKR {s.creditLimit.toLocaleString()}
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-400">No limit set</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-700">
                    {s.totalInvoicedAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-700">
                    {s.totalPaidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span
                      className={`font-bold text-sm ${
                        s.totalOutstandingAmount > 0 ? 'text-pink-700' : 'text-slate-400'
                      }`}
                    >
                      {s.totalOutstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                    <p className="text-[10px] text-slate-400">{s.invoiceCount} bills</p>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onRecordBill(s)}
                        title="Record Bill"
                        className="h-7 px-2 text-[11px] text-pink-700 border-pink-200 hover:bg-pink-50"
                      >
                        <FileText size={12} className="mr-1" /> + Bill
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onDisbursePayment(s)}
                        title="Disburse Payment"
                        className="h-7 px-2 text-[11px] text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                      >
                        <CreditCard size={12} className="mr-1" /> Pay
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onViewStatement(s)}
                        title="Statement of Account"
                        className="h-7 px-1.5 text-slate-600 hover:text-slate-900"
                      >
                        <ExternalLink size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onEditSupplier(s)}
                        title="Edit Details"
                        className="h-7 px-1.5 text-slate-600 hover:text-slate-900"
                      >
                        <Edit2 size={14} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onToggleStatus(s)}
                        title={s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        className="h-7 px-1.5 text-slate-600 hover:text-slate-900"
                      >
                        {s.status === 'ACTIVE' ? (
                          <XCircle size={14} className="text-amber-600" />
                        ) : (
                          <CheckCircle2 size={14} className="text-emerald-600" />
                        )}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onDeleteSupplier(s)}
                        title="Delete (if no records)"
                        className="h-7 px-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 size={14} />
                      </Button>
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
