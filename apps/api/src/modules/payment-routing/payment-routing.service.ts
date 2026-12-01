import {
  Injectable,
  NotFoundException,
  BadRequestException,
  UnprocessableEntityException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { AuditService } from '../auth/services/audit.service';
import {
  AssignSectionBankAccountsDto,
  AssignSectionCardTerminalsDto,
  UpdateRetailRoutingDto,
  SectionRoutingResponseDto,
  RetailRoutingResponseDto,
  RetailRoutingHistoryResponseDto,
  ResolvedPaymentRoutingResponseDto,
  PaymentMethodQuery,
  RoutingBankAccountItemDto,
  RoutingCardTerminalItemDto,
} from './dto';

@Injectable()
export class PaymentRoutingService {
  private readonly logger = new Logger(PaymentRoutingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private maskAccountNumber(accountNumber: string): string {
    if (!accountNumber) return '••••';
    const clean = accountNumber.trim();
    if (clean.length <= 4) return clean;
    return `•••• •••• ${clean.slice(-4)}`;
  }

  async getAllSectionsRouting(): Promise<SectionRoutingResponseDto[]> {
    const sections = await this.prisma.section.findMany({
      where: {
        code: { in: ['GENTS', 'LADIES', 'WEDDINGS'] },
        isActive: true,
      },
      orderBy: { code: 'asc' },
      include: {
        bankAccountAssignments: {
          where: { isActive: true },
          include: { bankAccount: true },
          orderBy: { isDefault: 'desc' },
        },
        cardTerminalAssignments: {
          where: { isActive: true },
          include: { cardTerminal: true },
          orderBy: { isDefault: 'desc' },
        },
      },
    });

    return sections.map((sec) => this.mapSectionToRoutingDto(sec));
  }

  async getSectionRouting(sectionId: string): Promise<SectionRoutingResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
      include: {
        bankAccountAssignments: {
          where: { isActive: true },
          include: { bankAccount: true },
          orderBy: { isDefault: 'desc' },
        },
        cardTerminalAssignments: {
          where: { isActive: true },
          include: { cardTerminal: true },
          orderBy: { isDefault: 'desc' },
        },
      },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID '${sectionId}' was not found.`);
    }

    return this.mapSectionToRoutingDto(section);
  }

  async assignSectionBankAccounts(
    sectionId: string,
    dto: AssignSectionBankAccountsDto,
    userId?: string,
  ): Promise<SectionRoutingResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID '${sectionId}' was not found.`);
    }

    if (section.code === 'RETAIL') {
      throw new BadRequestException(
        'The Retail section cannot have directly assigned bank accounts. Configure Retail parent routing instead.',
      );
    }

    // Validate all bank accounts exist and are active
    if (dto.bankAccountIds.length > 0) {
      const bankAccounts = await this.prisma.bankAccount.findMany({
        where: { id: { in: dto.bankAccountIds }, isActive: true },
      });

      if (bankAccounts.length !== dto.bankAccountIds.length) {
        throw new BadRequestException(
          'One or more specified bank accounts do not exist or are currently inactive.',
        );
      }
    }

    let defaultId = dto.defaultBankAccountId;
    if (defaultId) {
      if (!dto.bankAccountIds.includes(defaultId)) {
        throw new BadRequestException(
          'The default bank account must be one of the selected assigned accounts.',
        );
      }
    } else if (dto.bankAccountIds.length > 0) {
      // Pick first as default if none specified
      defaultId = dto.bankAccountIds[0];
    }

    await this.prisma.$transaction(async (tx) => {
      // Remove current assignments for section
      await tx.sectionBankAccountAssignment.deleteMany({
        where: { sectionId },
      });

      // Insert new assignments
      for (const baId of dto.bankAccountIds) {
        await tx.sectionBankAccountAssignment.create({
          data: {
            sectionId,
            bankAccountId: baId,
            isDefault: baId === defaultId,
            isActive: true,
            createdById: userId,
          },
        });
      }
    });

    await this.auditService.logEvent({
      action: 'SECTION_PAYMENT_ASSIGNMENT_UPDATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: sectionId,
      targetType: 'SECTION',
      details: {
        sectionCode: section.code,
        assignmentType: 'BANK_ACCOUNT',
        accountCount: dto.bankAccountIds.length,
        defaultBankAccountId: defaultId || null,
      },
    });

    return this.getSectionRouting(sectionId);
  }

  async assignSectionCardTerminals(
    sectionId: string,
    dto: AssignSectionCardTerminalsDto,
    userId?: string,
  ): Promise<SectionRoutingResponseDto> {
    const section = await this.prisma.section.findUnique({
      where: { id: sectionId },
    });

    if (!section) {
      throw new NotFoundException(`Section with ID '${sectionId}' was not found.`);
    }

    if (section.code === 'RETAIL') {
      throw new BadRequestException(
        'The Retail section cannot have directly assigned card terminals. Configure Retail parent routing instead.',
      );
    }

    if (dto.cardTerminalIds.length > 0) {
      const terminals = await this.prisma.cardTerminal.findMany({
        where: { id: { in: dto.cardTerminalIds }, isActive: true },
      });

      if (terminals.length !== dto.cardTerminalIds.length) {
        throw new BadRequestException(
          'One or more specified card terminals do not exist or are currently inactive.',
        );
      }
    }

    let defaultId = dto.defaultCardTerminalId;
    if (defaultId) {
      if (!dto.cardTerminalIds.includes(defaultId)) {
        throw new BadRequestException(
          'The default card terminal must be one of the selected assigned terminals.',
        );
      }
    } else if (dto.cardTerminalIds.length > 0) {
      defaultId = dto.cardTerminalIds[0];
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.sectionCardTerminalAssignment.deleteMany({
        where: { sectionId },
      });

      for (const ctId of dto.cardTerminalIds) {
        await tx.sectionCardTerminalAssignment.create({
          data: {
            sectionId,
            cardTerminalId: ctId,
            isDefault: ctId === defaultId,
            isActive: true,
            createdById: userId,
          },
        });
      }
    });

    await this.auditService.logEvent({
      action: 'SECTION_PAYMENT_ASSIGNMENT_UPDATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: sectionId,
      targetType: 'SECTION',
      details: {
        sectionCode: section.code,
        assignmentType: 'CARD_TERMINAL',
        terminalCount: dto.cardTerminalIds.length,
        defaultCardTerminalId: defaultId || null,
      },
    });

    return this.getSectionRouting(sectionId);
  }

  async getRetailRouting(): Promise<RetailRoutingResponseDto> {
    const retailSection = await this.prisma.section.findUnique({
      where: { code: 'RETAIL' },
    });

    if (!retailSection) {
      throw new NotFoundException('Retail section is not initialized.');
    }

    const setting = await this.prisma.retailPaymentRoutingSetting.findFirst({
      where: { isActive: true },
      include: {
        parentSection: {
          include: {
            bankAccountAssignments: {
              where: { isActive: true },
              include: { bankAccount: true },
              orderBy: { isDefault: 'desc' },
            },
            cardTerminalAssignments: {
              where: { isActive: true },
              include: { cardTerminal: true },
              orderBy: { isDefault: 'desc' },
            },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (!setting || !setting.parentSection) {
      return {
        retailSection: {
          id: retailSection.id,
          code: retailSection.code,
          name: retailSection.name,
        },
        parentSection: null,
        isConfigured: false,
        resolvedBankAccounts: [],
        resolvedCardTerminals: [],
        defaultBankAccount: null,
        defaultCardTerminal: null,
        lastUpdatedAt: null,
      };
    }

    const parentDto = this.mapSectionToRoutingDto(setting.parentSection);

    return {
      retailSection: {
        id: retailSection.id,
        code: retailSection.code,
        name: retailSection.name,
      },
      parentSection: parentDto.section,
      isConfigured: true,
      resolvedBankAccounts: parentDto.bankAccounts,
      resolvedCardTerminals: parentDto.cardTerminals,
      defaultBankAccount: parentDto.defaultBankAccount,
      defaultCardTerminal: parentDto.defaultCardTerminal,
      lastUpdatedAt: setting.updatedAt.toISOString(),
    };
  }

  async getRetailRoutingHistory(): Promise<RetailRoutingHistoryResponseDto[]> {
    const history = await this.prisma.retailPaymentRoutingHistory.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        previousParentSection: true,
        newParentSection: true,
      },
    });

    return history.map((item) => ({
      id: item.id,
      previousParentSection: item.previousParentSection
        ? {
            id: item.previousParentSection.id,
            code: item.previousParentSection.code,
            name: item.previousParentSection.name,
          }
        : null,
      newParentSection: {
        id: item.newParentSection.id,
        code: item.newParentSection.code,
        name: item.newParentSection.name,
      },
      reason: item.reason,
      changedById: item.changedById,
      createdAt: item.createdAt.toISOString(),
    }));
  }

  async updateRetailRouting(
    dto: UpdateRetailRoutingDto,
    userId?: string,
  ): Promise<RetailRoutingResponseDto> {
    const parentSection = await this.prisma.section.findUnique({
      where: { id: dto.parentSectionId },
    });

    if (!parentSection) {
      throw new NotFoundException(`Section with ID '${dto.parentSectionId}' was not found.`);
    }

    if (parentSection.code === 'RETAIL') {
      throw new BadRequestException('The Retail section cannot be configured as its own payment routing parent.');
    }

    if (!['GENTS', 'LADIES', 'WEDDINGS'].includes(parentSection.code)) {
      throw new BadRequestException(
        `Invalid parent section '${parentSection.code}'. Retail payment routing must point to GENTS, LADIES, or WEDDINGS.`,
      );
    }

    if (!parentSection.isActive) {
      throw new BadRequestException(`Selected parent section '${parentSection.name}' is currently inactive.`);
    }

    await this.prisma.$transaction(async (tx) => {
      const existingSetting = await tx.retailPaymentRoutingSetting.findFirst({
        where: { isActive: true },
      });

      const prevParentId = existingSetting ? existingSetting.parentSectionId : null;

      if (existingSetting) {
        await tx.retailPaymentRoutingSetting.update({
          where: { id: existingSetting.id },
          data: {
            parentSectionId: parentSection.id,
            updatedById: userId,
          },
        });
      } else {
        await tx.retailPaymentRoutingSetting.create({
          data: {
            parentSectionId: parentSection.id,
            isActive: true,
            updatedById: userId,
          },
        });
      }

      await tx.retailPaymentRoutingHistory.create({
        data: {
          previousParentSectionId: prevParentId,
          newParentSectionId: parentSection.id,
          reason: dto.reason ? dto.reason.trim() : null,
          changedById: userId,
        },
      });
    });

    await this.auditService.logEvent({
      action: 'RETAIL_PAYMENT_ROUTING_CHANGED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: parentSection.id,
      targetType: 'SECTION',
      details: {
        targetParentCode: parentSection.code,
        targetParentName: parentSection.name,
        reason: dto.reason || null,
      },
    });

    return this.getRetailRouting();
  }

  /**
   * Authoritative backend resolution engine for future POS billing and payment processing.
   * Keeps original sale section distinct from effective payment routing section.
   * 
   * Outstanding Architecture Decisions Note:
   * - TBD-004 / D-015: For invoices containing multi-section items (e.g. Gents + Retail or Ladies + Weddings),
   *   tender settlement and drawer/terminal distribution policy is pending confirmation.
   *   This resolver handles single-section routing deterministically.
   */
  async resolvePaymentConfiguration(
    sectionId: string,
    paymentMethod: PaymentMethodQuery = PaymentMethodQuery.ANY,
  ): Promise<ResolvedPaymentRoutingResponseDto> {
    const originalSection = await this.prisma.section.findUnique({
      where: { id: sectionId },
    });

    if (!originalSection) {
      throw new NotFoundException(`Section with ID '${sectionId}' was not found.`);
    }

    if (!originalSection.isActive) {
      throw new BadRequestException(`Section '${originalSection.name}' is currently inactive.`);
    }

    let effectiveSection = originalSection;
    let isRouted = false;

    if (originalSection.code === 'RETAIL') {
      const retailSetting = await this.prisma.retailPaymentRoutingSetting.findFirst({
        where: { isActive: true },
        include: { parentSection: true },
      });

      if (!retailSetting || !retailSetting.parentSection || !retailSetting.parentSection.isActive) {
        throw new UnprocessableEntityException(
          'Retail section payment routing is not configured or parent section is inactive. Please configure Retail parent routing in settings.',
        );
      }

      effectiveSection = retailSetting.parentSection;
      isRouted = true;
    }

    const sectionWithAssignments = await this.prisma.section.findUnique({
      where: { id: effectiveSection.id },
      include: {
        bankAccountAssignments: {
          where: { isActive: true, bankAccount: { isActive: true } },
          include: { bankAccount: true },
          orderBy: { isDefault: 'desc' },
        },
        cardTerminalAssignments: {
          where: { isActive: true, cardTerminal: { isActive: true } },
          include: { cardTerminal: true },
          orderBy: { isDefault: 'desc' },
        },
      },
    });

    if (!sectionWithAssignments) {
      throw new NotFoundException(`Effective routing section '${effectiveSection.name}' was not found.`);
    }

    const routingDto = this.mapSectionToRoutingDto(sectionWithAssignments);

    if (paymentMethod === PaymentMethodQuery.BANK_TRANSFER) {
      if (routingDto.bankAccounts.length === 0) {
        throw new UnprocessableEntityException(
          `Section '${effectiveSection.name}' (effective for ${originalSection.name}) has no active bank accounts configured for bank transfer settlement.`,
        );
      }
    } else if (paymentMethod === PaymentMethodQuery.CARD) {
      if (routingDto.cardTerminals.length === 0) {
        throw new UnprocessableEntityException(
          `Section '${effectiveSection.name}' (effective for ${originalSection.name}) has no active card terminals configured for card payment settlement.`,
        );
      }
    }

    return {
      originalSection: {
        id: originalSection.id,
        code: originalSection.code,
        name: originalSection.name,
      },
      effectiveSection: {
        id: effectiveSection.id,
        code: effectiveSection.code,
        name: effectiveSection.name,
      },
      isRouted,
      bankAccounts: routingDto.bankAccounts,
      cardTerminals: routingDto.cardTerminals,
      defaultBankAccount: routingDto.defaultBankAccount,
      defaultCardTerminal: routingDto.defaultCardTerminal,
    };
  }

  private mapSectionToRoutingDto(sec: any): SectionRoutingResponseDto {
    const bankAccounts: RoutingBankAccountItemDto[] = (sec.bankAccountAssignments || [])
      .filter((sa: any) => sa.bankAccount && sa.bankAccount.isActive)
      .map((sa: any) => ({
        id: sa.bankAccount.id,
        accountAlias: sa.bankAccount.accountAlias,
        bankName: sa.bankAccount.bankName,
        accountHolderName: sa.bankAccount.accountHolderName,
        accountNumberMasked: this.maskAccountNumber(sa.bankAccount.accountNumber),
        branch: sa.bankAccount.branch,
        currency: sa.bankAccount.currency,
        isActive: sa.bankAccount.isActive,
        isDefault: sa.isDefault,
      }));

    const cardTerminals: RoutingCardTerminalItemDto[] = (sec.cardTerminalAssignments || [])
      .filter((sa: any) => sa.cardTerminal && sa.cardTerminal.isActive)
      .map((sa: any) => ({
        id: sa.cardTerminal.id,
        terminalCode: sa.cardTerminal.terminalCode,
        terminalName: sa.cardTerminal.terminalName,
        provider: sa.cardTerminal.provider,
        model: sa.cardTerminal.model,
        tid: sa.cardTerminal.tid,
        isActive: sa.cardTerminal.isActive,
        isDefault: sa.isDefault,
      }));

    const defaultBankAccount = bankAccounts.find((ba) => ba.isDefault) || bankAccounts[0] || null;
    const defaultCardTerminal = cardTerminals.find((ct) => ct.isDefault) || cardTerminals[0] || null;

    return {
      section: {
        id: sec.id,
        code: sec.code,
        name: sec.name,
      },
      bankAccounts,
      cardTerminals,
      defaultBankAccount,
      defaultCardTerminal,
    };
  }
}
