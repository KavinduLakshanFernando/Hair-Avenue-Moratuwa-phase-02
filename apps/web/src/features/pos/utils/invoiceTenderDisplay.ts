import type { InvoiceResponseDto } from '@/generated/api/model';

export type InvoiceWithTenderSummary = InvoiceResponseDto & {
  settlementTenderLabel?: string | null;
  paymentTenderLines?: Array<{ method: string; amount: string }>;
};

export const INVOICE_SETTLEMENT_TENDER_FILTER_OPTIONS = [
  { value: 'ALL', label: 'All payment types' },
  { value: 'Cash', label: 'Cash' },
  { value: 'Card', label: 'Card' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Mix', label: 'Mix' },
  { value: 'Voucher', label: 'Voucher' },
] as const;

export type InvoiceSettlementTenderFilterValue =
  (typeof INVOICE_SETTLEMENT_TENDER_FILTER_OPTIONS)[number]['value'];

export function invoiceSettlementTenderLabel(invoice: InvoiceWithTenderSummary): string {
  const label = invoice.settlementTenderLabel?.trim();
  if (label) return label;
  if (invoice.paymentStatus === 'PAID') return '—';
  return '—';
}