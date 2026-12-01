/** Display helpers for voucher admin / cashier UI (Asia/Colombo). */

export function formatVoucherDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Asia/Colombo',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatVoucherDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-GB', {
    timeZone: 'Asia/Colombo',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function voucherTypeLabel(type: string, benefitType?: string): string {
  if (type === 'PAID') return 'Paid voucher';
  if (benefitType === 'PERCENTAGE') return 'Complimentary (% discount)';
  if (benefitType === 'SERVICE') return 'Complimentary (service)';
  return 'Complimentary voucher';
}

export function activationModeLabel(mode: string | undefined): string {
  if (mode === 'SCHEDULED') return 'Scheduled start';
  return 'Active immediately';
}