import * as React from 'react';
import { Printer, X, Receipt, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import type { PaymentReceiptResponseDto } from '@/generated/api/model';

interface PaymentReceiptDialogProps {
  receipt: PaymentReceiptResponseDto | null;
  onClose: () => void;
}

export const PaymentReceiptDialog: React.FC<PaymentReceiptDialogProps> = ({
  receipt,
  onClose,
}) => {
  if (!receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  const formattedDate = new Date(receipt.receiptDate).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <AppModalPortal isOpen={Boolean(receipt)}>
    <div className="voucher-print-overlay invoice-print-overlay fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto overscroll-contain print:static print:bg-transparent print:p-0">
      <div className="voucher-print-dialog invoice-print-dialog bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150 print:static print:border-none print:shadow-none print:overflow-visible print:m-0">
        {/* Modal Top Bar (Hidden on print) */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-100 print:hidden">
          <div className="flex items-center gap-2">
            <Receipt size={16} className="text-emerald-600" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wide">
              Official Payment Receipt
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={handlePrint}
              className="h-8 px-3 text-xs font-semibold gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              <Printer size={13} />
              <span>Print Receipt</span>
            </Button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Receipt"
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper Container */}
        <div className="p-6 font-mono text-xs text-slate-800 bg-white print:p-0 print:m-0 printable-area">
          {/* Salon Header */}
          <div className="text-center pb-4 border-b border-dashed border-slate-300">
            <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-xl bg-white border border-slate-200 p-1">
              <img
                src="/hair-avanue-logo.png"
                alt="Hair Avanue"
                className="h-full w-full object-contain"
              />
            </div>
            <h2 className="text-base font-bold text-slate-950 uppercase tracking-wider">
              {receipt.salon.name}
            </h2>
            <p className="text-[11px] text-slate-600 font-sans mt-0.5">{receipt.salon.branch}</p>
            <p className="text-[10px] text-slate-500 font-sans">{receipt.salon.address}</p>
            <p className="text-[10px] text-slate-500 font-sans">Tel: {receipt.salon.phone}</p>
            {receipt.salon.taxRegistration && (
              <p className="text-[10px] text-slate-500 font-sans">TIN: {receipt.salon.taxRegistration}</p>
            )}
          </div>

          {/* Receipt Info */}
          <div className="py-3 border-b border-dashed border-slate-300 text-[11px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Receipt No:</span>
              <span className="font-bold text-slate-950">{receipt.receiptNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Date:</span>
              <span>{formattedDate}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Invoice Ref:</span>
              <span className="font-bold">{receipt.invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Section:</span>
              <span>{receipt.section.name}</span>
            </div>
            {receipt.customer && (
              <div className="flex justify-between pt-1 border-t border-slate-100">
                <span className="text-slate-500">Client:</span>
                <span className="font-sans font-semibold text-right">
                  {receipt.customer.fullName}
                  {receipt.customer.mobileNumber && ` (${receipt.customer.mobileNumber})`}
                </span>
              </div>
            )}
          </div>

          {/* Payment Detail Section */}
          <div className="py-4 border-b border-dashed border-slate-300 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 uppercase font-semibold">Tender Method:</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-800">
                {receipt.payment.method}
              </span>
            </div>

            <div className="flex items-center justify-between text-sm pt-1">
              <span className="font-bold text-slate-900">AMOUNT PAID:</span>
              <span className="font-bold text-base text-slate-950">
                LKR {receipt.payment.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>

            {/* Cash details */}
            {receipt.payment.method === 'CASH' && receipt.payment.cashTendered != null && (
              <div className="text-[11px] text-slate-600 space-y-1 pt-1 bg-slate-50 p-2 rounded">
                <div className="flex justify-between">
                  <span>Cash Tendered:</span>
                  <span>LKR {receipt.payment.cashTendered.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>Change Returned:</span>
                  <span>LKR {(receipt.payment.changeReturned || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            )}

            {/* Card details */}
            {receipt.payment.method === 'CARD' && (
              <div className="text-[11px] text-slate-600 space-y-1 pt-1 bg-slate-50 p-2 rounded">
                {receipt.payment.cardTerminalCode && (
                  <div className="flex justify-between">
                    <span>Terminal:</span>
                    <span>{receipt.payment.cardTerminalCode}</span>
                  </div>
                )}
                {receipt.payment.terminalTxnRef && (
                  <div className="flex justify-between">
                    <span>Terminal Slip Ref:</span>
                    <span className="font-bold">{receipt.payment.terminalTxnRef}</span>
                  </div>
                )}
                {receipt.payment.cardAuthCode && (
                  <div className="flex justify-between">
                    <span>Auth Code:</span>
                    <span>{receipt.payment.cardAuthCode}</span>
                  </div>
                )}
                {receipt.payment.cardLast4 && (
                  <div className="flex justify-between">
                    <span>Card:</span>
                    <span>•••• •••• •••• {receipt.payment.cardLast4}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Invoice Summary Status */}
          <div className="py-3 border-b border-dashed border-slate-300 text-[11px] space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Invoice Total:</span>
              <span>LKR {receipt.invoice.totalAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Total Settled:</span>
              <span className="font-semibold text-emerald-700">
                LKR {receipt.invoice.paidAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between font-bold pt-1 border-t border-slate-100">
              <span>Remaining Balance:</span>
              <span className={receipt.invoice.outstandingAmount > 0 ? 'text-amber-700' : 'text-slate-900'}>
                LKR {receipt.invoice.outstandingAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="flex justify-between items-center pt-1">
              <span className="text-slate-500">Invoice Status:</span>
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  receipt.invoice.paymentStatus === 'PAID'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {receipt.invoice.paymentStatus}
              </span>
            </div>
          </div>

          {/* Cashier Footer */}
          <div className="pt-4 text-center space-y-1">
            <div className="flex items-center justify-center gap-1 text-[11px] text-emerald-700 font-semibold font-sans">
              <CheckCircle2 size={13} />
              <span>Payment Verified & Confirmed</span>
            </div>
            <p className="text-[10px] text-slate-500 font-sans">Cashier: {receipt.cashier.fullName}</p>
            <p className="text-[9px] text-slate-400 font-sans pt-2">Thank you for visiting Hair Avenue!</p>
          </div>
        </div>
      </div>
    </div>
    </AppModalPortal>
  );
};
