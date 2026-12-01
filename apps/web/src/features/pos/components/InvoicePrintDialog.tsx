import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { Loader2, MessageSquare, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import {
  useInvoicesControllerGetPrintableInvoice,
  useInvoicesControllerResendCustomerSms,
} from '@/generated/api/invoices-pos/invoices-pos';
import { ThermalInvoiceSlip } from './ThermalInvoiceSlip';

interface InvoicePrintDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId?: string | null;
}

export const InvoicePrintDialog: React.FC<InvoicePrintDialogProps> = ({
  isOpen,
  onClose,
  invoiceId,
}) => {
  const canSendSms = usePermission('invoices.issue');
  const [smsFeedback, setSmsFeedback] = React.useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const { data: printableData, isLoading } = useInvoicesControllerGetPrintableInvoice(
    invoiceId || '',
    {
      query: {
        enabled: Boolean(isOpen && invoiceId),
        staleTime: 0,
        refetchOnMount: 'always',
      },
    },
  );

  const resendSmsMutation = useInvoicesControllerResendCustomerSms();

  React.useEffect(() => {
    if (!isOpen) {
      setSmsFeedback(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePrint = () => {
    // In-document print: thermal slip keeps Tailwind + index.css `.printable-area` visibility rules.
    // Hidden iframe + copied global styles caused blank previews (`body * { visibility: hidden }`).
    window.print();
  };

  const canResendSms =
    Boolean(invoiceId) &&
    canSendSms &&
    printableData?.status === 'ISSUED' &&
    Boolean(printableData.customerMobile?.trim());

  const handleSendSms = () => {
    if (!invoiceId || !canResendSms) return;
    setSmsFeedback(null);
    resendSmsMutation.mutate(
      { id: invoiceId },
      {
        onSuccess: (result) => {
          if (result.sent) {
            setSmsFeedback({
              kind: 'success',
              text: result.message || 'Invoice SMS sent successfully.',
            });
          } else {
            setSmsFeedback({
              kind: 'error',
              text: result.message || 'Could not send SMS. Please try again.',
            });
          }
        },
        onError: () => {
          setSmsFeedback({ kind: 'error', text: 'Could not send SMS. Please try again.' });
        },
      },
    );
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        onClick={onClose}
        className="invoice-print-overlay fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 p-4 pt-16 backdrop-blur-sm overflow-y-auto print:bg-white print:p-0"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="invoice-print-dialog relative my-4 flex w-full max-w-md flex-col rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden print:my-0 print:max-w-none print:border-0 print:shadow-none"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3 print:hidden">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#70204F] text-white">
                <Printer size={14} />
              </span>
              <h3 className="text-sm font-bold text-slate-900">Print Invoice</h3>
            </div>
            <div className="flex items-center gap-2">
              {canSendSms ? (
                <Button
                  size="sm"
                  onClick={handleSendSms}
                  disabled={!canResendSms || resendSmsMutation.isPending}
                  className="gap-1.5 bg-[#70204F] text-xs font-bold uppercase tracking-wide text-white hover:bg-[#5C1B42]"
                >
                  {resendSmsMutation.isPending ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <MessageSquare size={13} />
                  )}
                  SMS
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="sm" onClick={onClose} className="gap-1 text-xs">
                <X size={13} />
                Close
              </Button>
            </div>
          </div>

          <div className="printable-area bg-white p-4 sm:p-6 print:p-2">
            {isLoading || !printableData ? (
              <div className="py-16 text-center">
                <div className="mb-2 inline-block h-7 w-7 animate-spin rounded-full border-2 border-slate-900 border-r-transparent" />
                <p className="text-xs text-slate-500">Loading printable invoice...</p>
              </div>
            ) : (
              <ThermalInvoiceSlip invoice={printableData} />
            )}
          </div>

          <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 print:hidden sm:px-5 sm:pb-5">
            {smsFeedback ? (
              <p
                className={`mb-3 text-center text-xs font-medium ${
                  smsFeedback.kind === 'success' ? 'text-emerald-700' : 'text-rose-600'
                }`}
                role="status"
              >
                {smsFeedback.text}
              </p>
            ) : null}
            <Button
              onClick={handlePrint}
              disabled={isLoading || !printableData}
              className="h-11 w-full gap-2 rounded-xl bg-[#70204F] text-sm font-bold text-white hover:bg-[#5C1B42]"
            >
              <Printer size={16} />
              Print Invoice
            </Button>
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};