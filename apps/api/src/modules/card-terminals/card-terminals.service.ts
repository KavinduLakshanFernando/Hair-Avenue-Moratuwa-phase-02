import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import {
  CreateCardTerminalDto,
  UpdateCardTerminalDto,
  CardTerminalFilterDto,
  ChangeCardTerminalStatusDto,
  CardTerminalResponseDto,
  PaginatedCardTerminalsResponseDto,
} from './dto';

@Injectable()
export class CardTerminalsService {
  private readonly logger = new Logger(CardTerminalsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async findAll(filter: CardTerminalFilterDto): Promise<PaginatedCardTerminalsResponseDto> {
    const { search, provider, isActive, page = 1, limit = 20 } = filter;
    const skip = (page - 1) * limit;

    const where: any = {};

    if (typeof isActive === 'boolean') {
      where.isActive = isActive;
    }

    if (provider && provider.trim().length > 0) {
      where.provider = { equals: provider.trim(), mode: 'insensitive' };
    }

    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { terminalCode: { contains: term, mode: 'insensitive' } },
        { terminalName: { contains: term, mode: 'insensitive' } },
        { provider: { contains: term, mode: 'insensitive' } },
        { model: { contains: term, mode: 'insensitive' } },
        { serialNumber: { contains: term, mode: 'insensitive' } },
        { tid: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [total, terminals] = await Promise.all([
      this.prisma.cardTerminal.count({ where }),
      this.prisma.cardTerminal.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          settlementBankAccount: true,
          sectionAssignments: {
            where: { isActive: true },
            include: { section: true },
          },
        },
      }),
    ]);

    const data: CardTerminalResponseDto[] = terminals.map((term) => this.mapToResponseDto(term));

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async findById(id: string): Promise<CardTerminalResponseDto> {
    const term = await this.prisma.cardTerminal.findUnique({
      where: { id },
      include: {
        settlementBankAccount: true,
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
      },
    });

    if (!term) {
      throw new NotFoundException(`Card terminal with ID '${id}' was not found.`);
    }

    return this.mapToResponseDto(term);
  }

  async create(dto: CreateCardTerminalDto, userId?: string): Promise<CardTerminalResponseDto> {
    const cleanCode = dto.terminalCode.trim().toUpperCase();

    const existingCode = await this.prisma.cardTerminal.findFirst({
      where: { terminalCode: { equals: cleanCode, mode: 'insensitive' } },
    });

    if (existingCode) {
      throw new ConflictException(`A card terminal with code '${cleanCode}' already exists.`);
    }

    if (dto.settlementBankAccountId) {
      const bankAccount = await this.prisma.bankAccount.findUnique({
        where: { id: dto.settlementBankAccountId },
      });
      if (!bankAccount) {
        throw new BadRequestException(
          `Settlement bank account with ID '${dto.settlementBankAccountId}' does not exist.`,
        );
      }
    }

    const created = await this.prisma.cardTerminal.create({
      data: {
        terminalCode: cleanCode,
        terminalName: dto.terminalName.trim(),
        provider: dto.provider.trim(),
        model: dto.model ? dto.model.trim() : null,
        serialNumber: dto.serialNumber ? dto.serialNumber.trim() : null,
        tid: dto.tid ? dto.tid.trim() : null,
        settlementBankAccountId: dto.settlementBankAccountId || null,
        notes: dto.notes ? dto.notes.trim() : null,
        createdById: userId,
        isActive: true,
      },
      include: {
        settlementBankAccount: true,
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_CREATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: created.id,
      targetType: 'CARD_TERMINAL',
      details: {
        terminalCode: created.terminalCode,
        terminalName: created.terminalName,
        provider: created.provider,
        tid: created.tid,
      },
    });

    return this.mapToResponseDto(created);
  }

  async update(id: string, dto: UpdateCardTerminalDto, userId?: string): Promise<CardTerminalResponseDto> {
    const existing = await this.prisma.cardTerminal.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Card terminal with ID '${id}' was not found.`);
    }

    const dataToUpdate: any = {
      updatedById: userId,
    };

    if (dto.terminalCode !== undefined) {
      const cleanCode = dto.terminalCode.trim().toUpperCase();
      const duplicate = await this.prisma.cardTerminal.findFirst({
        where: {
          id: { not: id },
          terminalCode: { equals: cleanCode, mode: 'insensitive' },
        },
      });
      if (duplicate) {
        throw new ConflictException(`A card terminal with code '${cleanCode}' already exists.`);
      }
      dataToUpdate.terminalCode = cleanCode;
    }

    if (dto.terminalName !== undefined) dataToUpdate.terminalName = dto.terminalName.trim();
    if (dto.provider !== undefined) dataToUpdate.provider = dto.provider.trim();
    if (dto.model !== undefined) dataToUpdate.model = dto.model ? dto.model.trim() : null;
    if (dto.serialNumber !== undefined) dataToUpdate.serialNumber = dto.serialNumber ? dto.serialNumber.trim() : null;
    if (dto.tid !== undefined) dataToUpdate.tid = dto.tid ? dto.tid.trim() : null;
    if (dto.notes !== undefined) dataToUpdate.notes = dto.notes ? dto.notes.trim() : null;

    if (dto.settlementBankAccountId !== undefined) {
      if (dto.settlementBankAccountId === null || dto.settlementBankAccountId === '') {
        dataToUpdate.settlementBankAccountId = null;
      } else {
        const bankAccount = await this.prisma.bankAccount.findUnique({
          where: { id: dto.settlementBankAccountId },
        });
        if (!bankAccount) {
          throw new BadRequestException(
            `Settlement bank account with ID '${dto.settlementBankAccountId}' does not exist.`,
          );
        }
        dataToUpdate.settlementBankAccountId = dto.settlementBankAccountId;
      }
    }

    const updated = await this.prisma.cardTerminal.update({
      where: { id },
      data: dataToUpdate,
      include: {
        settlementBankAccount: true,
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_UPDATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'CARD_TERMINAL',
      details: {
        terminalCode: updated.terminalCode,
        terminalName: updated.terminalName,
        provider: updated.provider,
      },
    });

    return this.mapToResponseDto(updated);
  }

  async changeStatus(
    id: string,
    dto: ChangeCardTerminalStatusDto,
    userId?: string,
  ): Promise<CardTerminalResponseDto> {
    const existing = await this.prisma.cardTerminal.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Card terminal with ID '${id}' was not found.`);
    }

    const updated = await this.prisma.cardTerminal.update({
      where: { id },
      data: {
        isActive: dto.isActive,
        updatedById: userId,
      },
      include: {
        settlementBankAccount: true,
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
      },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_STATUS_CHANGED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'CARD_TERMINAL',
      details: {
        terminalCode: updated.terminalCode,
        previousStatus: existing.isActive,
        newStatus: updated.isActive,
        reason: dto.reason || null,
      },
    });

    return this.mapToResponseDto(updated);
  }

  async delete(id: string, userId?: string): Promise<{ success: boolean; message: string }> {
    const existing = await this.prisma.cardTerminal.findUnique({
      where: { id },
      include: {
        sectionAssignments: {
          where: { isActive: true },
          include: { section: true },
        },
      },
    });

    if (!existing) {
      throw new NotFoundException(`Card terminal with ID '${id}' was not found.`);
    }

    if (existing.sectionAssignments.length > 0) {
      const sectionNames = existing.sectionAssignments.map((a) => a.section.name).join(', ');
      throw new ConflictException(
        `Cannot delete card terminal '${existing.terminalCode}' because it is assigned to sections: ${sectionNames}. Unassign terminal first.`,
      );
    }

    await this.prisma.cardTerminal.delete({
      where: { id },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_DELETED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: id,
      targetType: 'CARD_TERMINAL',
      details: {
        terminalCode: existing.terminalCode,
        terminalName: existing.terminalName,
      },
    });

    return {
      success: true,
      message: `Card terminal '${existing.terminalCode}' was deleted successfully.`,
    };
  }

  private mapToResponseDto(term: any): CardTerminalResponseDto {
    const assignedSections = (term.sectionAssignments || []).map((sa: any) => ({
      id: sa.section.id,
      code: sa.section.code,
      name: sa.section.name,
      isDefault: sa.isDefault,
    }));

    let settlementBankAccount = null;
    if (term.settlementBankAccount) {
      const sba = term.settlementBankAccount;
      const cleanAcc = sba.accountNumber ? sba.accountNumber.trim() : '';
      const masked = cleanAcc.length <= 4 ? cleanAcc : `•••• •••• ${cleanAcc.slice(-4)}`;
      settlementBankAccount = {
        id: sba.id,
        accountAlias: sba.accountAlias,
        bankName: sba.bankName,
        accountNumberMasked: masked,
      };
    }

    return {
      id: term.id,
      terminalCode: term.terminalCode,
      terminalName: term.terminalName,
      provider: term.provider,
      model: term.model,
      serialNumber: term.serialNumber,
      tid: term.tid,
      settlementBankAccountId: term.settlementBankAccountId,
      settlementBankAccount,
      isActive: term.isActive,
      notes: term.notes,
      assignedSections,
      createdAt: term.createdAt.toISOString(),
      updatedAt: term.updatedAt.toISOString(),
    };
  }
}
