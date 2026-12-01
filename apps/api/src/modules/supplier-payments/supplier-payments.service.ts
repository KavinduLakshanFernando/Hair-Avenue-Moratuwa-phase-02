import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CashDrawerMovementType,
  CashDrawerSessionStatus,
  Prisma,
  SupplierInvoiceStatus,
  SupplierPaymentMethod,
  SupplierPaymentStatus,
  SupplierStatus,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CurrentUserDto } from '@/modules/auth/dto/current-user.dto';
import {
  CreateSupplierPaymentDto,
  ManageChequeDto,
  SupplierPaymentQueryDto,
  SupplierPaymentResponseDto,
} from './dto/supplier-payment.dto';

@Injectable()
export class SupplierPaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private mapToResponseDto(payment: any): SupplierPaymentResponseDto {
    const allocations = (payment.allocations || []).map((alloc: any) => ({
      id: alloc.id,
      invoiceId: alloc.invoiceId,
      referenceCode: alloc.invoice?.referenceCode ?? '',
      invoiceNumber: alloc.invoice?.invoiceNumber ?? '',
      allocatedAmount: Number(alloc.allocatedAmount),
    }));

    let bankAccountAlias: string | null = null;
    if (payment.bankAccount) {
      const last4 = payment.bankAccount.accountNumber?.slice(-4) || '••••';
      bankAccountAlias = `${payment.bankAccount.accountAlias || payment.bankAccount.bankName} (•••• ${last4})`;
    }

    return {
      id: payment.id,
      supplierId: payment.supplierId,
      supplierCode: payment.supplier?.supplierCode ?? '',
      supplierName: payment.supplier?.name ?? '',
      paymentCode: payment.paymentCode,
      paymentDate: payment.paymentDate.toISOString(),
      paymentMethod: payment.paymentMethod,
      amount: Number(payment.amount),
      status: payment.status,
      referenceNumber: payment.referenceNumber,
      bankAccountId: payment.bankAccountId,
      bankAccountAlias,
      cashDrawerSessionId: payment.cashDrawerSessionId,
      cashDrawerMovementNumber: payment.cashDrawerMovement?.movementNumber ?? null,
      chequeNumber: payment.chequeNumber,
      chequeBankName: payment.chequeBankName,
      chequeDueDate: payment.chequeDueDate ? payment.chequeDueDate.toISOString().split('T')[0] : null,
      clearedAt: payment.clearedAt ? payment.clearedAt.toISOString() : null,
      bouncedAt: payment.bouncedAt ? payment.bouncedAt.toISOString() : null,
      bounceReason: payment.bounceReason,
      notes: payment.notes,
      allocations,
      createdAt: payment.createdAt.toISOString(),
      updatedAt: payment.updatedAt.toISOString(),
    };
  }

  async findAll(query: SupplierPaymentQueryDto): Promise<SupplierPaymentResponseDto[]> {
    const where: Prisma.SupplierPaymentWhereInput = {};

    if (query.supplierId) {
      where.supplierId = query.supplierId;
    }

    if (query.paymentMethod) {
      where.paymentMethod = query.paymentMethod;
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.fromDate || query.toDate) {
      where.paymentDate = {};
      if (query.fromDate) where.paymentDate.gte = new Date(query.fromDate);
      if (query.toDate) where.paymentDate.lte = new Date(query.toDate);
    }

    const payments = await this.prisma.supplierPayment.findMany({
      where,
      orderBy: { paymentDate: 'desc' },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        bankAccount: {
          select: { id: true, accountAlias: true, bankName: true, accountNumber: true },
        },
        cashDrawerMovement: {
          select: { id: true, movementNumber: true },
        },
        allocations: {
          include: {
            invoice: {
              select: { id: true, referenceCode: true, invoiceNumber: true },
            },
          },
        },
      },
    });

    return payments.map((p) => this.mapToResponseDto(p));
  }

  async findById(id: string): Promise<SupplierPaymentResponseDto> {
    const payment = await this.prisma.supplierPayment.findUnique({
      where: { id },
      include: {
        supplier: {
          select: { id: true, supplierCode: true, name: true },
        },
        bankAccount: {
          select: { id: true, accountAlias: true, bankName: true, accountNumber: true },
        },
        cashDrawerMovement: {
          select: { id: true, movementNumber: true },
        },
        allocations: {
          include: {
            invoice: {
              select: { id: true, referenceCode: true, invoiceNumber: true },
            },
          },
        },
      },
    });

    if (!payment) {
      throw new NotFoundException(`Supplier payment with ID "${id}" not found`);
    }

    return this.mapToResponseDto(payment);
  }

  async create(dto: CreateSupplierPaymentDto, user: CurrentUserDto): Promise<SupplierPaymentResponseDto> {
    const paymentAmount = new Prisma.Decimal(dto.amount);
    if (paymentAmount.lessThanOrEqualTo(0)) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    // Allocation sum check
    let sumAllocated = new Prisma.Decimal(0);
    const invoiceIdSet = new Set<string>();

    for (const alloc of dto.allocations) {
      if (invoiceIdSet.has(alloc.invoiceId)) {
        throw new BadRequestException(`Duplicate allocation for invoice ID "${alloc.invoiceId}" in the same payment`);
      }
      invoiceIdSet.add(alloc.invoiceId);

      const allocDecimal = new Prisma.Decimal(alloc.allocatedAmount);
      if (allocDecimal.lessThanOrEqualTo(0)) {
        throw new BadRequestException('Each allocated amount must be greater than zero');
      }
      sumAllocated = sumAllocated.add(allocDecimal);
    }

    if (!sumAllocated.equals(paymentAmount)) {
      throw new BadRequestException(
        `Total allocated amounts (LKR ${sumAllocated.toFixed(2)}) must exactly equal the payment disbursement amount (LKR ${paymentAmount.toFixed(2)})`,
      );
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock
      await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(hashtext('supplier_payment_allocation'))`);

      // 2. Validate Supplier
      const supplier = await tx.supplier.findUnique({
        where: { id: dto.supplierId },
      });
      if (!supplier) {
        throw new NotFoundException(`Supplier with ID "${dto.supplierId}" not found`);
      }
      if (supplier.status !== SupplierStatus.ACTIVE) {
        throw new BadRequestException(`Cannot disburse payment to inactive supplier "${supplier.name}"`);
      }

      // 3. Monotonic Sequence SPAY-00001
      const seqRow = await tx.$queryRaw<{ nextval: string }[]>`
        SELECT nextval('supplier_payment_code_seq')::text AS nextval
      `;
      const seqNum = parseInt(seqRow[0]?.nextval ?? '1', 10);
      const paymentCode = `SPAY-${String(seqNum).padStart(5, '0')}`;

      // 4. Method-specific disbursement checks
      let cashDrawerSessionId: string | null = null;
      let cashDrawerMovementId: string | null = null;
      let bankAccountId: string | null = null;
      let initialStatus: SupplierPaymentStatus = SupplierPaymentStatus.CONFIRMED;

      if (dto.paymentMethod === SupplierPaymentMethod.CASH) {
        // Active open drawer session required
        const activeSession = await tx.cashDrawerSession.findFirst({
          where: { status: CashDrawerSessionStatus.OPEN },
        });
        if (!activeSession) {
          throw new ConflictException(
            'Cannot disburse cash payment: No active cash drawer session is open. Please open a cash drawer session first.',
          );
        }

        // Available cash check
        const movements = await tx.cashDrawerMovement.findMany({
          where: { sessionId: activeSession.id },
        });
        const netSigned = movements.reduce(
          (sum: Prisma.Decimal, m: { signedAmount: Prisma.Decimal }) => sum.add(m.signedAmount),
          new Prisma.Decimal(0),
        );
        const availableCash = activeSession.openingCash.add(netSigned);

        if (paymentAmount.greaterThan(availableCash)) {
          throw new BadRequestException(
            `Insufficient cash in drawer. Available cash is LKR ${availableCash.toFixed(2)}, attempted to withdraw LKR ${paymentAmount.toFixed(2)} for supplier payment.`,
          );
        }

        // Generate Cash Drawer Movement CDM-XXXXX
        const cdmSeq = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('cash_drawer_movement_number_seq')`;
        const cdmNum = Number(cdmSeq?.[0]?.nextval ?? 1);
        const movementNumber = `CDM-${String(cdmNum).padStart(5, '0')}`;

        const movement = await tx.cashDrawerMovement.create({
          data: {
            movementNumber,
            sessionId: activeSession.id,
            type: CashDrawerMovementType.CASH_OUT,
            amount: paymentAmount,
            signedAmount: paymentAmount.negated(),
            operatorId: user.id,
            reason: `Supplier settlement: ${supplier.name} (${paymentCode})`,
            reference: paymentCode,
            sourceType: 'SUPPLIER_PAYMENT',
            sourceReference: paymentCode,
          },
        });

        cashDrawerSessionId = activeSession.id;
        cashDrawerMovementId = movement.id;
      } else if (dto.paymentMethod === SupplierPaymentMethod.BANK_TRANSFER) {
        if (!dto.bankAccountId) {
          throw new BadRequestException('bankAccountId is required for BANK_TRANSFER supplier payments');
        }
        const bankAccount = await tx.bankAccount.findUnique({
          where: { id: dto.bankAccountId },
        });
        if (!bankAccount) {
          throw new NotFoundException(`Bank account with ID "${dto.bankAccountId}" not found`);
        }
        if (!bankAccount.isActive) {
          throw new BadRequestException(`Selected bank account "${bankAccount.accountAlias}" is inactive`);
        }
        bankAccountId = bankAccount.id;
      } else if (dto.paymentMethod === SupplierPaymentMethod.CHEQUE) {
        if (!dto.chequeNumber || !dto.chequeNumber.trim()) {
          throw new BadRequestException('chequeNumber is required for CHEQUE supplier payments');
        }
        if (!dto.chequeDueDate) {
          throw new BadRequestException('chequeDueDate is required for CHEQUE supplier payments');
        }
        if (dto.bankAccountId) {
          const bankAccount = await tx.bankAccount.findUnique({
            where: { id: dto.bankAccountId },
          });
          if (bankAccount && bankAccount.isActive) {
            bankAccountId = bankAccount.id;
          }
        }
        // Cheques remain PENDING_CLEARANCE until cleared
        initialStatus = SupplierPaymentStatus.PENDING_CLEARANCE;
      }

      // 5. Create Payment record
      const payment = await tx.supplierPayment.create({
        data: {
          supplierId: dto.supplierId,
          paymentCode,
          paymentDate: new Date(dto.paymentDate),
          paymentMethod: dto.paymentMethod,
          amount: paymentAmount,
          status: initialStatus,
          referenceNumber: dto.referenceNumber?.trim() || null,
          bankAccountId,
          cashDrawerSessionId,
          cashDrawerMovementId,
          chequeNumber: dto.chequeNumber?.trim() || null,
          chequeBankName: dto.chequeBankName?.trim() || null,
          chequeDueDate: dto.chequeDueDate ? new Date(dto.chequeDueDate) : null,
          notes: dto.notes?.trim() || null,
          createdById: user.id,
        },
      });

      // 6. Process Allocations and update Invoice balances
      for (const alloc of dto.allocations) {
        const invoice = await tx.supplierInvoice.findUnique({
          where: { id: alloc.invoiceId },
        });

        if (!invoice) {
          throw new NotFoundException(`Supplier invoice with ID "${alloc.invoiceId}" not found`);
        }
        if (invoice.supplierId !== dto.supplierId) {
          throw new BadRequestException(
            `Invoice "${invoice.referenceCode}" does not belong to supplier "${supplier.name}"`,
          );
        }
        if (invoice.status === SupplierInvoiceStatus.CANCELLED) {
          throw new BadRequestException(`Cannot allocate payment to cancelled invoice "${invoice.referenceCode}"`);
        }
        if (invoice.status === SupplierInvoiceStatus.PAID || invoice.outstandingAmount.equals(0)) {
          throw new BadRequestException(`Invoice "${invoice.referenceCode}" is already fully paid`);
        }

        const allocAmount = new Prisma.Decimal(alloc.allocatedAmount);
        if (allocAmount.greaterThan(invoice.outstandingAmount)) {
          throw new BadRequestException(
            `Over-allocation error: Attempted to allocate LKR ${allocAmount.toFixed(2)} to invoice "${invoice.referenceCode}" which only has LKR ${invoice.outstandingAmount.toFixed(2)} remaining outstanding.`,
          );
        }

        // Record allocation
        await tx.supplierPaymentAllocation.create({
          data: {
            paymentId: payment.id,
            invoiceId: invoice.id,
            allocatedAmount: allocAmount,
          },
        });

        // Update invoice balances
        const newPaidAmount = invoice.paidAmount.add(allocAmount);
        const newOutstandingAmount = invoice.totalAmount.sub(newPaidAmount);
        const newStatus = newOutstandingAmount.equals(0)
          ? SupplierInvoiceStatus.PAID
          : SupplierInvoiceStatus.PARTIALLY_PAID;

        await tx.supplierInvoice.update({
          where: { id: invoice.id },
          data: {
            paidAmount: newPaidAmount,
            outstandingAmount: newOutstandingAmount,
            status: newStatus,
          },
        });
      }

      await this.auditService.logEvent({
        action: 'SUPPLIER_PAYMENT_CREATE',
        status: 'SUCCESS',
        actorId: user.id,
        actorUsername: user.username,
        targetId: payment.id,
        targetType: 'SUPPLIER_PAYMENT',
        details: {
          paymentCode,
          supplierName: supplier.name,
          method: dto.paymentMethod,
          amount: Number(paymentAmount),
          status: initialStatus,
        },
      });

      // Reload with relations for response
      const reloaded = await tx.supplierPayment.findUnique({
        where: { id: payment.id },
        include: {
          supplier: {
            select: { id: true, supplierCode: true, name: true },
          },
          bankAccount: {
            select: { id: true, accountAlias: true, bankName: true, accountNumber: true },
          },
          cashDrawerMovement: {
            select: { id: true, movementNumber: true },
          },
          allocations: {
            include: {
              invoice: {
                select: { id: true, referenceCode: true, invoiceNumber: true },
              },
            },
          },
        },
      });

      return this.mapToResponseDto(reloaded);
    });
  }

  async manageCheque(id: string, dto: ManageChequeDto, user: CurrentUserDto): Promise<SupplierPaymentResponseDto> {
    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const payment = await tx.supplierPayment.findUnique({
        where: { id },
        include: {
          supplier: true,
          allocations: {
            include: { invoice: true },
          },
        },
      });

      if (!payment) {
        throw new NotFoundException(`Supplier payment with ID "${id}" not found`);
      }

      if (payment.paymentMethod !== SupplierPaymentMethod.CHEQUE) {
        throw new BadRequestException('manageCheque can only be performed on CHEQUE payments');
      }

      if (payment.status !== SupplierPaymentStatus.PENDING_CLEARANCE) {
        throw new BadRequestException(
          `Cheque is already in "${payment.status}" status and cannot be modified further`,
        );
      }

      if (dto.action === 'CLEAR') {
        const updated = await tx.supplierPayment.update({
          where: { id },
          data: {
            status: SupplierPaymentStatus.CONFIRMED,
            clearedAt: new Date(),
            clearedById: user.id,
          },
          include: {
            supplier: {
              select: { id: true, supplierCode: true, name: true },
            },
            bankAccount: {
              select: { id: true, accountAlias: true, bankName: true, accountNumber: true },
            },
            cashDrawerMovement: {
              select: { id: true, movementNumber: true },
            },
            allocations: {
              include: {
                invoice: {
                  select: { id: true, referenceCode: true, invoiceNumber: true },
                },
              },
            },
          },
        });

        await this.auditService.logEvent({
          action: 'SUPPLIER_CHEQUE_CLEARED',
          status: 'SUCCESS',
          actorId: user.id,
          actorUsername: user.username,
          targetId: id,
          targetType: 'SUPPLIER_PAYMENT',
          details: {
            paymentCode: payment.paymentCode,
            chequeNumber: payment.chequeNumber,
          },
        });

        return this.mapToResponseDto(updated);
      } else {
        // BOUNCE: Must reverse the invoice allocations!
        if (!dto.bounceReason?.trim()) {
          throw new BadRequestException('bounceReason is required when bouncing a cheque');
        }

        for (const alloc of payment.allocations) {
          const inv = alloc.invoice;
          const restoredPaid = inv.paidAmount.sub(alloc.allocatedAmount);
          const restoredOutstanding = inv.totalAmount.sub(restoredPaid);
          const restoredStatus = restoredPaid.equals(0)
            ? SupplierInvoiceStatus.UNPAID
            : SupplierInvoiceStatus.PARTIALLY_PAID;

          await tx.supplierInvoice.update({
            where: { id: inv.id },
            data: {
              paidAmount: restoredPaid,
              outstandingAmount: restoredOutstanding,
              status: restoredStatus,
            },
          });
        }

        const updated = await tx.supplierPayment.update({
          where: { id },
          data: {
            status: SupplierPaymentStatus.BOUNCED,
            bouncedAt: new Date(),
            bouncedById: user.id,
            bounceReason: dto.bounceReason.trim(),
          },
          include: {
            supplier: {
              select: { id: true, supplierCode: true, name: true },
            },
            bankAccount: {
              select: { id: true, accountAlias: true, bankName: true, accountNumber: true },
            },
            cashDrawerMovement: {
              select: { id: true, movementNumber: true },
            },
            allocations: {
              include: {
                invoice: {
                  select: { id: true, referenceCode: true, invoiceNumber: true },
                },
              },
            },
          },
        });

        await this.auditService.logEvent({
          action: 'SUPPLIER_CHEQUE_BOUNCED',
          status: 'SUCCESS',
          actorId: user.id,
          actorUsername: user.username,
          targetId: id,
          targetType: 'SUPPLIER_PAYMENT',
          details: {
            paymentCode: payment.paymentCode,
            chequeNumber: payment.chequeNumber,
            reason: dto.bounceReason.trim(),
          },
        });

        return this.mapToResponseDto(updated);
      }
    });
  }
}
