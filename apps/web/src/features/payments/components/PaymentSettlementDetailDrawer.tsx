import * as React from 'react';
import {
  X,
  Receipt,
  Clock,
  Building2,
  CreditCard,
  Banknote,
  ShieldCheck,
  History,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { usePaymentsControllerGetPaymentSettlementDetail } from '@/generated/api/payments-settlement/payments-settlement';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';
import { PaymentReceiptDialog } from './PaymentReceiptDialog';
import type { PaymentReceiptResponseDto } from '@/generated/api/model';
import { cn } from '@/lib/utils';

interface PaymentSettlementDetailDrawerProps {
  paymentId: string | null;
  isOpen: boolean;
  onClose: () => void;
}

const methodIcon = (method: string) => {
  switch (method) {
    case 'CASH':
      return <Banknote size={14} className="text-emerald-600" />;
    case 'CARD':
      return <CreditCard size={14} className="text-indigo-600" />;
    case 'BANK_TRANSFER':
      return <Building2 size={14} className="text-sky-600" />;
    default:
      return null;
  }
};

export const PaymentSettlementDetailDrawer: React.FC<PaymentSettlementDetailDrawerProps> = ({
  paymentId,
  isOpen,
  onClose,
}) => {
  const [receipt, setReceipt] = React.useState<PaymentReceiptResponseDto | null>(null);

  const { data, isLoading, error } = usePaymentsControllerGetPaymentSettlementDetail(paymentId ?? '', {
    query: { enabled: isOpen && Boolean(paymentId) },
  });

  const payload = (data as { data?: typeof data })?.data ?? data;

  if (!isOpen || !paymentId) return null;

  return (
    <>
      <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex justify-end bg-slate-900/40 backdrop-blur-[1px]" onClick={onClose}>
        <div
          className="h-full w-full max-w-lg bg-[#FFFCFE] border-l border-[#EBDDE8] shadow-2xl flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-[#EBDDE8] px-4 py-3 bg-white">
            <div>
              <p className="text-xs font-medium text-slate-500">Payment transaction</p>
              <h2 className="text-lg font-bold text-slate-900">
                {payload?.payment?.paymentNumber ?? 'Loading…'}
              </h2>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
              <X size={18} />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {isLoading && (
              <p className="text-sm text-slate-500 flex items-center gap-2">
                <Clock size={14} className="animate-pulse" /> Loading settlement detail…
              </p>
            )}
            {Boolean(error) && (
              <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">
                Unable to load payment detail.
              </p>
            )}

            {payload?.payment && (
              <>
                <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                      {methodIcon(payload.payment.method)}
                      {payload.payment.method.replace('_', ' ')}
                    </span>
                    <span
                      className={cn(
                        'text-[10px] font-bold px-2 py-0.5 rounded-full border',
                        payload.payment.status === 'CONFIRMED' && 'bg-emerald-50 text-emerald-800 border-emerald-200',
                        payload.payment.status === 'PENDING' && 'bg-amber-50 text-amber-800 border-amber-200',
                        payload.payment.status === 'REJECTED' && 'bg-rose-50 text-rose-800 border-rose-200',
                      )}
                    >
                      {payload.payment.status}
                    </span>
                  </div>
                  <p className="text-2xl font-bold text-slate-900">
                    LKR {formatLkr(Number(payload.payment.amount))}
                  </p>
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-slate-600">
                    <dt className="font-medium">Invoice</dt>
                    <dd className="font-mono">{payload.invoice.invoiceNumber}</dd>
                    <dt className="font-medium">Section</dt>
                    <dd>{payload.payment.section?.name}</dd>
                    <dt className="font-medium">Customer</dt>
                    <dd>{payload.payment.customer?.fullName ?? '—'}</dd>
                    <dt className="font-medium">Cashier</dt>
                    <dd>{payload.payment.createdBy?.fullName}</dd>
                    <dt className="font-medium">Reference</dt>
                    <dd className="break-all">{payload.payment.slipOrBankReference ?? '—'}</dd>
                  </dl>
                  {payload.payment.receipt && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full gap-2 text-xs"
                      onClick={() => setReceipt(payload.payment!.receipt as PaymentReceiptResponseDto)}
                    >
                      <Receipt size={14} />
                      View official receipt
                    </Button>
                  )}
                </section>

                <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck size={14} /> Invoice settlement
                  </h3>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-lg bg-white border p-2">
                      <p className="text-slate-500">Total</p>
                      <p className="font-semibold">LKR {formatLkr(payload.invoice.totalAmount)}</p>
                    </div>
                    <div className="rounded-lg bg-white border p-2">
                      <p className="text-slate-500">Paid</p>
                      <p className="font-semibold text-emerald-700">
                        LKR {formatLkr(payload.invoice.paidAmount)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white border p-2">
                      <p className="text-slate-500">Outstanding</p>
                      <p className="font-semibold text-amber-700">
                        LKR {formatLkr(payload.invoice.outstandingAmount)}
                      </p>
                    </div>
                  </div>
                  {payload.invoice.discountAmount != null && Number(payload.invoice.discountAmount) > 0 && (
                    <p className="text-[11px] text-slate-600">
                      Invoice discount applied before due amount: LKR{' '}
                      {formatLkr(Number(payload.invoice.discountAmount))}
                    </p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Payment allocations (this invoice)
                  </h3>
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-100 text-slate-600">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Method</th>
                          <th className="text-right px-3 py-2 font-semibold">Amount</th>
                          <th className="text-right px-3 py-2 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(payload.invoiceAllocations ?? []).map((row) => (
                          <tr key={row.id} className="border-t border-slate-100 bg-white">
                            <td className="px-3 py-2">{row.method}</td>
                            <td className="px-3 py-2 text-right font-mono">
                              {formatLkr(Number(row.amount))}
                            </td>
                            <td className="px-3 py-2 text-right">{row.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {payload.payment.isMixedInvoice && (
                    <p className="text-[11px] text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-md px-2 py-1">
                      Mixed tender invoice — each method is reported separately; totals do not double-count.
                    </p>
                  )}
                </section>

                <section className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                    <History size={14} /> Audit history
                  </h3>
                  {payload.auditTrail?.length ? (
                    <ul className="space-y-2 max-h-48 overflow-y-auto">
                      {payload.auditTrail.map((ev) => (
                        <li
                          key={ev.id}
                          className="text-[11px] border border-slate-200 rounded-lg px-3 py-2 bg-white"
                        >
                          <div className="flex justify-between gap-2">
                            <span className="font-semibold text-slate-800">{ev.action}</span>
                            <span className="text-slate-400 shrink-0">
                              {new Date(ev.createdAt).toLocaleString('en-GB')}
                            </span>
                          </div>
                          {ev.actorUsername && (
                            <p className="text-slate-500 mt-0.5">by {ev.actorUsername}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-500">No audit events recorded for this payment.</p>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
      </AppModalPortal>

      <PaymentReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
};