import { Prisma } from '@prisma/client';
import { toCustomerTypeMix, toPaymentMethodMix } from './employee-performance-mix.util';

describe('employee-performance-mix.util', () => {
  it('normalizes payment mix to 100%', () => {
    const mix = toPaymentMethodMix({
      cash: new Prisma.Decimal('600'),
      card: new Prisma.Decimal('400'),
      bank: new Prisma.Decimal('0'),
    });
    expect(mix.cashPercent + mix.cardPercent + mix.bankTransferPercent).toBe(100);
    expect(mix.cashPercent).toBe(60);
  });

  it('returns zero customer mix when no sales', () => {
    expect(toCustomerTypeMix(new Prisma.Decimal(0), new Prisma.Decimal(0))).toEqual({
      appointmentPercent: 0,
      walkInPercent: 0,
    });
  });
});