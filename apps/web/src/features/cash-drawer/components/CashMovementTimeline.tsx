import * as React from 'react';
import {
  ShoppingCart,
  Banknote,
  Vault,
  ArrowUpRight,
  CreditCard,
  ReceiptText,
} from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';

interface LedgerRow {
  id: string;
  movementNumber: string;
  type: string;
  category: string;
  amount: number;
  signedAmount: number;
  reason: string;
  reference?: string | null;
  sectionCode?: string | null;
  operator?: { fullName: string };
  createdAt: string;
  runningBalance: number;
}

interface CashMovementTimelineProps {
  sessionId: string;
}

export const CashMovementTimeline: React.FC<CashMovementTimelineProps> = ({ sessionId }) => {
  const [rows, setRows] = React.useState<LedgerRow[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await customAxiosInstance<{
        data: LedgerRow[];
        totalPages: number;
      }>({
        url: `/api/v1/cash-drawer/sessions/${sessionId}/movements/ledger`,
        method: 'GET',
        params: { page, limit: 15 },
      });
      const payload = (res as any).data ? res : (res as any);
      setRows(payload.data || []);
      setTotalPages(payload.totalPages || 1);
    } finally {
      setLoading(false);
    }
  }, [sessionId, page]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const renderTypeBadge = (m: LedgerRow) => {
    switch (m.category) {
      case 'POS_CASH_SALE':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] border border-[#A6F4C5] px-2.5 py-0.5 text-[11px] font-semibold text-[#027A48]">
            <ShoppingCart size={11} className="text-[#12B76A]" />
            Sale (POS)
          </span>
        );
      case 'SAFE_DROP':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F9F5FF] border border-[#E9D7FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#6941C6]">
            <Vault size={11} className="text-[#7F56D9]" />
            Safe Drop
          </span>
        );
      case 'CASH_IN':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF3] border border-[#A6F4C5] px-2.5 py-0.5 text-[11px] font-semibold text-[#027A48]">
            <Banknote size={11} className="text-[#12B76A]" />
            Cash in
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF9F3] border border-[#FEE4CE] px-2.5 py-0.5 text-[11px] font-semibold text-[#B54708]">
            <ArrowUpRight size={11} className="text-[#F79009]" />
            Cash out
          </span>
        );
    }
  };

  const renderPaymentMethod = (m: LedgerRow) => {
    if (m.category === 'POS_CASH_SALE') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
          <Banknote size={12} className="text-slate-500" />
          Cash
        </span>
      );
    }
    if (m.category === 'CASH_IN') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
          <Banknote size={12} className="text-slate-500" />
          Cash
        </span>
      );
    }
    if (m.reference?.toLowerCase().includes('card')) {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 shadow-2xs">
          <CreditCard size={12} className="text-slate-500" />
          Card
        </span>
      );
    }
    return <span className="text-slate-400 font-mono text-xs">—</span>;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 bg-white">
        <div className="flex items-center gap-2.5">
          <ReceiptText size={18} className="text-slate-500 shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-tight">
              Session Movements (Live Ledger)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time cash register activity for this session.
            </p>
          </div>
          <span className="sr-only">Cash Movement Timeline</span>
        </div>
      </div>

      {/* Styled Table with separate Cash In and Cash Out columns */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[800px]">
          <thead className="bg-[#F8F1F5] text-[10px] font-bold uppercase tracking-wider text-slate-600 border-b border-[#EBDDE8]">
            <tr>
              <th className="px-5 py-3">TIME</th>
              <th className="px-5 py-3">TYPE</th>
              <th className="px-5 py-3">DESCRIPTION</th>
              <th className="px-5 py-3">PAYMENT METHOD</th>
              <th className="px-5 py-3 text-right">CASH IN (LKR)</th>
              <th className="px-5 py-3 text-right">CASH OUT (LKR)</th>
              <th className="px-5 py-3 text-right">BALANCE (LKR)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-sans">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                  Loading live movements…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-10 text-center text-slate-400 text-xs">
                  No movements recorded in this session yet.
                </td>
              </tr>
            ) : (
              rows.map((m) => {
                const isCashIn = Number(m.signedAmount) > 0;
                const isCashOut = Number(m.signedAmount) < 0;
                const formattedTime = new Date(m.createdAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                });
                return (
                  <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3 text-slate-600 whitespace-nowrap font-medium">
                      {formattedTime}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {renderTypeBadge(m)}
                    </td>
                    <td className="px-5 py-3 text-slate-800 font-medium max-w-[280px] truncate" title={m.reason}>
                      {m.reason}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {renderPaymentMethod(m)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold whitespace-nowrap">
                      {isCashIn ? (
                        <span className="text-[#027A48]">
                          +{Number(m.amount).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      ) : (
                        <span className="text-slate-300 font-mono font-normal">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold whitespace-nowrap">
                      {isCashOut ? (
                        <span className="text-red-600">
                          -{Number(m.amount).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      ) : (
                        <span className="text-slate-300 font-mono font-normal">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                      {Number(m.runningBalance).toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 bg-white">
        <span className="text-[11px] text-slate-500">
          Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-xl border-slate-200 text-xs h-8"
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl border-slate-200 text-xs h-8"
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  );
};
