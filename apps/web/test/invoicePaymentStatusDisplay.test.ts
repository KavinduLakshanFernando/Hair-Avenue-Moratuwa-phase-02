import { describe, it, expect } from 'vitest';
import {
  isInvoicePaid,
  isInvoiceOutstanding,
  salonInvoicePaymentUiLabel,
} from '@/features/pos/utils/invoicePaymentStatusDisplay';

describe('invoicePaymentStatusDisplay', () => {
  it('treats UNPAID and PARTIALLY_PAID as outstanding in UI', () => {
    expect(isInvoiceOutstanding('UNPAID')).toBe(true);
    expect(isInvoiceOutstanding('PARTIALLY_PAID')).toBe(true);
    expect(salonInvoicePaymentUiLabel('UNPAID')).toBe('OUTSTANDING');
    expect(salonInvoicePaymentUiLabel('PARTIALLY_PAID')).toBe('OUTSTANDING');
  });

  it('treats PAID as paid in UI', () => {
    expect(isInvoicePaid('PAID')).toBe(true);
    expect(salonInvoicePaymentUiLabel('PAID')).toBe('PAID');
  });
});