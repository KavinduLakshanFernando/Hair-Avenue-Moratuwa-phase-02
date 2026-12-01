import { Prisma } from '@prisma/client';
import { analyzeInvoiceSectionMix } from './gents-ladies-mixed-policy.util';

type InvoiceForClearing = {
  id: string;
  subtotal: Prisma.Decimal;
  discountAmount: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  lines: {
    sectionId: string;
    lineTotal: Prisma.Decimal;
    section?: { id: string; code: string; name: string } | null;
  }[];
};

export function computeSectionNetTotals(invoice: InvoiceForClearing): Map<string, Prisma.Decimal> {
  const totals = new Map<string, Prisma.Decimal>();
  for (const line of invoice.lines) {
    const cur = totals.get(line.sectionId) ?? new Prisma.Decimal(0);
    totals.set(line.sectionId, cur.add(line.lineTotal));
  }

  const subtotal = invoice.subtotal;
  const discount = invoice.discountAmount;
  if (subtotal.lte(0) || discount.lte(0)) {
    return totals;
  }

  const net = new Map<string, Prisma.Decimal>();
  for (const [sectionId, amount] of totals) {
    const share = amount.div(subtotal);
    const sectionDiscount = discount.mul(share);
    net.set(sectionId, amount.sub(sectionDiscount));
  }
  return net;
}

export async function recordInterSectionClearingsForPayment(
  tx: Prisma.TransactionClient,
  invoice: InvoiceForClearing,
  payment: { id: string; sectionId: string; amount: Prisma.Decimal; status: string },
): Promise<void> {
  if (!payment || payment.status !== 'CONFIRMED') {
    return;
  }

  const mix = analyzeInvoiceSectionMix(invoice.lines);
  if (!mix.isMixedSection || mix.isUnsupportedMixed) {
    return;
  }

  const receivingSectionId = payment.sectionId;
  const sectionNets = computeSectionNetTotals(invoice);
  const invoiceTotal = invoice.totalAmount;
  if (invoiceTotal.lte(0)) {
    return;
  }

  for (const [beneficiarySectionId, sectionNet] of sectionNets) {
    if (beneficiarySectionId === receivingSectionId) {
      continue;
    }
    const allocated = sectionNet.mul(payment.amount).div(invoiceTotal);
    if (allocated.lte(0)) {
      continue;
    }
    await tx.interSectionPaymentClearing.create({
      data: {
        invoiceId: invoice.id,
        paymentId: payment.id,
        receivingSectionId,
        beneficiarySectionId,
        amount: allocated,
        status: 'OPEN',
      },
    });
  }
}