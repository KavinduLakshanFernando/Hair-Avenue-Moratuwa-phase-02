/** Salon UI: POS completes payment; we only distinguish PAID vs not-yet-settled. */

export function isInvoicePaid(paymentStatus: string | undefined | null): boolean {
  return paymentStatus === 'PAID';
}

export function isInvoiceOutstanding(paymentStatus: string | undefined | null): boolean {
  return paymentStatus === 'UNPAID' || paymentStatus === 'PARTIALLY_PAID';
}

export type SalonInvoicePaymentUiLabel = 'PAID' | 'OUTSTANDING';

export function salonInvoicePaymentUiLabel(
  paymentStatus: string | undefined | null,
): SalonInvoicePaymentUiLabel {
  return isInvoicePaid(paymentStatus) ? 'PAID' : 'OUTSTANDING';
}