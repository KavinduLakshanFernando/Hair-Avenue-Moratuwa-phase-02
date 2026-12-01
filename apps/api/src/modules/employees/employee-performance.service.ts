import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import {
  colomboDayBoundsFromIsoDate,
  colomboMonthBounds,
  issuedAtToColomboDateKey,
} from './utils/employee-performance-date.util';
import type {
  DailyEmployeePerformanceResponseDto,
  EmployeePerformanceDayRowDto,
  EmployeePerformanceDetailQueryDto,
  EmployeePerformanceDetailResponseDto,
  EmployeePerformancePeriodMode,
  EmployeePerformanceRowDto,
} from './dto/employee-performance.dto';
import { EmployeePerformancePeriodMode as PeriodMode } from './dto/employee-performance.dto';
import {
  toCustomerTypeMix,
  toPaymentMethodMix,
  type MoneyBuckets,
} from './utils/employee-performance-mix.util';

type LineWithInvoice = {
  id: string;
  performerId: string;
  lineTotal: Prisma.Decimal;
  appointmentServiceId: string | null;
  invoice: {
    id: string;
    totalAmount: Prisma.Decimal;
    appointmentId: string | null;
    issuedAt: Date | null;
    payments: { method: PaymentMethod; amount: Prisma.Decimal }[];
  };
};

@Injectable()
export class EmployeePerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getMyPerformanceDetail(
    userId: string,
    query: EmployeePerformanceDetailQueryDto,
  ): Promise<EmployeePerformanceDetailResponseDto> {
    const user = await this.prisma.userAccount.findUnique({
      where: { id: userId },
      select: { employeeId: true, fullName: true },
    });
    if (!user?.employeeId) {
      if (!query.date) {
        throw new BadRequestException('date is required (YYYY-MM-DD, Colombo business day).');
      }
      return this.buildUnlinkedMyPerformanceDetail(user?.fullName ?? 'User', query.date);
    }
    const mode = query.mode ?? PeriodMode.DAY;
    if (mode !== PeriodMode.DAY) {
      throw new BadRequestException('Cashier self-service performance supports daily view only (mode=DAY).');
    }
    if (!query.date) {
      throw new BadRequestException('date is required (YYYY-MM-DD, Colombo business day).');
    }
    return this.getEmployeePerformanceDetail(user.employeeId, {
      ...query,
      mode: PeriodMode.DAY,
    });
  }

  private buildUnlinkedMyPerformanceDetail(
    fullName: string,
    date: string,
  ): EmployeePerformanceDetailResponseDto {
    const { start, end, dateKey } = colomboDayBoundsFromIsoDate(date);
    return {
      employeeId: '',
      employeeCode: '',
      fullName,
      displayName: null,
      mode: PeriodMode.DAY,
      periodLabel: dateKey,
      rangeStart: start.toISOString(),
      rangeEnd: end.toISOString(),
      summary: {
        invoiceSalesTotal: '0.00',
        invoiceCount: 0,
        invoiceLineCount: 0,
        advanceTotal: '0.00',
        advanceCount: 0,
        advancesModuleAvailable: false,
        attendanceModuleAvailable: false,
        attendanceSummary: { status: 'NOT_TRACKED', checkIn: null, checkOut: null },
      },
      days: [],
    };
  }

  async getDailyPerformance(date: string): Promise<DailyEmployeePerformanceResponseDto> {
    const { start, end, dateKey } = colomboDayBoundsFromIsoDate(date);
    const employees = await this.loadPerformerEmployees();
    const lines = await this.loadIssuedLines(start, end, employees.map((e) => e.id));

    const byEmployee = this.aggregateByPerformer(lines);
    const summaryInvoices = new Set<string>();

    let summaryLineCount = 0;
    let summarySales = new Prisma.Decimal(0);

    for (const line of lines) {
      summaryInvoices.add(line.invoice.id);
      summaryLineCount += 1;
      summarySales = summarySales.add(line.lineTotal);
    }

    const rows: EmployeePerformanceRowDto[] = employees.map((emp) => {
      const agg = byEmployee.get(emp.id) ?? this.emptyAgg();
      return this.toEmployeeRow(emp, agg);
    });

    rows.sort((a, b) => Number(new Prisma.Decimal(b.invoiceSalesTotal).sub(a.invoiceSalesTotal)));

    return {
      date: dateKey,
      rangeStart: start.toISOString(),
      rangeEnd: end.toISOString(),
      summary: {
        invoiceCount: summaryInvoices.size,
        invoiceLineCount: summaryLineCount,
        invoiceSalesTotal: summarySales.toFixed(2),
        advanceCount: 0,
        advanceTotal: '0.00',
        advancesModuleAvailable: false,
        attendanceModuleAvailable: false,
      },
      employees: rows,
    };
  }

  async getEmployeePerformanceDetail(
    employeeId: string,
    query: EmployeePerformanceDetailQueryDto,
  ): Promise<EmployeePerformanceDetailResponseDto> {
    const employee = await this.prisma.employee.findUnique({
      where: { id: employeeId },
      include: { designation: true },
    });
    if (!employee) {
      throw new NotFoundException(`Employee ${employeeId} not found`);
    }

    const mode = query.mode ?? PeriodMode.MONTH;
    let start: Date;
    let end: Date;
    let periodLabel: string;

    if (mode === PeriodMode.DAY) {
      if (!query.date) {
        throw new BadRequestException('date is required when mode is DAY');
      }
      const bounds = colomboDayBoundsFromIsoDate(query.date);
      start = bounds.start;
      end = bounds.end;
      periodLabel = bounds.dateKey;
    } else {
      const year = query.year ?? new Date().getFullYear();
      const month = query.month ?? new Date().getMonth() + 1;
      const bounds = colomboMonthBounds(year, month);
      start = bounds.start;
      end = bounds.end;
      periodLabel = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }

    const lines = await this.loadIssuedLines(start, end, [employeeId]);
    const byDay = new Map<string, ReturnType<typeof this.emptyAgg>>();

    for (const line of lines) {
      const issuedAt = line.invoice.issuedAt;
      if (!issuedAt) continue;
      const key = issuedAtToColomboDateKey(issuedAt);
      const agg = byDay.get(key) ?? this.emptyAgg();
      this.accumulateLine(agg, line);
      byDay.set(key, agg);
    }

    const dayKeys = [...byDay.keys()].sort((a, b) => b.localeCompare(a));
    const days: EmployeePerformanceDayRowDto[] = dayKeys.map((dateKey) => {
      const agg = byDay.get(dateKey)!;
      return {
        date: dateKey,
        invoiceLineCount: agg.lineCount,
        invoiceCount: agg.invoiceIds.size,
        invoiceSalesTotal: agg.sales.toFixed(2),
        paymentMix: toPaymentMethodMix(agg.paymentBuckets),
        customerTypeMix: toCustomerTypeMix(agg.appointmentSales, agg.walkInSales),
        attendance: { status: 'NOT_TRACKED', checkIn: null, checkOut: null },
        advanceCount: 0,
        advanceTotal: '0.00',
      };
    });

    const totalAgg = this.emptyAgg();
    for (const agg of byDay.values()) {
      totalAgg.lineCount += agg.lineCount;
      totalAgg.sales = totalAgg.sales.add(agg.sales);
      for (const id of agg.invoiceIds) totalAgg.invoiceIds.add(id);
      totalAgg.paymentBuckets.cash = totalAgg.paymentBuckets.cash.add(agg.paymentBuckets.cash);
      totalAgg.paymentBuckets.card = totalAgg.paymentBuckets.card.add(agg.paymentBuckets.card);
      totalAgg.paymentBuckets.bank = totalAgg.paymentBuckets.bank.add(agg.paymentBuckets.bank);
      totalAgg.appointmentSales = totalAgg.appointmentSales.add(agg.appointmentSales);
      totalAgg.walkInSales = totalAgg.walkInSales.add(agg.walkInSales);
    }

    return {
      employeeId: employee.id,
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      displayName: employee.displayName,
      mode: mode as EmployeePerformancePeriodMode,
      periodLabel,
      rangeStart: start.toISOString(),
      rangeEnd: end.toISOString(),
      summary: {
        invoiceSalesTotal: totalAgg.sales.toFixed(2),
        invoiceCount: totalAgg.invoiceIds.size,
        invoiceLineCount: totalAgg.lineCount,
        advanceTotal: '0.00',
        advanceCount: 0,
        advancesModuleAvailable: false,
        attendanceModuleAvailable: false,
        attendanceSummary: { status: 'NOT_TRACKED', checkIn: null, checkOut: null },
      },
      days,
    };
  }

  private async loadPerformerEmployees() {
    return this.prisma.employee.findMany({
      where: {
        isActive: true,
        designation: { is: { canPerformServices: true } },
      },
      include: { designation: true },
      orderBy: { fullName: 'asc' },
    });
  }

  private async loadIssuedLines(start: Date, end: Date, performerIds: string[]): Promise<LineWithInvoice[]> {
    if (performerIds.length === 0) return [];

    return this.prisma.invoiceLine.findMany({
      where: {
        performerId: { in: performerIds },
        invoice: {
          status: 'ISSUED',
          issuedAt: { gte: start, lte: end },
        },
      },
      select: {
        id: true,
        performerId: true,
        lineTotal: true,
        appointmentServiceId: true,
        invoice: {
          select: {
            id: true,
            totalAmount: true,
            appointmentId: true,
            issuedAt: true,
            payments: {
              where: { status: 'CONFIRMED' },
              select: { method: true, amount: true },
            },
          },
        },
      },
    });
  }

  private emptyAgg() {
    return {
      lineCount: 0,
      sales: new Prisma.Decimal(0),
      invoiceIds: new Set<string>(),
      paymentBuckets: {
        cash: new Prisma.Decimal(0),
        card: new Prisma.Decimal(0),
        bank: new Prisma.Decimal(0),
      } satisfies MoneyBuckets,
      appointmentSales: new Prisma.Decimal(0),
      walkInSales: new Prisma.Decimal(0),
    };
  }

  private accumulateLine(
    agg: ReturnType<typeof this.emptyAgg>,
    line: LineWithInvoice,
  ) {
    agg.lineCount += 1;
    agg.sales = agg.sales.add(line.lineTotal);
    agg.invoiceIds.add(line.invoice.id);

    const invTotal = line.invoice.totalAmount;
    if (invTotal.gt(0) && line.invoice.payments.length > 0) {
      const share = line.lineTotal.div(invTotal);
      for (const p of line.invoice.payments) {
        const attributed = p.amount.mul(share);
        if (p.method === 'CASH') agg.paymentBuckets.cash = agg.paymentBuckets.cash.add(attributed);
        else if (p.method === 'CARD') agg.paymentBuckets.card = agg.paymentBuckets.card.add(attributed);
        else if (p.method === 'BANK_TRANSFER') agg.paymentBuckets.bank = agg.paymentBuckets.bank.add(attributed);
      }
    }

    const isAppointment =
      Boolean(line.invoice.appointmentId) || Boolean(line.appointmentServiceId);
    if (isAppointment) {
      agg.appointmentSales = agg.appointmentSales.add(line.lineTotal);
    } else {
      agg.walkInSales = agg.walkInSales.add(line.lineTotal);
    }
  }

  private aggregateByPerformer(lines: LineWithInvoice[]) {
    const map = new Map<string, ReturnType<typeof this.emptyAgg>>();
    for (const line of lines) {
      const agg = map.get(line.performerId) ?? this.emptyAgg();
      this.accumulateLine(agg, line);
      map.set(line.performerId, agg);
    }
    return map;
  }

  private toEmployeeRow(
    emp: {
      id: string;
      employeeCode: string;
      fullName: string;
      displayName: string | null;
      designation: { name: string } | null;
    },
    agg: ReturnType<typeof this.emptyAgg>,
  ): EmployeePerformanceRowDto {
    return {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      displayName: emp.displayName,
      designationName: emp.designation?.name ?? null,
      invoiceLineCount: agg.lineCount,
      invoiceCount: agg.invoiceIds.size,
      invoiceSalesTotal: agg.sales.toFixed(2),
      paymentMix: toPaymentMethodMix(agg.paymentBuckets),
      customerTypeMix: toCustomerTypeMix(agg.appointmentSales, agg.walkInSales),
      attendance: { status: 'NOT_TRACKED', checkIn: null, checkOut: null },
      advanceCount: 0,
      advanceTotal: '0.00',
    };
  }
}