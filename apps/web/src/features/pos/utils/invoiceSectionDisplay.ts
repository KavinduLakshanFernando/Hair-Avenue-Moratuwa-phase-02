import type { InvoiceLineResponseDto } from '@/generated/api/model';

export type InvoiceSectionBadge = {
  code: string;
  name: string;
  lineCount: number;
  lineTotal: number;
};

export function summarizeInvoiceSections(
  lines: InvoiceLineResponseDto[] | undefined,
  filterSectionId?: string,
): {
  badges: InvoiceSectionBadge[];
  filteredLineCount: number;
  filteredLineTotal: number;
} {
  const list = lines ?? [];
  const byCode = new Map<string, InvoiceSectionBadge>();

  for (const line of list) {
    const code = line.sectionCode || '—';
    const existing = byCode.get(code) ?? {
      code,
      name: line.sectionName || code,
      lineCount: 0,
      lineTotal: 0,
    };
    const total = Number(line.lineTotal) || 0;
    existing.lineCount += 1;
    existing.lineTotal += total;
    byCode.set(code, existing);
  }

  const badges = Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));

  const filteredLines = filterSectionId
    ? list.filter((l) => l.sectionId === filterSectionId)
    : list;
  const filteredLineTotal = filteredLines.reduce((acc, l) => acc + (Number(l.lineTotal) || 0), 0);

  return {
    badges,
    filteredLineCount: filteredLines.length,
    filteredLineTotal,
  };
}

export function formatLkr(amount: number): string {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** Cash/card settlement branch for mixed Gents+Ladies bills (POS billing section). */
export function resolveInvoicePaymentSection(
  invoice: {
    billingSectionCode?: string | null;
    billingSectionName?: string | null;
    lines?: InvoiceLineResponseDto[];
    productLines?: Array<{ productName?: string }>;
  },
): { code: string; name: string } | null {
  const code = invoice.billingSectionCode?.trim();
  if (code) {
    return { code, name: invoice.billingSectionName?.trim() || code };
  }
  const serviceSummary = summarizeInvoiceSections(invoice.lines);
  if (serviceSummary.badges.length === 1) {
    return { code: serviceSummary.badges[0].code, name: serviceSummary.badges[0].name };
  }
  if ((invoice.productLines?.length ?? 0) > 0 && serviceSummary.badges.length === 0) {
    return { code: 'RETAIL', name: 'Retail' };
  }
  return null;
}