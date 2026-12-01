import * as React from 'react';
import JsBarcode from 'jsbarcode';
import type { InvoiceProductLineResponseDto, PrintableInvoiceResponseDto } from '@/generated/api/model';
import { salonInvoicePaymentUiLabel } from '../utils/invoicePaymentStatusDisplay';
import { cn } from '@/lib/utils';
import { SALON_BRANDING } from '@/lib/salonBranding';

function formatMoneyPlain(value: string | number): string {
  return Number(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSlipDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function paymentMethodLabel(method: string): string {
  switch (method) {
    case 'CASH':
      return 'Cash';
    case 'CARD':
      return 'Debit Card';
    case 'BANK_TRANSFER':
      return 'Bank Transfer';
    default:
      return method;
  }
}

type VoucherBreakdownLine = {
  voucherCode: string;
  voucherType: string;
  appliedValue: string;
  label?: string;
};

type ThermalInvoiceSlipProps = {
  invoice: PrintableInvoiceResponseDto & { voucherBreakdown?: VoucherBreakdownLine[] };
  className?: string;
};

export const ThermalInvoiceSlip: React.FC<ThermalInvoiceSlipProps> = ({ invoice, className }) => {
  const barcodeRef = React.useRef<SVGSVGElement | null>(null);

  const serviceLines = invoice.lines ?? [];
  const productLines = invoice.productLines ?? [];
  const itemCount = serviceLines.length + productLines.length;
  const qtyTotal =
    serviceLines.reduce((sum, line) => sum + Number(line.quantity || 0), 0) +
    productLines.reduce((sum, line) => sum + Number(line.quantity || 0), 0);
  const paymentUi = salonInvoicePaymentUiLabel(invoice.paymentStatus);

  const confirmedPayments =
    invoice.paymentBreakdown?.filter((p) => p.status === 'CONFIRMED') ?? [];
  const voucherLines = invoice.voucherBreakdown ?? [];

  const barcodeNumber = invoice.invoiceNumber || 'INV-00000';
  const barcodeText = `* ${barcodeNumber.split('').join(' ')} *`;

  React.useEffect(() => {
    if (!barcodeRef.current || !barcodeNumber) return;
    try {
      JsBarcode(barcodeRef.current, barcodeNumber, {
        format: 'CODE128',
        displayValue: false,
        margin: 0,
        height: 38,
        width: 1.5,
      });
    } catch (err) {
      console.error('Failed to generate invoice barcode', err);
    }
  }, [barcodeNumber]);

  return (
    <div
      className={cn(
        'thermal-invoice-slip mx-auto w-full max-w-[72mm] font-mono text-[11px] leading-snug text-black bg-white select-none',
        className,
      )}
    >
      {/* 1. Header with Logo & Salon Details */}
      <div className="flex items-start gap-2.5 pb-2">
        <img
          src="/hair-avanue-logo.png"
          alt="Hair Avenue"
          className="h-11 w-11 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black uppercase tracking-wider text-black">
            {invoice.salon?.salonName || SALON_BRANDING.name}
          </p>
          <p className="whitespace-pre-wrap text-[10px] leading-tight font-medium text-black">
            {invoice.salon?.address || SALON_BRANDING.addressMultiline}
          </p>
          <p className="text-[10px] font-semibold text-black">
            {invoice.salon?.phone || SALON_BRANDING.phone}
          </p>
        </div>
      </div>

      <hr className="my-1.5 border-t border-black" />

      {/* 2. Metadata Section */}
      <div className="space-y-0.5 text-[10px] font-medium leading-tight text-black">
        <div className="flex justify-between gap-1">
          <span>Invoice No:</span>
          <span className="font-bold">{invoice.invoiceNumber}</span>
        </div>
        <div className="flex justify-between gap-1">
          <span>Invoice Date :</span>
          <span className="text-right font-medium">{formatSlipDateTime(invoice.invoiceDate)}</span>
        </div>
        <div className="flex justify-between gap-1">
          <span>Operator Name :</span>
          <span className="text-right font-semibold">{invoice.cashierName}</span>
        </div>
        {invoice.customerName ? (
          <div className="flex justify-between gap-1">
            <span>Client :</span>
            <span className="text-right font-semibold">{invoice.customerName}</span>
          </div>
        ) : null}
        {invoice.customerMobile ? (
          <div className="flex justify-between gap-1">
            <span>Mobile :</span>
            <span className="text-right">{invoice.customerMobile}</span>
          </div>
        ) : null}
        <div className="flex justify-between gap-1">
          <span>Payment :</span>
          <span className="font-bold">{paymentUi}</span>
        </div>
      </div>

      <hr className="my-1.5 border-t border-black" />

      {/* 3. Items Table Header */}
      <div className="grid grid-cols-[minmax(0,1fr)_3.2rem_1.6rem_3.6rem] gap-x-0.5 items-center text-[10px] font-bold pb-1 border-b border-black text-black">
        <span className="text-left">Item :</span>
        <span className="text-right">Rate</span>
        <span className="text-center">Qty</span>
        <span className="text-right">Total</span>
      </div>

      {/* 3b. Line Items */}
      <div className="divide-y divide-stone-300">
        {serviceLines.map((line) => {
          const rate = formatMoneyPlain(line.unitPrice);
          const qty = Number(line.quantity || 1);
          const total = formatMoneyPlain(line.lineTotal);
          return (
            <div key={line.id} className="py-1">
              <div className="text-[10px] font-bold text-black leading-tight">{line.serviceName}</div>
              <div className="grid grid-cols-[minmax(0,1fr)_3.2rem_1.6rem_3.6rem] gap-x-0.5 text-[9px] mt-0.5 font-mono text-black">
                <span className="text-left text-[8.5px] text-stone-600 truncate">
                  {line.performerName ? `By: ${line.performerName}` : ''}
                </span>
                <span className="text-right whitespace-nowrap">{rate}</span>
                <span className="text-center">{qty}</span>
                <span className="text-right font-bold whitespace-nowrap">{total}</span>
              </div>
            </div>
          );
        })}
        {productLines.map((line: InvoiceProductLineResponseDto) => {
          const rate = formatMoneyPlain(line.unitPrice);
          const qty = Number(line.quantity || 1);
          const total = formatMoneyPlain(line.lineTotal);
          return (
            <div key={line.id} className="py-1">
              <div className="text-[10px] font-bold text-black leading-tight">{line.productName}</div>
              <div className="grid grid-cols-[minmax(0,1fr)_3.2rem_1.6rem_3.6rem] gap-x-0.5 text-[9px] mt-0.5 font-mono text-black">
                <span className="text-left text-[8.5px] text-stone-600 truncate">
                  {line.unitBarcode
                    ? `Retail · ${line.unitBarcode}`
                    : line.productSku
                      ? `SKU ${line.productSku}`
                      : 'Retail product'}
                </span>
                <span className="text-right whitespace-nowrap">{rate}</span>
                <span className="text-center">{qty}</span>
                <span className="text-right font-bold whitespace-nowrap">{total}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 4. Items & Qty Summary */}
      <div className="flex justify-between text-[10px] font-bold py-1 border-t border-b border-black mt-1">
        <span>Items : {itemCount.toFixed(2)}</span>
        <span>Qty. : {qtyTotal}</span>
      </div>

      {/* 5. Vouchers (if redeemed) */}
      {voucherLines.length > 0 ? (
        <div className="py-1.5 border-b border-black text-[10px]">
          <p className="font-bold">Vouchers :</p>
          <div className="space-y-0.5 mt-0.5">
            {voucherLines.map((v) => (
              <div key={v.voucherCode} className="flex justify-between">
                <span>
                  #{v.voucherCode}{' '}
                  <span className="text-[9px]">({v.voucherType === 'FREE' ? 'Free' : 'Paid'})</span>
                </span>
                <span className="font-mono">-{formatMoneyPlain(v.appliedValue)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* 6. Payment Info */}
      <div className="py-1.5 border-b border-black text-[10px]">
        <div className="font-bold">Payment Info :</div>
        <div className="mt-0.5 space-y-0.5">
          {confirmedPayments.length > 0 ? (
            confirmedPayments.map((p, idx) => (
              <div key={`${p.method}-${idx}`} className="flex justify-between">
                <span className="font-medium">{paymentMethodLabel(p.method)}</span>
                <span className="font-mono">{formatMoneyPlain(p.amount)}</span>
              </div>
            ))
          ) : (
            <div className="flex justify-between text-stone-700">
              <span>—</span>
              <span className="font-mono">{formatMoneyPlain(invoice.totalAmount)}</span>
            </div>
          )}
        </div>
      </div>

      {/* 7. Sub Total & Total Bordered Box */}
      <div className="my-2 border border-black p-2 space-y-1">
        <div className="flex justify-between text-[10px] font-medium">
          <span>Sub Total :</span>
          <span className="font-mono">{formatMoneyPlain(invoice.subtotal)}</span>
        </div>
        {Number(invoice.discountAmount) > 0 ? (
          <div className="flex justify-between text-[10px] font-medium text-stone-800">
            <span>{voucherLines.length ? 'Discount (incl. vouchers) :' : 'Discount :'}</span>
            <span className="font-mono">-{formatMoneyPlain(invoice.discountAmount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between items-center text-xs font-black pt-1 border-t border-black">
          <span className="uppercase">Total :</span>
          <span className="font-mono text-sm">{formatMoneyPlain(invoice.totalAmount)}</span>
        </div>
      </div>

      {invoice.notes ? (
        <p className="mt-1 text-[9px] text-stone-700 italic">Note: {invoice.notes}</p>
      ) : null}

      {/* 8. Barcode Section */}
      <div className="mt-3 flex flex-col items-center justify-center">
        <svg ref={barcodeRef} className="max-w-[65mm] h-[36px]" />
        <p className="mt-1 font-mono text-[10.5px] tracking-[0.25em] font-bold text-center text-black">
          {barcodeText}
        </p>
      </div>

      {/* 9. Footer */}
      <div className="mt-3 text-center space-y-0.5">
        <p className="font-bold text-xs tracking-tight">Thanks... Visit Again!</p>
        <p className="text-[9px] text-stone-600 font-medium">Software by Dartcodes PVT LTD</p>
      </div>
    </div>
  );
};