import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, SupplierStatus } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import { normalizePhoneNumber } from '@/modules/customers/utils/phone-normalizer';
import {
  CreateSupplierDto,
  StatementItemDto,
  SupplierQueryDto,
  SupplierResponseDto,
  SupplierStatementDto,
  UpdateSupplierDto,
} from './dto/supplier.dto';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private mapToResponseDto(supplier: any): SupplierResponseDto {
    const invoices = supplier.invoices || [];
    let totalInvoiced = new Prisma.Decimal(0);
    let totalPaid = new Prisma.Decimal(0);
    let totalOutstanding = new Prisma.Decimal(0);

    for (const inv of invoices) {
      if (inv.status !== 'CANCELLED') {
        totalInvoiced = totalInvoiced.add(inv.totalAmount);
        totalPaid = totalPaid.add(inv.paidAmount);
        totalOutstanding = totalOutstanding.add(inv.outstandingAmount);
      }
    }

    return {
      id: supplier.id,
      supplierCode: supplier.supplierCode,
      name: supplier.name,
      contactPerson: supplier.contactPerson,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address,
      taxNumber: supplier.taxNumber,
      creditPeriodDays: supplier.creditPeriodDays,
      creditLimit: supplier.creditLimit ? Number(supplier.creditLimit) : null,
      bankName: supplier.bankName,
      bankBranch: supplier.bankBranch,
      accountNumber: supplier.accountNumber,
      accountName: supplier.accountName,
      status: supplier.status,
      notes: supplier.notes,
      totalInvoicedAmount: Number(totalInvoiced.toFixed(2)),
      totalPaidAmount: Number(totalPaid.toFixed(2)),
      totalOutstandingAmount: Number(totalOutstanding.toFixed(2)),
      invoiceCount: invoices.filter((i: any) => i.status !== 'CANCELLED').length,
      createdAt: supplier.createdAt.toISOString(),
      updatedAt: supplier.updatedAt.toISOString(),
    };
  }

  async findAll(query: SupplierQueryDto): Promise<SupplierResponseDto[]> {
    const where: Prisma.SupplierWhereInput = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.search?.trim()) {
      const term = query.search.trim();
      where.OR = [
        { name: { contains: term, mode: 'insensitive' } },
        { supplierCode: { contains: term, mode: 'insensitive' } },
        { contactPerson: { contains: term, mode: 'insensitive' } },
        { phone: { contains: term, mode: 'insensitive' } },
      ];
    }

    const suppliers = await this.prisma.supplier.findMany({
      where,
      orderBy: { supplierCode: 'asc' },
      include: {
        invoices: {
          select: {
            id: true,
            totalAmount: true,
            paidAmount: true,
            outstandingAmount: true,
            status: true,
          },
        },
      },
    });

    return suppliers.map((s) => this.mapToResponseDto(s));
  }

  async findById(id: string): Promise<SupplierResponseDto> {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        invoices: {
          select: {
            id: true,
            totalAmount: true,
            paidAmount: true,
            outstandingAmount: true,
            status: true,
          },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundException(`Supplier with ID "${id}" not found`);
    }

    return this.mapToResponseDto(supplier);
  }

  async create(dto: CreateSupplierDto, user: CurrentUserDto): Promise<SupplierResponseDto> {
    const trimmedName = dto.name.trim();

    // Validate phone number format
    const trimmedPhone = dto.phone.trim();
    const phoneNorm = normalizePhoneNumber(trimmedPhone);
    if (!phoneNorm.isValid || !phoneNorm.normalized) {
      throw new BadRequestException(phoneNorm.errorMessage || 'Phone number must be a valid numerical phone number.');
    }
    const normalizedPhone = phoneNorm.normalized;
    const localSriLankan = normalizedPhone.startsWith('+94') ? '0' + normalizedPhone.slice(3) : '';
    const phoneCandidates = [trimmedPhone, normalizedPhone, localSriLankan].filter(Boolean);

    // Check duplicate name
    const existing = await this.prisma.supplier.findFirst({
      where: { name: { equals: trimmedName, mode: 'insensitive' } },
    });
    if (existing) {
      throw new ConflictException(`Supplier with name "${trimmedName}" already exists`);
    }

    // Check duplicate phone
    const existingPhoneSuppliers = await this.prisma.supplier.findMany({
      select: { id: true, phone: true },
    });
    const curClean = trimmedPhone.replace(/[\s\-().]/g, '');
    const isDuplicatePhone = (existingPhoneSuppliers || []).some((s) => {
      if (!s.phone) return false;
      const sNorm = normalizePhoneNumber(s.phone);
      if (sNorm.isValid && sNorm.normalized === normalizedPhone) return true;
      const sClean = s.phone.replace(/[\s\-().]/g, '');
      return sClean === curClean;
    });
    if (isDuplicatePhone) {
      throw new ConflictException(`Supplier with phone number "${trimmedPhone}" already exists`);
    }

    // Monotonic sequence code SUP-00001
    const seqRow = await this.prisma.$queryRaw<{ nextval: string }[]>`
      SELECT nextval('supplier_code_seq')::text AS nextval
    `;
    const seqNum = parseInt(seqRow[0]?.nextval ?? '1', 10);
    const supplierCode = `SUP-${String(seqNum).padStart(5, '0')}`;

    const supplier = await this.prisma.supplier.create({
      data: {
        supplierCode,
        name: trimmedName,
        contactPerson: dto.contactPerson?.trim() || null,
        phone: dto.phone.trim(),
        email: dto.email?.trim() || null,
        address: dto.address?.trim() || null,
        taxNumber: dto.taxNumber?.trim() || null,
        creditPeriodDays: dto.creditPeriodDays ?? 30,
        creditLimit: dto.creditLimit !== undefined ? new Prisma.Decimal(dto.creditLimit) : null,
        bankName: dto.bankName?.trim() || null,
        bankBranch: dto.bankBranch?.trim() || null,
        accountNumber: dto.accountNumber?.trim() || null,
        accountName: dto.accountName?.trim() || null,
        notes: dto.notes?.trim() || null,
        createdById: user.id,
        updatedById: user.id,
      },
      include: {
        invoices: true,
      },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_CREATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: supplier.id,
      targetType: 'SUPPLIER',
      details: { supplierCode, name: supplier.name },
    });

    return this.mapToResponseDto(supplier);
  }

  async update(id: string, dto: UpdateSupplierDto, user: CurrentUserDto): Promise<SupplierResponseDto> {
    const existing = await this.prisma.supplier.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Supplier with ID "${id}" not found`);
    }

    if (dto.name && dto.name.trim().toLowerCase() !== existing.name.toLowerCase()) {
      const duplicate = await this.prisma.supplier.findFirst({
        where: {
          id: { not: id },
          name: { equals: dto.name.trim(), mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new ConflictException(`Supplier with name "${dto.name.trim()}" already exists`);
      }
    }

    if (dto.phone !== undefined) {
      const trimmedPhone = dto.phone.trim();
      const phoneNorm = normalizePhoneNumber(trimmedPhone);
      if (!phoneNorm.isValid || !phoneNorm.normalized) {
        throw new BadRequestException(phoneNorm.errorMessage || 'Phone number must be a valid numerical phone number.');
      }
      const normalizedPhone = phoneNorm.normalized;
      const localSriLankan = normalizedPhone.startsWith('+94') ? '0' + normalizedPhone.slice(3) : '';
      const phoneCandidates = [trimmedPhone, normalizedPhone, localSriLankan].filter(Boolean);

      // Check duplicate phone across all other suppliers
      const otherSuppliers = await this.prisma.supplier.findMany({
        where: { id: { not: id } },
        select: { id: true, phone: true },
      });
      const curClean = trimmedPhone.replace(/[\s\-().]/g, '');
      const isDuplicatePhone = (otherSuppliers || []).some((s) => {
        if (!s.phone) return false;
        const sNorm = normalizePhoneNumber(s.phone);
        if (sNorm.isValid && sNorm.normalized === normalizedPhone) return true;
        const sClean = s.phone.replace(/[\s\-().]/g, '');
        return sClean === curClean;
      });
      if (isDuplicatePhone) {
        throw new ConflictException(`Supplier with phone number "${trimmedPhone}" already exists`);
      }
    }

    const updated = await this.prisma.supplier.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        contactPerson: dto.contactPerson !== undefined ? (dto.contactPerson?.trim() || null) : undefined,
        phone: dto.phone !== undefined ? dto.phone.trim() : undefined,
        email: dto.email !== undefined ? (dto.email?.trim() || null) : undefined,
        address: dto.address !== undefined ? (dto.address?.trim() || null) : undefined,
        taxNumber: dto.taxNumber !== undefined ? (dto.taxNumber?.trim() || null) : undefined,
        creditPeriodDays: dto.creditPeriodDays !== undefined ? dto.creditPeriodDays : undefined,
        creditLimit: dto.creditLimit !== undefined ? (dto.creditLimit ? new Prisma.Decimal(dto.creditLimit) : null) : undefined,
        bankName: dto.bankName !== undefined ? (dto.bankName?.trim() || null) : undefined,
        bankBranch: dto.bankBranch !== undefined ? (dto.bankBranch?.trim() || null) : undefined,
        accountNumber: dto.accountNumber !== undefined ? (dto.accountNumber?.trim() || null) : undefined,
        accountName: dto.accountName !== undefined ? (dto.accountName?.trim() || null) : undefined,
        notes: dto.notes !== undefined ? (dto.notes?.trim() || null) : undefined,
        status: dto.status !== undefined ? dto.status : undefined,
        updatedById: user.id,
      },
      include: {
        invoices: {
          select: {
            id: true,
            totalAmount: true,
            paidAmount: true,
            outstandingAmount: true,
            status: true,
          },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_UPDATE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'SUPPLIER',
      details: { supplierCode: existing.supplierCode, changedFields: Object.keys(dto) },
    });

    return this.mapToResponseDto(updated);
  }

  async toggleStatus(id: string, user: CurrentUserDto): Promise<SupplierResponseDto> {
    const existing = await this.prisma.supplier.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`Supplier with ID "${id}" not found`);
    }

    const nextStatus = existing.status === SupplierStatus.ACTIVE ? SupplierStatus.INACTIVE : SupplierStatus.ACTIVE;

    const updated = await this.prisma.supplier.update({
      where: { id },
      data: {
        status: nextStatus,
        updatedById: user.id,
      },
      include: {
        invoices: {
          select: {
            id: true,
            totalAmount: true,
            paidAmount: true,
            outstandingAmount: true,
            status: true,
          },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_STATUS_CHANGE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'SUPPLIER',
      details: { previousStatus: existing.status, newStatus: nextStatus },
    });

    return this.mapToResponseDto(updated);
  }

  async delete(id: string, user: CurrentUserDto): Promise<{ success: boolean; message: string }> {
    const existing = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            invoices: true,
            payments: true,
          },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Supplier with ID "${id}" not found`);
    }

    if (existing._count.invoices > 0 || existing._count.payments > 0) {
      throw new BadRequestException(
        `Cannot delete supplier "${existing.name}" because financial records exist (${existing._count.invoices} invoices, ${existing._count.payments} payments). Deactivate the supplier instead.`,
      );
    }

    await this.prisma.supplier.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'SUPPLIER_DELETE',
      status: 'SUCCESS',
      actorId: user.id,
      actorUsername: user.username,
      targetId: id,
      targetType: 'SUPPLIER',
      details: { supplierCode: existing.supplierCode, name: existing.name },
    });

    return { success: true, message: `Supplier "${existing.name}" safely deleted.` };
  }

  async getStatement(id: string, fromDate?: string, toDate?: string): Promise<SupplierStatementDto> {
    const supplier = await this.findById(id);

    const invoiceWhere: Prisma.SupplierInvoiceWhereInput = {
      supplierId: id,
      status: { not: 'CANCELLED' },
    };
    const paymentWhere: Prisma.SupplierPaymentWhereInput = {
      supplierId: id,
      status: { in: ['CONFIRMED', 'PENDING_CLEARANCE'] },
    };

    if (fromDate || toDate) {
      if (fromDate) {
        invoiceWhere.invoiceDate = { gte: new Date(fromDate) };
        paymentWhere.paymentDate = { gte: new Date(fromDate) };
      }
      if (toDate) {
        invoiceWhere.invoiceDate = { ...(invoiceWhere.invoiceDate as any), lte: new Date(toDate) };
        paymentWhere.paymentDate = { ...(paymentWhere.paymentDate as any), lte: new Date(toDate) };
      }
    }

    const [invoices, payments] = await Promise.all([
      this.prisma.supplierInvoice.findMany({
        where: invoiceWhere,
        orderBy: { invoiceDate: 'asc' },
      }),
      this.prisma.supplierPayment.findMany({
        where: paymentWhere,
        orderBy: { paymentDate: 'asc' },
      }),
    ]);

    // Combine into chronological chronological items
    type RawEvent = {
      date: Date;
      type: 'INVOICE' | 'PAYMENT';
      referenceCode: string;
      externalReference?: string | null;
      details?: string | null;
      debit: Prisma.Decimal;
      credit: Prisma.Decimal;
    };

    const rawEvents: RawEvent[] = [];

    for (const inv of invoices) {
      rawEvents.push({
        date: inv.invoiceDate,
        type: 'INVOICE',
        referenceCode: inv.referenceCode,
        externalReference: inv.invoiceNumber,
        details: inv.notes,
        debit: inv.totalAmount,
        credit: new Prisma.Decimal(0),
      });
    }

    for (const pay of payments) {
      rawEvents.push({
        date: pay.paymentDate,
        type: 'PAYMENT',
        referenceCode: pay.paymentCode,
        externalReference: pay.referenceNumber || pay.chequeNumber,
        details: `${pay.paymentMethod}${pay.chequeNumber ? ` (Cheque #${pay.chequeNumber})` : ''}`,
        debit: new Prisma.Decimal(0),
        credit: pay.amount,
      });
    }

    // Sort chronologically
    rawEvents.sort((a, b) => a.date.getTime() - b.date.getTime());

    let running = new Prisma.Decimal(0);
    let totalInvoiced = new Prisma.Decimal(0);
    let totalPaid = new Prisma.Decimal(0);

    const statementItems: StatementItemDto[] = [];

    for (const event of rawEvents) {
      running = running.add(event.debit).sub(event.credit);
      totalInvoiced = totalInvoiced.add(event.debit);
      totalPaid = totalPaid.add(event.credit);

      statementItems.push({
        date: event.date.toISOString(),
        type: event.type,
        referenceCode: event.referenceCode,
        externalReference: event.externalReference,
        details: event.details,
        debit: Number(event.debit.toFixed(2)),
        credit: Number(event.credit.toFixed(2)),
        runningBalance: Number(running.toFixed(2)),
      });
    }

    return {
      supplier,
      totalInvoiced: Number(totalInvoiced.toFixed(2)),
      totalPaid: Number(totalPaid.toFixed(2)),
      currentOutstanding: Number(running.toFixed(2)),
      items: statementItems,
    };
  }
}
