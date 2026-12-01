import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Prisma,
  CashDrawerMovementType,
  CashDrawerSessionStatus,
  CashDrawerMovement,
  CashDrawerCountEventType,
  PaymentMethod,
  PaymentStatus,
  CardTerminalReconciliationStatus,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { readCashDrawerConfig } from './cash-drawer.config';
import { assertCountedTotalMatches } from './utils/cash-drawer-denomination.util';
import { buildCashDrawerSessionSummary } from './utils/cash-drawer-session-summary.util';
import {
  OpenCashDrawerDto,
  RecordCashMovementDto,
  CloseCashDrawerDto,
  ManagerCloseCashDrawerDto,
  CashDrawerFilterDto,
  CashDrawerSessionResponseDto,
  CashDrawerMovementResponseDto,
  CashDrawerBalanceResponseDto,
  CashDrawerCurrentResponseDto,
  CashDrawerReconciliationResponseDto,
  PaginatedSessionsResponseDto,
  CashDrawerConfigResponseDto,
  CashDrawerSessionSummaryResponseDto,
  CashDrawerMovementLedgerFilterDto,
  PaginatedMovementLedgerResponseDto,
  CashDrawerMovementLedgerItemDto,
  RecordCashCountDto,
  CashDrawerCountEventResponseDto,
} from './dto';
import type { SubmitCardTerminalReconciliationDto } from './dto/submit-card-terminal-reconciliation.dto';
import { ReviewCardTerminalReconciliationDto } from './dto/review-card-terminal-reconciliation.dto';
import type { CardTerminalReconciliationResponseDto } from './dto/card-terminal-reconciliation-response.dto';

@Injectable()
export class CashDrawerService {
  private readonly logger = new Logger(CashDrawerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {}

  getDrawerPolicy(): CashDrawerConfigResponseDto {
    return readCashDrawerConfig(this.configService);
  }

  /**
   * Helper to format UserAccount summary
   */
  private formatUser(user?: { id: string; fullName: string; username: string } | null) {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      username: user.username,
    };
  }

  /**
   * Helper to format movement record
   */
  private formatMovement(m: any): CashDrawerMovementResponseDto {
    const createdAtStr =
      m.createdAt instanceof Date
        ? m.createdAt.toISOString()
        : m.createdAt
        ? new Date(m.createdAt).toISOString()
        : new Date().toISOString();

    return {
      id: m.id || '',
      movementNumber: m.movementNumber || '',
      sessionId: m.sessionId || '',
      type: m.type,
      amount: Number(m.amount),
      signedAmount: Number(m.signedAmount || (m.type === CashDrawerMovementType.CASH_IN ? m.amount : -Number(m.amount))),
      operator: this.formatUser(m.operator) || { id: '', fullName: 'System', username: 'system' },
      reason: m.reason || '',
      reference: m.reference || null,
      sourceType: m.sourceType || 'MANUAL',
      sourceReference: m.sourceReference || null,
      createdAt: createdAtStr,
    };
  }

  /**
   * Helper to compute real-time balance breakdown of an active or historical session
   */
  private computeBalanceBreakdown(
    session: { id: string; sessionNumber: string; openingCash: Prisma.Decimal },
    movements: { type: CashDrawerMovementType; amount: Prisma.Decimal; signedAmount: Prisma.Decimal }[],
  ): CashDrawerBalanceResponseDto {
    let totalCashIn = new Prisma.Decimal(0);
    let totalCashOut = new Prisma.Decimal(0);
    let totalCashDrop = new Prisma.Decimal(0);

    for (const m of movements) {
      if (m.type === CashDrawerMovementType.CASH_IN) {
        totalCashIn = totalCashIn.add(m.amount);
      } else if (m.type === CashDrawerMovementType.CASH_OUT) {
        totalCashOut = totalCashOut.add(m.amount);
      } else if (m.type === CashDrawerMovementType.CASH_DROP) {
        totalCashDrop = totalCashDrop.add(m.amount);
      }
    }

    const netMovements = totalCashIn.sub(totalCashOut).sub(totalCashDrop);
    const expectedCash = session.openingCash.add(netMovements);

    return {
      sessionId: session.id,
      sessionNumber: session.sessionNumber,
      openingCash: Number(session.openingCash),
      totalCashIn: Number(totalCashIn),
      totalCashOut: Number(totalCashOut),
      totalCashDrop: Number(totalCashDrop),
      expectedCash: Number(expectedCash),
      movementCount: movements.length,
    };
  }

  /**
   * Retrieves current active cash drawer status and session
   */
  async getCurrentSession(): Promise<CashDrawerCurrentResponseDto> {
    const activeSession = await this.prisma.cashDrawerSession.findFirst({
      where: { status: CashDrawerSessionStatus.OPEN },
      include: {
        drawer: true,
        openedBy: { select: { id: true, fullName: true, username: true } },
        movements: {
          select: { type: true, amount: true, signedAmount: true },
        },
      },
    });

    const policy = this.getDrawerPolicy();

    if (!activeSession) {
      return {
        hasActiveSession: false,
        session: null,
        policy,
      };
    }

    const balance = this.computeBalanceBreakdown(activeSession, activeSession.movements);

    return {
      hasActiveSession: true,
      policy,
      session: {
        id: activeSession.id,
        sessionNumber: activeSession.sessionNumber,
        drawerCode: activeSession.drawer.code,
        status: activeSession.status,
        openingCash: Number(activeSession.openingCash),
        openedAt: activeSession.openedAt.toISOString(),
        openedBy: this.formatUser(activeSession.openedBy)!,
        closedAt: null,
        closedBy: null,
        expectedClosingCash: null,
        actualCountedCash: null,
        cashVariance: null,
        closingNotes: activeSession.closingNotes,
        isManagerOverride: false,
        overrideManager: null,
        overrideReason: null,
        balance,
        createdAt: activeSession.createdAt.toISOString(),
        updatedAt: activeSession.updatedAt.toISOString(),
      },
    };
  }

  /**
   * Opens a new daily cash drawer session with manually counted opening cash
   */
  async openDrawer(userId: string, dto: OpenCashDrawerDto): Promise<CashDrawerSessionResponseDto> {
    if (dto.openingCash < 0) {
      throw new BadRequestException('Opening cash cannot be negative.');
    }

    const policy = this.getDrawerPolicy();
    assertCountedTotalMatches(
      dto.openingCash,
      dto.denominationBreakdown,
      policy.denominations,
    );

    const openingDiff = Math.abs(dto.openingCash - policy.defaultOpeningAmount);
    if (openingDiff > 0.009) {
      const reason = dto.openingVarianceReason?.trim() || '';
      if (reason.length < 5) {
        throw new BadRequestException(
          `Opening cash differs from configured default (LKR ${policy.defaultOpeningAmount.toFixed(2)}). Provide openingVarianceReason (min 5 characters).`,
        );
      }
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Concurrency control: acquire transaction-level advisory lock
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('cash_drawer_session_open'))`);

      // 2. Strict invariant check: verify no session is currently OPEN
      const existingActive = await tx.cashDrawerSession.findFirst({
        where: { status: CashDrawerSessionStatus.OPEN },
        include: { openedBy: { select: { fullName: true } } },
      });

      if (existingActive) {
        throw new ConflictException(
          `An active cash drawer session is already open (${existingActive.sessionNumber}) by ${existingActive.openedBy.fullName}. Only one active session may exist across the salon.`,
        );
      }

      // 3. Ensure singleton physical cash drawer exists
      let drawer = await tx.cashDrawer.findUnique({ where: { code: 'MAIN' } });
      if (!drawer) {
        drawer = await tx.cashDrawer.create({
          data: {
            code: 'MAIN',
            name: 'Main Salon Cash Drawer',
            description: 'Single shared physical cash drawer counter for all salon sections',
            isActive: true,
          },
        });
      }

      // 4. Generate next atomic sequence code: CDS-00001
      const seqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('cash_drawer_session_number_seq')`;
      const seqNum = Number(seqRes[0].nextval);
      const sessionNumber = `CDS-${String(seqNum).padStart(5, '0')}`;

      // 5. Create new OPEN session (guaranteed unique by PostgreSQL partial unique index)
      const session = await tx.cashDrawerSession.create({
        data: {
          sessionNumber,
          drawerId: drawer.id,
          status: CashDrawerSessionStatus.OPEN,
          openingCash: new Prisma.Decimal(dto.openingCash),
          expectedOpeningCash: new Prisma.Decimal(policy.defaultOpeningAmount),
          openingVarianceReason:
            openingDiff > 0.009 ? dto.openingVarianceReason?.trim() || null : null,
          openingNotes: dto.notes?.trim() || null,
          openedById: userId,
        },
        include: {
          drawer: true,
          openedBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      if (dto.denominationBreakdown && Object.keys(dto.denominationBreakdown).length > 0) {
        await tx.cashDrawerCountEvent.create({
          data: {
            sessionId: session.id,
            eventType: CashDrawerCountEventType.OPENING,
            countedTotal: new Prisma.Decimal(dto.openingCash),
            denominationBreakdown: dto.denominationBreakdown as Prisma.InputJsonValue,
            notes: dto.notes?.trim() || null,
            recordedById: userId,
          },
        });
      }

      // 6. Audit event
      await this.auditService.logEvent({
        action: 'CASH_DRAWER_OPENED',
        status: 'SUCCESS',
        actorId: userId,
        targetType: 'CASH_DRAWER_SESSION',
        targetId: session.id,
        details: {
          sessionNumber,
          openingCash: dto.openingCash,
          expectedOpeningCash: policy.defaultOpeningAmount,
          openingVarianceReason: dto.openingVarianceReason,
          notes: dto.notes,
        },
      });

      const initialBalance: CashDrawerBalanceResponseDto = {
        sessionId: session.id,
        sessionNumber: session.sessionNumber,
        openingCash: Number(session.openingCash),
        totalCashIn: 0,
        totalCashOut: 0,
        totalCashDrop: 0,
        expectedCash: Number(session.openingCash),
        movementCount: 0,
      };

      return {
        id: session.id,
        sessionNumber: session.sessionNumber,
        drawerCode: session.drawer.code,
        status: session.status,
        openingCash: Number(session.openingCash),
        openedAt: session.openedAt.toISOString(),
        openedBy: this.formatUser(session.openedBy)!,
        closedAt: null,
        closedBy: null,
        expectedClosingCash: null,
        actualCountedCash: null,
        cashVariance: null,
        closingNotes: session.closingNotes,
        isManagerOverride: false,
        overrideManager: null,
        overrideReason: null,
        balance: initialBalance,
        createdAt: session.createdAt.toISOString(),
        updatedAt: session.updatedAt.toISOString(),
      };
    });
  }

  /**
   * Records an append-only cash movement in the currently active session
   */
  async recordMovement(userId: string, dto: RecordCashMovementDto): Promise<CashDrawerMovementResponseDto> {
    if (dto.amount <= 0) {
      throw new BadRequestException('Cash movement amount must be greater than zero.');
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock on cash movements
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('cash_drawer_movement'))`);

      // 2. Active session check
      const activeSession = await tx.cashDrawerSession.findFirst({
        where: { status: CashDrawerSessionStatus.OPEN },
      });

      if (!activeSession) {
        throw new ConflictException(
          'No active cash drawer session is open. You must open a cash drawer session before recording movements.',
        );
      }

      // 3. Idempotency protection against retry duplicate submission
      if (dto.idempotencyKey && dto.idempotencyKey.trim()) {
        const existing = await tx.cashDrawerMovement.findUnique({
          where: { idempotencyKey: dto.idempotencyKey.trim() },
          include: { operator: { select: { id: true, fullName: true, username: true } } },
        });
        if (existing) {
          return this.formatMovement(existing);
        }
      }

      // 4. Overdraw check: compute available cash
      const existingMovements = await tx.cashDrawerMovement.findMany({
        where: { sessionId: activeSession.id },
      });
      const netSigned = existingMovements.reduce(
        (sum: Prisma.Decimal, m: { signedAmount: Prisma.Decimal }) => sum.add(m.signedAmount),
        new Prisma.Decimal(0),
      );
      const availableCash = activeSession.openingCash.add(netSigned);

      // 5. Derive server-controlled signed amount
      let signedAmount: Prisma.Decimal;
      if (dto.type === CashDrawerMovementType.CASH_IN) {
        signedAmount = new Prisma.Decimal(dto.amount);
      } else {
        // CASH_OUT or CASH_DROP: negative financial effect
        signedAmount = new Prisma.Decimal(dto.amount).negated();

        if (new Prisma.Decimal(dto.amount).greaterThan(availableCash)) {
          throw new BadRequestException(
            `Insufficient funds in cash drawer for ${dto.type}. Current available cash is LKR ${availableCash.toFixed(2)}, attempted to withdraw LKR ${Number(dto.amount).toFixed(2)}.`,
          );
        }
      }

      // 6. Generate next atomic movement number: CDM-00001
      const seqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('cash_drawer_movement_number_seq')`;
      const seqNum = Number(seqRes[0].nextval);
      const movementNumber = `CDM-${String(seqNum).padStart(5, '0')}`;

      // 7. Persist append-only movement
      const movement = await tx.cashDrawerMovement.create({
        data: {
          movementNumber,
          sessionId: activeSession.id,
          type: dto.type,
          amount: new Prisma.Decimal(dto.amount),
          signedAmount,
          operatorId: userId,
          reason: dto.reason.trim(),
          reference: dto.reference?.trim() || null,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          sourceType: 'MANUAL',
        },
        include: {
          operator: { select: { id: true, fullName: true, username: true } },
        },
      });

      // 8. Audit event
      await this.auditService.logEvent({
        action: `CASH_DRAWER_${dto.type}`,
        status: 'SUCCESS',
        actorId: userId,
        targetType: 'CASH_DRAWER_MOVEMENT',
        targetId: movement.id,
        details: {
          movementNumber,
          sessionId: activeSession.id,
          type: dto.type,
          amount: dto.amount,
          signedAmount: Number(signedAmount),
          reason: dto.reason,
          reference: dto.reference,
        },
      });

      return this.formatMovement(movement);
    });
  }

  /**
   * Closes active cash drawer session with physical cash count reconciliation
   */
  async closeDrawer(
    userId: string,
    dto: CloseCashDrawerDto,
    isManagerOverride = false,
    overrideReason?: string,
  ): Promise<CashDrawerReconciliationResponseDto> {
    if (dto.actualCountedCash < 0) {
      throw new BadRequestException('Actual counted cash cannot be negative.');
    }

    if (isManagerOverride && (!overrideReason || overrideReason.trim().length < 5)) {
      throw new BadRequestException('Manager override reason must be provided (at least 5 characters).');
    }

    const policy = this.getDrawerPolicy();
    assertCountedTotalMatches(
      dto.actualCountedCash,
      dto.denominationBreakdown,
      policy.denominations,
    );

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock on closing
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('cash_drawer_session_close'))`);

      // 2. Active session check
      const activeSession = await tx.cashDrawerSession.findFirst({
        where: { status: CashDrawerSessionStatus.OPEN },
        include: {
          openedBy: { select: { id: true, fullName: true, username: true } },
        },
      });

      if (!activeSession) {
        throw new ConflictException('No active cash drawer session is open to close.');
      }

      // 3. Shared physical drawer: any user with cash_drawer.close may reconcile the active session.
      // closedById records who performed the count; manager-close remains for explicit emergency takeover.

      // 4. Retrieve all movements to compute closing balance and variance
      const movements = await tx.cashDrawerMovement.findMany({
        where: { sessionId: activeSession.id },
        orderBy: { createdAt: 'asc' },
        include: {
          operator: { select: { id: true, fullName: true, username: true } },
        },
      });

      let totalCashIn = new Prisma.Decimal(0);
      let totalCashOut = new Prisma.Decimal(0);
      let totalCashDrop = new Prisma.Decimal(0);

      for (const m of movements) {
        if (m.type === CashDrawerMovementType.CASH_IN) {
          totalCashIn = totalCashIn.add(m.amount);
        } else if (m.type === CashDrawerMovementType.CASH_OUT) {
          totalCashOut = totalCashOut.add(m.amount);
        } else if (m.type === CashDrawerMovementType.CASH_DROP) {
          totalCashDrop = totalCashDrop.add(m.amount);
        }
      }

      const netMovement = totalCashIn.sub(totalCashOut).sub(totalCashDrop);
      const expectedClosingCash = activeSession.openingCash.add(netMovement);
      const actualCounted = new Prisma.Decimal(dto.actualCountedCash);
      const cashVariance = actualCounted.sub(expectedClosingCash);

      // Determine variance classification
      let varianceStatus: 'BALANCED' | 'SHORTAGE' | 'OVERAGE' = 'BALANCED';
      if (cashVariance.lessThan(0)) {
        varianceStatus = 'SHORTAGE';
      } else if (cashVariance.greaterThan(0)) {
        varianceStatus = 'OVERAGE';
      }

      const varianceAbs = Math.abs(Number(cashVariance));
      if (varianceAbs > 0.009) {
        const explanation = dto.varianceExplanation?.trim() || '';
        if (explanation.length < 5) {
          throw new BadRequestException(
            'Non-zero cash variance requires varianceExplanation (at least 5 characters).',
          );
        }
      }

      // 5. Update session to CLOSED state
      const closedSession = await tx.cashDrawerSession.update({
        where: { id: activeSession.id },
        data: {
          status: CashDrawerSessionStatus.CLOSED,
          closedAt: new Date(),
          closedById: userId,
          expectedClosingCash,
          actualCountedCash: actualCounted,
          cashVariance,
          closingNotes: dto.closingNotes?.trim() || null,
          varianceExplanation:
            !cashVariance.equals(0) ? dto.varianceExplanation?.trim() || null : null,
          isManagerOverride,
          overrideManagerId: isManagerOverride ? userId : null,
          overrideReason: isManagerOverride ? overrideReason?.trim() || null : null,
        },
        include: {
          drawer: true,
          openedBy: { select: { id: true, fullName: true, username: true } },
          closedBy: { select: { id: true, fullName: true, username: true } },
          overrideManager: { select: { id: true, fullName: true, username: true } },
        },
      });

      await tx.cashDrawerCountEvent.create({
        data: {
          sessionId: closedSession.id,
          eventType: CashDrawerCountEventType.CLOSING,
          countedTotal: actualCounted,
          denominationBreakdown: dto.denominationBreakdown
            ? (dto.denominationBreakdown as Prisma.InputJsonValue)
            : undefined,
          notes: dto.closingNotes?.trim() || null,
          recordedById: userId,
        },
      });

      // 6. Audit event
      await this.auditService.logEvent({
        action: isManagerOverride ? 'CASH_DRAWER_MANAGER_OVERRIDE_CLOSED' : 'CASH_DRAWER_CLOSED',
        status: 'SUCCESS',
        actorId: userId,
        targetType: 'CASH_DRAWER_SESSION',
        targetId: closedSession.id,
        details: {
          sessionNumber: closedSession.sessionNumber,
          openedById: closedSession.openedById,
          closedById: closedSession.closedById,
          expectedClosingCash: Number(expectedClosingCash),
          actualCountedCash: Number(actualCounted),
          cashVariance: Number(cashVariance),
          varianceStatus,
          isManagerOverride,
          overrideReason,
          closingNotes: dto.closingNotes,
        },
      });

      return {
        sessionId: closedSession.id,
        sessionNumber: closedSession.sessionNumber,
        status: closedSession.status,
        openingCash: Number(closedSession.openingCash),
        openedAt: closedSession.openedAt.toISOString(),
        openedBy: this.formatUser(closedSession.openedBy)!,
        closedAt: closedSession.closedAt!.toISOString(),
        closedBy: this.formatUser(closedSession.closedBy)!,
        totalCashIn: Number(totalCashIn),
        totalCashOut: Number(totalCashOut),
        totalCashDrop: Number(totalCashDrop),
        netMovementEffect: Number(netMovement),
        expectedCash: Number(expectedClosingCash),
        actualCountedCash: Number(actualCounted),
        cashVariance: Number(cashVariance),
        varianceStatus,
        closingNotes: closedSession.closingNotes,
        isManagerOverride: closedSession.isManagerOverride,
        overrideManager: this.formatUser(closedSession.overrideManager),
        overrideReason: closedSession.overrideReason,
        movements: movements.map((m: any) => this.formatMovement(m)),
      };
    });
  }

  /**
   * Manager emergency override close of another cashier's active session
   */
  async managerCloseDrawer(
    managerUserId: string,
    dto: ManagerCloseCashDrawerDto,
  ): Promise<CashDrawerReconciliationResponseDto> {
    return await this.closeDrawer(
      managerUserId,
      {
        actualCountedCash: dto.actualCountedCash,
        closingNotes: dto.closingNotes,
        varianceExplanation: dto.varianceExplanation,
        denominationBreakdown: dto.denominationBreakdown,
      },
      true,
      dto.overrideReason,
    );
  }

  /**
   * Real-time calculated balance breakdown of the active session
   */
  async getBalance(): Promise<CashDrawerBalanceResponseDto> {
    const activeSession = await this.prisma.cashDrawerSession.findFirst({
      where: { status: CashDrawerSessionStatus.OPEN },
      include: {
        movements: {
          select: { type: true, amount: true, signedAmount: true },
        },
      },
    });

    if (!activeSession) {
      throw new NotFoundException('No active cash drawer session found.');
    }

    return this.computeBalanceBreakdown(activeSession, activeSession.movements);
  }

  /**
   * Lists historical and current sessions with filters and pagination
   */
  async getSessions(filter: CashDrawerFilterDto): Promise<PaginatedSessionsResponseDto> {
    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filter.limit) || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.CashDrawerSessionWhereInput = {};

    if (filter.status) {
      where.status = filter.status;
    }

    if (filter.cashierId) {
      where.OR = [
        { openedById: filter.cashierId },
        { closedById: filter.cashierId },
      ];
    }

    if (filter.startDate || filter.endDate) {
      where.openedAt = {};
      if (filter.startDate) {
        where.openedAt.gte = new Date(filter.startDate);
      }
      if (filter.endDate) {
        const end = new Date(filter.endDate);
        end.setHours(23, 59, 59, 999);
        where.openedAt.lte = end;
      }
    }

    const [total, sessions] = await Promise.all([
      this.prisma.cashDrawerSession.count({ where }),
      this.prisma.cashDrawerSession.findMany({
        where,
        skip,
        take: limit,
        orderBy: { openedAt: 'desc' },
        include: {
          drawer: true,
          openedBy: { select: { id: true, fullName: true, username: true } },
          closedBy: { select: { id: true, fullName: true, username: true } },
          overrideManager: { select: { id: true, fullName: true, username: true } },
          movements: {
            select: { type: true, amount: true, signedAmount: true },
          },
        },
      }),
    ]);

    const data: CashDrawerSessionResponseDto[] = sessions.map((s: any) => {
      let balance: CashDrawerBalanceResponseDto | undefined;
      if (s.status === CashDrawerSessionStatus.OPEN) {
        balance = this.computeBalanceBreakdown(s, s.movements);
      }

      return {
        id: s.id,
        sessionNumber: s.sessionNumber,
        drawerCode: s.drawer.code,
        status: s.status,
        openingCash: Number(s.openingCash),
        openedAt: s.openedAt.toISOString(),
        openedBy: this.formatUser(s.openedBy)!,
        closedAt: s.closedAt?.toISOString() || null,
        closedBy: this.formatUser(s.closedBy),
        expectedClosingCash: s.expectedClosingCash != null ? Number(s.expectedClosingCash) : null,
        actualCountedCash: s.actualCountedCash != null ? Number(s.actualCountedCash) : null,
        cashVariance: s.cashVariance != null ? Number(s.cashVariance) : null,
        closingNotes: s.closingNotes,
        isManagerOverride: s.isManagerOverride,
        overrideManager: this.formatUser(s.overrideManager),
        overrideReason: s.overrideReason,
        balance,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      };
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * Retrieves single session details by ID
   */
  async getSessionById(id: string): Promise<CashDrawerSessionResponseDto> {
    const s = await this.prisma.cashDrawerSession.findUnique({
      where: { id },
      include: {
        drawer: true,
        openedBy: { select: { id: true, fullName: true, username: true } },
        closedBy: { select: { id: true, fullName: true, username: true } },
        overrideManager: { select: { id: true, fullName: true, username: true } },
        movements: {
          select: { type: true, amount: true, signedAmount: true },
        },
      },
    });

    if (!s) {
      throw new NotFoundException(`Cash drawer session not found with ID ${id}`);
    }

    let balance: CashDrawerBalanceResponseDto | undefined;
    if (s.status === CashDrawerSessionStatus.OPEN) {
      balance = this.computeBalanceBreakdown(s, s.movements);
    }

    return {
      id: s.id,
      sessionNumber: s.sessionNumber,
      drawerCode: s.drawer.code,
      status: s.status,
      openingCash: Number(s.openingCash),
      openedAt: s.openedAt.toISOString(),
      openedBy: this.formatUser(s.openedBy)!,
      closedAt: s.closedAt?.toISOString() || null,
      closedBy: this.formatUser(s.closedBy),
      expectedClosingCash: s.expectedClosingCash != null ? Number(s.expectedClosingCash) : null,
      actualCountedCash: s.actualCountedCash != null ? Number(s.actualCountedCash) : null,
      cashVariance: s.cashVariance != null ? Number(s.cashVariance) : null,
      closingNotes: s.closingNotes,
      isManagerOverride: s.isManagerOverride,
      overrideManager: this.formatUser(s.overrideManager),
      overrideReason: s.overrideReason,
      balance,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  /**
   * Retrieves all movements for a specific session
   */
  async getSessionMovements(sessionId: string): Promise<CashDrawerMovementResponseDto[]> {
    const session = await this.prisma.cashDrawerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }

    const movements = await this.prisma.cashDrawerMovement.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'asc' },
      include: {
        operator: { select: { id: true, fullName: true, username: true } },
      },
    });

    return movements.map((m: any) => this.formatMovement(m));
  }

  /**
   * Retrieves full reconciliation summary and discrepancy breakdown for a session
   */
  async getSessionReconciliation(sessionId: string): Promise<CashDrawerReconciliationResponseDto> {
    const s = await this.prisma.cashDrawerSession.findUnique({
      where: { id: sessionId },
      include: {
        openedBy: { select: { id: true, fullName: true, username: true } },
        closedBy: { select: { id: true, fullName: true, username: true } },
        overrideManager: { select: { id: true, fullName: true, username: true } },
        movements: {
          orderBy: { createdAt: 'asc' },
          include: {
            operator: { select: { id: true, fullName: true, username: true } },
          },
        },
      },
    });

    if (!s) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }

    let totalCashIn = new Prisma.Decimal(0);
    let totalCashOut = new Prisma.Decimal(0);
    let totalCashDrop = new Prisma.Decimal(0);

    for (const m of s.movements) {
      if (m.type === CashDrawerMovementType.CASH_IN) {
        totalCashIn = totalCashIn.add(m.amount);
      } else if (m.type === CashDrawerMovementType.CASH_OUT) {
        totalCashOut = totalCashOut.add(m.amount);
      } else if (m.type === CashDrawerMovementType.CASH_DROP) {
        totalCashDrop = totalCashDrop.add(m.amount);
      }
    }

    const netMovementEffect = totalCashIn.sub(totalCashOut).sub(totalCashDrop);
    const expectedCash = s.openingCash.add(netMovementEffect);

    let varianceStatus: 'BALANCED' | 'SHORTAGE' | 'OVERAGE' | 'PENDING' = 'PENDING';
    if (s.status === CashDrawerSessionStatus.CLOSED && s.cashVariance != null) {
      const v = Number(s.cashVariance);
      if (v === 0) varianceStatus = 'BALANCED';
      else if (v < 0) varianceStatus = 'SHORTAGE';
      else varianceStatus = 'OVERAGE';
    }

    return {
      sessionId: s.id,
      sessionNumber: s.sessionNumber,
      status: s.status,
      openingCash: Number(s.openingCash),
      openedAt: s.openedAt.toISOString(),
      openedBy: this.formatUser(s.openedBy)!,
      closedAt: s.closedAt?.toISOString() || null,
      closedBy: this.formatUser(s.closedBy),
      totalCashIn: Number(totalCashIn),
      totalCashOut: Number(totalCashOut),
      totalCashDrop: Number(totalCashDrop),
      netMovementEffect: Number(netMovementEffect),
      expectedCash: Number(expectedCash),
      actualCountedCash: s.actualCountedCash != null ? Number(s.actualCountedCash) : null,
      cashVariance: s.cashVariance != null ? Number(s.cashVariance) : null,
      varianceStatus,
      closingNotes: s.closingNotes,
      isManagerOverride: s.isManagerOverride,
      overrideManager: this.formatUser(s.overrideManager),
      overrideReason: s.overrideReason,
      movements: s.movements.map((m: any) => this.formatMovement(m)),
    };
  }

  /**
   * Internal transactional helper for POS cash payment settlements.
   * Atomically posts a CASH_IN movement linked to the payment and updates expected cash.
   */
  async getSessionSummary(sessionId: string): Promise<CashDrawerSessionSummaryResponseDto> {
    const session = await this.prisma.cashDrawerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }
    return buildCashDrawerSessionSummary(this.prisma, sessionId, session.openingCash);
  }

  private movementCategory(
    type: CashDrawerMovementType,
    sourceType?: string | null,
  ): string {
    if (type === CashDrawerMovementType.CASH_IN && sourceType === 'POS_RECEIPT') {
      return 'POS_CASH_SALE';
    }
    if (type === CashDrawerMovementType.CASH_IN) return 'CASH_IN';
    if (type === CashDrawerMovementType.CASH_OUT) return 'CASH_OUT';
    return 'SAFE_DROP';
  }

  async getSessionMovementLedger(
    sessionId: string,
    filter: CashDrawerMovementLedgerFilterDto,
  ): Promise<PaginatedMovementLedgerResponseDto> {
    const session = await this.prisma.cashDrawerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }

    const page = Math.max(1, Number(filter.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filter.limit) || 25));
    const skip = (page - 1) * limit;

    const where: Prisma.CashDrawerMovementWhereInput = { sessionId };
    if (filter.search?.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { reason: { contains: q, mode: 'insensitive' } },
        { reference: { contains: q, mode: 'insensitive' } },
        { movementNumber: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, allForBalance, pageRows] = await Promise.all([
      this.prisma.cashDrawerMovement.count({ where }),
      this.prisma.cashDrawerMovement.findMany({
        where: { sessionId },
        orderBy: { createdAt: 'asc' },
        select: { id: true, signedAmount: true },
      }),
      this.prisma.cashDrawerMovement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          operator: { select: { id: true, fullName: true, username: true } },
          payments: {
            take: 1,
            select: { section: { select: { code: true } } },
          },
        },
      }),
    ]);

    let running = session.openingCash;
    const balanceByMovementId = new Map<string, number>();
    for (const row of allForBalance) {
      running = running.add(row.signedAmount);
      balanceByMovementId.set(row.id, Number(running));
    }

    const data: CashDrawerMovementLedgerItemDto[] = pageRows.map((m) => {
      const base = this.formatMovement(m);
      return {
        ...base,
        runningBalance: balanceByMovementId.get(m.id) ?? Number(session.openingCash),
        category: this.movementCategory(m.type, m.sourceType),
        sectionCode: m.payments?.[0]?.section?.code ?? null,
      };
    });

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  async recordCashCount(
    userId: string,
    dto: RecordCashCountDto,
  ): Promise<CashDrawerCountEventResponseDto> {
    const policy = this.getDrawerPolicy();
    assertCountedTotalMatches(dto.countedTotal, dto.denominationBreakdown, policy.denominations);

    return await this.prisma.$transaction(async (tx) => {
      const activeSession = await tx.cashDrawerSession.findFirst({
        where: { status: CashDrawerSessionStatus.OPEN },
      });
      if (!activeSession) {
        throw new ConflictException('No active cash drawer session is open.');
      }
      if (dto.eventType === CashDrawerCountEventType.CLOSING) {
        throw new BadRequestException('Use the close drawer workflow for closing counts.');
      }
      if (dto.eventType === CashDrawerCountEventType.OPENING) {
        throw new BadRequestException('Opening counts are recorded when opening the drawer session.');
      }

      const created = await tx.cashDrawerCountEvent.create({
        data: {
          sessionId: activeSession.id,
          eventType: dto.eventType,
          countedTotal: new Prisma.Decimal(dto.countedTotal),
          denominationBreakdown: dto.denominationBreakdown
            ? (dto.denominationBreakdown as Prisma.InputJsonValue)
            : undefined,
          notes: dto.notes?.trim() || null,
          recordedById: userId,
        },
      });

      await this.auditService.logEvent({
        action: 'CASH_DRAWER_CASH_COUNT',
        status: 'SUCCESS',
        actorId: userId,
        targetType: 'CASH_DRAWER_SESSION',
        targetId: activeSession.id,
        details: {
          sessionId: activeSession.id,
          eventType: dto.eventType,
          countedTotal: dto.countedTotal,
        },
      });

      return {
        id: created.id,
        sessionId: created.sessionId,
        eventType: created.eventType,
        countedTotal: Number(created.countedTotal),
        denominationBreakdown: (created.denominationBreakdown as Record<string, number>) || null,
        notes: created.notes,
        recordedById: created.recordedById,
        createdAt: created.createdAt.toISOString(),
      };
    });
  }

  async recordPosPaymentMovement(
    tx: Prisma.TransactionClient,
    params: {
      sessionId: string;
      amount: Prisma.Decimal;
      operatorId: string;
      paymentId: string;
      paymentNumber: string;
      invoiceNumber: string;
      idempotencyKey?: string;
    },
  ): Promise<CashDrawerMovement> {
    const seqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('cash_drawer_movement_number_seq')`;
    const seqNum = Number(seqRes[0].nextval);
    const movementNumber = `CDM-${String(seqNum).padStart(5, '0')}`;

    const movement = await tx.cashDrawerMovement.create({
      data: {
        movementNumber,
        sessionId: params.sessionId,
        type: CashDrawerMovementType.CASH_IN,
        amount: params.amount,
        signedAmount: params.amount,
        operatorId: params.operatorId,
        reason: `POS Cash Settlement for Invoice ${params.invoiceNumber}`,
        reference: params.paymentNumber,
        sourceType: 'POS_RECEIPT',
        sourceReference: params.paymentId,
        idempotencyKey: params.idempotencyKey || null,
      },
    });

    return movement;
  }

  async listSessionCardReconciliations(sessionId: string): Promise<CardTerminalReconciliationResponseDto[]> {
    const session = await this.prisma.cashDrawerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }
    const rows = await this.prisma.cardTerminalReconciliation.findMany({
      where: { cashDrawerSessionId: sessionId },
      orderBy: { createdAt: 'desc' },
      include: {
        cardTerminal: { select: { terminalCode: true, terminalName: true } },
        settlementBankAccount: { select: { accountAlias: true } },
        enteredBy: { select: { fullName: true } },
        reviewedBy: { select: { fullName: true } },
      },
    });
    return rows.map((r) => this.formatCardReconciliation(r));
  }

  async submitCardTerminalReconciliation(
    sessionId: string,
    userId: string,
    dto: SubmitCardTerminalReconciliationDto,
  ): Promise<CardTerminalReconciliationResponseDto> {
    const session = await this.prisma.cashDrawerSession.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException(`Cash drawer session not found with ID ${sessionId}`);
    }

    const terminal = await this.prisma.cardTerminal.findUnique({
      where: { id: dto.cardTerminalId },
      include: { settlementBankAccount: { select: { id: true, accountAlias: true } } },
    });
    if (!terminal?.isActive) {
      throw new BadRequestException('Selected card terminal is not found or inactive.');
    }

    const periodStart = dto.settlementPeriodStart
      ? new Date(dto.settlementPeriodStart)
      : session.openedAt;
    const periodEnd = dto.settlementPeriodEnd
      ? new Date(dto.settlementPeriodEnd)
      : session.closedAt ?? new Date();
    if (Number.isNaN(periodStart.getTime()) || Number.isNaN(periodEnd.getTime())) {
      throw new BadRequestException('Invalid settlement period dates.');
    }

    const businessDate = dto.businessDate
      ? new Date(`${dto.businessDate}T00:00:00.000Z`)
      : new Date(session.openedAt.toISOString().slice(0, 10));

    const systemPayments = await this.prisma.payment.findMany({
      where: {
        method: PaymentMethod.CARD,
        status: PaymentStatus.CONFIRMED,
        cardTerminalId: dto.cardTerminalId,
        cardConfirmedAt: { gte: periodStart, lte: periodEnd },
      },
      select: { amount: true },
    });

    const systemGross = systemPayments.reduce((acc, p) => acc.add(p.amount), new Prisma.Decimal(0));
    const systemRefund = new Prisma.Decimal(0);
    const systemNet = systemGross.sub(systemRefund);
    const machineAmount = new Prisma.Decimal(dto.machineBatchAmount);
    const difference = systemNet.sub(machineAmount);
    const absDiff = difference.abs();

    let status: CardTerminalReconciliationStatus =
      absDiff.lessThanOrEqualTo(new Prisma.Decimal('0.01'))
        ? CardTerminalReconciliationStatus.MATCHED
        : CardTerminalReconciliationStatus.MISMATCH;

    if (status === CardTerminalReconciliationStatus.MISMATCH) {
      const note = dto.notes?.trim();
      if (!note || note.length < 5) {
        throw new BadRequestException(
          'A note of at least 5 characters is required when machine batch total differs from the POS total.',
        );
      }
    }

    const record = await this.prisma.cardTerminalReconciliation.create({
      data: {
        cardTerminalId: dto.cardTerminalId,
        settlementBankAccountId: terminal.settlementBankAccountId,
        cashDrawerSessionId: sessionId,
        businessDate,
        settlementBatchId: dto.settlementBatchId?.trim() || null,
        settlementPeriodStart: periodStart,
        settlementPeriodEnd: periodEnd,
        systemGrossAmount: systemGross,
        systemRefundAmount: systemRefund,
        systemNetAmount: systemNet,
        systemTransactionCount: systemPayments.length,
        machineBatchAmount: machineAmount,
        machineTransactionCount: dto.machineTransactionCount,
        differenceAmount: difference,
        status,
        evidenceRef: dto.evidenceRef?.trim() || null,
        notes: dto.notes?.trim() || null,
        enteredById: userId,
      },
      include: {
        cardTerminal: { select: { terminalCode: true, terminalName: true } },
        settlementBankAccount: { select: { accountAlias: true } },
        enteredBy: { select: { fullName: true } },
        reviewedBy: { select: { fullName: true } },
      },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_RECONCILIATION_SUBMITTED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: record.id,
      targetType: 'CARD_TERMINAL_RECONCILIATION',
      details: {
        sessionId,
        terminalCode: terminal.terminalCode,
        systemNet: systemNet.toFixed(2),
        machineBatch: machineAmount.toFixed(2),
        difference: difference.toFixed(2),
        reconciliationStatus: status,
      },
    });

    return this.formatCardReconciliation(record);
  }

  async reviewCardTerminalReconciliation(
    reconciliationId: string,
    userId: string,
    dto: ReviewCardTerminalReconciliationDto,
  ): Promise<CardTerminalReconciliationResponseDto> {
    const existing = await this.prisma.cardTerminalReconciliation.findUnique({
      where: { id: reconciliationId },
    });
    if (!existing) {
      throw new NotFoundException('Card terminal reconciliation not found.');
    }

    const status =
      dto.status === 'RESOLVED'
        ? CardTerminalReconciliationStatus.RESOLVED
        : CardTerminalReconciliationStatus.UNDER_REVIEW;

    const updated = await this.prisma.cardTerminalReconciliation.update({
      where: { id: reconciliationId },
      data: {
        status,
        reviewedById: userId,
        reviewedAt: new Date(),
        reviewNotes: dto.reviewNotes.trim(),
      },
      include: {
        cardTerminal: { select: { terminalCode: true, terminalName: true } },
        settlementBankAccount: { select: { accountAlias: true } },
        enteredBy: { select: { fullName: true } },
        reviewedBy: { select: { fullName: true } },
      },
    });

    await this.auditService.logEvent({
      action: 'CARD_TERMINAL_RECONCILIATION_REVIEWED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'CARD_TERMINAL_RECONCILIATION',
      details: { newStatus: status, reviewNotes: dto.reviewNotes.trim() },
    });

    return this.formatCardReconciliation(updated);
  }

  private formatCardReconciliation(row: any): CardTerminalReconciliationResponseDto {
    return {
      id: row.id,
      cardTerminalId: row.cardTerminalId,
      terminalCode: row.cardTerminal.terminalCode,
      terminalName: row.cardTerminal.terminalName,
      bankAccountAlias: row.settlementBankAccount?.accountAlias ?? null,
      businessDate: row.businessDate.toISOString().slice(0, 10),
      settlementBatchId: row.settlementBatchId,
      systemGrossAmount: Number(row.systemGrossAmount),
      systemNetAmount: Number(row.systemNetAmount),
      systemTransactionCount: row.systemTransactionCount,
      machineBatchAmount: row.machineBatchAmount != null ? Number(row.machineBatchAmount) : null,
      machineTransactionCount: row.machineTransactionCount,
      differenceAmount: Number(row.differenceAmount),
      status: row.status,
      evidenceRef: row.evidenceRef,
      notes: row.notes,
      reviewNotes: row.reviewNotes,
      enteredByName: row.enteredBy.fullName,
      reviewedByName: row.reviewedBy?.fullName ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
