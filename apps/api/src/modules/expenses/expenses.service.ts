import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ExpensePaymentMethod, ExpenseStatus } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  CreateExpenseCategoryDto,
  UpdateExpenseCategoryDto,
  CreateExpenseDto,
  ExpenseFilterDto,
} from './dto';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  /* ========================================================================
     Expense Category Management
     ======================================================================== */

  async findAllCategories() {
    const categories = await this.prisma.expenseCategory.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { expenses: true },
        },
        expenses: {
          select: { amount: true },
        },
      },
    });

    return categories.map((cat) => {
      const totalSpent = cat.expenses.reduce(
        (sum, e) => sum + Number(e.amount),
        0,
      );
      return {
        id: cat.id,
        code: cat.code,
        name: cat.name,
        description: cat.description,
        isActive: cat.isActive,
        createdAt: cat.createdAt,
        updatedAt: cat.updatedAt,
        expenseCount: cat._count.expenses,
        totalSpent,
      };
    });
  }

  async findCategoryById(id: string) {
    const category = await this.prisma.expenseCategory.findUnique({
      where: { id },
      include: {
        _count: { select: { expenses: true } },
      },
    });
    if (!category) {
      throw new NotFoundException(`Expense category with ID ${id} not found.`);
    }
    return category;
  }

  async createCategory(dto: CreateExpenseCategoryDto) {
    const code = dto.code.trim().toUpperCase().replace(/\s+/g, '_');
    const existing = await this.prisma.expenseCategory.findFirst({
      where: {
        OR: [
          { code },
          { name: { equals: dto.name.trim(), mode: 'insensitive' } },
        ],
      },
    });

    if (existing) {
      throw new BadRequestException(
        `An expense category with code "${code}" or name "${dto.name}" already exists.`,
      );
    }

    const created = await this.prisma.expenseCategory.create({
      data: {
        code,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isActive: true,
      },
    });

    await this.auditService.logEvent({
      action: 'EXPENSE_CATEGORY_CREATED',
      status: 'SUCCESS',
      targetId: created.id,
      targetType: 'EXPENSE_CATEGORY',
      details: { code: created.code, name: created.name },
    });

    return created;
  }

  async updateCategory(id: string, dto: UpdateExpenseCategoryDto) {
    const category = await this.findCategoryById(id);

    if (dto.name && dto.name.trim() !== category.name) {
      const duplicate = await this.prisma.expenseCategory.findFirst({
        where: {
          name: { equals: dto.name.trim(), mode: 'insensitive' },
          id: { not: id },
        },
      });
      if (duplicate) {
        throw new BadRequestException(
          `Another expense category with name "${dto.name}" already exists.`,
        );
      }
    }

    const updated = await this.prisma.expenseCategory.update({
      where: { id },
      data: {
        name: dto.name ? dto.name.trim() : undefined,
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        isActive: dto.isActive !== undefined ? dto.isActive : undefined,
      },
    });

    await this.auditService.logEvent({
      action: 'EXPENSE_CATEGORY_UPDATED',
      status: 'SUCCESS',
      targetId: updated.id,
      targetType: 'EXPENSE_CATEGORY',
      details: {
        code: updated.code,
        name: updated.name,
        isActive: updated.isActive,
      },
    });

    return updated;
  }

  /* ========================================================================
     Expenses Operations
     ======================================================================== */

  async findAll(filter: ExpenseFilterDto) {
    const where: Prisma.ExpenseWhereInput = {};

    if (filter.categoryId) {
      where.categoryId = filter.categoryId;
    }

    if (filter.sectionId) {
      where.sectionId = filter.sectionId;
    }

    if (filter.paymentMethod) {
      where.paymentMethod = filter.paymentMethod;
    }

    if (filter.status) {
      where.status = filter.status;
    }

    if (filter.startDate || filter.endDate) {
      where.expenseDate = {};
      if (filter.startDate) {
        where.expenseDate.gte = new Date(filter.startDate);
      }
      if (filter.endDate) {
        const end = new Date(filter.endDate);
        end.setHours(23, 59, 59, 999);
        where.expenseDate.lte = end;
      }
    }

    if (filter.search && filter.search.trim()) {
      const s = filter.search.trim();
      where.OR = [
        { expenseNumber: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
        { receiptReference: { contains: s, mode: 'insensitive' } },
      ];
    }

    const page = filter.page ?? 1;
    const limit = filter.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, total, aggregate] = await Promise.all([
      this.prisma.expense.findMany({
        where,
        skip,
        take: limit,
        orderBy: { expenseDate: 'desc' },
        include: {
          category: {
            select: { id: true, code: true, name: true, description: true, isActive: true, createdAt: true, updatedAt: true },
          },
          section: {
            select: { id: true, code: true, name: true },
          },
          createdBy: {
            select: { id: true, fullName: true, username: true },
          },
        },
      }),
      this.prisma.expense.count({ where }),
      this.prisma.expense.aggregate({
        where,
        _sum: { amount: true },
      }),
    ]);

    return {
      items: items.map((e) => ({
        ...e,
        amount: Number(e.amount),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      totalAmount: Number(aggregate._sum.amount ?? 0),
    };
  }

  async findById(id: string) {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
      include: {
        category: true,
        section: true,
        createdBy: {
          select: { id: true, fullName: true, username: true },
        },
        cashDrawerSession: {
          select: { id: true, sessionNumber: true, status: true },
        },
        cashDrawerMovement: {
          select: { id: true, movementNumber: true, amount: true, type: true },
        },
      },
    });

    if (!expense) {
      throw new NotFoundException(`Expense with ID ${id} not found.`);
    }

    return {
      ...expense,
      amount: Number(expense.amount),
    };
  }

  async create(dto: CreateExpenseDto, userId: string) {
    const category = await this.findCategoryById(dto.categoryId);
    if (!category.isActive) {
      throw new BadRequestException(
        `Category "${category.name}" is deactivated. Please choose an active category.`,
      );
    }

    const amountDecimal = new Prisma.Decimal(dto.amount);
    const paymentMethod = dto.paymentMethod ?? ExpensePaymentMethod.CASH;
    const expenseDate = dto.expenseDate ? new Date(dto.expenseDate) : new Date();

    return this.prisma.$transaction(async (tx) => {
      // 1. Generate sequence: EXP-00001
      await tx.$executeRawUnsafe(
        `CREATE SEQUENCE IF NOT EXISTS expense_number_seq START WITH 1 INCREMENT BY 1;`,
      );
      const seqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('expense_number_seq')`;
      const seqNum = Number(seqRes[0].nextval);
      const expenseNumber = `EXP-${String(seqNum).padStart(5, '0')}`;

      let cashDrawerSessionId: string | null = null;
      let cashDrawerMovementId: string | null = null;

      // 2. If paid by CASH, link to current open cash drawer session
      if (paymentMethod === ExpensePaymentMethod.CASH) {
        const activeSession = await tx.cashDrawerSession.findFirst({
          where: { status: 'OPEN' },
          orderBy: { openedAt: 'desc' },
          include: {
            movements: {
              select: { signedAmount: true },
            },
          },
        });

        if (!activeSession) {
          throw new BadRequestException(
            'Cannot record cash expense: No active cash drawer session is open. Please open the cash drawer register first.',
          );
        }

        cashDrawerSessionId = activeSession.id;

        // Check drawer balance
        const totalMovementSum = activeSession.movements.reduce(
          (acc, m) => acc.add(m.signedAmount),
          new Prisma.Decimal(0),
        );
        const availableCash = activeSession.openingCash.add(totalMovementSum);

        if (amountDecimal.greaterThan(availableCash)) {
          throw new BadRequestException(
            `Insufficient cash in counter register for this expense payout. Available cash is LKR ${availableCash.toFixed(2)}, attempted payout is LKR ${amountDecimal.toFixed(2)}.`,
          );
        }

        // Generate movement sequence: CDM-00001
        const movSeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('cash_drawer_movement_number_seq')`;
        const movSeqNum = Number(movSeqRes[0].nextval);
        const movementNumber = `CDM-${String(movSeqNum).padStart(5, '0')}`;

        const movement = await tx.cashDrawerMovement.create({
          data: {
            movementNumber,
            sessionId: activeSession.id,
            type: 'CASH_OUT',
            amount: amountDecimal,
            signedAmount: amountDecimal.negated(),
            operatorId: userId,
            reason: `Expense: ${category.name} - ${dto.description.trim()}`,
            reference: dto.receiptReference?.trim() || expenseNumber,
            sourceType: 'EXPENSE',
            sourceReference: expenseNumber,
          },
        });

        cashDrawerMovementId = movement.id;
      }

      // 3. Create expense record
      const created = await tx.expense.create({
        data: {
          expenseNumber,
          categoryId: dto.categoryId,
          sectionId: dto.sectionId || null,
          description: dto.description.trim(),
          amount: amountDecimal,
          paymentMethod,
          status: ExpenseStatus.PAID,
          receiptReference: dto.receiptReference?.trim() || null,
          expenseDate,
          createdById: userId,
          paidById: userId,
          paidAt: expenseDate,
          cashDrawerSessionId,
          cashDrawerMovementId,
        },
        include: {
          category: {
            select: { id: true, code: true, name: true, description: true, isActive: true, createdAt: true, updatedAt: true },
          },
          section: {
            select: { id: true, code: true, name: true },
          },
          createdBy: {
            select: { id: true, fullName: true, username: true },
          },
        },
      });

      return {
        ...created,
        amount: Number(created.amount),
      };
    }).then(async (created) => {
      await this.auditService.logEvent({
        action: 'EXPENSE_CREATED',
        status: 'SUCCESS',
        actorId: userId,
        targetId: created.id,
        targetType: 'EXPENSE',
        details: {
          expenseNumber: created.expenseNumber,
          amount: Number(created.amount),
          paymentMethod: created.paymentMethod,
          categoryId: created.categoryId,
          cashDrawerMovementId: created.cashDrawerMovementId,
        },
      });
      return created;
    });
  }
}
