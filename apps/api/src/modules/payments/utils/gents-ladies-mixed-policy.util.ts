import { BadRequestException, UnprocessableEntityException } from '@nestjs/common';

export const GENTS_LADIES_CODES = new Set(['GENTS', 'LADIES']);

/** Sections that may appear together on one issued invoice and settle via billing-section routing + clearings. */
export const COMBINED_CHECKOUT_SECTION_CODES = new Set(['GENTS', 'LADIES', 'RETAIL']);

export function isCombinedCheckoutSectionMix(sectionCodes: string[]): boolean {
  if (sectionCodes.length <= 1) {
    return true;
  }
  return sectionCodes.every((code) => COMBINED_CHECKOUT_SECTION_CODES.has(code));
}

export type SectionMixAnalysis = {
  isMixedSection: boolean;
  isGentsLadiesCombined: boolean;
  isUnsupportedMixed: boolean;
  sectionCodes: string[];
  sectionMap: Map<string, { id: string; code: string; name: string }>;
};

export const UNSUPPORTED_MIXED_INVOICE_MESSAGE =
  'This invoice mixes sections that cannot be settled together. Gents, Ladies, and Retail may share one bill; Weddings must be billed separately.';

type LineWithSection = {
  sectionId: string;
  section?: { id: string; code: string; name: string } | null;
};

export function analyzeInvoiceSectionMix(lines: LineWithSection[]): SectionMixAnalysis {
  const sectionMap = new Map<string, { id: string; code: string; name: string }>();
  for (const line of lines) {
    if (line.section) {
      sectionMap.set(line.section.id, line.section);
    }
  }
  const sectionCodes = [...new Set([...sectionMap.values()].map((s) => s.code))];
  const isMixedSection = sectionCodes.length > 1;
  const isGentsLadiesCombined =
    isMixedSection &&
    sectionCodes.length <= 2 &&
    sectionCodes.every((c) => GENTS_LADIES_CODES.has(c));
  const isUnsupportedMixed = isMixedSection && !isCombinedCheckoutSectionMix(sectionCodes);

  return { isMixedSection, isGentsLadiesCombined, isUnsupportedMixed, sectionCodes, sectionMap };
}

export function assertInvoicePayableSectionMix(lines: LineWithSection[]): SectionMixAnalysis {
  const analysis = analyzeInvoiceSectionMix(lines);
  if (analysis.isUnsupportedMixed) {
    throw new UnprocessableEntityException(UNSUPPORTED_MIXED_INVOICE_MESSAGE);
  }
  return analysis;
}

export function resolvePaymentReceivingSectionId(invoice: {
  billingSectionId?: string | null;
  lines: LineWithSection[];
}): string {
  if (invoice.billingSectionId) {
    return invoice.billingSectionId;
  }
  const ids = [...new Set(invoice.lines.map((l) => l.sectionId).filter((id): id is string => Boolean(id)))];
  if (ids.length === 1) {
    return ids[0];
  }
  const gentsLine = invoice.lines.find((l) => l.section?.code === 'GENTS');
  if (gentsLine?.sectionId) {
    return gentsLine.sectionId;
  }
  if (ids.length > 0) {
    return ids[0];
  }
  throw new BadRequestException(
    'Cannot route payment: invoice has no billing section. Open POS from Gents/Ladies/Retail workspace or save billingSectionId on the invoice.',
  );
}

type SectionReader = {
  section: {
    findUnique: (args: {
      where: { id: string };
      select: { id: true; code: true; name: true };
    }) => Promise<{ id: string; code: string; name: string } | null>;
  };
};

export async function resolveSettlementRoutingSection(
  invoice: {
    billingSectionId?: string | null;
    lines: LineWithSection[];
  },
  prisma: SectionReader,
): Promise<{ id: string; code: string; name: string } | null> {
  const mix = analyzeInvoiceSectionMix(invoice.lines);
  if (!mix.isMixedSection && mix.sectionMap.size === 1) {
    return Array.from(mix.sectionMap.values())[0] ?? null;
  }
  let receivingId: string;
  try {
    receivingId = resolvePaymentReceivingSectionId(invoice);
  } catch {
    return null;
  }
  if (!receivingId) {
    return null;
  }
  const section = await prisma.section.findUnique({
    where: { id: receivingId },
    select: { id: true, code: true, name: true },
  });
  return section;
}