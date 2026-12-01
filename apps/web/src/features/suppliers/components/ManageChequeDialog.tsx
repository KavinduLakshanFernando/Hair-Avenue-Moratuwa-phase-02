import * as React from 'react';
import { CreditCard, X, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suppliersApi } from '../api/suppliers.api';
import { SupplierPayment } from '../types/supplier.types';

interface ManageChequeDialogProps {
  isOpen: boolean;
  payment: SupplierPayment | null;
  onClose: () => void;
  onSuccess: () => void;
}

export const ManageChequeDialog: React.FC<ManageChequeDialogProps> = ({
  isOpen,
  payment,
  onClose,
  onSuccess,
}) => {
  const [action, setAction] = React.useState<'CLEAR' | 'BOUNCE'>('CLEAR');
  const [bounceReason, setBounceReason] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      setAction('CLEAR');
      setBounceReason('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !payment) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (action === 'BOUNCE' && !bounceReason.trim()) {
      setError('A bounce justification reason is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await suppliersApi.manageCheque(payment.id, {
        action,
        bounceReason: action === 'BOUNCE' ? bounceReason.trim() : undefined,
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update cheque status');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
              <CreditCard size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Manage Cheque Status</h2>
              <p className="text-xs text-slate-500">Cheque #{payment.chequeNumber} — LKR {payment.amount.toLocaleString()}</p>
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

          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 border border-slate-200 space-y-1">
            <p><strong>Supplier:</strong> {payment.supplierName}</p>
            <p><strong>Payment Voucher:</strong> {payment.paymentCode}</p>
            <p><strong>Maturity Date:</strong> {payment.chequeDueDate || '—'}</p>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Choose Action</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAction('CLEAR')}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition-all ${
                  action === 'CLEAR'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/20'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 size={16} className="text-emerald-600" />
                <span>Mark Cleared</span>
              </button>

              <button
                type="button"
                onClick={() => setAction('BOUNCE')}
                className={`flex items-center justify-center gap-2 rounded-lg border p-3 text-xs font-semibold transition-all ${
                  action === 'BOUNCE'
                    ? 'border-rose-600 bg-rose-50 text-rose-800 ring-2 ring-rose-600/20'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <XCircle size={16} className="text-rose-600" />
                <span>Mark Bounced</span>
              </button>
            </div>
          </div>

          {action === 'CLEAR' ? (
            <p className="text-xs text-slate-500 bg-emerald-50/50 p-3 rounded-lg border border-emerald-100">
              Marking this cheque as cleared confirms settlement. The payment voucher status transitions to <strong>CONFIRMED</strong>.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-800 border border-rose-200">
                <p className="font-bold">Important Notice:</p>
                <p className="mt-0.5">
                  Bouncing this cheque will automatically <strong>REVERSE</strong> all allocations on the supplier's invoices, restoring their outstanding payable balances.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason for Cheque Bounce <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g. Insufficient salon account funds / drawer signature mismatch"
                  value={bounceReason}
                  onChange={(e) => setBounceReason(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-pink-600 focus:outline-hidden"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className={action === 'CLEAR' ? 'bg-emerald-700 hover:bg-emerald-800 text-white' : 'bg-rose-700 hover:bg-rose-800 text-white'}
            >
              {isSubmitting ? 'Updating...' : action === 'CLEAR' ? 'Confirm Cheque Cleared' : 'Confirm Cheque Bounced'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
