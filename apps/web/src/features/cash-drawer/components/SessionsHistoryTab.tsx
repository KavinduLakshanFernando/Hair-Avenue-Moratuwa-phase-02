import * as React from 'react';
import {
  RefreshCw,
  FileText,
  ListOrdered,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { SessionMovementsDialog } from './SessionMovementsDialog';
import { SessionReconciliationDialog } from './SessionReconciliationDialog';
import type {
  CashDrawerSessionResponseDto,
  PaginatedSessionsResponseDto,
} from '@/generated/api/model';

export interface SessionsHistoryTabProps {
  startDate?: string;
  endDate?: string;
  onDateChange?: (start: string, end: string) => void;
}

export const SessionsHistoryTab: React.FC<SessionsHistoryTabProps> = ({
  startDate: propStartDate,
  endDate: propEndDate,
  onDateChange,
}) => {
  const [sessions, setSessions] = React.useState<CashDrawerSessionResponseDto[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit] = React.useState(15);
  const [totalPages, setTotalPages] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [startDate, setStartDate] = React.useState<string>(propStartDate ?? '');
  const [endDate, setEndDate] = React.useState<string>(propEndDate ?? '');

  // Synchronize with external props
  React.useEffect(() => {
    if (propStartDate !== undefined) {
      setStartDate(propStartDate);
    }
  }, [propStartDate]);

  React.useEffect(() => {
    if (propEndDate !== undefined) {
      setEndDate(propEndDate);
    }
  }, [propEndDate]);

  // Modals state
  const [selectedSessionForMovements, setSelectedSessionForMovements] = React.useState<{
    id: string;
    number: string;
  } | null>(null);
  const [selectedSessionForRecon, setSelectedSessionForRecon] = React.useState<{
    id: string;
    number: string;
  } | null>(null);

  const fetchSessions = React.useCallback(async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);

      const params = new URLSearchParams();
      params.append('page', String(page));
      params.append('limit', String(limit));
      if (statusFilter !== 'ALL') {
        params.append('status', statusFilter);
      }
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await customAxiosInstance<{ success: boolean; data: PaginatedSessionsResponseDto }>({
        url: `/api/v1/cash-drawer/sessions?${params.toString()}`,
        method: 'GET',
      });

      const payload: any = res.data || res;
      const sessionList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload.data)
        ? payload.data
        : [];
      setSessions(sessionList);
      setTotal(payload.total ?? sessionList.length);
      setTotalPages(payload.totalPages ?? (Math.ceil((payload.total ?? sessionList.length) / limit) || 1));
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to fetch session history.');
    } finally {
      setIsLoading(false);
    }
  }, [page, limit, statusFilter, startDate, endDate]);

  React.useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  return (
    <div className="space-y-4">
      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Active (OPEN)</option>
              <option value="CLOSED">Reconciled (CLOSED)</option>
            </select>
          </div>

          {/* Date range */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                const nextVal = e.target.value;
                setStartDate(nextVal);
                setPage(1);
                onDateChange?.(nextVal, endDate);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                const nextVal = e.target.value;
                setEndDate(nextVal);
                setPage(1);
                onDateChange?.(startDate, nextVal);
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          {(statusFilter !== 'ALL' || startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setStartDate('');
                setEndDate('');
                setPage(1);
                onDateChange?.('', '');
              }}
              className="text-xs text-slate-500 hover:text-slate-800 underline ml-2"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchSessions}
            disabled={isLoading}
            className="text-xs h-8"
          >
            <RefreshCw size={13} className={`mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {errorMessage}
        </div>
      )}

      {/* Sessions Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Session #</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Opening Float</th>
                <th className="px-4 py-3">Expected Cash</th>
                <th className="px-4 py-3">Counted Cash</th>
                <th className="px-4 py-3">Variance</th>
                <th className="px-4 py-3">Opening Cashier</th>
                <th className="px-4 py-3">Closing Details</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    Loading session history...
                  </td>
                </tr>
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No cash drawer sessions found.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => {
                  const variance = Number(s.cashVariance ?? 0);
                  const closedAtStr = s.closedAt ? String(s.closedAt) : null;
                  const closedByUser = s.closedBy ? (s.closedBy as any) : null;
                  const overrideReasonStr = s.overrideReason ? String(s.overrideReason) : '';

                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {s.sessionNumber}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            s.status === 'OPEN'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse'
                              : 'bg-slate-100 text-slate-700 border border-slate-200'
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-900">
                        LKR {Number(s.openingCash).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-900">
                        {s.expectedClosingCash != null
                          ? `LKR ${Number(s.expectedClosingCash).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : s.balance?.expectedCash != null
                          ? `LKR ${Number(s.balance.expectedCash).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-900">
                        {s.actualCountedCash != null
                          ? `LKR ${Number(s.actualCountedCash).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {s.status === 'CLOSED' && s.cashVariance != null ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              variance === 0
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : variance < 0
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {variance === 0 ? (
                              <CheckCircle2 size={12} className="text-emerald-600" />
                            ) : variance < 0 ? (
                              <AlertCircle size={12} className="text-rose-600" />
                            ) : (
                              <AlertTriangle size={12} className="text-amber-600" />
                            )}
                            {variance >= 0 ? '+' : ''}
                            {variance.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">Pending</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-900 font-semibold">{s.openedBy.fullName}</div>
                        <div className="text-[11px] text-slate-400">
                          {new Date(String(s.openedAt)).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {closedAtStr ? (
                          <div>
                            <div className="text-slate-900 flex items-center gap-1">
                              <span>{closedByUser?.fullName || '—'}</span>
                              {s.isManagerOverride && (
                                <span
                                  title={`Manager Override: ${overrideReasonStr}`}
                                  className="inline-flex items-center rounded bg-amber-100 text-amber-800 text-[10px] px-1 font-bold"
                                >
                                  OVERRIDE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              {new Date(closedAtStr).toLocaleDateString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">— Active Session —</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedSessionForMovements({
                                id: s.id,
                                number: s.sessionNumber,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            <ListOrdered size={12} />
                            Movements
                          </button>
                          {s.status === 'CLOSED' && (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedSessionForRecon({
                                  id: s.id,
                                  number: s.sessionNumber,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#70204F] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#5C1B42] shadow-xs transition-colors"
                            >
                              <FileText size={12} />
                              Reconciliation
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
            <div>
              Showing {sessions.length} of {total} sessions
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-7 text-xs px-2"
              >
                <ChevronLeft size={14} />
                Previous
              </Button>
              <span className="font-semibold text-slate-900 px-2">
                Page {page} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-7 text-xs px-2"
              >
                Next
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Movements Modal Drill-Down */}
      <SessionMovementsDialog
        isOpen={Boolean(selectedSessionForMovements)}
        sessionId={selectedSessionForMovements?.id || null}
        sessionNumber={selectedSessionForMovements?.number || null}
        onClose={() => setSelectedSessionForMovements(null)}
      />

      {/* Reconciliation Modal Drill-Down */}
      <SessionReconciliationDialog
        isOpen={Boolean(selectedSessionForRecon)}
        sessionId={selectedSessionForRecon?.id || null}
        onClose={() => setSelectedSessionForRecon(null)}
      />
    </div>
  );
};
