import * as React from 'react';
import { Printer, X, Scissors, AlertTriangle, Building, Phone, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInvoicesControllerGetPrintableInvoice } from '@/generated/api/invoices-pos/invoices-pos';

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
  const { data: printableData, isLoading } = useInvoicesControllerGetPrintableInvoice(
    invoiceId || '',
    {
      query: {
        enabled: Boolean(isOpen && invoiceId),
      },
    },
  );

  if (!isOpen) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 pt-20 backdrop-blur-sm overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6"
      >
        {/* Header Action Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-6 py-3.5 print:hidden">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#70204F] text-white shadow-xs">
              <Printer size={15} />
            </span>
            <h3 className="text-sm font-bold text-slate-900">Printable Salon Invoice</h3>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handlePrint}
              disabled={isLoading || !printableData}
              className="gap-1.5 text-xs bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              <Printer size={13} />
              <span>Print Invoice</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="gap-1 text-xs"
            >
              <X size={13} />
              <span>Close</span>
            </Button>
          </div>
        </div>

        {/* Printable Invoice Body */}
        <div className="p-8 space-y-6 text-slate-800 printable-area">
          {isLoading || !printableData ? (
            <div className="py-20 text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-slate-900 border-r-transparent mb-3" />
              <p className="text-xs text-slate-500 font-medium">Loading printable invoice details...</p>
            </div>
          ) : (
            <>
              {/* Salon Brand Header */}
              <div className="flex flex-col sm:flex-row items-start justify-between pb-6 border-b border-slate-200 gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Scissors size={20} className="text-slate-900" />
                    <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                      {printableData.salon.salonName}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Building size={12} />
                    <span>{printableData.salon.address}</span>
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <Phone size={12} />
                    <span>{printableData.salon.phone}</span>
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                    <Mail size={12} />
                    <span>{printableData.salon.email}</span>
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="inline-block text-[10px] uppercase font-bold tracking-widest text-slate-400">
                    Official Invoice
                  </span>
                  <div className="text-2xl font-black font-mono text-slate-900">
                    {printableData.invoiceNumber}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Date: {new Date(printableData.invoiceDate).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                  <div className="mt-1 flex items-center sm:justify-end gap-1.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      STATUS: {printableData.status}
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                      {printableData.paymentStatus}
                    </span>
                  </div>
                </div>
              </div>

              {/* Client & Cashier Meta Info */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Billed Client
                  </span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {printableData.customerName || 'Walk-in Client (Anonymous)'}
                  </div>
                  {printableData.customerCode && (
                    <div className="text-[11px] text-slate-500 font-mono">
                      Code: {printableData.customerCode}
                    </div>
                  )}
                  {printableData.customerMobile && (
                    <div className="text-[11px] text-slate-500">
                      Mobile: {printableData.customerMobile}
                    </div>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Cashier / Station
                  </span>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {printableData.cashierName}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Main Physical Counter
                  </div>
                  {printableData.sourceAppointmentNumber && (
                    <div className="text-[11px] text-indigo-700 font-medium mt-0.5">
                      Source Appointment: {printableData.sourceAppointmentNumber}
                    </div>
                  )}
                </div>
              </div>

              {/* Service Line Items Table */}
              <div className="overflow-hidden rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Service & Stylist</th>
                      <th className="py-2.5 px-3">Section</th>
                      <th className="py-2.5 px-3 text-right">Unit Price</th>
                      <th className="py-2.5 px-3 text-center">Qty</th>
                      <th className="py-2.5 px-3 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {printableData.lines.map((line: any, idx: number) => (
                      <tr key={line.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900">{line.serviceName}</div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-[10px]">{line.serviceCode}</span>
                            <span>•</span>
                            <span>Stylist: {line.performerName}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {line.sectionName}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {Number(line.unitPrice).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold">{line.quantity}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                          {Number(line.lineTotal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Totals Block */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 pt-2">
                <div className="max-w-xs text-[11px] text-slate-400 leading-relaxed">
                  <p>Prices in {printableData.currency}. Authoritative calculations generated by Hair Avenue Salon Monolith.</p>
                  {printableData.notes && (
                    <p className="mt-1 text-slate-600 font-medium">
                      Remarks: {printableData.notes}
                    </p>
                  )}
                </div>

                <div className="w-full sm:w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span className="font-mono">
                      {printableData.currency} {Number(printableData.subtotal).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Discounts:</span>
                    <span className="font-mono">
                      {printableData.currency} {Number(printableData.discountAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-slate-600 text-[11px]">
                    <span>Taxes:</span>
                    <span className="font-mono">
                      {printableData.currency} {Number(printableData.taxAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="pt-2 border-t-2 border-slate-900 flex justify-between items-baseline font-bold text-sm text-slate-900">
                    <span>Total Amount:</span>
                    <span className="font-mono text-base">
                      {printableData.currency} {Number(printableData.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs text-slate-600 pt-1">
                    <span>Paid Amount:</span>
                    <span className="font-mono">
                      {printableData.currency} {Number(printableData.paidAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs font-bold text-amber-900 pt-1 border-t border-dashed border-slate-200">
                    <span>Balance Due:</span>
                    <span className="font-mono">
                      {printableData.currency} {Number(printableData.outstandingAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Official Statutory Notice */}
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5 flex items-start gap-2.5 text-amber-900 text-xs">
                <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold">Payment Notice: </span>
                  {printableData.paymentNotice}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
