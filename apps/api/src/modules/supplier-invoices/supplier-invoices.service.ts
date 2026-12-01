import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SupplierInvoiceStatus, SupplierStatus } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  AgingBucketSummaryDto,
  CancelSupplierInvoiceDto,
  CreateSupplierInvoiceDto,
  SupplierAgingBreakdownDto,
  SupplierApAgingReportDto,
  SupplierInvoiceQueryDto,
  SupplierInvoiceResponseDto,
} from './dto/supplier-invoice.dto';

@Injectable()
export class SupplierInvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private calculateDaysOverdue(dueDate: Date, status: SupplierInvoiceStatus): { isOverdue: boolean; daysOverdue: number } {
    if (status === SupplierInvoiceStatus.PAID || status === SupplierInvoiceStatus.CANCELLED) {
      return { isOverdue: false, daysOverdue: 0 };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);

    const diffTime = today.getTime() - due.getTime();
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays > 0) {
      return { isOverdue: true, daysOverdue: diffDays };
    }
    return { isOverdue: false, daysOverdue: 0 };
  }

  private mapToResponseDto(invoice: any): SupplierInvoiceResponseDto {
    const { isOverdue, daysOverdue } = this.calculateDaysOverdue(invoice.dueDate, invoice.status);

    const allocations = (invoice.allocations || []).map((alloc: any) => ({
      id: alloc.id,
      paymentCode: alloc.payment.paymentCode,
      paymentDate: alloc.payment.paymentDate.toISOString(),
      paymentMethod: alloc.payment.paymentMethod,
      allocatedAmount: Number(alloc.allocatedAmount),
    }));

    return {
      id: invoice.id,
      supplierId: invoice.supplierId,
      supplierCode: invoice.supplier?.supplierCode ?? '',
      supplierName: invoice.supplier?.name ?? '',
      invoiceNumber: invoice.invoiceNumber,
      referenceCode: invoice.referenceCode,
      invoiceDate: invoice.invoiceDate.toISOString().split('T')[0],
      dueDate: invoice.dueDate.toISOString().split('T')[0],
      totalAmount: Number(invoice.totalAmount),
      paidAmount: Number(invoice.paidAmount),
      outstandingAmount: Number(invoice.outstandingAmount),
      status: invoice.status,
      isOverdue,
      daysOverdue,
      notes: invoice.notes,
      cancellationReason: invoice.cancellationReason,
      cancelledAt: invoice.cancelledAt ? invoice.cancelledAt.toISOString() : null,
      allocations,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
    };
  }

  async findAll(query: SupplierInvoiceQueryDto): Promise<SupplierInvoiceResponseDto[]> {
    const where: Prisma.SupplierInvoiceWhereInput = {};

    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { invoiceNumber: { contains: term, mode: 'insensitive' } },
        { referenceCode: { contains: term, mode: 'insensitive' } },
        { supplier: { name: { contains: term, mode: 'insensitive' } } },
      ];
    }

    if (query.fromDate || query.toDate) {
      where.invoiceDate = {};
      if (query.fromDate) where.invoiceDate.gte = new Date(query.fromDate);
      if (query.toDate) where.invoiceDate.lte = new Date(query.toDate);
    }

    if (query.overdueOnly) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      where.dueDate = { lt: today };
      where.status = { in: [SupplierInvoiceStatus.UNPAID, SupplierInvoiceStatus.PARTIALLY_PAID] };
    }

    const invoices = await this.prisma.supplierInvoice.findMany({
      where,
      orderBy: [{ dueDate: 'asc' }, { invoiceDate: 'desc' }],
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        allocations: {
          include: {
            payment: {
              select: { paymentCode: true, paymentDate: true, paymentMethod: true },
            },
          },
        },
      },
    });

    return invoices.map((inv) => this.mapToResponseDto(inv));
  }

  async findById(id: string): Promise<SupplierInvoiceResponseDto> {
    const invoice = await this.prisma.supplierInvoice.findUnique({
      where: { id },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        allocations: {
          include: {
            payment: {
              select: { paymentCode: true, paymentDate: true, paymentMethod: true },
            },
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Supplier invoice with ID "${id}" not found`);
    }

    return this.mapToResponseDto(invoice);
  }

  async create(dto: CreateSupplierInvoiceDto, user: CurrentUserDto): Promise<SupplierInvoiceResponseDto> {
    const trimmedInvoiceNumber = dto.invoiceNumber.trim();

    // 1. Validate Supplier
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) {
      throw new NotFoundException(`Supplier with ID "${dto.supplierId}" not found`);
    }
    if (supplier.status !== SupplierStatus.ACTIVE) {
      throw new BadRequestException(`Cannot record invoice for inactive supplier "${supplier.name}"`);
    }

    // 2. Validate composite uniqueness
    const existing = await this.prisma.supplierInvoice.findUnique({
      where: {
        unique_supplier_invoice_number: {
          supplierId: dto.supplierId,
          invoiceNumber: trimmedInvoiceNumber,
        },
      },
    });
    if (existing) {
      throw new ConflictException(
        `Invoice number "${trimmedInvoiceNumber}" has already been recorded for supplier "${supplier.name}"`,
      );
    }

    // 3. Dates & Due Date derivation
    const invoiceDate = new Date(dto.invoiceDate);
    let dueDate: Date;
    if (dto.dueDate) {
      dueDate = new Date(dto.dueDate);
    } else {
      dueDate = new Date(invoiceDate);
      dueDate.setDate(dueDate.getDate() + supplier.creditPeriodDays);
    }

    const totalAmount = new Prisma.Decimal(dto.totalAmount);
    if (totalAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Invoice total amount must be greater than zero');
    }

    // 4. Generate Monotonic sequence code SINV-00001
    const seqRow = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('supplier_invoice_code_seq')::text AS nextval
    `;
    const seqNum = parseInt(seqRow[0]?.nextval ?? '1', 10);
    const referenceCode = `SINV-${String(seqNum).padStart(5, '0')}`;

    const invoice = await this.prisma.supplierInvoice.create({
      data: {
        supplierId: dto.supplierId,
        invoiceNumber: trimmedInvoiceNumber,
        referenceCode,
        invoiceDate,
        dueDate,
        totalAmount,
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: totalAmount,
        status: SupplierInvoiceStatus.UNPAID,
        notes: dto.notes?.trim() || null,
        createdById: user.id,
        updatedById: user.id,
      },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        allocations: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_INVOICE_CREATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: invoice.id,
      targetType: 'SUPPLIER_INVOICE',
      details: {
        referenceCode,
        invoiceNumber: trimmedInvoiceNumber,
        supplierName: supplier.name,
        totalAmount: Number(totalAmount),
      },
    });

    return this.mapToResponseDto(invoice);
  }

  async cancel(id: string, dto: CancelSupplierInvoiceDto, user: CurrentUserDto): Promise<SupplierInvoiceResponseDto> {
    const existing = await this.prisma.supplierInvoice.findUnique({
      where: { id },
      include: {
        allocations: true,
        supplier: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Supplier invoice with ID "${id}" not found`);
    }

    if (existing.status === SupplierInvoiceStatus.CANCELLED) {
      throw new BadRequestException('Invoice is already cancelled');
    }

    if (existing.status === SupplierInvoiceStatus.PAID || existing.allocations.length > 0) {
      throw new BadRequestException(
        'Cannot cancel an invoice with payment allocations. Reverse or cancel the payments first.',
      );
    }

    const updated = await this.prisma.supplierInvoice.update({
      where: { id },
      data: {
        status: SupplierInvoiceStatus.CANCELLED,
        outstandingAmount: new Prisma.Decimal(0),
        cancellationReason: dto.cancellationReason.trim(),
        cancelledAt: new Date(),
        cancelledById: user.id,
        updatedById: user.id,
      },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        allocations: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_INVOICE_CANCEL',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'SUPPLIER_INVOICE',
      details: {
        referenceCode: existing.referenceCode,
        reason: dto.cancellationReason.trim(),
      },
    });

    return this.mapToResponseDto(updated);
  }

  async getAgingReport(): Promise<SupplierApAgingReportDto> {
    const openInvoices = await this.prisma.supplierInvoice.findMany({
      where: {
        status: { in: [SupplierInvoiceStatus.UNPAID, SupplierInvoiceStatus.PARTIALLY_PAID] },
      },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true, creditPeriodDays: true },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const supplierMap = new Map<string, { supplier: any; buckets: AgingBucketSummaryDto }>();

    const grandBuckets: AgingBucketSummaryDto = {
      currentAmount: 0,
      days1To30Amount: 0,
      days31To60Amount: 0,
      days60PlusAmount: 0,
      totalOverdueAmount: 0,
      totalOutstandingAmount: 0,
    };

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const inv of openInvoices) {
      const remaining = Number(inv.outstandingAmount);
      const due = new Date(inv.dueDate);
      due.setHours(0, 0, 0, 0);

      const diffTime = today.getTime() - due.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

      let supEntry = supplierMap.get(inv.supplierId);
      if (!supEntry) {
        supEntry = {
          supplier: inv.supplier,
          buckets: {
            currentAmount: 0,
            days1To30Amount: 0,
            days31To60Amount: 0,
            days60PlusAmount: 0,
            totalOverdueAmount: 0,
            totalOutstandingAmount: 0,
          },
        };
        supplierMap.set(inv.supplierId, supEntry);
      }

      supEntry.buckets.totalOutstandingAmount += remaining;
      grandBuckets.totalOutstandingAmount += remaining;

      if (diffDays <= 0) {
        // Not overdue (Current)
        supEntry.buckets.currentAmount += remaining;
        grandBuckets.currentAmount += remaining;
      } else {
        // Overdue
        supEntry.buckets.totalOverdueAmount += remaining;
        grandBuckets.totalOverdueAmount += remaining;

        if (diffDays <= 30) {
          supEntry.buckets.days1To30Amount += remaining;
          grandBuckets.days1To30Amount += remaining;
        } else if (diffDays <= 60) {
          supEntry.buckets.days31To60Amount += remaining;
          grandBuckets.days31To60Amount += remaining;
        } else {
          supEntry.buckets.days60PlusAmount += remaining;
          grandBuckets.days60PlusAmount += remaining;
        }
      }
    }

    const roundBucket = (b: AgingBucketSummaryDto): AgingBucketSummaryDto => ({
      currentAmount: Number(b.currentAmount.toFixed(2)),
      days1To30Amount: Number(b.days1To30Amount.toFixed(2)),
      days31To60Amount: Number(b.days31To60Amount.toFixed(2)),
      days60PlusAmount: Number(b.days60PlusAmount.toFixed(2)),
      totalOverdueAmount: Number(b.totalOverdueAmount.toFixed(2)),
      totalOutstandingAmount: Number(b.totalOutstandingAmount.toFixed(2)),
    });

    const supplierBreakdowns: SupplierAgingBreakdownDto[] = Array.from(supplierMap.values()).map((e) => ({
      supplierId: e.supplier.id,
      supplierCode: e.supplier.supplierCode,
      supplierName: e.supplier.name,
      creditPeriodDays: e.supplier.creditPeriodDays,
      aging: roundBucket(e.buckets),
    }));

    return {
      grandTotal: roundBucket(grandBuckets),
      suppliers: supplierBreakdowns,
    };
  }
}
