import * as React from 'react';
import { CreditCard, X, AlertCircle, Sparkles, Check, Building2, Banknote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import { suppliersApi } from '../api/suppliers.api';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Supplier, SupplierInvoice } from '../types/supplier.types';

interface BankAccountBrief {
  id: string;
  accountAlias: string;
  bankName: string;
  accountNumberMasked?: string;
}

interface RecordSupplierPaymentDialogProps {
  isOpen: boolean;
  suppliers: Supplier[];
  preselectedSupplierId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const RecordSupplierPaymentDialog: React.FC<RecordSupplierPaymentDialogProps> = ({
  isOpen,
  suppliers,
  preselectedSupplierId,
  onClose,
  onSuccess,
}) => {
  const [supplierId, setSupplierId] = React.useState('');
  const [paymentDate, setPaymentDate] = React.useState('');
  const [paymentMethod, setPaymentMethod] = React.useState<'CASH' | 'BANK_TRANSFER' | 'CHEQUE'>('BANK_TRANSFER');
  const [amount, setAmount] = React.useState('');

  // Bank transfer / Cheque details
  const [bankAccounts, setBankAccounts] = React.useState<BankAccountBrief[]>([]);
  const [bankAccountId, setBankAccountId] = React.useState('');
  const [referenceNumber, setReferenceNumber] = React.useState('');
  const [chequeNumber, setChequeNumber] = React.useState('');
  const [chequeBankName, setChequeBankName] = React.useState('');
  const [chequeDueDate, setChequeDueDate] = React.useState('');
  const [notes, setNotes] = React.useState('');

  // Open Invoices and Allocations
  const [openInvoices, setOpenInvoices] = React.useState<SupplierInvoice[]>([]);
  const [allocations, setAllocations] = React.useState<Record<string, number>>({});
  const [isLoadingInvoices, setIsLoadingInvoices] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Load Bank Accounts
  React.useEffect(() => {
    if (isOpen) {
      customAxiosInstance<any>({
        url: '/api/v1/bank-accounts',
        method: 'GET',
        params: { isActive: true },
      })
        .then((res) => {
          const list = Array.isArray(res)
            ? res
            : Array.isArray(res?.data)
              ? res.data
              : Array.isArray(res?.data?.data)
                ? res.data.data
                : [];
          setBankAccounts(list);
          if (list.length > 0 && !bankAccountId) {
            setBankAccountId(list[0].id);
          }
        })
        .catch(() => {});
    }
  }, [isOpen]);

  // Reset or initialize on open
  React.useEffect(() => {
    if (isOpen) {
      const now = new Date().toISOString().slice(0, 16); // YYYY-MM-DDTHH:mm
      setPaymentDate(now);

      const safeSuppliers = Array.isArray(suppliers) ? suppliers : [];
      const initialSupId = preselectedSupplierId || (safeSuppliers.length > 0 ? safeSuppliers[0].id : '');
      setSupplierId(initialSupId);

      setPaymentMethod('BANK_TRANSFER');
      setAmount('');
      setReferenceNumber('');
      setChequeNumber('');
      setChequeBankName('');
      setChequeDueDate(new Date().toISOString().split('T')[0]);
      setNotes('');
      setAllocations({});
      setError(null);
    }
  }, [isOpen, preselectedSupplierId, suppliers]);

  // Load open invoices whenever supplierId changes
  React.useEffect(() => {
    if (supplierId && isOpen) {
      setIsLoadingInvoices(true);
      suppliersApi
        .getInvoices({ supplierId })
        .then((invoices) => {
          const list: SupplierInvoice[] = Array.isArray(invoices)
            ? invoices
            : Array.isArray((invoices as any)?.data)
              ? (invoices as any).data
              : [];
          const unpaid = list.filter(
            (i: SupplierInvoice) => i && (i.status === 'UNPAID' || i.status === 'PARTIALLY_PAID'),
          );
          // Sort oldest due date first
          unpaid.sort((a: SupplierInvoice, b: SupplierInvoice) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
          setOpenInvoices(unpaid);
          setAllocations({});
        })
        .catch(() => {
          setError('Failed to fetch open invoices for supplier');
          setOpenInvoices([]);
        })
        .finally(() => {
          setIsLoadingInvoices(false);
        });
    } else {
      setOpenInvoices([]);
      setAllocations({});
    }
  }, [supplierId, isOpen]);

  // Calculate allocation totals
  const totalAllocated = React.useMemo(() => {
    return Object.values(allocations).reduce((sum, val) => sum + (Number(val) || 0), 0);
  }, [allocations]);

  const parsedAmount = parseFloat(amount) || 0;
  const difference = Number((parsedAmount - totalAllocated).toFixed(2));
  const isAllocationBalanced = parsedAmount > 0 && Math.abs(difference) < 0.01;

  // Auto Allocate: Oldest Due Date first
  const handleAutoAllocate = () => {
    if (parsedAmount <= 0) {
      setError('Please enter a payment amount first');
      return;
    }

    let remaining = parsedAmount;
    const nextAllocations: Record<string, number> = {};

    for (const inv of openInvoices) {
      if (remaining <= 0) break;
      const alloc = Math.min(remaining, inv.outstandingAmount);
      nextAllocations[inv.id] = Number(alloc.toFixed(2));
      remaining = Number((remaining - alloc).toFixed(2));
    }

    setAllocations(nextAllocations);
    setError(null);
  };

  const handleAllocationChange = (invoiceId: string, valStr: string) => {
    const val = parseFloat(valStr) || 0;
    setAllocations((prev) => ({
      ...prev,
      [invoiceId]: val,
    }));
  };

  const handleAllocateMax = (inv: SupplierInvoice) => {
    setAllocations((prev) => ({
      ...prev,
      [inv.id]: inv.outstandingAmount,
    }));
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setError('Please select a supplier');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Payment amount must be greater than zero');
      return;
    }
    if (!isAllocationBalanced) {
      setError(
        `Total allocations (LKR ${totalAllocated.toFixed(2)}) must exactly equal the payment amount (LKR ${parsedAmount.toFixed(2)}). Difference: LKR ${difference.toFixed(2)}`,
      );
      return;
    }

    // Format allocations
    const allocationPayload = Object.entries(allocations)
      .filter(([_, val]) => val > 0)
      .map(([invId, val]) => ({
        invoiceId: invId,
        allocatedAmount: Number(val),
      }));

    if (allocationPayload.length === 0) {
      setError('You must allocate the payment to at least one invoice');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const payload: any = {
      supplierId,
      paymentDate: new Date(paymentDate).toISOString(),
      paymentMethod,
      amount: parsedAmount,
      bankAccountId: paymentMethod === 'BANK_TRANSFER' ? bankAccountId : undefined,
      referenceNumber: referenceNumber.trim() || undefined,
      chequeNumber: paymentMethod === 'CHEQUE' ? chequeNumber.trim() : undefined,
      chequeBankName: paymentMethod === 'CHEQUE' ? chequeBankName.trim() : undefined,
      chequeDueDate: paymentMethod === 'CHEQUE' ? chequeDueDate : undefined,
      notes: notes.trim() || undefined,
      allocations: allocationPayload,
    };

    try {
      await suppliersApi.createPayment(payload);
      invalidateQueriesByDomain({ supplierPayments: true, supplierInvoices: true, suppliers: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to record supplier payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-pink-100 p-2 text-pink-700">
              <CreditCard size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Disburse Supplier Settlement</h2>
              <p className="text-xs text-slate-500">Record a cash, bank transfer, or cheque payment and allocate to open bills</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Section 1: Disbursement Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Supplier <span className="text-rose-500">*</span>
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                required
              >
                <option value="" disabled>Select supplier</option>
                {(Array.isArray(suppliers) ? suppliers : []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.supplierCode} — {s.name} (Outstanding: LKR {(s.totalOutstandingAmount || 0).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Payment Date &amp; Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="datetime-local"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Method Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Disbursement Tender Method <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { id: 'BANK_TRANSFER', label: 'Bank Transfer / EFT', icon: Building2 },
                { id: 'CHEQUE', label: 'Company Cheque', icon: CreditCard },
                { id: 'CASH', label: 'Cash Drawer', icon: Banknote },
              ].map((m) => {
                const Icon = m.icon;
                const isSelected = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as any)}
                    className={`flex items-center gap-2 rounded-lg border p-3 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'border-pink-600 bg-pink-50 text-pink-700 ring-2 ring-pink-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Method specific fields */}
          {paymentMethod === 'BANK_TRANSFER' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 border border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Disbursing Salon Bank Account <span className="text-rose-500">*</span>
                </label>
                <select
                  value={bankAccountId}
                  onChange={(e) => setBankAccountId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                  required
                >
                  <option value="" disabled>Select bank account</option>
                  {bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.accountAlias || acc.bankName} {acc.accountNumberMasked ? `(•••• ${acc.accountNumberMasked.slice(-4)})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Bank Reference / Transfer ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. TXN-COMM-98124"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {paymentMethod === 'CHEQUE' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-lg bg-amber-50 p-4 border border-amber-200">
              <div>
                <label className="block text-xs font-medium text-amber-900 mb-1">
                  Cheque Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CHQ-001245"
                  value={chequeNumber}
                  onChange={(e) => setChequeNumber(e.target.value)}
                  className="w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-amber-900 mb-1">
                  Issuing Bank Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Commercial Bank"
                  value={chequeBankName}
                  onChange={(e) => setChequeBankName(e.target.value)}
                  className="w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-amber-900 mb-1">
                  Cheque Due / Maturity Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={chequeDueDate}
                  onChange={(e) => setChequeDueDate(e.target.value)}
                  className="w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
                />
              </div>
              <p className="md:col-span-3 text-[11px] text-amber-800">
                Notice: Cheques are initially recorded as <strong>Pending Clearance</strong> and will not debit the bank account until marked as Cleared.
              </p>
            </div>
          )}

          {paymentMethod === 'CASH' && (
            <div className="rounded-lg bg-emerald-50 p-4 border border-emerald-200 text-xs text-emerald-900">
              <p className="font-semibold flex items-center gap-1.5">
                <Banknote size={16} /> Cash Drawer Movement
              </p>
              <p className="mt-1 text-emerald-800">
                A <strong>CASH_OUT</strong> movement will be automatically recorded in the active open cash drawer session referencing this supplier settlement voucher.
              </p>
            </div>
          )}

          {/* Payment Amount & Auto Allocate */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end bg-slate-50 p-4 rounded-lg border border-slate-200">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Disbursement Amount (LKR) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base font-bold text-slate-900 focus:border-pink-600 focus:outline-hidden"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleAutoAllocate}
                disabled={parsedAmount <= 0 || openInvoices.length === 0}
                className="w-full border-pink-300 text-pink-700 hover:bg-pink-100 flex items-center justify-center gap-1.5"
              >
                <Sparkles size={16} />
                <span>Auto-Allocate (Oldest First)</span>
              </Button>
            </div>
          </div>

          {/* Section 2: Invoices Allocation Table */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Open Invoices Allocation ({openInvoices.length})
              </h3>
              <div className="flex items-center gap-3 text-xs font-medium">
                <span>Allocated: <strong>LKR {totalAllocated.toFixed(2)}</strong></span>
                <span>/</span>
                <span>Payment: <strong>LKR {parsedAmount.toFixed(2)}</strong></span>
                {isAllocationBalanced ? (
                  <span className="flex items-center gap-1 text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                    <Check size={14} /> Balanced
                  </span>
                ) : (
                  <span className="text-rose-600 font-semibold bg-rose-50 px-2 py-0.5 rounded-full">
                    Diff: LKR {difference.toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            {isLoadingInvoices ? (
              <div className="py-8 text-center text-xs text-slate-500">Loading open bills...</div>
            ) : openInvoices.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                No unpaid or open invoices found for this supplier.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-[11px] font-semibold text-slate-600 uppercase border-b">
                    <tr>
                      <th className="px-3 py-2">Invoice Code</th>
                      <th className="px-3 py-2">Vendor Bill #</th>
                      <th className="px-3 py-2">Due Date</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2 text-right">Outstanding</th>
                      <th className="px-3 py-2 text-right w-44">Allocated (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {openInvoices.map((inv) => {
                      const curAlloc = allocations[inv.id] || 0;
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/80">
                          <td className="px-3 py-2 font-mono font-medium text-slate-800">
                            {inv.referenceCode}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-700">{inv.invoiceNumber}</td>
                          <td className="px-3 py-2">
                            <span>{inv.dueDate}</span>
                            {inv.isOverdue && (
                              <span className="ml-1.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                {inv.daysOverdue}d overdue
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-500">
                            {inv.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-900">
                            {inv.outstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={inv.outstandingAmount}
                                value={curAlloc || ''}
                                onChange={(e) => handleAllocationChange(inv.id, e.target.value)}
                                placeholder="0.00"
                                className="w-28 rounded-md border border-slate-300 px-2 py-1 text-right text-xs font-semibold focus:border-pink-600 focus:outline-hidden"
                              />
                              <button
                                type="button"
                                onClick={() => handleAllocateMax(inv)}
                                className="rounded-md bg-slate-100 px-1.5 py-1 text-[10px] font-bold text-slate-700 hover:bg-slate-200"
                              >
                                Max
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Remarks / Payment Notes</label>
            <textarea
              rows={2}
              placeholder="e.g. Disbursed settlement for November inventory batch"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !isAllocationBalanced}
              className="bg-pink-700 hover:bg-pink-800 text-white"
            >
              {isSubmitting ? 'Disbursing...' : 'Disburse Payment'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
