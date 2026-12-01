import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInvoicesControllerVoidInvoice } from '@/generated/api/invoices-pos/invoices-pos';

interface VoidInvoiceDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
  onSuccess: () => void;
}

export const VoidInvoiceDialog: React.FC<VoidInvoiceDialogProps> = ({
  isOpen,
  onClose,
  invoiceId,
  invoiceNumber,
  onSuccess,
}) => {
  const [reason, setReason] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const voidMutation = useInvoicesControllerVoidInvoice();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('Void reason must be at least 5 characters long');
      return;
    }

    try {
      setError(null);
      await voidMutation.mutateAsync({
        id: invoiceId,
        data: { reason: reason.trim() },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to void invoice';
      setError(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Void Invoice</h3>
            <p className="text-xs text-slate-500 font-mono">{invoiceNumber}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-900 leading-relaxed">
            <span className="font-semibold">Irreversible Action: </span>
            Voiding marks this invoice as cancelled and preserves an immutable security audit event. This requires manager authorization.
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Justification Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Provide a detailed explanation for voiding this invoice (minimum 5 characters)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
            <span className="text-[10px] text-slate-400">
              {reason.length}/5 characters minimum
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-xs">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={voidMutation.isPending}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={voidMutation.isPending || reason.trim().length < 5}
              className="bg-rose-600 hover:bg-rose-700 text-white text-xs gap-1.5"
            >
              {voidMutation.isPending ? 'Voiding...' : 'Confirm Void Invoice'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};