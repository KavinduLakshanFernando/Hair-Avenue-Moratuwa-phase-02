import { describe, it, expect } from 'vitest';
import {
  summarizeInvoiceSections,
  resolveInvoicePaymentSection,
} from '@/features/pos/utils/invoiceSectionDisplay';
import type { InvoiceLineResponseDto } from '@/generated/api/model';

const lines = [
  {
    sectionId: 'sec-g',
    sectionCode: 'GENTS',
    sectionName: 'Gents',
    lineTotal: '3000.00',
  },
  {
    sectionId: 'sec-l',
    sectionCode: 'LADIES',
    sectionName: 'Ladies',
    lineTotal: '2000.00',
  },
] as InvoiceLineResponseDto[];

describe('invoiceSectionDisplay', () => {
  it('builds section badges and filtered totals', () => {
    const all = summarizeInvoiceSections(lines);
    expect(all.badges).toHaveLength(2);
    expect(all.filteredLineTotal).toBe(5000);

    const gentsOnly = summarizeInvoiceSections(lines, 'sec-g');
    expect(gentsOnly.filteredLineCount).toBe(1);
    expect(gentsOnly.filteredLineTotal).toBe(3000);
  });

  it('uses billingSectionCode for mixed bills (payment branch)', () => {
    const section = resolveInvoicePaymentSection({
      billingSectionCode: 'GENTS',
      billingSectionName: 'Gents Saloon',
      lines,
    });
    expect(section).toEqual({ code: 'GENTS', name: 'Gents Saloon' });
  });

  it('falls back to single line section when billing section missing', () => {
    const section = resolveInvoicePaymentSection({
      lines: [lines[0]],
    });
    expect(section?.code).toBe('GENTS');
  });
});