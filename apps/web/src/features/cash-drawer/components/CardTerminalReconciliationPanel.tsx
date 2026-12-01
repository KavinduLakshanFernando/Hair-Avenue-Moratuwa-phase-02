import * as React from 'react';
import { CreditCard, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { useCardTerminalsControllerFindAll } from '@/generated/api/card-terminals/card-terminals';
import type { CardTerminalResponseDto } from '@/generated/api/model';
import { usePermission } from '@/features/access-control/hooks/usePermission';

export interface CardTerminalReconciliationRow {
  id: string;
  terminalCode: string;
  terminalName: string;
  bankAccountAlias: string | null;
  systemNetAmount: number;
  machineBatchAmount: number | null;
  systemTransactionCount: number;
  machineTransactionCount: number | null;
  differenceAmount: number;
  status: string;
  notes: string | null;
  enteredByName: string;
  createdAt: string;
}

const money = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const CardTerminalReconciliationPanel: React.FC<{ sessionId: string }> = ({ sessionId }) => {
  const canReconcile = usePermission('cash_drawer.view_reconciliation');
  const canReview = usePermission('cash_drawer.manager_override');
  const { data: terminalsRaw } = useCardTerminalsControllerFindAll(
    { isActive: true },
    { query: { staleTime: 60_000 } },
  );
  const terminals = React.useMemo((): CardTerminalResponseDto[] => {
    if (!terminalsRaw) return [];
    if (Array.isArray(terminalsRaw)) {
      return terminalsRaw as CardTerminalResponseDto[];
    }
    return terminalsRaw.data ?? [];
  }, [terminalsRaw]);

  const [rows, setRows] = React.useState<CardTerminalReconciliationRow[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const [cardTerminalId, setCardTerminalId] = React.useState('');
  const [machineBatchAmount, setMachineBatchAmount] = React.useState('');
  const [machineTransactionCount, setMachineTransactionCount] = React.useState('');
  const [settlementBatchId, setSettlementBatchId] = React.useState('');
  const [evidenceRef, setEvidenceRef] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const loadRows = React.useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<CardTerminalReconciliationRow[]>({
        url: `/api/v1/cash-drawer/sessions/${sessionId}/card-reconciliations`,
        method: 'GET',
      });
      const data = (res as { data?: CardTerminalReconciliationRow[] }).data ?? res;
      setRows(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e.message || 'Failed to load card reconciliations');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  React.useEffect(() => {
    if (canReconcile) void loadRows();
  }, [canReconcile, loadRows]);

  const handleReview = async (reconciliationId: string, resolve: boolean) => {
    const explanation = window.prompt(
      resolve ? 'Resolution note (required to mark RESOLVED):' : 'Review note (required for UNDER_REVIEW):',
    );
    if (!explanation?.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/cash-drawer/card-reconciliations/${reconciliationId}/review`,
        method: 'PATCH',
        data: {
          status: resolve ? 'RESOLVED' : 'UNDER_REVIEW',
          reviewNotes: explanation.trim(),
        },
      });
      await loadRows();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Review failed';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardTerminalId) return;
    setSubmitting(true);
    setError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/cash-drawer/sessions/${sessionId}/card-reconciliations`,
        method: 'POST',
        data: {
          cardTerminalId,
          machineBatchAmount: Number(machineBatchAmount),
          machineTransactionCount: parseInt(machineTransactionCount, 10) || 0,
          settlementBatchId: settlementBatchId.trim() || undefined,
          evidenceRef: evidenceRef.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      });
      setMachineBatchAmount('');
      setMachineTransactionCount('');
      setSettlementBatchId('');
      setEvidenceRef('');
      setNotes('');
      await loadRows();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Submit failed';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!canReconcile) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-2">
        <CreditCard className="text-[#70204F]" size={18} />
        <div>
          <h3 className="text-sm font-bold text-slate-900">Card terminal reconciliation</h3>
          <p className="text-xs text-slate-500">
            Compare POS card totals to the physical machine batch. Payment records are not altered.
          </p>
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>
      ) : null}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
          Card terminal
          <select
            value={cardTerminalId}
            onChange={(e) => setCardTerminalId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900"
            required
          >
            <option value="">Select terminal…</option>
            {terminals.map((t) => (
              <option key={t.id} value={t.id}>
                {t.terminalName} ({t.terminalCode})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
          Machine batch total (LKR)
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={machineBatchAmount}
            onChange={(e) => setMachineBatchAmount(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-mono font-bold"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
          Machine transaction count
          <input
            type="number"
            min={0}
            step={1}
            required
            value={machineTransactionCount}
            onChange={(e) => setMachineTransactionCount(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-mono font-bold"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
          Batch ID (optional)
          <input
            type="text"
            value={settlementBatchId}
            onChange={(e) => setSettlementBatchId(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
          Slip / evidence ref (optional)
          <input
            type="text"
            value={evidenceRef}
            onChange={(e) => setEvidenceRef(e.target.value)}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600 md:col-span-2 lg:col-span-3">
          Notes (required if totals differ)
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <div className="md:col-span-2 lg:col-span-3">
          <Button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] rounded-xl bg-[#70204F] px-6 text-sm font-bold text-white hover:bg-[#5C1B42]"
          >
            {submitting ? 'Comparing…' : 'Submit batch comparison'}
          </Button>
        </div>
      </form>

      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-2">Terminal</th>
              <th className="px-3 py-2 text-right">POS net</th>
              <th className="px-3 py-2 text-right">Machine</th>
              <th className="px-3 py-2 text-right">Diff</th>
              <th className="px-3 py-2 text-center">Count</th>
              <th className="px-3 py-2">Status</th>
              {canReview ? <th className="px-3 py-2 text-right">Admin</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={canReview ? 7 : 6} className="px-3 py-4 text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={canReview ? 7 : 6} className="px-3 py-4 text-slate-500">
                  No card reconciliations recorded for this session yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/80">
                  <td className="px-3 py-2.5">
                    <span className="font-bold text-slate-900">{r.terminalName}</span>
                    <span className="block text-[10px] text-slate-500">
                      {r.terminalCode}
                      {r.bankAccountAlias ? ` · ${r.bankAccountAlias}` : ' · UNALLOCATED'}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold">{money(r.systemNetAmount)}</td>
                  <td className="px-3 py-2.5 text-right font-mono">
                    {r.machineBatchAmount != null ? money(r.machineBatchAmount) : '—'}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-bold">{money(r.differenceAmount)}</td>
                  <td className="px-3 py-2.5 text-center tabular-nums">
                    {r.systemTransactionCount}
                    {r.machineTransactionCount != null ? ` / ${r.machineTransactionCount}` : ''}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.status === 'MATCHED'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-900'
                      }`}
                    >
                      {r.status === 'MATCHED' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
                      {r.status}
                    </span>
                  </td>
                  {canReview ? (
                    <td className="px-3 py-2.5 text-right">
                      {r.status === 'MISMATCH' || r.status === 'UNDER_REVIEW' ? (
                        <div className="flex flex-col gap-1 sm:flex-row sm:justify-end">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={submitting}
                            className="h-8 rounded-lg text-[10px] font-bold"
                            onClick={() => void handleReview(r.id, false)}
                          >
                            Under review
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={submitting}
                            className="h-8 rounded-lg bg-[#70204F] text-[10px] font-bold text-white hover:bg-[#5C1B42]"
                            onClick={() => void handleReview(r.id, true)}
                          >
                            Resolve
                          </Button>
                        </div>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};