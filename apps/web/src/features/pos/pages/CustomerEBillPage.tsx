import * as React from 'react';
import { useParams } from 'react-router-dom';
import {
  Download,
  Building,
  Phone,
  Mail,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { PrintableInvoiceResponseDto } from '@/generated/api/model';
import { API_BASE_URL } from '@/lib/axios';
import { SALON_BRANDING } from '@/lib/salonBranding';

export const CustomerEBillPage: React.FC = () => {
  const { invoiceId } = useParams<{ invoiceId: string }>();
  const [invoice, setInvoice] = React.useState<PrintableInvoiceResponseDto | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [errorTitle, setErrorTitle] = React.useState('E-Bill Not Found');

  React.useEffect(() => {
    if (!invoiceId) {
      setErrorTitle('Invalid link');
      setErrorMessage('Missing invoice ID in URL.');
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchEBill = async () => {
      try {
        setIsLoading(true);
        setErrorTitle('E-Bill Not Found');
        setErrorMessage(null);
        const res = await fetch(`${API_BASE_URL}/api/v1/invoices/${invoiceId}/public-ebill`, {
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const raw = (body as { message?: string | string[] }).message || res.statusText;
          const msg = Array.isArray(raw) ? raw.join(' ') : String(raw);
          if (res.status === 429) {
            setErrorTitle('Please wait');
            setErrorMessage('Too many requests. Wait a minute and refresh this page.');
            return;
          }
          if (res.status === 404) {
            setErrorTitle('E-Bill Not Found');
            setErrorMessage('This invoice could not be found or is not available.');
            return;
          }
          setErrorTitle('Could not load e-bill');
          setErrorMessage(msg || 'Something went wrong. Please try again later.');
          return;
        }
        const json = await res.json();
        const payload = (json && typeof json === 'object' && 'data' in json && (json as { success?: boolean }).success)
          ? (json as { data: PrintableInvoiceResponseDto }).data
          : (json as PrintableInvoiceResponseDto);
        setInvoice(payload);
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : 'Invoice not found';
        setErrorTitle('Could not load e-bill');
        setErrorMessage(msg);
      } finally {
        setIsLoading(false);
      }
    };

    void fetchEBill();
    return () => controller.abort();
  }, [invoiceId]);

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] p-4 font-sans text-stone-800">
        <div className="text-center">
          <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-[#70204F] border-r-transparent mb-3" />
          <p className="text-sm font-semibold text-stone-600">Loading your Hair Avenue e-bill…</p>
        </div>
      </div>
    );
  }

  if (errorMessage || !invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF6F0] p-4 font-sans text-stone-800">
        <div className="max-w-md w-full rounded-2xl bg-white p-6 shadow-md border border-stone-200 text-center space-y-4">
          <AlertCircle size={40} className="mx-auto text-rose-600" />
          <h2 className="text-lg font-extrabold text-stone-900">{errorTitle}</h2>
          <p className="text-xs text-stone-500">{errorMessage || 'Could not load the requested e-bill.'}</p>
        </div>
      </div>
    );
  }

  const isPaid = invoice.paymentStatus === 'PAID';
  const isPartiallyPaid = invoice.paymentStatus === 'PARTIALLY_PAID';

  return (
    <div className="min-h-screen bg-[#FAF6F0] p-3 sm:p-6 font-sans text-slate-800">
      {/* Top Banner / Floating Bar */}
      <div className="mx-auto max-w-2xl mb-4 flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm border border-[#EBDDE8] print:hidden">
        <div className="flex items-center gap-2.5">
          <img
            src="/hair-avanue-logo.png"
            alt="Hair Avanue"
            className="h-9 w-9 object-contain rounded-xl border border-stone-200 p-0.5"
          />
          <div>
            <h1 className="text-xs font-black uppercase tracking-wider text-stone-900">Hair Avanue E-Bill</h1>
            <p className="text-[11px] font-mono text-[#70204F] font-bold">#{invoice.invoiceNumber}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={handlePrint}
            className="gap-1.5 rounded-xl bg-[#70204F] text-xs font-bold text-white hover:bg-[#5C1B42] shadow-xs"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Download PDF / Print</span>
            <span className="sm:hidden">Download</span>
          </Button>
        </div>
      </div>

      {/* Invoice Sheet */}
      <div className="mx-auto max-w-2xl rounded-2xl bg-white p-6 sm:p-8 shadow-md border border-slate-200 printable-area">
        {/* Salon Brand Header */}
        <div className="flex flex-col sm:flex-row items-start justify-between pb-6 border-b border-slate-200 gap-4">
          <div className="flex items-start gap-3">
            <div className="h-14 w-14 rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden p-1 shrink-0">
              <img
                src="/hair-avanue-logo.png"
                alt="Hair Avanue"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                {invoice.salon?.salonName || SALON_BRANDING.name}
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                <Building size={12} />
                <span>{invoice.salon?.address || SALON_BRANDING.address}</span>
              </p>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                <Phone size={12} />
                <span>{invoice.salon?.phone || SALON_BRANDING.phone}</span>
              </p>
              {(invoice.salon?.email || SALON_BRANDING.email) ? (
                <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                  <Mail size={12} />
                  <span>{invoice.salon?.email || SALON_BRANDING.email}</span>
                </p>
              ) : null}
            </div>
          </div>

          <div className="sm:text-right">
            <span className="inline-block text-[10px] uppercase font-bold tracking-widest text-slate-400">
              Official E-Bill
            </span>
            <div className="text-2xl font-black font-mono text-slate-900">
              {invoice.invoiceNumber}
            </div>
            <div className="mt-1 flex sm:justify-end gap-1.5">
              <span
                className={`inline-block px-2.5 py-0.5 text-[10px] font-extrabold rounded-full ${
                  isPaid
                    ? 'bg-emerald-100 text-emerald-800'
                    : isPartiallyPaid
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {invoice.paymentStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Client & Billing Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-b border-slate-100 text-xs">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Client Details</span>
            <p className="font-extrabold text-sm text-slate-900 mt-1">
              {invoice.customerName || 'Walk-in Client'}
            </p>
            {invoice.customerMobile && (
              <p className="text-slate-600 font-mono mt-0.5">{invoice.customerMobile}</p>
            )}
          </div>
          <div className="sm:text-right">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Billing Date &amp; Time</span>
            <p className="font-medium text-slate-800 mt-1">
              {invoice.invoiceDate
                ? new Date(invoice.invoiceDate).toLocaleString('en-US', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'N/A'}
            </p>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="py-4">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[10px] uppercase font-bold text-slate-400">
                <th className="py-2">#</th>
                <th className="py-2">Item</th>
                <th className="py-2 text-right">Price</th>
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(invoice.lines || []).map((l, index) => (
                <tr key={l.id}>
                  <td className="py-3 text-slate-400 font-mono">{index + 1}</td>
                  <td className="py-3">
                    <p className="font-bold text-slate-900">{l.serviceName}</p>
                    <p className="text-[11px] text-slate-500">Stylist: {l.performerName}</p>
                  </td>
                  <td className="py-3 text-right font-mono">
                    {Number(l.unitPrice || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 text-center font-mono">{l.quantity}</td>
                  <td className="py-3 text-right font-mono font-bold text-slate-900">
                    {Number(l.lineTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
              {(invoice.productLines || []).map((l, index) => (
                <tr key={l.id}>
                  <td className="py-3 text-slate-400 font-mono">
                    {(invoice.lines?.length ?? 0) + index + 1}
                  </td>
                  <td className="py-3">
                    <p className="font-bold text-slate-900">{l.productName}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {l.unitBarcode ? `Unit: ${l.unitBarcode}` : `SKU: ${l.productSku}`}
                    </p>
                  </td>
                  <td className="py-3 text-right font-mono">
                    {Number(l.unitPrice || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 text-center font-mono">{l.quantity}</td>
                  <td className="py-3 text-right font-mono font-bold text-slate-900">
                    {Number(l.lineTotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Breakdown */}
        <div className="pt-4 border-t border-slate-200 flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal:</span>
              <span className="font-mono">
                LKR {Number(invoice.subtotal || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            {Number(invoice.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-emerald-700 font-medium">
                <span>Discounts:</span>
                <span className="font-mono">
                  − LKR {Number(invoice.discountAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Taxes:</span>
              <span className="font-mono">
                LKR {Number(invoice.taxAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-extrabold text-slate-900">
              <span>Total Amount:</span>
              <span className="font-mono text-[#70204F]">
                LKR {Number(invoice.totalAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between text-slate-700 font-semibold">
              <span>Paid Amount (confirmed):</span>
              <span className="font-mono">
                LKR {Number(invoice.paidAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            {invoice.paymentBreakdown && invoice.paymentBreakdown.length > 0 && (
                <div className="mt-2 space-y-1 rounded-lg border border-slate-200 bg-white p-2 text-[11px]">
                  {invoice.paymentBreakdown.map((line, idx) => (
                      <div key={`${line.label}-${idx}`} className="flex justify-between gap-2">
                        <span className="text-slate-600">{line.label}</span>
                        <span className="font-mono font-semibold">
                          LKR {Number(line.amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            {Number(invoice.outstandingAmount || 0) > 0 && (
              <div className="flex justify-between text-rose-700 font-bold border-t border-dashed border-slate-200 pt-1">
                <span>Balance Due:</span>
                <span className="font-mono">
                  LKR {Number(invoice.outstandingAmount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Thank You Note */}
        <div className="mt-8 rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-600 border border-slate-100">
          <p className="font-bold text-slate-800">Thank you for visiting {SALON_BRANDING.name}!</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            For appointments, inquiries or feedback, please contact us at {invoice.salon?.phone || SALON_BRANDING.phone}.
          </p>
        </div>
      </div>
    </div>
  );
};
