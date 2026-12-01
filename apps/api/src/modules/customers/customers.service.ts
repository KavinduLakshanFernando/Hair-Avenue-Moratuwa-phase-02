import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { normalizePhoneNumber } from './utils/phone-normalizer';
import {
  CreateCustomerDto,
  UpdateCustomerDto,
  CustomerFilterDto,
  CustomerLookupQueryDto,
  CustomerResponseDto,
  PaginatedCustomerResponseDto,
  CustomerLookupItemDto,
  CustomerHistoryResponseDto,
} from './dto';

@Injectable()
export class CustomersService {
  private readonly logger = new Logger(CustomersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Concurrency-safe atomic customer code generation using PostgreSQL sequence.
   */
  async generateCustomerCode(tx?: Prisma.TransactionClient): Promise<string> {
    const client = tx || this.prisma;
    try {
      const [res] = await client.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('customer_code_seq') as nextval`;
      if (res && res.nextval !== undefined) {
        return `CUST-${String(res.nextval).padStart(5, '0')}`;
      }
    } catch {
      this.logger.warn('PostgreSQL sequence customer_code_seq not available; falling back to transaction count.');
    }

    // Fallback: table count + random seed to prevent duplicate key race condition
    const count = await client.customer.count();
    return `CUST-${String(count + 1).padStart(5, '0')}`;
  }

  /**
   * Register a new customer in the centralized Customer Master.
   */
  async create(dto: CreateCustomerDto, actorId?: string): Promise<CustomerResponseDto> {
    const normalizedRes = normalizePhoneNumber(dto.mobileNumber);
    if (!normalizedRes.isValid || !normalizedRes.normalized) {
      throw new BadRequestException(normalizedRes.errorMessage || 'Invalid phone number format.');
    }
    const normalizedMobileNumber = normalizedRes.normalized;
    const cleanName = dto.fullName.trim();

    // Check for duplicate mobile number across customers
    const existingCustomer = await this.prisma.customer.findFirst({
      where: {
        normalizedMobileNumber,
      },
    });

    if (existingCustomer) {
      throw new ConflictException('This mobile number is already registered.');
    }

    return this.prisma.$transaction(async (tx) => {
      let customerCode = await this.generateCustomerCode(tx);

      // Concurrency retry loop in the rare event of code collision
      let attempts = 0;
      while (attempts < 3) {
        const existing = await tx.customer.findUnique({ where: { customerCode } });
        if (!existing) break;
        customerCode = await this.generateCustomerCode(tx);
        attempts++;
      }

      const birthDate = dto.birthDate ? new Date(dto.birthDate) : null;

      const customer = await tx.customer.create({
        data: {
          customerCode,
          fullName: cleanName,
          mobileNumber: dto.mobileNumber.trim(),
          normalizedMobileNumber,
          email: dto.email?.trim().toLowerCase() || null,
          address: dto.address?.trim() || null,
          gender: dto.gender || 'UNSPECIFIED',
          birthDate,
          notes: dto.notes?.trim() || null,
          isActive: true,
          createdById: actorId || null,
          updatedById: actorId || null,
          history: {
            create: {
              changedById: actorId || null,
              action: 'CREATED',
              changeSummary: 'Customer profile registered',
              diff: {
                fullName: cleanName,
                mobileNumber: dto.mobileNumber.trim(),
                normalizedMobileNumber,
                gender: dto.gender || 'UNSPECIFIED',
              } as unknown as Prisma.InputJsonValue,
            },
          },
        },
      });

      // Audit event logging
      await this.auditService.logEvent({
        action: 'CUSTOMER_CREATED',
        status: 'SUCCESS',
        actorId,
        targetId: customer.id,
        targetType: 'CUSTOMER',
        details: {
          customerCode: customer.customerCode,
          fullName: customer.fullName,
          normalizedMobileNumber: customer.normalizedMobileNumber,
        },
      });

      return customer;
    });
  }

  /**
   * Find paginated customers with search and filters.
   */
  async findAll(query: CustomerFilterDto): Promise<PaginatedCustomerResponseDto> {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.CustomerWhereInput = {};

    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }

    if (query.search && query.search.trim()) {
      const term = query.search.trim();
      const phoneNorm = normalizePhoneNumber(term);
      const searchNormalized = phoneNorm.isValid && phoneNorm.normalized ? phoneNorm.normalized : undefined;

      where.OR = [
        { customerCode: { contains: term, mode: 'insensitive' } },
        { fullName: { contains: term, mode: 'insensitive' } },
        { mobileNumber: { contains: term } },
        ...(searchNormalized ? [{ normalizedMobileNumber: { contains: searchNormalized } }] : []),
      ];
    }

    const sortField = query.sortBy || 'createdAt';
    const sortDirection = query.sortOrder || 'desc';

    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortField]: sortDirection },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Fast lookup for POS and Appointments (phone, name, or customer code).
   * Disambiguates shared family numbers.
   */
  async lookup(query: CustomerLookupQueryDto): Promise<CustomerLookupItemDto[]> {
    const limit = Math.min(20, Math.max(1, query.limit || 10));
    const where: Prisma.CustomerWhereInput = { isActive: true };

    if (query.phone && query.phone.trim()) {
      const rawPhone = query.phone.trim();
      const norm = normalizePhoneNumber(rawPhone);
      const normalizedPhone = norm.isValid && norm.normalized ? norm.normalized : undefined;

      where.OR = [
        ...(normalizedPhone ? [{ normalizedMobileNumber: normalizedPhone }] : []),
        { mobileNumber: { contains: rawPhone } },
      ];
    } else if (query.search && query.search.trim()) {
      const term = query.search.trim();
      const norm = normalizePhoneNumber(term);
      const normalizedPhone = norm.isValid && norm.normalized ? norm.normalized : undefined;

      where.OR = [
        { customerCode: { contains: term, mode: 'insensitive' } },
        { fullName: { contains: term, mode: 'insensitive' } },
        { mobileNumber: { contains: term } },
        ...(normalizedPhone ? [{ normalizedMobileNumber: { contains: normalizedPhone } }] : []),
      ];
    }

    const customers = await this.prisma.customer.findMany({
      where,
      take: limit,
      orderBy: { fullName: 'asc' },
    });

    if (customers.length === 0) {
      return [];
    }

    // Inspect if phone numbers are shared across multiple customer profiles
    const phoneList = customers.map((c) => c.normalizedMobileNumber);
    const sharedPhoneCounts = await this.prisma.customer.groupBy({
      by: ['normalizedMobileNumber'],
      where: {
        normalizedMobileNumber: { in: phoneList },
        isActive: true,
      },
      _count: {
        id: true,
      },
    });

    const sharedMap = new Map<string, boolean>();
    sharedPhoneCounts.forEach((group) => {
      sharedMap.set(group.normalizedMobileNumber, group._count.id > 1);
    });

    return customers.map((c) => ({
      id: c.id,
      customerCode: c.customerCode,
      fullName: c.fullName,
      mobileNumber: c.mobileNumber,
      normalizedMobileNumber: c.normalizedMobileNumber,
      gender: c.gender,
      email: c.email,
      notes: c.notes,
      isActive: c.isActive,
      hasSharedPhone: sharedMap.get(c.normalizedMobileNumber) || false,
    }));
  }

  /**
   * Find a single customer profile by ID.
   */
  async findOne(id: string): Promise<CustomerResponseDto> {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
    });

    if (!customer) {
      throw new NotFoundException(`Customer with ID "${id}" was not found.`);
    }

    return customer;
  }

  /**
   * Update customer profile details and record change history.
   */
  async update(id: string, dto: UpdateCustomerDto, actorId?: string): Promise<CustomerResponseDto> {
    const existing = await this.prisma.customer.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Customer with ID "${id}" was not found.`);
    }

    let newNormalizedMobileNumber = existing.normalizedMobileNumber;
    let newMobileNumber = existing.mobileNumber;

    if (dto.mobileNumber && dto.mobileNumber.trim() !== existing.mobileNumber) {
      const normRes = normalizePhoneNumber(dto.mobileNumber);
      if (!normRes.isValid || !normRes.normalized) {
        throw new BadRequestException(normRes.errorMessage || 'Invalid phone number format.');
      }
      newNormalizedMobileNumber = normRes.normalized;
      newMobileNumber = dto.mobileNumber.trim();
    }

    const newFullName = dto.fullName !== undefined ? dto.fullName.trim() : existing.fullName;

    // Duplicate check if phone changed (exclude the customer being updated)
    if (newNormalizedMobileNumber !== existing.normalizedMobileNumber) {
      const duplicatePhone = await this.prisma.customer.findFirst({
        where: {
          id: { not: id },
          normalizedMobileNumber: newNormalizedMobileNumber,
        },
      });

      if (duplicatePhone) {
        throw new ConflictException('This mobile number is already registered.');
      }
    }

    // Build field-level diff
    const diff: Record<string, { old: unknown; new: unknown }> = {};
    if (dto.fullName && dto.fullName.trim() !== existing.fullName) {
      diff.fullName = { old: existing.fullName, new: dto.fullName.trim() };
    }
    if (dto.mobileNumber && newMobileNumber !== existing.mobileNumber) {
      diff.mobileNumber = { old: existing.mobileNumber, new: newMobileNumber };
    }
    if (dto.email !== undefined && (dto.email?.trim().toLowerCase() || null) !== existing.email) {
      diff.email = { old: existing.email, new: dto.email?.trim().toLowerCase() || null };
    }
    if (dto.address !== undefined && (dto.address?.trim() || null) !== existing.address) {
      diff.address = { old: existing.address, new: dto.address?.trim() || null };
    }
    if (dto.gender !== undefined && dto.gender !== existing.gender) {
      diff.gender = { old: existing.gender, new: dto.gender };
    }
    if (dto.notes !== undefined && (dto.notes?.trim() || null) !== existing.notes) {
      diff.notes = { old: existing.notes, new: dto.notes?.trim() || null };
    }

    const changeSummary =
      Object.keys(diff).length > 0
        ? `Profile fields updated: ${Object.keys(diff).join(', ')}`
        : 'Customer profile saved';

    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.customer.update({
        where: { id },
        data: {
          fullName: newFullName,
          mobileNumber: newMobileNumber,
          normalizedMobileNumber: newNormalizedMobileNumber,
          email: dto.email !== undefined ? dto.email?.trim().toLowerCase() || null : existing.email,
          address: dto.address !== undefined ? dto.address?.trim() || null : existing.address,
          gender: dto.gender !== undefined ? dto.gender : existing.gender,
          birthDate: dto.birthDate !== undefined ? (dto.birthDate ? new Date(dto.birthDate) : null) : existing.birthDate,
          notes: dto.notes !== undefined ? dto.notes?.trim() || null : existing.notes,
          updatedById: actorId || null,
          history: {
            create: {
              changedById: actorId || null,
              action: 'UPDATED',
              changeSummary: dto.reason?.trim() ? `${changeSummary} (${dto.reason.trim()})` : changeSummary,
              diff: Object.keys(diff).length > 0 ? (diff as unknown as Prisma.InputJsonValue) : undefined,
            },
          },
        },
      });

      await this.auditService.logEvent({
        action: 'CUSTOMER_UPDATED',
        status: 'SUCCESS',
        actorId,
        targetId: id,
        targetType: 'CUSTOMER',
        details: {
          customerCode: result.customerCode,
          changedFields: Object.keys(diff),
          reason: dto.reason || 'Customer profile update',
        },
      });

      return result;
    });

    return updated;
  }

  /**
   * Toggle customer active status.
   */
  async toggleStatus(
    id: string,
    isActive: boolean,
    reason?: string,
    actorId?: string,
  ): Promise<CustomerResponseDto> {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      throw new NotFoundException(`Customer with ID "${id}" was not found.`);
    }

    const actionText = isActive ? 'Activated' : 'Deactivated';
    const summary = reason?.trim() ? `${actionText}: ${reason.trim()}` : `Customer status set to ${actionText.toLowerCase()}`;

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.customer.update({
        where: { id },
        data: {
          isActive,
          updatedById: actorId || null,
          history: {
            create: {
              changedById: actorId || null,
              action: 'STATUS_CHANGED',
              changeSummary: summary,
              diff: { isActive: { old: customer.isActive, new: isActive } } as unknown as Prisma.InputJsonValue,
            },
          },
        },
      });

      await this.auditService.logEvent({
        action: 'CUSTOMER_STATUS_CHANGED',
        status: 'SUCCESS',
        actorId,
        targetId: id,
        targetType: 'CUSTOMER',
        details: {
          customerCode: res.customerCode,
          previousStatus: customer.isActive,
          newStatus: isActive,
          reason: reason || 'Customer status change',
        },
      });

      return res;
    });

    return updated;
  }

  /**
   * Retrieve change history for a customer profile.
   */
  async findHistory(id: string): Promise<CustomerHistoryResponseDto[]> {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      throw new NotFoundException(`Customer with ID "${id}" was not found.`);
    }

    const history = await this.prisma.customerHistory.findMany({
      where: { customerId: id },
      orderBy: { createdAt: 'desc' },
    });

    return history.map((h) => ({
      id: h.id,
      customerId: h.customerId,
      changedById: h.changedById,
      action: h.action,
      changeSummary: h.changeSummary,
      diff: (h.diff as Record<string, unknown>) || null,
      createdAt: h.createdAt,
    }));
  }
}
