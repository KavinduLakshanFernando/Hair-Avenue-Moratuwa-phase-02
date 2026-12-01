import type { PaymentResponseDto } from '@/generated/api/model';
import type { InvoiceSettlementContextResponseDto } from '@/generated/api/model';

/** Unwrap Orval/axios payment mutation responses (plain DTO or legacy `{ data }` envelope). */
export function unwrapPaymentResponse(res: unknown): PaymentResponseDto | null {
  if (!res || typeof res !== 'object') return null;
  const o = res as Record<string, unknown>;
  if (typeof o.id === 'string' && typeof o.paymentNumber === 'string') {
    return res as PaymentResponseDto;
  }
  if (o.data && typeof o.data === 'object') {
    return unwrapPaymentResponse(o.data);
  }
  return null;
}

export function invoiceStatusFromPayment(payment: PaymentResponseDto | null | undefined): string | undefined {
  return payment?.receipt?.invoice?.paymentStatus;
}

export function pickSectionCardTerminalId(
  ctx: InvoiceSettlementContextResponseDto,
  preferredTerminalId?: string,
): string {
  const eligible = ctx.eligibleCardTerminals ?? [];
  if (preferredTerminalId && eligible.some((t) => t.id === preferredTerminalId)) {
    return preferredTerminalId;
  }
  const def = eligible.find((t) => t.isDefault);
  if (def?.id) return def.id;
  return eligible[0]?.id ?? '';
}

export function pickSectionBankAccountId(
  ctx: InvoiceSettlementContextResponseDto,
  preferredAccountId?: string,
): string {
  const eligible = ctx.eligibleBankAccounts ?? [];
  if (preferredAccountId && eligible.some((a) => a.id === preferredAccountId)) {
    return preferredAccountId;
  }
  const def = eligible.find((a) => a.isDefault);
  if (def?.id) return def.id;
  return eligible[0]?.id ?? '';
}

export function formatBankPaymentStatusLabel(status: string): string {
  if (status === 'PENDING') return 'Pending Manager Approval';
  if (status === 'CONFIRMED') return 'Confirmed';
  if (status === 'REJECTED') return 'Rejected';
  return status;
}