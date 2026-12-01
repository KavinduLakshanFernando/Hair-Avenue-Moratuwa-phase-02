import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { FileText, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInvoicesControllerFindById } from '@/generated/api/invoices-pos/invoices-pos';
import { formatLkr } from '../utils/invoiceSectionDisplay';
import { salonInvoicePaymentUiLabel } from '../utils/invoicePaymentStatusDisplay';
import {
  invoiceSettlementTenderLabel,
  type InvoiceWithTenderSummary,
} from '../utils/invoiceTenderDisplay';
import { cn } from '@/lib/utils';
import { useAnyPermission } from '@/features/access-control/hooks/useAnyPermission';
import type { InvoiceLineResponseDto } from '@/generated/api/model';
import { ChangeInvoiceLineEmployeeDialog } from './ChangeInvoiceLineEmployeeDialog';

type InvoiceVoucherLine = {
  voucherCode: string;
  voucherType: string;
  appliedValue: string;
  label?: string;
};

interface InvoiceDetailDialogProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string;
  invoiceNumber: string;
  canPrint: boolean;
  onPrint: () => void;
}

export const InvoiceDetailDialog: React.FC<InvoiceDetailDialogProps> = ({
  isOpen,
  onClose,
  invoiceId,
  invoiceNumber,
  canPrint,
  onPrint,
}) => {
  const { data: invoice, isLoading } = useInvoicesControllerFindById(invoiceId, {
    query: {
      enabled: Boolean(isOpen && invoiceId),
    },
  });

  const canCorrectEmployee = useAnyPermission('invoices.correct_completed_employee');
  const canViewCorrectionHistory = useAnyPermission([
    'invoices.view_history',
    'invoices.correct_completed_employee',
  ]);
  const [lineToCorrect, setLineToCorrect] = React.useState<InvoiceLineResponseDto | null>(null);

  if (!isOpen) return null;

  const invoiceTender = invoice as InvoiceWithTenderSummary | undefined;
  const paymentLabel = invoice ? salonInvoicePaymentUiLabel(invoice.paymentStatus) : null;
  const tenderLabel = invoiceTender ? invoiceSettlementTenderLabel(invoiceTender) : null;
  const tenderLines = invoiceTender?.paymentTenderLines ?? [];
  const voucherRedemptions =
    (invoice as { voucherRedemptions?: InvoiceVoucherLine[] } | undefined)?.voucherRedemptions ?? [];
  const discountAmount = invoice ? Number(invoice.discountAmount) : 0;
  const employeeCorrections =
    invoice?.history?.filter((h) => h.action === 'LINE_EMPLOYEE_CORRECTED') ?? [];

  return (
    <AppModalPortal isOpen={isOpen}>
      <div
        className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
                <FileText size={16} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Invoice details</h3>
                <p className="font-mono text-xs text-slate-500">{invoiceNumber}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {isLoading || !invoice ? (
              <div className="py-16 text-center text-xs text-slate-400">Loading invoice...</div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Client
                    </span>
                    <p className="mt-1 font-bold text-slate-900">
                      {invoice.customerName || 'Walk-in client'}
                    </p>
                    {invoice.customerMobile ? (
                      <p className="font-mono text-[11px] text-slate-500">{invoice.customerMobile}</p>
                    ) : null}
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Billing
                    </span>
                    <p className="mt-1 text-slate-800">
                      {new Date(invoice.issuedAt || invoice.createdAt).toLocaleString('en-GB', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                    <div className="mt-2 inline-flex gap-1.5">
                      <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold">
                        {invoice.status}
                      </span>
                      <span
                        className={cn(
                          'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                          paymentLabel === 'PAID'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-amber-200 bg-amber-50 text-amber-800',
                        )}
                      >
                        {paymentLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <table className="w-full text-left">
                    <thead className="border-b border-slate-200 bg-slate-100/80 text-[10px] font-semibold uppercase text-slate-600">
                      <tr>
                        <th className="px-3 py-2">Item</th>
                        <th className="px-3 py-2">Detail</th>
                        <th className="px-3 py-2 text-center">Qty</th>
                        <th className="px-3 py-2 text-right">Line total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {invoice.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-slate-900">{line.serviceName}</p>
                            <p className="text-[10px] text-slate-500">{line.sectionName}</p>
                          </td>
                          <td className="px-3 py-2 text-slate-700">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{line.performerName}</span>
                              {canCorrectEmployee && invoice.status === 'ISSUED' ? (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="h-7 border-[#70204F]/30 px-2 text-[10px] text-[#70204F] hover:bg-[#70204F]/5"
                                  onClick={() => setLineToCorrect(line)}
                                >
                                  Change employee
                                </Button>
                              ) : null}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-center">{line.quantity}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">
                            {formatLkr(Number(line.lineTotal))}
                          </td>
                        </tr>
                      ))}
                      {(invoice.productLines ?? []).map((line) => (
                        <tr key={line.id}>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-slate-900">{line.productName}</p>
                            <p className="text-[10px] text-slate-500">Retail · {line.productSku}</p>
                          </td>
                          <td className="px-3 py-2 text-[10px] text-slate-600 font-mono">
                            {line.unitBarcode ?? '—'}
                          </td>
                          <td className="px-3 py-2 text-center">{line.quantity}</td>
                          <td className="px-3 py-2 text-right font-mono font-semibold">
                            {formatLkr(Number(line.lineTotal))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {(tenderLabel && tenderLabel !== '—') || tenderLines.length > 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Payment type{tenderLabel === 'Mix' ? 's' : ''}
                    </p>
                    {tenderLabel === 'Mix' && tenderLines.length > 0 ? (
                      <ul className="space-y-1.5">
                        {tenderLines.map((line) => (
                          <li
                            key={`${line.method}-${line.amount}`}
                            className="flex items-center justify-between gap-2 text-[11px]"
                          >
                            <span className="font-semibold text-slate-800">{line.method}</span>
                            <span className="font-mono font-semibold text-slate-700">
                              {formatLkr(Number(line.amount))}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] font-semibold text-slate-800">{tenderLabel}</p>
                    )}
                  </div>
                ) : null}

                {voucherRedemptions.length > 0 && (
                  <div className="rounded-xl border border-[#EBDDE8] bg-[#FFFCFE] p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-[#70204F]">
                      Vouchers applied
                    </p>
                    <ul className="space-y-1.5">
                      {voucherRedemptions.map((v) => (
                        <li
                          key={v.voucherCode}
                          className="flex flex-wrap items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="font-mono font-semibold text-slate-800">#{v.voucherCode}</span>
                          <span className="text-slate-500">
                            {v.voucherType === 'FREE' ? 'Complimentary' : 'Paid tender'}
                          </span>
                          <span className="font-mono font-semibold text-emerald-800">
                            − {formatLkr(Number(v.appliedValue))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {canViewCorrectionHistory && employeeCorrections.length > 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Employee correction history
                    </p>
                    <ul className="space-y-2">
                      {employeeCorrections.map((event) => (
                        <li
                          key={event.id}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-700"
                        >
                          <p className="font-semibold text-slate-900">{event.changeSummary}</p>
                          <p className="mt-1 text-[10px] text-slate-500">
                            {new Date(event.createdAt).toLocaleString('en-GB', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="flex justify-end">
                  <div className="w-full max-w-xs space-y-1 font-mono text-slate-800 sm:w-56">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Subtotal</span>
                      <span>{formatLkr(Number(invoice.subtotal))}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-800">
                        <span className="text-slate-600">
                          Discount{voucherRedemptions.length ? ' / vouchers' : ''}
                        </span>
                        <span>− {formatLkr(discountAmount)}</span>
                      </div>
                    )}
                    {Number(invoice.taxAmount) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-600">Tax</span>
                        <span>{formatLkr(Number(invoice.taxAmount))}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-slate-900 pt-2 text-sm font-bold">
                      <span>Total</span>
                      <span className="text-[#70204F]">{formatLkr(Number(invoice.totalAmount))}</span>
                    </div>
                    <p className="pt-1 text-[10px] text-slate-500">
                      Paid {formatLkr(Number(invoice.paidAmount))} · Balance{' '}
                      {formatLkr(Number(invoice.outstandingAmount))}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/80 px-5 py-3">
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>
            {canPrint ? (
              <Button
                type="button"
                size="sm"
                disabled={isLoading || !invoice}
                onClick={onPrint}
                className="gap-1.5 bg-[#70204F] text-xs text-white hover:bg-[#5C1B42]"
              >
                <Printer size={14} />
                Print invoice
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      {lineToCorrect && invoice ? (
        <ChangeInvoiceLineEmployeeDialog
          isOpen={Boolean(lineToCorrect)}
          onClose={() => setLineToCorrect(null)}
          invoiceId={invoiceId}
          invoiceNumber={invoiceNumber}
          line={lineToCorrect}
        />
      ) : null}
    </AppModalPortal>
  );
};