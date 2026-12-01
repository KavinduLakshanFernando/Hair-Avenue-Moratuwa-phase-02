import { Prisma } from '@prisma/client';
import type { CustomerTypeMixDto, PaymentMethodMixDto } from '../dto/employee-performance.dto';

export type MoneyBuckets = { cash: Prisma.Decimal; card: Prisma.Decimal; bank: Prisma.Decimal };

export function toPaymentMethodMix(buckets: MoneyBuckets): PaymentMethodMixDto {
  const total = buckets.cash.add(buckets.card).add(buckets.bank);
  if (total.lte(0)) {
    return { cashPercent: 0, cardPercent: 0, bankTransferPercent: 0 };
  }
  const pct = (part: Prisma.Decimal) => Math.round(part.div(total).mul(100).toNumber());
  return {
    cashPercent: pct(buckets.cash),
    cardPercent: pct(buckets.card),
    bankTransferPercent: pct(buckets.bank),
  };
}

export function toCustomerTypeMix(
  appointmentSales: Prisma.Decimal,
  walkInSales: Prisma.Decimal,
): CustomerTypeMixDto {
  const total = appointmentSales.add(walkInSales);
  if (total.lte(0)) {
    return { appointmentPercent: 0, walkInPercent: 0 };
  }
  const appointmentPercent = Math.round(appointmentSales.div(total).mul(100).toNumber());
  return {
    appointmentPercent,
    walkInPercent: 100 - appointmentPercent,
  };
}