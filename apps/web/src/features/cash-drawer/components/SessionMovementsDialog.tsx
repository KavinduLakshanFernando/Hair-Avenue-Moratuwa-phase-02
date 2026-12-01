import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, ArrowDownRight, ArrowUpRight, Vault, RefreshCw } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CashDrawerMovementResponseDto } from '@/generated/api/model';

interface SessionMovementsDialogProps {
  isOpen: boolean;
  sessionId: string | null;
  sessionNumber: string | null;
  onClose: () => void;
}

export const SessionMovementsDialog: React.FC<SessionMovementsDialogProps> = ({
  isOpen,
  sessionId,
  sessionNumber,
  onClose,
}) => {
  const [movements, setMovements] = React.useState<CashDrawerMovementResponseDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const fetchMovements = React.useCallback(async () => {
    if (!sessionId) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const res = await customAxiosInstance<{ success: boolean; data: CashDrawerMovementResponseDto[] }>({
        url: `/api/v1/cash-drawer/sessions/${sessionId}/movements`,
        method: 'GET',
      });
      setMovements(res.data || (res as any));
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to load session movements.');
    } finally {
      setIsLoading(false);
    }
  }, [sessionId]);

  React.useEffect(() => {
    if (isOpen && sessionId) {
      fetchMovements();
    } else {
      setMovements([]);
    }
  }, [isOpen, sessionId, fetchMovements]);

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movements-dialog-title"
    >
      <div className="relative w-full max-w-3xl rounded-xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="movements-dialog-title" className="text-lg font-semibold text-slate-900">
              Movement Ledger &bull; {sessionNumber || 'Session'}
            </h2>
            <p className="text-xs text-slate-500">
              Append-only audit trail of all physical cash additions, payouts, and safe drops
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={fetchMovements}
              disabled={isLoading}
              className="text-xs h-8"
            >
              <RefreshCw size={13} className={`mr-1 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {errorMessage && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <div className="py-12 text-center text-sm text-slate-400">
              Loading ledger movements...
            </div>
          ) : movements.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No cash movements recorded for this session yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3.5 py-3">Movement #</th>
                    <th className="px-3.5 py-3">Type</th>
                    <th className="px-3.5 py-3">Amount (LKR)</th>
                    <th className="px-3.5 py-3">Signed Effect</th>
                    <th className="px-3.5 py-3">Reason</th>
                    <th className="px-3.5 py-3">Operator</th>
                    <th className="px-3.5 py-3">Reference</th>
                    <th className="px-3.5 py-3">Recorded At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                        {m.movementNumber}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            m.type === 'CASH_IN'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : m.type === 'CASH_OUT'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-purple-50 text-purple-700 border border-purple-200'
                          }`}
                        >
                          {m.type === 'CASH_IN' ? (
                            <ArrowDownRight size={13} className="text-emerald-600" />
                          ) : m.type === 'CASH_OUT' ? (
                            <ArrowUpRight size={13} className="text-amber-600" />
                          ) : (
                            <Vault size={13} className="text-purple-600" />
                          )}
                          {m.type === 'CASH_IN'
                            ? 'Cash In'
                            : m.type === 'CASH_OUT'
                            ? 'Cash Out'
                            : 'Safe Drop'}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-900">
                        {Number(m.amount).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 font-mono font-bold ${
                          Number(m.signedAmount) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {Number(m.signedAmount) >= 0 ? '+' : ''}
                        {Number(m.signedAmount).toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 max-w-[200px] truncate" title={m.reason}>
                        {m.reason}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600">
                        {m.operator?.fullName || 'System'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-500 font-mono text-[11px]">
                        {m.reference ? String(m.reference) : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-500 whitespace-nowrap text-[11px]">
                        {new Date(m.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-100 px-6 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};