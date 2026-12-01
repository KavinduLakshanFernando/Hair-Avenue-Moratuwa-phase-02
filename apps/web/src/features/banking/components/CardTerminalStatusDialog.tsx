import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CardTerminalResponseDto } from '@/generated/api/model';

interface CardTerminalStatusDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  terminal: CardTerminalResponseDto | null;
}

export const CardTerminalStatusDialog: React.FC<CardTerminalStatusDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  terminal,
}) => {
  const [reason, setReason] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    setReason('');
    setErrorMessage(null);
  }, [terminal, isOpen]);

  if (!isOpen || !terminal) return null;

  const isActivating = !terminal.isActive;

  const handleToggle = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/card-terminals/${terminal.id}/status`,
        method: 'PATCH',
        data: {
          isActive: isActivating,
          reason: reason.trim() || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        (Array.isArray(err?.response?.data?.errors)
          ? err.response.data.errors.join(', ')
          : 'Failed to update card terminal status');
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <div
              className={`rounded-lg p-2 ${
                isActivating ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
              }`}
            >
              {isActivating ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {isActivating ? 'Activate Card Terminal' : 'Deactivate Card Terminal'}
              </h2>
              <p className="text-xs text-slate-500 font-mono">{terminal.terminalCode}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <p className="text-sm text-slate-600">
            {isActivating
              ? `Are you sure you want to activate terminal "${terminal.terminalName}" (${terminal.terminalCode})? It will become available for card tender assignment.`
              : `Deactivating terminal "${terminal.terminalName}" (${terminal.terminalCode}) will prevent it from being selected for card transactions.`}
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason / Maintenance Note (optional)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Device sent for paper roll repair or software update..."
              rows={2}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleToggle}
              disabled={isSubmitting}
              className={
                isActivating
                  ? 'bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }
            >
              {isSubmitting
                ? 'Updating...'
                : isActivating
                  ? 'Confirm Activation'
                  : 'Confirm Deactivation'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};