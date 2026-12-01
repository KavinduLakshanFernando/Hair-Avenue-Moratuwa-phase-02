import * as React from 'react';
import {
  CreditCard,
  Search,
  Building2,
  Banknote,
  CheckCircle2,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SupplierPayment } from '../types/supplier.types';

interface SupplierPaymentsTabProps {
  payments: SupplierPayment[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  methodFilter: string;
  onMethodFilterChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  onDisbursePayment?: () => void;
  onManageCheque: (pay: SupplierPayment) => void;
}

export const SupplierPaymentsTab: React.FC<SupplierPaymentsTabProps> = ({
  payments,
  isLoading,
  searchQuery,
  onSearchChange,
  methodFilter,
  onMethodFilterChange,
  statusFilter,
  onStatusFilterChange,
  onManageCheque,
}) => {
  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-1 items-center flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              type="text"
              placeholder="Search by payment code, supplier, reference or cheque..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full rounded-md border border-slate-300 pl-9 pr-3 py-1.5 text-xs focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => onMethodFilterChange(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs bg-white focus:border-pink-600 focus:outline-hidden"
          >
            <option value="ALL">All Tender Methods</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Company Cheque</option>
            <option value="CASH">Cash Drawer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs bg-white focus:border-pink-600 focus:outline-hidden"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PENDING_CLEARANCE">Pending Clearance</option>
            <option value="BOUNCED">Bounced</option>
          </select>
        </div>
      </div>

      {/* Payments Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase border-b">
            <tr>
              <th className="px-4 py-3">Voucher Code</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Tender Method</th>
              <th className="px-4 py-3">Disbursement Source / Reference</th>
              <th className="px-4 py-3">Allocated Invoices</th>
              <th className="px-4 py-3 text-right">Amount (LKR)</th>
              <th className="px-4 py-3 text-center">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  Loading supplier payments...
                </td>
              </tr>
            ) : payments.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  No payment vouchers found.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3 font-mono font-semibold text-pink-700">
                    {p.paymentCode}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    {p.supplierName}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.paymentDate.split('T')[0]}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      {p.paymentMethod === 'BANK_TRANSFER' ? (
                        <>
                          <Building2 size={13} className="text-blue-600" /> Bank Transfer
                        </>
                      ) : p.paymentMethod === 'CHEQUE' ? (
                        <>
                          <CreditCard size={13} className="text-amber-600" /> Cheque
                        </>
                      ) : (
                        <>
                          <Banknote size={13} className="text-emerald-600" /> Cash Drawer
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.paymentMethod === 'BANK_TRANSFER' ? (
                      <div>
                        <p className="font-medium text-slate-800">{p.bankAccountAlias || 'Bank Account'}</p>
                        {p.referenceNumber && (
                          <p className="text-[11px] text-slate-400 font-mono">Ref: {p.referenceNumber}</p>
                        )}
                      </div>
                    ) : p.paymentMethod === 'CHEQUE' ? (
                      <div>
                        <p className="font-medium text-slate-800">Cheque #{p.chequeNumber}</p>
                        <p className="text-[11px] text-slate-400">
                          {p.chequeBankName ? `${p.chequeBankName} • ` : ''}Due: {p.chequeDueDate || '—'}
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-medium text-slate-800">Movement {p.cashDrawerMovementNumber || 'CASH_OUT'}</p>
                        <p className="text-[11px] text-slate-400">Main Drawer Session</p>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {p.allocations.map((a) => (
                        <span
                          key={a.id}
                          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700"
                          title={`Allocated LKR ${a.allocatedAmount.toLocaleString()}`}
                        >
                          {a.referenceCode || a.invoiceNumber} (LKR {a.allocatedAmount.toLocaleString()})
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900 text-sm">
                    LKR {p.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        p.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'PENDING_CLEARANCE'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {p.status === 'CONFIRMED' ? (
                        <CheckCircle2 size={11} />
                      ) : p.status === 'PENDING_CLEARANCE' ? (
                        <Clock size={11} />
                      ) : (
                        <ShieldAlert size={11} />
                      )}
                      {p.status}
                    </span>
                    {p.status === 'BOUNCED' && p.bounceReason && (
                      <p className="text-[10px] text-rose-600 mt-0.5 truncate max-w-[120px]" title={p.bounceReason}>
                        {p.bounceReason}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.paymentMethod === 'CHEQUE' && p.status === 'PENDING_CLEARANCE' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onManageCheque(p)}
                        className="h-7 px-2 text-[11px] text-amber-800 border-amber-300 hover:bg-amber-50"
                      >
                        Manage Cheque
                      </Button>
                    )}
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
