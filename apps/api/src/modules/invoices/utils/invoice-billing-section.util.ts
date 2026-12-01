import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { GENTS_LADIES_CODES } from '@/modules/payments/utils/gents-ladies-mixed-policy.util';

export async function validateBillingSectionForLines(
  billingSectionId: string | null | undefined,
  resolvedLines: { sectionId: string; sectionCode: string }[],
  prisma: Pick<Prisma.TransactionClient, 'section'>,
): Promise<string | null> {
  if (!billingSectionId) {
    const codes = new Set(resolvedLines.map((l) => l.sectionCode));
    if (codes.size > 1) {
      const onlyGl = [...codes].every((c) => GENTS_LADIES_CODES.has(c));
      if (onlyGl) {
        throw new BadRequestException(
          'billingSectionId is required when creating a combined Gents/Ladies invoice (main POS context).',
        );
      }
    }
    return null;
  }

  const billing = await prisma.section.findUnique({
    where: { id: billingSectionId },
    select: { id: true, code: true },
  });
  if (!billing) {
    throw new BadRequestException(`Billing section ${billingSectionId} not found`);
  }

  const lineCodes = new Set(resolvedLines.map((l) => l.sectionCode));

  if (billing.code === 'RETAIL') {
    if (lineCodes.size !== 1 || !lineCodes.has('RETAIL')) {
      throw new BadRequestException('Retail POS invoices may only contain Retail lines.');
    }
    return billing.id;
  }

  if (billing.code === 'WEDDINGS') {
    if ([...lineCodes].some((c) => c !== 'WEDDINGS')) {
      throw new BadRequestException('Weddings POS invoices may only contain Weddings lines.');
    }
    return billing.id;
  }

  if (GENTS_LADIES_CODES.has(billing.code)) {
    if ([...lineCodes].some((c) => !GENTS_LADIES_CODES.has(c))) {
      throw new BadRequestException('Gents/Ladies POS invoices may only contain Gents and Ladies service lines.');
    }
    return billing.id;
  }

  if (lineCodes.size > 1) {
    throw new BadRequestException('Only Gents and Ladies may share one combined invoice.');
  }

  return billing.id;
}