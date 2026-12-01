import * as React from 'react';
import { FileText, X, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suppliersApi } from '../api/suppliers.api';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Supplier } from '../types/supplier.types';

interface RecordSupplierInvoiceDialogProps {
  isOpen: boolean;
  suppliers: Supplier[];
  preselectedSupplierId?: string;
  onClose: () => void;
  onSuccess: () => void;
}

export const RecordSupplierInvoiceDialog: React.FC<RecordSupplierInvoiceDialogProps> = ({
  isOpen,
  suppliers,
  preselectedSupplierId,
  onClose,
  onSuccess,
}) => {
  const [supplierId, setSupplierId] = React.useState('');
  const [invoiceNumber, setInvoiceNumber] = React.useState('');
  const [invoiceDate, setInvoiceDate] = React.useState('');
  const [dueDate, setDueDate] = React.useState('');
  const [totalAmount, setTotalAmount] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const selectedSupplier = React.useMemo(() => {
    return suppliers.find((s) => s.id === supplierId);
  }, [suppliers, supplierId]);

  React.useEffect(() => {
    if (isOpen) {
      const today = new Date().toISOString().split('T')[0];
      setInvoiceDate(today);

      const safeSuppliers = Array.isArray(suppliers) ? suppliers : [];
      const initialSupId = preselectedSupplierId || (safeSuppliers.length > 0 ? safeSuppliers[0].id : '');
      setSupplierId(initialSupId);

      const initialSup = safeSuppliers.find((s) => s.id === initialSupId);
      const days = initialSup?.creditPeriodDays ?? 30;
      const due = new Date();
      due.setDate(due.getDate() + days);
      setDueDate(due.toISOString().split('T')[0]);

      setInvoiceNumber('');
      setTotalAmount('');
      setNotes('');
      setError(null);
    }
  }, [isOpen, preselectedSupplierId, suppliers]);

  const handleSupplierChange = (id: string) => {
    setSupplierId(id);
    const sup = suppliers.find((s) => s.id === id);
    if (sup && invoiceDate) {
      const base = new Date(invoiceDate);
      base.setDate(base.getDate() + (sup.creditPeriodDays ?? 30));
      setDueDate(base.toISOString().split('T')[0]);
    }
  };

  const handleDateChange = (dateStr: string) => {
    setInvoiceDate(dateStr);
    if (selectedSupplier && dateStr) {
      const base = new Date(dateStr);
      base.setDate(base.getDate() + (selectedSupplier.creditPeriodDays ?? 30));
      setDueDate(base.toISOString().split('T')[0]);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setError('Please select a supplier');
      return;
    }
    if (!invoiceNumber.trim()) {
      setError('Vendor Invoice / Bill number is required');
      return;
    }
    const amountVal = parseFloat(totalAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      setError('Total invoice amount must be greater than zero');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await suppliersApi.createInvoice({
        supplierId,
        invoiceNumber: invoiceNumber.trim(),
        invoiceDate,
        dueDate: dueDate || undefined,
        totalAmount: amountVal,
        notes: notes.trim() || undefined,
      });

      invalidateQueriesByDomain({ supplierInvoices: true, suppliers: true });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to record supplier invoice');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-lg rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-pink-100 p-2 text-pink-700">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Record Supplier Bill / Invoice</h2>
              <p className="text-xs text-slate-500">Record a payable liability from a vendor invoice</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Supplier <span className="text-rose-500">*</span>
            </label>
            <select
              value={supplierId}
              onChange={(e) => handleSupplierChange(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
              required
            >
              <option value="" disabled>Select supplier</option>
              {(Array.isArray(suppliers) ? suppliers : []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.supplierCode} — {s.name} (Credit: {s.creditPeriodDays} days)
                </option>
              ))}
            </select>
            {selectedSupplier && (
              <p className="text-[11px] text-slate-500 mt-1">
                Current Outstanding: <span className="font-semibold text-slate-800">LKR {selectedSupplier.totalOutstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Vendor Bill / Invoice Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. INV-LOR-2026-9821"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Invoice Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={invoiceDate}
                onChange={(e) => handleDateChange(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Settlement Due Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Total Invoice Amount (LKR) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes / Item Summary</label>
            <textarea
              rows={2}
              placeholder="e.g. 50 boxes of majirel hair color tubes received."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-pink-600 focus:outline-hidden"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-pink-700 hover:bg-pink-800 text-white">
              {isSubmitting ? 'Recording...' : 'Record Bill'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
