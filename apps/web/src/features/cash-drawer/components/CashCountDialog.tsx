import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, Calculator } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { CashDenominationCounter } from './CashDenominationCounter';
import type { CashDrawerPolicy } from '../constants/cash-drawer-policy';

interface CashCountDialogProps {
  isOpen: boolean;
  policy: CashDrawerPolicy;
  expectedCash: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const CashCountDialog: React.FC<CashCountDialogProps> = ({
  isOpen,
  policy,
  expectedCash,
  onClose,
  onSuccess,
}) => {
  const [breakdown, setBreakdown] = React.useState<Record<string, number>>({});
  const [manualTotal, setManualTotal] = React.useState<number | null>(null);
  const [notes, setNotes] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setBreakdown({});
      setManualTotal(null);
      setNotes('');
      setErrorMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const submit = async () => {
    try {
      setIsSubmitting(true);
      setErrorMessage(null);
      let total = manualTotal;
      if (total == null) {
        total = policy.denominations.reduce(
          (sum, d) => sum + d * Number(breakdown[String(d)] ?? 0),
          0,
        );
      }
      if (total == null || total < 0) {
        setErrorMessage('Enter a valid counted amount.');
        return;
      }

      await customAxiosInstance({
        url: '/api/v1/cash-drawer/counts',
        method: 'POST',
        data: {
          eventType: 'MID_SESSION',
          countedTotal: total,
          denominationBreakdown: Object.keys(breakdown).length ? breakdown : undefined,
          notes: notes.trim() || undefined,
        },
      });
      onSuccess();
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to record cash count.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
        <div className="relative w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#F6EAF2] text-[#70204F]">
                <Calculator size={20} />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Count Cash (Mid-Session)</h2>
                <p className="text-xs text-slate-500">
                  Audit-only count — does not adjust the ledger. Expected: {policy.currency}{' '}
                  {expectedCash.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
              <X size={18} />
            </button>
          </div>
          <div className="p-6 space-y-4 overflow-y-auto">
            {errorMessage && (
              <p className="text-sm text-red-600 rounded-lg border border-red-200 bg-red-50 p-2">{errorMessage}</p>
            )}
            <CashDenominationCounter
              denominations={policy.denominations}
              currency={policy.currency}
              value={breakdown}
              onChange={setBreakdown}
              manualTotal={manualTotal}
              onManualTotalChange={setManualTotal}
            />
            <textarea
              rows={2}
              placeholder="Optional count notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2 text-xs"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="outline" onClick={onClose} disabled={isSubmitting}>
                Cancel
              </Button>
              <Button
                onClick={() => void submit()}
                disabled={isSubmitting}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl"
              >
                {isSubmitting ? 'Saving…' : 'Save Cash Count'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};