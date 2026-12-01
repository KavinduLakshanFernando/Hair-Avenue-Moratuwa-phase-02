import { PaymentMethod, PaymentStatus, Prisma, VoucherSalePaymentStatus } from '@prisma/client';
import {
  PaymentSettlementFilterDto,
  PaymentSettlementStatusFilter,
} from '../dto/payment-settlement-filter.dto';
import { resolvePaymentDateRange } from './payment-date-range.util';

const NO_MATCH_PAYMENT_ID = '00000000-0000-0000-0000-000000000000';

export function mapSettlementStatusFilter(
  status?: PaymentSettlementStatusFilter,
): PaymentStatus[] | 'NONE' | undefined {
  if (!status) return undefined;
  switch (status) {
    case PaymentSettlementStatusFilter.COMPLETED:
      return [PaymentStatus.CONFIRMED];
    case PaymentSettlementStatusFilter.PENDING:
      return [PaymentStatus.PENDING];
    case PaymentSettlementStatusFilter.FAILED:
      return [PaymentStatus.FAILED];
    case PaymentSettlementStatusFilter.REJECTED:
      return [PaymentStatus.REJECTED];
    case PaymentSettlementStatusFilter.REFUNDED:
    case PaymentSettlementStatusFilter.PARTIALLY_REFUNDED:
      return 'NONE';
    default:
      return undefined;
  }
}

export function mapVoucherSettlementStatusFilter(
  status?: PaymentSettlementStatusFilter,
): VoucherSalePaymentStatus[] | 'NONE' | undefined {
  if (!status) return undefined;
  switch (status) {
    case PaymentSettlementStatusFilter.COMPLETED:
      return [VoucherSalePaymentStatus.CONFIRMED];
    case PaymentSettlementStatusFilter.PENDING:
      return [VoucherSalePaymentStatus.PENDING];
    case PaymentSettlementStatusFilter.FAILED:
      return [VoucherSalePaymentStatus.FAILED];
    case PaymentSettlementStatusFilter.REJECTED:
      return [VoucherSalePaymentStatus.REJECTED];
    case PaymentSettlementStatusFilter.REFUNDED:
    case PaymentSettlementStatusFilter.PARTIALLY_REFUNDED:
      return 'NONE';
    default:
      return undefined;
  }
}

export function buildPaymentSettlementWhere(filter: PaymentSettlementFilterDto): Prisma.PaymentWhereInput {
  const where: Prisma.PaymentWhereInput = {};

  const mappedStatus = mapSettlementStatusFilter(filter.status);
  if (mappedStatus === 'NONE') {
    where.id = NO_MATCH_PAYMENT_ID;
    return where;
  }
  if (mappedStatus?.length) {
    where.status = { in: mappedStatus };
  }

  if (filter.method) {
    where.method = filter.method;
  }

  if (filter.sectionId) {
    where.sectionId = filter.sectionId;
  }

  if (filter.cashierId) {
    where.createdById = filter.cashierId;
  }

  if (filter.cardTerminalId) {
    where.cardTerminalId = filter.cardTerminalId;
  }

  if (filter.bankAccountId) {
    where.bankAccountId = filter.bankAccountId;
  }

  if (filter.customerId) {
    where.invoice = { customerId: filter.customerId };
  }

  const hasExplicitDateFilter =
    filter.datePreset != null || Boolean(filter.startDate) || Boolean(filter.endDate);

  if (hasExplicitDateFilter) {
    const { start, end } = resolvePaymentDateRange({
      preset: filter.datePreset,
      startDate: filter.startDate,
      endDate: filter.endDate,
    });

    if (start || end) {
      where.createdAt = {};
      if (start) where.createdAt.gte = start;
      if (end) where.createdAt.lte = end;
    }
  }

  if (filter.search?.trim()) {
    const q = filter.search.trim();
    where.OR = [
      { paymentNumber: { contains: q, mode: 'insensitive' } },
      { terminalTxnRef: { contains: q, mode: 'insensitive' } },
      { bankTransferRef: { contains: q, mode: 'insensitive' } },
      { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
      { invoice: { customer: { fullName: { contains: q, mode: 'insensitive' } } } },
      { invoice: { customer: { mobileNumber: { contains: q, mode: 'insensitive' } } } },
      { invoice: { customer: { customerCode: { contains: q, mode: 'insensitive' } } } },
    ];
  }

  return where;
}

export function buildVoucherSettlementWhere(
  filter: PaymentSettlementFilterDto,
): Prisma.VoucherSalePaymentWhereInput {
  const where: Prisma.VoucherSalePaymentWhereInput = {};

  const mappedStatus = mapVoucherSettlementStatusFilter(filter.status);
  if (mappedStatus === 'NONE') {
    where.id = NO_MATCH_PAYMENT_ID;
    return where;
  }
  if (mappedStatus?.length) {
    where.status = { in: mappedStatus };
  }

  if (filter.method) {
    where.method = filter.method;
  }

  if (filter.cashierId) {
    where.createdById = filter.cashierId;
  }

  if (filter.cardTerminalId) {
    where.cardTerminalId = filter.cardTerminalId;
  }

  if (filter.bankAccountId) {
    where.bankAccountId = filter.bankAccountId;
  }

  if (filter.customerId) {
    where.voucherSale = {
      voucher: {
        purchaserCustomerId: filter.customerId,
      },
    };
  }

  if (filter.sectionId) {
    where.OR = [
      {
        cardTerminal: {
          sectionAssignments: {
            some: { sectionId: filter.sectionId, isActive: true },
          },
        },
      },
      {
        bankAccount: {
          sectionAssignments: {
            some: { sectionId: filter.sectionId, isActive: true },
          },
        },
      },
      {
        voucherSale: {
          voucher: {
            eligibleSections: {
              some: { sectionId: filter.sectionId },
            },
          },
        },
      },
    ];
  }

  const hasExplicitDateFilter =
    filter.datePreset != null || Boolean(filter.startDate) || Boolean(filter.endDate);

  if (hasExplicitDateFilter) {
    const { start, end } = resolvePaymentDateRange({
      preset: filter.datePreset,
      startDate: filter.startDate,
      endDate: filter.endDate,
    });

    if (start || end) {
      where.createdAt = {};
      if (start) where.createdAt.gte = start;
      if (end) where.createdAt.lte = end;
    }
  }

  if (filter.search?.trim()) {
    const q = filter.search.trim();
    const searchConditions: Prisma.VoucherSalePaymentWhereInput[] = [
      { terminalTxnRef: { contains: q, mode: 'insensitive' } },
      { bankTransferRef: { contains: q, mode: 'insensitive' } },
      { voucherSale: { voucher: { voucherCode: { contains: q, mode: 'insensitive' } } } },
      { voucherSale: { voucher: { purchaserCustomer: { fullName: { contains: q, mode: 'insensitive' } } } } },
      { voucherSale: { voucher: { purchaserCustomer: { mobileNumber: { contains: q, mode: 'insensitive' } } } } },
      { voucherSale: { voucher: { purchaserCustomer: { customerCode: { contains: q, mode: 'insensitive' } } } } },
    ];
    if (where.OR) {
      where.AND = [{ OR: where.OR }, { OR: searchConditions }];
      delete where.OR;
    } else {
      where.OR = searchConditions;
    }
  }

  return where;
}

export const paymentSettlementInclude = {
  invoice: { include: { customer: true } },
  bankAccount: true,
  evidence: true,
  createdBy: { select: { id: true, fullName: true, username: true } },
  cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
  bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
  section: { select: { id: true, code: true, name: true } },
  cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
  receipt: true,
} satisfies Prisma.PaymentInclude;

export const voucherSettlementInclude = {
  voucherSale: {
    include: {
      voucher: {
        include: {
          purchaserCustomer: true,
          recipientCustomer: true,
          eligibleSections: { include: { section: true } },
        },
      },
      payments: true,
    },
  },
  cardTerminal: {
    include: {
      sectionAssignments: {
        where: { isActive: true },
        include: { section: true },
      },
    },
  },
  bankAccount: {
    include: {
      sectionAssignments: {
        where: { isActive: true },
        include: { section: true },
      },
    },
  },
  createdBy: { select: { id: true, fullName: true, username: true } },
  bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
} satisfies Prisma.VoucherSalePaymentInclude;

export async function resolveMixedInvoiceIds(prisma: {
  $queryRaw: <T>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
}): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ invoice_id: string }[]>`
    SELECT invoice_id
    FROM payments
    GROUP BY invoice_id
    HAVING COUNT(DISTINCT method) >= 2
  `;
  return rows.map((r) => r.invoice_id);
}

export async function resolveMixedVoucherSaleIds(prisma: {
  $queryRaw: <T>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
}): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ voucher_sale_id: string }[]>`
    SELECT voucher_sale_id
    FROM voucher_sale_payments
    GROUP BY voucher_sale_id
    HAVING COUNT(DISTINCT method) >= 2
  `;
  return rows.map((r) => r.voucher_sale_id);
}

export function formatDecimalAmount(total: Prisma.Decimal | number | null | undefined): string {
  if (total == null) return '0.00';
  return new Prisma.Decimal(total).toFixed(2);
}

export function sumPaymentsByMethodAndStatus(
  payments: { method: PaymentMethod; status: PaymentStatus | VoucherSalePaymentStatus | string; amount: Prisma.Decimal }[],
): {
  totalConfirmed: Prisma.Decimal;
  cash: Prisma.Decimal;
  card: Prisma.Decimal;
  bank: Prisma.Decimal;
  pendingVerification: Prisma.Decimal;
} {
  let totalConfirmed = new Prisma.Decimal(0);
  let cash = new Prisma.Decimal(0);
  let card = new Prisma.Decimal(0);
  let bank = new Prisma.Decimal(0);
  let pendingVerification = new Prisma.Decimal(0);

  for (const p of payments) {
    const amt = new Prisma.Decimal(p.amount);
    if (p.status === 'CONFIRMED') {
      totalConfirmed = totalConfirmed.plus(amt);
      if (p.method === PaymentMethod.CASH) cash = cash.plus(amt);
      if (p.method === PaymentMethod.CARD) card = card.plus(amt);
      if (p.method === PaymentMethod.BANK_TRANSFER) bank = bank.plus(amt);
    } else if (
      p.status === 'PENDING' &&
      (p.method === PaymentMethod.BANK_TRANSFER || p.method === PaymentMethod.CARD)
    ) {
      pendingVerification = pendingVerification.plus(amt);
    }
  }

  return { totalConfirmed, cash, card, bank, pendingVerification };
}