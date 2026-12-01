import { PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import type { PrismaService } from '@/database/prisma.service';

export interface SectionInvoiceCountSummary {
  gents: number;
  ladies: number;
  weddings: number;
}

export interface CardCollectionByTerminalRow {
  terminalId: string;
  terminalCode: string;
  terminalName: string;
  bankAccountId: string | null;
  bankAccountAlias: string | null;
  transactionCount: number;
  grossAmount: number;
  refundAmount: number;
  netAmount: number;
  requiresReview: boolean;
}

export interface CashDrawerSessionSummary {
  sessionId: string;
  totalSalesRevenue: number;
  distinctInvoiceCount: number;
  sectionRevenue: {
    gents: number;
    ladies: number;
    weddings: number;
    retail: number;
    other: number;
  };
  sectionInvoiceCounts: SectionInvoiceCountSummary;
  collections: {
    cash: number;
    card: number;
    bankTransfer: number;
    total: number;
  };
  cardCollectionsByTerminal: CardCollectionByTerminalRow[];
  cashMovements: {
    posCashCollections: number;
    manualCashIn: number;
    cashExpensesOut: number;
    staffAdvanceOut: number;
    refundOut: number;
    safeDrops: number;
    otherCashOut: number;
    totalCashIn: number;
    totalCashOut: number;
    totalCashDrop: number;
  };
}

function classifyCashOutReason(reason: string): 'expense' | 'advance' | 'refund' | 'other' {
  const r = reason.toLowerCase();
  if (r.includes('refund')) return 'refund';
  if (r.includes('advance') || r.includes('salary advance') || r.includes('staff advance')) {
    return 'advance';
  }
  if (r.includes('expense') || r.includes('petty')) return 'expense';
  return 'other';
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function buildCashDrawerSessionSummary(
  prisma: PrismaService,
  sessionId: string,
  openingCash: Prisma.Decimal,
): Promise<CashDrawerSessionSummary> {
  void openingCash;

  const session = await prisma.cashDrawerSession.findUnique({
    where: { id: sessionId },
    select: { openedAt: true, closedAt: true },
  });
  if (!session) {
    throw new Error(`Cash drawer session ${sessionId} not found`);
  }
  const periodEnd = session.closedAt ?? new Date();

  const movements = await prisma.cashDrawerMovement.findMany({
    where: { sessionId },
    select: {
      type: true,
      amount: true,
      signedAmount: true,
      sourceType: true,
      reason: true,
    },
  });

  let posCashCollections = new Prisma.Decimal(0);
  let manualCashIn = new Prisma.Decimal(0);
  let cashExpensesOut = new Prisma.Decimal(0);
  let staffAdvanceOut = new Prisma.Decimal(0);
  let refundOut = new Prisma.Decimal(0);
  let safeDrops = new Prisma.Decimal(0);
  let otherCashOut = new Prisma.Decimal(0);
  let totalCashIn = new Prisma.Decimal(0);
  let totalCashOut = new Prisma.Decimal(0);
  let totalCashDrop = new Prisma.Decimal(0);

  for (const m of movements) {
    if (m.type === 'CASH_IN') {
      totalCashIn = totalCashIn.add(m.amount);
      if (m.sourceType === 'POS_RECEIPT') {
        posCashCollections = posCashCollections.add(m.amount);
      } else {
        manualCashIn = manualCashIn.add(m.amount);
      }
    } else if (m.type === 'CASH_OUT') {
      totalCashOut = totalCashOut.add(m.amount);
      const bucket = classifyCashOutReason(m.reason || '');
      if (bucket === 'expense') cashExpensesOut = cashExpensesOut.add(m.amount);
      else if (bucket === 'advance') staffAdvanceOut = staffAdvanceOut.add(m.amount);
      else if (bucket === 'refund') refundOut = refundOut.add(m.amount);
      else otherCashOut = otherCashOut.add(m.amount);
    } else if (m.type === 'CASH_DROP') {
      totalCashDrop = totalCashDrop.add(m.amount);
      safeDrops = safeDrops.add(m.amount);
    }
  }

  const payments = await prisma.payment.findMany({
    where: {
      status: PaymentStatus.CONFIRMED,
      OR: [
        { method: PaymentMethod.CASH, cashDrawerSessionId: sessionId },
        {
          method: PaymentMethod.CARD,
          cardConfirmedAt: { gte: session.openedAt, lte: periodEnd },
        },
        {
          method: PaymentMethod.BANK_TRANSFER,
          bankVerifiedAt: { gte: session.openedAt, lte: periodEnd },
        },
      ],
    },
    select: {
      method: true,
      amount: true,
      invoiceId: true,
      cardTerminalId: true,
      bankAccountId: true,
      cardTerminal: {
        select: {
          id: true,
          terminalCode: true,
          terminalName: true,
          settlementBankAccountId: true,
          settlementBankAccount: { select: { id: true, accountAlias: true } },
        },
      },
      bankAccount: { select: { id: true, accountAlias: true } },
    },
  });

  let cashColl = new Prisma.Decimal(0);
  let cardColl = new Prisma.Decimal(0);
  let bankColl = new Prisma.Decimal(0);
  const invoiceIds = new Set<string>();
  const cardByTerminal = new Map<
    string,
    {
      terminalCode: string;
      terminalName: string;
      bankAccountId: string | null;
      bankAccountAlias: string | null;
      gross: Prisma.Decimal;
      count: number;
    }
  >();

  for (const p of payments) {
    invoiceIds.add(p.invoiceId);
    if (p.method === PaymentMethod.CASH) cashColl = cashColl.add(p.amount);
    else if (p.method === PaymentMethod.CARD) {
      cardColl = cardColl.add(p.amount);
      const tid = p.cardTerminalId ?? 'unassigned';
      const existing = cardByTerminal.get(tid) ?? {
        terminalCode: p.cardTerminal?.terminalCode ?? 'UNALLOCATED',
        terminalName: p.cardTerminal?.terminalName ?? 'Unallocated terminal',
        bankAccountId:
          p.bankAccountId ??
          p.cardTerminal?.settlementBankAccountId ??
          p.cardTerminal?.settlementBankAccount?.id ??
          null,
        bankAccountAlias:
          p.bankAccount?.accountAlias ?? p.cardTerminal?.settlementBankAccount?.accountAlias ?? null,
        gross: new Prisma.Decimal(0),
        count: 0,
      };
      existing.gross = existing.gross.add(p.amount);
      existing.count += 1;
      cardByTerminal.set(tid, existing);
    } else if (p.method === PaymentMethod.BANK_TRANSFER) bankColl = bankColl.add(p.amount);
  }

  const sectionRevenue = {
    gents: 0,
    ladies: 0,
    weddings: 0,
    retail: 0,
    other: 0,
  };
  const sectionInvoices: SectionInvoiceCountSummary = { gents: 0, ladies: 0, weddings: 0 };
  const gentsInvoices = new Set<string>();
  const ladiesInvoices = new Set<string>();
  const weddingsInvoices = new Set<string>();
  let totalSalesRevenue = 0;

  if (invoiceIds.size > 0) {
    const lines = await prisma.invoiceLine.findMany({
      where: { invoiceId: { in: [...invoiceIds] } },
      select: {
        invoiceId: true,
        lineTotal: true,
        section: { select: { code: true } },
      },
    });

    for (const line of lines) {
      const amount = Number(line.lineTotal);
      totalSalesRevenue += amount;
      const code = (line.section?.code || '').toUpperCase();
      if (code === 'GENTS') {
        sectionRevenue.gents += amount;
        gentsInvoices.add(line.invoiceId);
      } else if (code === 'LADIES') {
        sectionRevenue.ladies += amount;
        ladiesInvoices.add(line.invoiceId);
      } else if (code === 'WEDDINGS') {
        sectionRevenue.weddings += amount;
        weddingsInvoices.add(line.invoiceId);
      } else if (code === 'RETAIL') sectionRevenue.retail += amount;
      else sectionRevenue.other += amount;
    }
    totalSalesRevenue = roundMoney(totalSalesRevenue);
    sectionInvoices.gents = gentsInvoices.size;
    sectionInvoices.ladies = ladiesInvoices.size;
    sectionInvoices.weddings = weddingsInvoices.size;
  }

  const activeTerminals = await prisma.cardTerminal.findMany({
    where: { isActive: true },
    select: {
      id: true,
      terminalCode: true,
      terminalName: true,
      settlementBankAccountId: true,
      settlementBankAccount: { select: { id: true, accountAlias: true } },
    },
    orderBy: { terminalCode: 'asc' },
  });

  for (const terminal of activeTerminals) {
    if (!cardByTerminal.has(terminal.id)) {
      cardByTerminal.set(terminal.id, {
        terminalCode: terminal.terminalCode,
        terminalName: terminal.terminalName,
        bankAccountId: terminal.settlementBankAccountId ?? terminal.settlementBankAccount?.id ?? null,
        bankAccountAlias: terminal.settlementBankAccount?.accountAlias ?? null,
        gross: new Prisma.Decimal(0),
        count: 0,
      });
    }
  }

  const cardCollectionsByTerminal: CardCollectionByTerminalRow[] = [...cardByTerminal.entries()]
    .sort(([, a], [, b]) => a.terminalCode.localeCompare(b.terminalCode))
    .map(
    ([terminalId, row]) => ({
      terminalId: terminalId === 'unassigned' ? '' : terminalId,
      terminalCode: row.terminalCode,
      terminalName: row.terminalName,
      bankAccountId: row.bankAccountId,
      bankAccountAlias: row.bankAccountAlias,
      transactionCount: row.count,
      grossAmount: roundMoney(Number(row.gross)),
      refundAmount: 0,
      netAmount: roundMoney(Number(row.gross)),
      requiresReview: !row.bankAccountId || terminalId === 'unassigned',
    }),
  );

  return {
    sessionId,
    totalSalesRevenue,
    distinctInvoiceCount: invoiceIds.size,
    sectionRevenue,
    sectionInvoiceCounts: sectionInvoices,
    collections: {
      cash: Number(cashColl),
      card: Number(cardColl),
      bankTransfer: Number(bankColl),
      total: Number(cashColl.add(cardColl).add(bankColl)),
    },
    cardCollectionsByTerminal,
    cashMovements: {
      posCashCollections: Number(posCashCollections),
      manualCashIn: Number(manualCashIn),
      cashExpensesOut: Number(cashExpensesOut),
      staffAdvanceOut: Number(staffAdvanceOut),
      refundOut: Number(refundOut),
      safeDrops: Number(safeDrops),
      otherCashOut: Number(otherCashOut),
      totalCashIn: Number(totalCashIn),
      totalCashOut: Number(totalCashOut),
      totalCashDrop: Number(totalCashDrop),
    },
  };
}