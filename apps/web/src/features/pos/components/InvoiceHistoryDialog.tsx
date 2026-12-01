import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { History, X, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInvoicesControllerFindById } from '@/generated/api/invoices-pos/invoices-pos';

interface InvoiceHistoryDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
}

export const InvoiceHistoryDialog: React.FC<InvoiceHistoryDialogProps> = ({
  isOpen,
  onClose,
  invoiceId,
  invoiceNumber,
}) => {
  const { data: invoiceData, isLoading } = useInvoicesControllerFindById(invoiceId, {
    query: {
      enabled: Boolean(isOpen && invoiceId),
    },
  });

  if (!isOpen) return null;

  const history = invoiceData?.history || [];

  const getActionBadgeColor = (action: string) => {
    switch (action) {
      case 'ISSUED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'VOIDED':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'APPOINTMENT_CONVERTED':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'LINE_EMPLOYEE_CORRECTED':
        return 'bg-violet-100 text-violet-800 border-violet-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
              <History size={16} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Invoice Audit History</h3>
              <p className="text-xs text-slate-500 font-mono">{invoiceNumber}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Timeline Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading audit history...</div>
          ) : history.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">No history events recorded yet</div>
          ) : (
            <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
              {history.map((event: any) => (
                <div key={event.id} className="relative">
                  {/* Dot */}
                  <span className="absolute -left-6 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#70204F] ring-4 ring-white" />

                  <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${getActionBadgeColor(
                          event.action,
                        )}`}
                      >
                        {event.action}
                      </span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Clock size={10} />
                        <span>{new Date(event.createdAt).toLocaleString()}</span>
                      </span>
                    </div>

                    <p className="text-xs font-semibold text-slate-800 leading-snug">
                      {event.changeSummary}
                    </p>

                    {event.diff && (
                      <pre className="text-[10px] bg-slate-900 text-slate-200 p-2 rounded-lg font-mono overflow-x-auto">
                        {JSON.stringify(event.diff, null, 2)}
                      </pre>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50/80 px-6 py-3 flex justify-end">
          <Button size="sm" onClick={onClose} className="text-xs">
            Close
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};