import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import {
  CreateBankAccountDto,
  UpdateBankAccountDto,
  BankAccountFilterDto,
  ChangeBankAccountStatusDto,
  BankAccountResponseDto,
  PaginatedBankAccountsResponseDto,
} from './dto';

@Injectable()
export class BankAccountsService {
  private readonly logger = new Logger(BankAccountsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  public maskAccountNumber(accountNumber: string): string {
    if (!accountNumber) return '••••';
    const clean = accountNumber.trim();
    if (clean.length <= 4) return clean;
    const last4 = clean.slice(-4);
    return `•••• •••• ${last4}`;
  }

  async findAll(filter: BankAccountFilterDto): Promise<PaginatedBankAccountsResponseDto> {
    const { search, isActive, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { accountAlias: { contains: term, mode: 'insensitive' } },
        { bankName: { contains: term, mode: 'insensitive' } },
        { accountHolderName: { contains: term, mode: 'insensitive' } },
        { branch: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, accounts] = await Promise.all([
      this.prisma.bankAccount.count({ where }),
      this.prisma.bankAccount.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          sectionAssignments: {
            where: { isActive: true },
            include: { section: true },
          },
          settlementTerminals: {
            where: { isActive: true },
            select: { id: true },
          },
        },
      }),
    ]);

    const data: BankAccountResponseDto[] = accounts.map((acc) => this.mapToResponseDto(acc));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async findById(id: string): Promise<BankAccountResponseDto> {
    const acc = await this.prisma.bankAccount.findUnique({
      where: { id },
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
        settlementTerminals: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    if (!acc) {
      throw new NotFoundException(`Bank account with ID '${id}' was not found.`);
    }

    return this.mapToResponseDto(acc);
  }

  async create(dto: CreateBankAccountDto, userId?: string): Promise<BankAccountResponseDto> {
    // Check for alias uniqueness or duplicate account number under same bank
    const duplicate = await this.prisma.bankAccount.findFirst({
      where: {
        bankName: { equals: dto.bankName.trim(), mode: 'insensitive' },
        accountNumber: dto.accountNumber.trim(),
      },
    });

    if (duplicate) {
      throw new ConflictException(
        `A bank account with number '...${dto.accountNumber.slice(-4)}' at ${dto.bankName} already exists.`,
      );
    }

    const created = await this.prisma.bankAccount.create({
      data: {
        accountAlias: dto.accountAlias.trim(),
        bankName: dto.bankName.trim(),
        accountHolderName: dto.accountHolderName.trim(),
        accountNumber: dto.accountNumber.trim(),
        branch: dto.branch ? dto.branch.trim() : null,
        currency: dto.currency ? dto.currency.trim().toUpperCase() : 'LKR',
        notes: dto.notes ? dto.notes.trim() : null,
        createdById: userId,
        isActive: true,
      },
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
        settlementTerminals: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'BANK_ACCOUNT_CREATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: created.id,
      targetType: 'BANK_ACCOUNT',
      details: {
        accountAlias: created.accountAlias,
        bankName: created.bankName,
        accountHolderName: created.accountHolderName,
        accountNumberMasked: this.maskAccountNumber(created.accountNumber),
        currency: created.currency,
      },
    });

    return this.mapToResponseDto(created);
  }

  async update(id: string, dto: UpdateBankAccountDto, userId?: string): Promise<BankAccountResponseDto> {
    const existing = await this.prisma.bankAccount.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Bank account with ID '${id}' was not found.`);
    }

    const dataToUpdate: any = {
      updatedById: userId,
    };

    if (dto.accountAlias !== undefined) dataToUpdate.accountAlias = dto.accountAlias.trim();
    if (dto.bankName !== undefined) dataToUpdate.bankName = dto.bankName.trim();
    if (dto.accountHolderName !== undefined) dataToUpdate.accountHolderName = dto.accountHolderName.trim();
    if (dto.branch !== undefined) dataToUpdate.branch = dto.branch ? dto.branch.trim() : null;
    if (dto.currency !== undefined) dataToUpdate.currency = dto.currency.trim().toUpperCase();
    if (dto.notes !== undefined) dataToUpdate.notes = dto.notes ? dto.notes.trim() : null;

    if (dto.accountNumber && dto.accountNumber.trim().length > 0) {
      const cleanAccNo = dto.accountNumber.trim();
      // Check duplicate
      const duplicate = await this.prisma.bankAccount.findFirst({
        where: {
          id: { not: id },
          bankName: { equals: (dto.bankName || existing.bankName).trim(), mode: 'insensitive' },
          accountNumber: cleanAccNo,
        },
      });
      if (duplicate) {
        throw new ConflictException(
          `Another bank account with number '...${cleanAccNo.slice(-4)}' already exists.`,
        );
      }
      dataToUpdate.accountNumber = cleanAccNo;
    }

    const updated = await this.prisma.bankAccount.update({
      where: { id },
      data: dataToUpdate,
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
        settlementTerminals: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'BANK_ACCOUNT_UPDATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'BANK_ACCOUNT',
      details: {
        accountAlias: updated.accountAlias,
        bankName: updated.bankName,
        accountNumberMasked: this.maskAccountNumber(updated.accountNumber),
      },
    });

    return this.mapToResponseDto(updated);
  }

  async changeStatus(
    id: string,
    dto: ChangeBankAccountStatusDto,
    userId?: string,
  ): Promise<BankAccountResponseDto> {
    const existing = await this.prisma.bankAccount.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Bank account with ID '${id}' was not found.`);
    }

    const updated = await this.prisma.bankAccount.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: userId,
      },
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
        settlementTerminals: {
          where: { isActive: true },
          select: { id: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'BANK_ACCOUNT_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'BANK_ACCOUNT',
      details: {
        accountAlias: updated.accountAlias,
        previousStatus: existing.isActive,
        newStatus: updated.isActive,
        reason: dto.reason || null,
      },
    });

    return this.mapToResponseDto(updated);
  }

  async delete(id: string, userId?: string): Promise<{ success: boolean; message: string }> {
    const existing = await this.prisma.bankAccount.findUnique({
      where: { id },
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
        settlementTerminals: {
          where: { isActive: true },
          select: { id: true, terminalCode: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Bank account with ID '${id}' was not found.`);
    }

    if (existing.sectionAssignments.length > 0) {
      const sectionNames = existing.sectionAssignments.map((a) => a.section.name).join(', ');
      throw new ConflictException(
        `Cannot delete bank account '${existing.accountAlias}' because it is assigned to: ${sectionNames}. Remove section assignments or deactivate account instead.`,
      );
    }

    if (existing.settlementTerminals.length > 0) {
      const terminals = existing.settlementTerminals.map((t) => t.terminalCode).join(', ');
      throw new ConflictException(
        `Cannot delete bank account '${existing.accountAlias}' because it is referenced as settlement account for terminals: ${terminals}. Update terminal settlement accounts first.`,
      );
    }

    await this.prisma.bankAccount.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'BANK_ACCOUNT_DELETED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: id,
      targetType: 'BANK_ACCOUNT',
      details: {
        accountAlias: existing.accountAlias,
        bankName: existing.bankName,
      },
    });

    return {
      success: true,
      message: `Bank account '${existing.accountAlias}' was deleted successfully.`,
    };
  }

  private mapToResponseDto(acc: any): BankAccountResponseDto {
    const assignedSections = (acc.sectionAssignments || []).map((sa: any) => ({
      id: sa.section.id,
      code: sa.section.code,
      name: sa.section.name,
      isDefault: sa.isDefault,
    }));

    return {
      id: acc.id,
      accountAlias: acc.accountAlias,
      bankName: acc.bankName,
      accountHolderName: acc.accountHolderName,
      accountNumberMasked: this.maskAccountNumber(acc.accountNumber),
      branch: acc.branch,
      currency: acc.currency,
      isActive: acc.isActive,
      notes: acc.notes,
      assignedSections,
      linkedTerminalCount: acc.settlementTerminals ? acc.settlementTerminals.length : 0,
      createdAt: acc.createdAt.toISOString(),
      updatedAt: acc.updatedAt.toISOString(),
    };
  }
}
