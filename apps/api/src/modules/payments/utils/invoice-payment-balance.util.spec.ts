import { InvoicePaymentStatus, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import {
  buildPrintablePaymentNotice,
  calculateInvoicePaymentBalances,
} from './invoice-payment-balance.util';

describe('invoice-payment-balance.util', () => {
  const total = new Prisma.Decimal('2000.00');

  it('derives PAID when confirmed payments equal discounted total', () => {
    const snapshot = calculateInvoicePaymentBalances(total, [
      {
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('1000'),
      },
      {
        method: PaymentMethod.CARD,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('500'),
      },
      {
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('500'),
      },
    ]);
    expect(snapshot.paidAmount.toFixed(2)).toBe('2000.00');
    expect(snapshot.outstandingAmount.toFixed(2)).toBe('0.00');
    expect(snapshot.paymentStatus).toBe(InvoicePaymentStatus.PAID);
  });

  it('counts only confirmed amounts and leaves bank pending as outstanding', () => {
    const snapshot = calculateInvoicePaymentBalances(total, [
      {
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('1000'),
      },
      {
        method: PaymentMethod.CARD,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('500'),
      },
      {
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal('500'),
      },
    ]);
    expect(snapshot.paidAmount.toFixed(2)).toBe('1500.00');
    expect(snapshot.outstandingAmount.toFixed(2)).toBe('500.00');
    expect(snapshot.paymentStatus).toBe(InvoicePaymentStatus.PARTIALLY_PAID);
    expect(snapshot.pendingByMethod.BANK_TRANSFER?.toFixed(2)).toBe('500.00');
  });

  it('ignores failed and cancelled payments', () => {
    const snapshot = calculateInvoicePaymentBalances(total, [
      {
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('1000'),
      },
      {
        method: PaymentMethod.CARD,
        status: PaymentStatus.FAILED,
        amount: new Prisma.Decimal('500'),
      },
      {
        method: PaymentMethod.CARD,
        status: PaymentStatus.CANCELLED,
        amount: new Prisma.Decimal('500'),
      },
    ]);
    expect(snapshot.paidAmount.toFixed(2)).toBe('1000.00');
    expect(snapshot.outstandingAmount.toFixed(2)).toBe('1000.00');
  });

  it('builds notice for pending bank transfer', () => {
    const notice = buildPrintablePaymentNotice(InvoicePaymentStatus.PARTIALLY_PAID, 500);
    expect(notice).toContain('pending bank transfer');
    expect(notice).toContain('500.00');
  });

  it('cash + card mixed on discounted total → PAID when both confirmed', () => {
    const total = new Prisma.Decimal('2000.00');
    const snapshot = calculateInvoicePaymentBalances(total, [
      { method: PaymentMethod.CASH, status: PaymentStatus.CONFIRMED, amount: new Prisma.Decimal('1000') },
      { method: PaymentMethod.CARD, status: PaymentStatus.CONFIRMED, amount: new Prisma.Decimal('1000') },
    ]);
    expect(snapshot.paymentStatus).toBe(InvoicePaymentStatus.PAID);
  });

  it('rejected bank transfer does not increase paid amount', () => {
    const total = new Prisma.Decimal('2000.00');
    const snapshot = calculateInvoicePaymentBalances(total, [
      { method: PaymentMethod.CASH, status: PaymentStatus.CONFIRMED, amount: new Prisma.Decimal('2000') },
      { method: PaymentMethod.BANK_TRANSFER, status: PaymentStatus.REJECTED, amount: new Prisma.Decimal('500') },
    ]);
    expect(snapshot.paidAmount.toFixed(2)).toBe('2000.00');
    expect(snapshot.paymentStatus).toBe(InvoicePaymentStatus.PAID);
  });
});