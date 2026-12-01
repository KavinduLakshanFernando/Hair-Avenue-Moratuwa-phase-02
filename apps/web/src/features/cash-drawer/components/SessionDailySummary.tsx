import * as React from 'react';
import { BarChart2, CreditCard } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';

export interface CardCollectionByTerminalRow {
  terminalId: string;
  terminalCode: string;
  terminalName: string;
  bankAccountAlias: string | null;
  transactionCount: number;
  grossAmount: number;
  refundAmount: number;
  netAmount: number;
  requiresReview: boolean;
}

export interface SessionSummaryData {
  sessionId: string;
  totalSalesRevenue: number;
  distinctInvoiceCount?: number;
  sectionRevenue: {
    gents: number;
    ladies: number;
    weddings: number;
    retail: number;
    other: number;
  };
  sectionInvoiceCounts?: {
    gents: number;
    ladies: number;
    weddings: number;
  };
  collections: {
    cash: number;
    card: number;
    bankTransfer: number;
    total: number;
  };
  cardCollectionsByTerminal?: CardCollectionByTerminalRow[];
  cashMovements: {
    posCashCollections: number;
    manualCashIn: number;
    cashExpensesOut: number;
    staffAdvanceOut: number;
    refundOut: number;
    safeDrops: number;
    otherCashOut: number;
  };
}

const money = (n: number) =>
  `LKR ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function MarsGenderIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="10" cy="14" r="5" />
      <path d="M19 5l-5.4 5.4" />
      <path d="M15 5h4v4" />
    </svg>
  );
}

function VenusGenderIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="9" r="5" />
      <path d="M12 14v7" />
      <path d="M9 18h6" />
    </svg>
  );
}

function WeddingRingsIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="9" cy="13" r="5" />
      <circle cx="15" cy="11" r="5" />
    </svg>
  );
}

export const SessionDailySummary: React.FC<{ sessionId: string }> = ({ sessionId }) => {
  const [data, setData] = React.useState<SessionSummaryData | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await customAxiosInstance<{ success?: boolean; data?: SessionSummaryData } | SessionSummaryData>(
          {
            url: `/api/v1/cash-drawer/sessions/${sessionId}/summary`,
            method: 'GET',
          },
        );
        const wrapped = res as { data?: SessionSummaryData };
        const candidate =
          wrapped?.data?.sectionRevenue != null
            ? wrapped.data
            : (res as SessionSummaryData)?.sectionRevenue != null
              ? (res as SessionSummaryData)
              : null;
        if (!cancelled) setData(candidate);
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load session summary');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (error) {
    return <p className="text-xs text-red-600">{error}</p>;
  }
  if (!data) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs text-xs text-slate-500">
        Loading daily sales summary…
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2.5">
        <div className="text-slate-500">
          <BarChart2 size={18} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-900 leading-tight">Daily Sales Summary</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Section revenue (invoice lines) vs payment collections (cash drawer / card / bank).
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-[#E8DCE4] bg-[#FCF7FA] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#70204F]">
            <CreditCard size={17} />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                Card collections by terminal
              </h4>
              <p className="text-[11px] text-slate-500">Confirmed card payments this session (by physical machine)</p>
            </div>
          </div>
          <p className="text-sm font-bold font-mono text-slate-900 tabular-nums">
            Session card total: {money(data.collections.card)}
          </p>
        </div>

        {data.cardCollectionsByTerminal && data.cardCollectionsByTerminal.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:hidden">
              {data.cardCollectionsByTerminal.map((row) => (
                <div
                  key={row.terminalId || row.terminalCode}
                  className="rounded-lg border border-white/80 bg-white px-3 py-2.5 shadow-xs"
                >
                  <p className="text-xs font-bold text-slate-900">{row.terminalName}</p>
                  <p className="text-[10px] text-slate-500">{row.terminalCode}</p>
                  <p className="mt-1 text-base font-bold font-mono text-[#70204F]">{money(row.netAmount)}</p>
                  <p className="text-[10px] text-slate-500">
                    {row.transactionCount} txn{row.transactionCount !== 1 ? 's' : ''}
                    {row.bankAccountAlias ? ` · ${row.bankAccountAlias}` : ''}
                  </p>
                </div>
              ))}
            </div>
            <div className="hidden overflow-x-auto rounded-lg border border-slate-100 bg-white xl:block">
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Terminal</th>
                    <th className="px-3 py-2">Receiving account</th>
                    <th className="px-3 py-2 text-right">Transactions</th>
                    <th className="px-3 py-2 text-right">Net collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.cardCollectionsByTerminal.map((row) => (
                    <tr key={row.terminalId || row.terminalCode}>
                      <td className="px-3 py-2">
                        <span className="font-bold text-slate-900">{row.terminalName}</span>
                        <span className="block text-[10px] text-slate-500">{row.terminalCode}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {row.bankAccountAlias ?? (
                          <span className="font-semibold text-amber-800">Unallocated — review</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{row.transactionCount}</td>
                      <td className="px-3 py-2 text-right font-mono text-sm font-bold text-slate-900">
                        {money(row.netAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="text-xs text-slate-500">No card terminals configured or no card payments recorded yet today.</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {/* Gents Revenue */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-[#FBFBFC] p-4 shadow-xs">
          {/* Subtle male silhouette watermark */}
          <div className="absolute right-2 bottom-1 pointer-events-none opacity-20 text-slate-400">
            <svg className="w-16 h-16" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M50 20 C60 20 65 30 65 45 C65 60 55 65 50 65 C45 65 35 60 35 45 C35 30 40 20 50 20 Z" />
              <path d="M25 90 C25 75 35 70 50 70 C65 70 75 75 75 90" />
            </svg>
          </div>
          <div className="relative flex items-center gap-2 text-slate-600">
            <MarsGenderIcon className="w-4 h-4 text-slate-500" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              GENTS REVENUE
            </span>
          </div>
          <p className="relative mt-2 text-lg font-bold font-mono text-slate-900 tracking-tight">
            {money(data.sectionRevenue.gents)}
          </p>
          {data.sectionInvoiceCounts ? (
            <p className="relative mt-1 text-[11px] font-semibold text-slate-500">
              {data.sectionInvoiceCounts.gents} invoice{data.sectionInvoiceCounts.gents !== 1 ? 's' : ''}
            </p>
          ) : null}
        </div>

        {/* Ladies Revenue */}
        <div className="relative overflow-hidden rounded-2xl border border-[#F4E9F1] bg-[#FCF7FA] p-4 shadow-xs">
          {/* Subtle female silhouette watermark */}
          <div className="absolute right-2 bottom-1 pointer-events-none opacity-25 text-[#70204F]">
            <svg className="w-16 h-16" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M50 15 C62 15 70 25 70 42 C70 60 62 68 50 68 C38 68 30 60 30 42 C30 25 38 15 50 15 Z" />
              <path d="M30 35 C20 45 22 75 30 85 C35 90 65 90 70 85 C78 75 80 45 70 35" />
            </svg>
          </div>
          <div className="relative flex items-center gap-2 text-[#70204F]">
            <VenusGenderIcon className="w-4 h-4 text-[#70204F]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              LADIES REVENUE
            </span>
          </div>
          <p className="relative mt-2 text-lg font-bold font-mono text-slate-900 tracking-tight">
            {money(data.sectionRevenue.ladies)}
          </p>
          {data.sectionInvoiceCounts ? (
            <p className="relative mt-1 text-[11px] font-semibold text-slate-500">
              {data.sectionInvoiceCounts.ladies} invoice{data.sectionInvoiceCounts.ladies !== 1 ? 's' : ''}
            </p>
          ) : null}
        </div>

        {/* Weddings Revenue */}
        <div className="relative overflow-hidden rounded-2xl border border-[#F7EFE1] bg-[#FDFBF7] p-4 shadow-xs">
          {/* Subtle wedding rings watermark */}
          <div className="absolute right-2 bottom-1 pointer-events-none opacity-25 text-[#C59B51]">
            <svg className="w-16 h-16" viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="42" cy="50" r="22" />
              <circle cx="58" cy="46" r="22" />
            </svg>
          </div>
          <div className="relative flex items-center gap-2 text-amber-700">
            <WeddingRingsIcon className="w-4 h-4 text-[#C59B51]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              WEDDINGS REVENUE
            </span>
          </div>
          <p className="relative mt-2 text-lg font-bold font-mono text-slate-900 tracking-tight">
            {money(data.sectionRevenue.weddings)}
          </p>
          {data.sectionInvoiceCounts ? (
            <p className="relative mt-1 text-[11px] font-semibold text-slate-500">
              {data.sectionInvoiceCounts.weddings} invoice{data.sectionInvoiceCounts.weddings !== 1 ? 's' : ''}
            </p>
          ) : null}
        </div>
      </div>

      {data.distinctInvoiceCount != null ? (
        <p className="text-xs text-slate-500">
          Company-wide distinct invoices with collections this session:{' '}
          <strong className="text-slate-800">{data.distinctInvoiceCount}</strong>
        </p>
      ) : null}
    </div>
  );
};
