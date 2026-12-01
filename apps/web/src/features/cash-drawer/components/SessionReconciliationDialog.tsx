import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  X,
  Printer,
  Download,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Banknote,
  Calendar,
  User,
  Clock,
} from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { CashDrawerReconciliationResponseDto } from '@/generated/api/model';
import { downloadPrintableAreaAsPdf } from '@/lib/downloadPrintablePdf';
import { SALON_BRANDING } from '@/lib/salonBranding';

interface SessionReconciliationDialogProps {
  isOpen: boolean;
  sessionId: string | null;
  initialData?: CashDrawerReconciliationResponseDto | null;
  onClose: () => void;
}

export const SessionReconciliationDialog: React.FC<SessionReconciliationDialogProps> = ({
  isOpen,
  sessionId,
  initialData,
  onClose,
}) => {
  const [data, setData] = React.useState<CashDrawerReconciliationResponseDto | null>(
    initialData || null,
  );
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = React.useState(false);
  const printableRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (initialData) {
      setData(initialData);
      return;
    }

    if (isOpen && sessionId) {
      setIsLoading(true);
      setErrorMessage(null);
      customAxiosInstance<{ success: boolean; data: CashDrawerReconciliationResponseDto }>({
        url: `/api/v1/cash-drawer/sessions/${sessionId}/reconciliation`,
        method: 'GET',
      })
        .then((res) => {
          const unwrapped = (res as any)?.data ?? res;
          setData(unwrapped);
        })
        .catch((err) => {
          setErrorMessage(err.message || 'Failed to load reconciliation report.');
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setData(null);
    }
  }, [isOpen, sessionId, initialData]);

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const el = printableRef.current;
    if (!el || !data) return;
    setIsExportingPdf(true);
    setErrorMessage(null);
    try {
      await downloadPrintableAreaAsPdf(
        el,
        `cash-drawer-reconciliation-${data.sessionNumber}.pdf`,
      );
    } catch {
      setErrorMessage('Could not generate PDF. Try Print Report instead.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const numVariance = Number(data?.cashVariance ?? 0);
  const status = data?.varianceStatus || 'BALANCED';

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      className="reconciliation-print-overlay voucher-print-overlay invoice-print-overlay fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200 print:static print:inset-auto print:block print:p-0 print:bg-transparent print:backdrop-filter-none print:filter-none print:animate-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reconciliation-dialog-title"
    >
      <div className="reconciliation-print-dialog voucher-print-dialog invoice-print-dialog relative w-full max-w-2xl rounded-xl bg-white shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col print:static print:w-full print:max-w-none print:h-auto print:max-h-none print:shadow-none print:border-none print:overflow-visible print:m-0 print:p-0 print:block">
        {/* Header (Non-printable controls) */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 print:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Banknote size={18} />
            </div>
            <div>
              <h2 id="reconciliation-dialog-title" className="text-base font-semibold text-slate-900">
                Cash Drawer Reconciliation Statement
              </h2>
              <p className="text-xs text-slate-500">
                Official closing audit report &bull; {data?.sessionNumber || 'Session'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              disabled={isLoading || !data}
              className="text-xs h-8"
            >
              <Printer size={14} className="mr-1.5 text-slate-600" />
              Print Report
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleDownloadPdf()}
              disabled={isLoading || !data || isExportingPdf}
              className="text-xs h-8"
            >
              <Download size={14} className="mr-1.5 text-slate-600" />
              {isExportingPdf ? 'Preparing…' : 'Download PDF'}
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

        {/* Printable Statement Body */}
        <div
          ref={printableRef}
          className="p-6 overflow-y-auto flex-1 space-y-6 text-slate-800 printable-area reconciliation-printable-statement print:overflow-visible print:h-auto print:max-h-none print:p-0 print:m-0 print:block"
        >
          {errorMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Loading reconciliation statement...
            </div>
          ) : !data ? (
            <div className="py-16 text-center text-sm text-slate-400">
              No reconciliation statement available.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Organization Header */}
              <div className="border-b border-slate-200 pb-4 text-center">
                <h1 className="text-xl font-bold tracking-tight text-slate-900">{SALON_BRANDING.name}</h1>
                <p className="text-[10px] text-slate-600 mt-1">
                  {SALON_BRANDING.address} · {SALON_BRANDING.phone}
                </p>
                <p className="text-xs uppercase tracking-wider text-slate-500 mt-0.5">
                  Shared Counter Cash Drawer Daily Reconciliation
                </p>
                <div className="flex items-center justify-center gap-4 text-xs text-slate-600 mt-2">
                  <span className="font-mono font-semibold">Session: {data.sessionNumber}</span>
                  <span>&bull;</span>
                  <span>Drawer: MAIN (Central Counter)</span>
                  <span>&bull;</span>
                  <span className="capitalize">Status: {data.status}</span>
                </div>
              </div>

              {/* Session Metadata Grid */}
              <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 border border-slate-200 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-500">
                    <User size={14} />
                    <span>Opened By:</span>
                    <span className="font-semibold text-slate-900">
                      {data.openedBy.fullName} ({data.openedBy.username})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <Calendar size={14} />
                    <span>Opened At:</span>
                    <span className="font-semibold text-slate-900">
                      {new Date(data.openedAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-500">
                    <User size={14} />
                    <span>Closed By:</span>
                    <span className="font-semibold text-slate-900">
                      {data.closedBy ? `${(data.closedBy as any).fullName} (${(data.closedBy as any).username})` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <Clock size={14} />
                    <span>Closed At:</span>
                    <span className="font-semibold text-slate-900">
                      {data.closedAt ? new Date(String(data.closedAt)).toLocaleString() : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Manager Override Notice (if applicable) */}
              {data.isManagerOverride && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                    <ShieldCheck size={16} className="text-amber-600" />
                    <span>Manager Emergency Override Takeover</span>
                  </div>
                  <p>
                    <span className="font-medium">Manager:</span> {(data.overrideManager as any)?.fullName || 'Manager'} &bull;{' '}
                    <span className="font-medium">Justification:</span> &ldquo;{String(data.overrideReason || '')}&rdquo;
                  </p>
                </div>
              )}

              {/* Financial Calculation Statement Table */}
              <div className="rounded-lg border border-slate-200 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 text-left">Line Item</th>
                      <th className="px-4 py-2.5 text-right">Amount (LKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    <tr>
                      <td className="px-4 py-2 text-slate-700">Opening Cash Float</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold text-slate-900">
                        {Number(data.openingCash).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 text-slate-700">Total Cash In (Additions)</td>
                      <td className="px-4 py-2 text-right font-mono text-emerald-600">
                        +{Number(data.totalCashIn).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 text-slate-700">Total Cash Out (Petty Cash/Payouts)</td>
                      <td className="px-4 py-2 text-right font-mono text-rose-600">
                        -{Number(data.totalCashOut).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-4 py-2 text-slate-700">Total Safe Drops (Transferred to Safe)</td>
                      <td className="px-4 py-2 text-right font-mono text-purple-600">
                        -{Number(data.totalCashDrop).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-50 font-semibold border-t border-slate-200">
                      <td className="px-4 py-2.5 text-slate-900">Calculated Expected Cash</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                        LKR {Number(data.expectedCash).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr className="bg-slate-100/70 font-semibold">
                      <td className="px-4 py-2.5 text-slate-900">Actual Physically Counted Cash</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                        LKR {Number(data.actualCountedCash ?? data.expectedCash).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                    <tr
                      className={`font-bold ${
                        status === 'BALANCED'
                          ? 'bg-emerald-50 text-emerald-950'
                          : status === 'SHORTAGE'
                          ? 'bg-rose-50 text-rose-950'
                          : 'bg-amber-50 text-amber-950'
                      }`}
                    >
                      <td className="px-4 py-3 flex items-center gap-1.5">
                        {status === 'BALANCED' ? (
                          <CheckCircle2 size={16} className="text-emerald-600" />
                        ) : status === 'SHORTAGE' ? (
                          <AlertCircle size={16} className="text-rose-600" />
                        ) : (
                          <AlertTriangle size={16} className="text-amber-600" />
                        )}
                        <span>Final Reconciliation Variance ({status})</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-extrabold">
                        {numVariance >= 0 ? '+' : ''}
                        LKR {numVariance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Notes */}
              {data.closingNotes && (
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <p className="font-semibold text-slate-700">Closing Notes / Discrepancy Explanation:</p>
                  <p className="text-slate-600 mt-1 italic">&ldquo;{String(data.closingNotes)}&rdquo;</p>
                </div>
              )}

              {/* Signatures Block for Paper Compliance */}
              <div className="pt-8 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-500">
                <div className="space-y-6">
                  <p>Cashier Signature &amp; Date:</p>
                  <div className="border-b border-dashed border-slate-400 w-3/4" />
                  <p className="text-[11px]">{data.openedBy?.fullName || 'Cashier'}</p>
                </div>
                <div className="space-y-6">
                  <p>Manager Signature &amp; Stamp:</p>
                  <div className="border-b border-dashed border-slate-400 w-3/4" />
                  <p className="text-[11px]">Salon Duty Manager</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-100 px-6 py-3 print:hidden">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};