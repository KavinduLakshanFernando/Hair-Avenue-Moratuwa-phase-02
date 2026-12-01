import { InvoicePaymentStatus, PaymentStatus, Prisma } from '@prisma/client';

export interface PaymentBalanceSnapshot {
  paidAmount: Prisma.Decimal;
  outstandingAmount: Prisma.Decimal;
  paymentStatus: InvoicePaymentStatus;
  confirmedByMethod: Record<string, Prisma.Decimal>;
  pendingByMethod: Record<string, Prisma.Decimal>;
}

const TERMINAL_EXCLUDED: PaymentStatus[] = [
  PaymentStatus.FAILED,
  PaymentStatus.CANCELLED,
  PaymentStatus.REJECTED,
];

/**
 * Authoritative invoice balances from payment rows (CONFIRMED only count toward paid).
 */
export function calculateInvoicePaymentBalances(
  totalAmount: Prisma.Decimal,
  payments: Array<{ method: string; status: PaymentStatus; amount: Prisma.Decimal }>,
): PaymentBalanceSnapshot {
  const active = payments.filter((p) => !TERMINAL_EXCLUDED.includes(p.status));
  const confirmed = active.filter((p) => p.status === PaymentStatus.CONFIRMED);
  const paidAmount = confirmed.reduce((sum, p) => sum.add(p.amount), new Prisma.Decimal(0));

  const total = totalAmount != null ? new Prisma.Decimal(totalAmount) : new Prisma.Decimal(0);
  let outstandingAmount = total.sub(paidAmount);
  if (outstandingAmount.isNegative()) {
    outstandingAmount = new Prisma.Decimal(0);
  }

  const paymentStatus = paidAmount.isZero()
    ? InvoicePaymentStatus.UNPAID
    : outstandingAmount.isZero()
      ? InvoicePaymentStatus.PAID
      : InvoicePaymentStatus.PARTIALLY_PAID;

  const confirmedByMethod: Record<string, Prisma.Decimal> = {};
  const pendingByMethod: Record<string, Prisma.Decimal> = {};

  for (const p of active) {
    if (p.status === PaymentStatus.CONFIRMED) {
      confirmedByMethod[p.method] = (confirmedByMethod[p.method] || new Prisma.Decimal(0)).add(p.amount);
    } else if (p.status === PaymentStatus.PENDING) {
      pendingByMethod[p.method] = (pendingByMethod[p.method] || new Prisma.Decimal(0)).add(p.amount);
    }
  }

  return { paidAmount, outstandingAmount, paymentStatus, confirmedByMethod, pendingByMethod };
}

export function buildPrintablePaymentNotice(
  paymentStatus: InvoicePaymentStatus,
  pendingBankTotal: number,
): string {
  if (paymentStatus === InvoicePaymentStatus.PAID) {
    return 'Paid in Full — Thank you for visiting Hair Avenue Salon.';
  }
  if (pendingBankTotal > 0) {
    return `Awaiting Settlement — LKR ${pendingBankTotal.toFixed(2)} is recorded as a pending bank transfer awaiting manager verification. Confirmed payments are reflected above; the invoice is fully paid only after bank transfer approval.`;
  }
  return 'Awaiting Settlement — This document is an issued salon service invoice and does not constitute a payment receipt until payment is confirmed.';
}