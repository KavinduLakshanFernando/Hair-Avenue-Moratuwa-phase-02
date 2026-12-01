import { PaymentMethod, PaymentStatus, Prisma, VoucherSalePaymentStatus } from '@prisma/client';
import {
  buildPaymentSettlementWhere,
  buildVoucherSettlementWhere,
  mapSettlementStatusFilter,
  mapVoucherSettlementStatusFilter,
  sumPaymentsByMethodAndStatus,
} from './payment-settlement-query.util';
import { PaymentSettlementStatusFilter } from '../dto/payment-settlement-filter.dto';

describe('payment-settlement-query.util', () => {
  it('maps UI settlement statuses to ledger statuses', () => {
    expect(mapSettlementStatusFilter(PaymentSettlementStatusFilter.COMPLETED)).toEqual([
      PaymentStatus.CONFIRMED,
    ]);
    expect(mapSettlementStatusFilter(PaymentSettlementStatusFilter.REFUNDED)).toBe('NONE');

    expect(mapVoucherSettlementStatusFilter(PaymentSettlementStatusFilter.COMPLETED)).toEqual([
      VoucherSalePaymentStatus.CONFIRMED,
    ]);
    expect(mapVoucherSettlementStatusFilter(PaymentSettlementStatusFilter.PENDING)).toEqual([
      VoucherSalePaymentStatus.PENDING,
    ]);
    expect(mapVoucherSettlementStatusFilter(PaymentSettlementStatusFilter.REFUNDED)).toBe('NONE');
  });

  it('builds section and method filters without double-counting helpers', () => {
    const where = buildPaymentSettlementWhere({
      sectionId: 'sec-gents',
      method: PaymentMethod.CASH,
      status: PaymentSettlementStatusFilter.COMPLETED,
    } as any);
    expect(where.sectionId).toBe('sec-gents');
    expect(where.method).toBe(PaymentMethod.CASH);
    expect(where.status).toEqual({ in: [PaymentStatus.CONFIRMED] });
  });

  it('builds voucher settlement where filters with card terminal and bank account routing', () => {
    const whereTerminal = buildVoucherSettlementWhere({
      cardTerminalId: 'term-gents-01',
      method: PaymentMethod.CARD,
      status: PaymentSettlementStatusFilter.COMPLETED,
    } as any);
    expect(whereTerminal.cardTerminalId).toBe('term-gents-01');
    expect(whereTerminal.method).toBe(PaymentMethod.CARD);
    expect(whereTerminal.status).toEqual({ in: [VoucherSalePaymentStatus.CONFIRMED] });

    const whereBank = buildVoucherSettlementWhere({
      bankAccountId: 'bank-acc-01',
      method: PaymentMethod.BANK_TRANSFER,
    } as any);
    expect(whereBank.bankAccountId).toBe('bank-acc-01');
    expect(whereBank.method).toBe(PaymentMethod.BANK_TRANSFER);

    const whereSection = buildVoucherSettlementWhere({
      sectionId: 'sec-gents',
    } as any);
    expect(whereSection.OR).toBeDefined();
    expect(whereSection.OR?.length).toBe(3);
  });

  it('aggregates confirmed collections separately from pending verification across invoices and vouchers', () => {
    const rows = [
      {
        method: PaymentMethod.CASH,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('1000.00'),
      },
      {
        method: PaymentMethod.CARD,
        status: PaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('500.00'),
      },
      {
        method: PaymentMethod.CARD,
        status: VoucherSalePaymentStatus.CONFIRMED,
        amount: new Prisma.Decimal('2500.00'), // Voucher card payment on selected card machine
      },
      {
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal('500.00'),
      },
      {
        method: PaymentMethod.BANK_TRANSFER,
        status: VoucherSalePaymentStatus.PENDING,
        amount: new Prisma.Decimal('1500.00'),
      },
    ];

    const sums = sumPaymentsByMethodAndStatus(rows);
    expect(sums.totalConfirmed.toFixed(2)).toBe('4000.00'); // 1000 + 500 + 2500
    expect(sums.cash.toFixed(2)).toBe('1000.00');
    expect(sums.card.toFixed(2)).toBe('3000.00'); // 500 + 2500
    expect(sums.bank.toFixed(2)).toBe('0.00');
    expect(sums.pendingVerification.toFixed(2)).toBe('2000.00'); // 500 + 1500
  });
});