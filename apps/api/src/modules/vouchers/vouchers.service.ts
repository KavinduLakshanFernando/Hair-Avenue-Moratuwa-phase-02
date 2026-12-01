import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import {
  Prisma,
  VoucherType,
  VoucherBenefitType,
  VoucherStatus,
  VoucherActivationMode,
  VoucherExpiryPolicy,
  VoucherSalePaymentStatus,
  PaymentMethod,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { CashDrawerService } from '@/modules/cash-drawer/cash-drawer.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import {
  IssuePaidVoucherDto,
  IssueFreeVoucherDto,
  ValidateVoucherDto,
  CancelVoucherDto,
  BlockVoucherDto,
  ReissueVoucherDto,
  UpdateVoucherPolicyDto,
  VoucherFilterDto,
  VoucherResponseDto,
  VoucherValidationResultDto,
  PrintableVoucherDto,
  VoucherSummaryKpiDto,
} from './dto';
import {
  formatVoucherCode,
  normalizeVoucherCode,
  computeVoucherExpiry,
  isVoucherExpired,
  isVoucherRedeemableAt,
  normalizeSerialNumber,
  isValidSerialNumber,
} from './utils/voucher-code.util';

import { SALON_BRANDING } from '@/common/constants/salon-branding.constants';

const SALON_INFO = {
  name: SALON_BRANDING.name,
  branch: SALON_BRANDING.branch,
  address: SALON_BRANDING.address,
  phone: SALON_BRANDING.phone,
};

@Injectable()
export class VouchersService {
  private readonly logger = new Logger(VouchersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cashDrawerService: CashDrawerService,
    private readonly auditService: AuditService,
  ) {}

  /**
   * Get or initialize global voucher policy settings
   */
  async getPolicy(): Promise<any> {
    let policy = await this.prisma.voucherPolicy.findFirst();
    if (!policy) {
      policy = await this.prisma.voucherPolicy.create({
        data: {
          defaultValidityDays: 90,
          expiringSoonDays: 7,
          expiryPolicy: VoucherExpiryPolicy.EXACT_DURATION,
          timezone: 'Asia/Colombo',
          requireCustomerVerification: true,
          allowPromotionStacking: false,
          paidMinInvoiceEqualsFace: true,
        },
      });
    }
    return policy;
  }

  /**
   * Update voucher policy settings
   */
  async updatePolicy(dto: UpdateVoucherPolicyDto, actorId: string): Promise<any> {
    const current = await this.getPolicy();
    const updated = await this.prisma.voucherPolicy.update({
      where: { id: current.id },
      data: {
        ...(dto.defaultValidityDays !== undefined && { defaultValidityDays: dto.defaultValidityDays }),
        ...(dto.expiringSoonDays !== undefined && { expiringSoonDays: dto.expiringSoonDays }),
        ...(dto.expiryPolicy !== undefined && { expiryPolicy: dto.expiryPolicy }),
        ...(dto.timezone !== undefined && { timezone: dto.timezone }),
        ...(dto.requireCustomerVerification !== undefined && { requireCustomerVerification: dto.requireCustomerVerification }),
        ...(dto.allowPromotionStacking !== undefined && { allowPromotionStacking: dto.allowPromotionStacking }),
        ...(dto.paidMinInvoiceEqualsFace !== undefined && { paidMinInvoiceEqualsFace: dto.paidMinInvoiceEqualsFace }),
      },
    });

    await this.logAuditEvent(null, 'POLICY_UPDATED', 'SUCCESS', actorId, {
      previous: current,
      updated,
    });

    return updated;
  }

  /**
   * Generate next sequential voucher code using PostgreSQL sequence, skipping any existing codes
   */
  async allocateVoucherCode(tx: Prisma.TransactionClient): Promise<string> {
    for (let attempts = 0; attempts < 1000; attempts++) {
      const seqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('voucher_code_seq')`;
      const num = Number(seqRes[0].nextval);
      const code = formatVoucherCode(num);
      const existing = await tx.voucher.findUnique({ where: { voucherCode: code } });
      if (!existing) {
        return code;
      }
    }
    throw new ConflictException('Failed to allocate unique voucher code after multiple attempts.');
  }

  /**
   * Issue a Paid Voucher with atomic payment processing & cash drawer entry
   */
  async issuePaidVoucher(dto: IssuePaidVoucherDto, userId: string): Promise<VoucherResponseDto> {
    const policy = await this.getPolicy();
    const validityDays =
      dto.validityDays === 0 ? 0 : (dto.validityDays ?? policy.defaultValidityDays);
    const now = new Date();

    let validFrom = now;
    if (dto.activationMode === VoucherActivationMode.SCHEDULED && dto.validFrom) {
      const scheduledDate = new Date(dto.validFrom);
      if (scheduledDate > now) {
        validFrom = scheduledDate;
      }
    }

    const expiresAt = computeVoucherExpiry({
      validFrom,
      validityDays,
      expiryPolicy: policy.expiryPolicy,
    });

    // Validate payments sum up to purchase price / face value
    const purchasePrice = dto.purchasePrice ?? dto.faceValue;
    const totalAllocated = dto.payments.reduce((sum, p) => sum + p.amount, 0);
    if (Math.abs(totalAllocated - purchasePrice) > 0.01) {
      throw new BadRequestException(
        `Total payment allocations (LKR ${totalAllocated.toFixed(2)}) must equal purchase price (LKR ${purchasePrice.toFixed(2)})`,
      );
    }

    const hasBankTransfer = dto.payments.some((p) => p.method === PaymentMethod.BANK_TRANSFER);
    const hasCash = dto.payments.some((p) => p.method === PaymentMethod.CASH);

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // If cash is involved, verify active cash drawer session exists
      let activeSession: any = null;
      if (hasCash) {
        activeSession = await tx.cashDrawerSession.findFirst({
          where: { status: 'OPEN' },
        });
        if (!activeSession) {
          throw new BadRequestException(
            'Active cash drawer session is required to collect cash payments for paid vouchers',
          );
        }
      }

      // Require manual serial number from preprinted voucher booklet (auto-generation is not permitted)
      const rawSerial = dto.serialNumber?.trim() || dto.voucherCode?.trim();
      if (!rawSerial) {
        throw new BadRequestException('Voucher code / serial number is mandatory. Auto-generation is not permitted.');
      }
      if (!isValidSerialNumber(rawSerial)) {
        throw new BadRequestException('Manual serial number must be 1-32 alphanumeric characters.');
      }
      const voucherCode = normalizeSerialNumber(rawSerial);
      const existing = await tx.voucher.findUnique({ where: { voucherCode } });
      if (existing) {
        throw new ConflictException(`Voucher serial number #${voucherCode} is already registered.`);
      }

      // Determine initial voucher status
      // Invariant: Bank transfer payments leave voucher in PENDING_PAYMENT until approved
      let status: VoucherStatus = VoucherStatus.PENDING_PAYMENT;
      if (!hasBankTransfer) {
        status =
          dto.activationMode === VoucherActivationMode.SCHEDULED && validFrom > now
            ? VoucherStatus.SCHEDULED
            : VoucherStatus.ACTIVE;
      }

      // Create Voucher
      const voucher = await tx.voucher.create({
        data: {
          voucherCode,
          type: VoucherType.PAID,
          benefitType: VoucherBenefitType.FIXED_AMOUNT,
          faceValue: new Prisma.Decimal(dto.faceValue),
          status,
          activationMode: dto.activationMode || VoucherActivationMode.IMMEDIATE,
          purchaserCustomerId: dto.purchaserCustomerId || null,
          recipientCustomerId: dto.recipientCustomerId || null,
          recipientName: dto.recipientName?.trim() || null,
          recipientPhone: dto.recipientPhone?.trim() || null,
          issuedById: userId,
          issuedAt: now,
          validFrom,
          expiresAt,
          idempotencyKey: dto.idempotencyKey || null,
          ...(dto.allowedSectionIds?.length && {
            eligibleSections: {
              create: dto.allowedSectionIds.map((secId) => ({ sectionId: secId })),
            },
          }),
        },
      });

      // Create VoucherSale record
      const sale = await tx.voucherSale.create({
        data: {
          voucherId: voucher.id,
          faceValue: new Prisma.Decimal(dto.faceValue),
          amountReceived: new Prisma.Decimal(purchasePrice),
          currency: 'LKR',
          notes: dto.notes || null,
        },
      });

      // Process payment allocations
      for (const p of dto.payments) {
        let paymentStatus: VoucherSalePaymentStatus = VoucherSalePaymentStatus.CONFIRMED;
        let drawerMovementId: string | null = null;

        if (p.method === PaymentMethod.BANK_TRANSFER) {
          paymentStatus = VoucherSalePaymentStatus.PENDING;
        } else if (p.method === PaymentMethod.CASH) {
          // Post CASH_IN to cash drawer exactly once
          const movement = await this.cashDrawerService.recordPosPaymentMovement(tx, {
            sessionId: activeSession.id,
            amount: new Prisma.Decimal(p.amount),
            operatorId: userId,
            paymentId: sale.id,
            paymentNumber: `VOUCHER-${voucherCode}`,
            invoiceNumber: `VOUCHER-${voucherCode}`,
            idempotencyKey: dto.idempotencyKey ? `${dto.idempotencyKey}_cash` : undefined,
          });
          drawerMovementId = movement.id;
        }

        await tx.voucherSalePayment.create({
          data: {
            voucherSaleId: sale.id,
            method: p.method,
            status: paymentStatus,
            amount: new Prisma.Decimal(p.amount),
            cashTendered: p.cashTendered ? new Prisma.Decimal(p.cashTendered) : null,
            changeReturned:
              p.cashTendered && p.cashTendered > p.amount
                ? new Prisma.Decimal(p.cashTendered - p.amount)
                : null,
            cashDrawerSessionId: p.method === PaymentMethod.CASH ? activeSession.id : null,
            cashDrawerMovementId: drawerMovementId,
            cardTerminalId: p.cardTerminalId || null,
            cardAuthCode: p.cardAuthCode || null,
            cardLast4: p.cardLast4 || null,
            terminalTxnRef: p.cardSlipRef || null,
            bankAccountId: p.bankAccountId || null,
            bankTransferRef: p.bankTransferRef || null,
            createdById: userId,
          },
        });
      }

      await tx.voucherAuditEvent.create({
        data: {
          voucherId: voucher.id,
          action: 'ISSUED_PAID',
          status: 'SUCCESS',
          actorId: userId,
          details: JSON.parse(
            JSON.stringify({
              faceValue: dto.faceValue,
              purchasePrice,
              status,
              payments: dto.payments,
            }),
          ),
        },
      });

      return this.mapToResponse(voucher);
    });
  }

  /**
   * Issue a Free / Complimentary Voucher (Authorized management only)
   */
  async issueFreeVoucher(dto: IssueFreeVoucherDto, userId: string): Promise<VoucherResponseDto> {
    if (!dto.issueReason || !dto.issueReason.trim()) {
      throw new BadRequestException('Mandatory documented issue reason is required for complimentary vouchers');
    }

    const policy = await this.getPolicy();
    const validityDays =
      dto.validityDays === 0 ? 0 : (dto.validityDays ?? policy.defaultValidityDays);
    const now = new Date();

    let validFrom = now;
    if (dto.activationMode === VoucherActivationMode.SCHEDULED && dto.validFrom) {
      const scheduledDate = new Date(dto.validFrom);
      if (scheduledDate > now) {
        validFrom = scheduledDate;
      }
    }

    const expiresAt = computeVoucherExpiry({
      validFrom,
      validityDays,
      expiryPolicy: policy.expiryPolicy,
    });

    const status =
      dto.activationMode === VoucherActivationMode.SCHEDULED && validFrom > now
        ? VoucherStatus.SCHEDULED
        : VoucherStatus.ACTIVE;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Require manual serial number from preprinted voucher booklet (auto-generation is not permitted)
      const rawSerial = dto.serialNumber?.trim() || dto.voucherCode?.trim();
      if (!rawSerial) {
        throw new BadRequestException('Voucher code / serial number is mandatory. Auto-generation is not permitted.');
      }
      if (!isValidSerialNumber(rawSerial)) {
        throw new BadRequestException('Manual serial number must be 1-32 alphanumeric characters.');
      }
      const voucherCode = normalizeSerialNumber(rawSerial);
      const existing = await tx.voucher.findUnique({ where: { voucherCode } });
      if (existing) {
        throw new ConflictException(`Voucher serial number #${voucherCode} is already registered.`);
      }

      const voucher = await tx.voucher.create({
        data: {
          voucherCode,
          type: VoucherType.FREE,
          benefitType: dto.benefitType,
          faceValue: dto.faceValue ? new Prisma.Decimal(dto.faceValue) : null,
          percentageValue: dto.percentageValue ? new Prisma.Decimal(dto.percentageValue) : null,
          serviceId: dto.serviceId || null,
          status,
          activationMode: dto.activationMode || VoucherActivationMode.IMMEDIATE,
          recipientCustomerId: dto.recipientCustomerId || null,
          recipientName: dto.recipientName?.trim() || null,
          recipientPhone: dto.recipientPhone?.trim() || null,
          issuedById: userId,
          issuedAt: now,
          validFrom,
          expiresAt,
          issueReason: dto.issueReason.trim(),
          idempotencyKey: dto.idempotencyKey || null,
          ...(dto.allowedSectionIds?.length && {
            eligibleSections: {
              create: dto.allowedSectionIds.map((secId) => ({ sectionId: secId })),
            },
          }),
        },
      });

      await tx.voucherAuditEvent.create({
        data: {
          voucherId: voucher.id,
          action: 'ISSUED_FREE',
          status: 'SUCCESS',
          actorId: userId,
          details: {
            benefitType: dto.benefitType,
            faceValue: dto.faceValue,
            percentageValue: dto.percentageValue,
            serviceId: dto.serviceId,
            reason: dto.issueReason,
          },
        },
      });

      return this.mapToResponse(voucher);
    });
  }

  /**
   * Validate a Voucher Code at POS (Rate-limited, non-consuming check)
   */
  async validateVoucher(dto: ValidateVoucherDto, actorId: string): Promise<VoucherValidationResultDto> {
    const rawCode = dto.voucherCode?.trim();
    if (!rawCode) {
      return { isValid: false, message: 'Please enter a valid voucher code' };
    }

    // Normalize code (strips leading '#', converts to uppercase, pads sequences < 4 digits)
    const normalizedCode = normalizeVoucherCode(rawCode);
    const cleanWithoutHash = rawCode.replace(/^#+/, '').trim().toUpperCase();

    let voucher = await this.prisma.voucher.findUnique({
      where: { voucherCode: normalizedCode },
      include: {
        purchaserCustomer: true,
        recipientCustomer: true,
        eligibleSections: { include: { section: true } },
        service: true,
      },
    });

    if (!voucher && cleanWithoutHash && cleanWithoutHash !== normalizedCode) {
      voucher = await this.prisma.voucher.findUnique({
        where: { voucherCode: cleanWithoutHash },
        include: {
          purchaserCustomer: true,
          recipientCustomer: true,
          eligibleSections: { include: { section: true } },
          service: true,
        },
      });
    }

    if (!voucher && rawCode !== normalizedCode && rawCode !== cleanWithoutHash) {
      voucher = await this.prisma.voucher.findUnique({
        where: { voucherCode: rawCode },
        include: {
          purchaserCustomer: true,
          recipientCustomer: true,
          eligibleSections: { include: { section: true } },
          service: true,
        },
      });
    }

    if (!voucher) {
      await this.logAuditEvent(null, 'LOOKUP_FAILED', 'REJECTED', actorId, {
        attemptedCode: rawCode,
        reason: 'NOT_FOUND',
      });
      const displayCode = cleanWithoutHash || rawCode;
      return { isValid: false, message: `Voucher #${displayCode} not found` };
    }

    const now = new Date();
    const policy = await this.getPolicy();

    // Check status
    if (voucher.status === VoucherStatus.REDEEMED) {
      const redeemedDate = voucher.redeemedAt
        ? new Date(voucher.redeemedAt).toISOString().split('T')[0]
        : null;
      const dateMsg = redeemedDate ? ` on ${redeemedDate}` : '';
      return {
        isValid: false,
        message: `This voucher has already been redeemed${dateMsg}. One-time use only.`,
        voucher: this.mapToResponse(voucher),
      };
    }
    if (voucher.status === VoucherStatus.CANCELLED) {
      const reason = voucher.cancellationReason?.trim();
      const reasonText = reason ? ` (Reason: ${reason})` : '';
      return {
        isValid: false,
        message: `This voucher is cancelled${reasonText}. Please contact a manager.`,
        voucher: this.mapToResponse(voucher),
      };
    }
    if (voucher.status === VoucherStatus.BLOCKED) {
      const reason = voucher.blockedReason?.trim();
      const reasonText = reason ? ` (Reason: ${reason})` : '';
      return {
        isValid: false,
        message: `This voucher is blocked${reasonText}. Please contact a manager.`,
        voucher: this.mapToResponse(voucher),
      };
    }
    if (voucher.status === VoucherStatus.PENDING_PAYMENT) {
      return {
        isValid: false,
        message: 'This voucher has pending payments awaiting confirmation and is not active yet.',
        voucher: this.mapToResponse(voucher),
      };
    }

    // Check time boundaries
    const timeCheck = isVoucherRedeemableAt(voucher.validFrom, voucher.expiresAt, now);
    if (!timeCheck.redeemable) {
      return {
        isValid: false,
        message: timeCheck.reason,
        voucher: this.mapToResponse(voucher),
      };
    }

    // Section restriction check
    if (dto.sectionId && voucher.eligibleSections?.length > 0) {
      const allowed = voucher.eligibleSections.some((es) => es.sectionId === dto.sectionId);
      if (!allowed) {
        const allowedNames = voucher.eligibleSections.map((es) => es.section.name).join(', ');
        return {
          isValid: false,
          message: `This voucher is only valid in sections: ${allowedNames}`,
          voucher: this.mapToResponse(voucher),
        };
      }
    }

    // Customer verification check (if required by policy and voucher is recipient-bound)
    if (policy.requireCustomerVerification && voucher.recipientCustomerId) {
      if (dto.customerId && dto.customerId !== voucher.recipientCustomerId) {
        return {
          isValid: false,
          message: 'Voucher recipient does not match the invoice customer.',
          voucher: this.mapToResponse(voucher),
        };
      }
    }

    // Minimum Invoice Value Check for PAID vouchers (default: invoice >= face value)
    const invoiceAmount = dto.invoiceAmount ?? 0;
    const faceValue = Number(voucher.faceValue ?? 0);

    if (voucher.type === VoucherType.PAID && policy.paidMinInvoiceEqualsFace) {
      if (invoiceAmount > 0 && invoiceAmount < faceValue) {
        return {
          isValid: false,
          message: `This voucher requires an eligible invoice value of at least LKR ${faceValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}.`,
          voucher: this.mapToResponse(voucher),
        };
      }
    }

    // Calculate applicable amount
    let applicableAmount = 0;
    if (voucher.type === VoucherType.PAID) {
      applicableAmount = invoiceAmount > 0 ? Math.min(faceValue, invoiceAmount) : faceValue;
    } else {
      // FREE voucher
      if (voucher.benefitType === VoucherBenefitType.FIXED_AMOUNT) {
        applicableAmount = invoiceAmount > 0 ? Math.min(faceValue, invoiceAmount) : faceValue;
      } else if (voucher.benefitType === VoucherBenefitType.PERCENTAGE) {
        const pct = Number(voucher.percentageValue ?? 0);
        applicableAmount = Number(((invoiceAmount * pct) / 100).toFixed(2));
      } else if (voucher.benefitType === VoucherBenefitType.SERVICE) {
        applicableAmount = faceValue;
      }
    }

    return {
      isValid: true,
      message: 'Voucher is active and eligible for redemption',
      applicableAmount,
      redemptionTreatment: voucher.type === VoucherType.PAID ? 'TENDER' : 'DISCOUNT',
      voucher: this.mapToResponse(voucher),
    };
  }

  /**
   * Cancel an unredeemed voucher (Permitted roles only)
   */
  async cancelVoucher(id: string, dto: CancelVoucherDto, userId: string): Promise<VoucherResponseDto> {
    const voucher = await this.prisma.voucher.findUnique({ where: { id } });
    if (!voucher) {
      throw new NotFoundException(`Voucher with ID ${id} not found`);
    }
    if (voucher.status === VoucherStatus.REDEEMED) {
      throw new BadRequestException('Cannot cancel a voucher that has already been redeemed');
    }
    if (voucher.status === VoucherStatus.CANCELLED) {
      throw new BadRequestException('Voucher is already cancelled');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const v = await tx.voucher.update({
        where: { id },
        data: {
          status: VoucherStatus.CANCELLED,
          cancellationReason: dto.reason.trim(),
          cancelledAt: new Date(),
          cancelledById: userId,
        },
      });

      await tx.voucherAuditEvent.create({
        data: {
          voucherId: id,
          action: 'CANCELLED',
          status: 'SUCCESS',
          actorId: userId,
          details: { reason: dto.reason },
        },
      });

      return v;
    });

    return this.mapToResponse(updated);
  }

  /**
   * Block an active voucher
   */
  async blockVoucher(id: string, dto: BlockVoucherDto, userId: string): Promise<VoucherResponseDto> {
    if (!dto.reason || !dto.reason.trim()) {
      throw new BadRequestException('A reason is required to block a voucher');
    }

    const voucher = await this.prisma.voucher.findUnique({ where: { id } });
    if (!voucher) throw new NotFoundException(`Voucher with ID ${id} not found`);
    if (voucher.status === VoucherStatus.REDEEMED) {
      throw new BadRequestException('Cannot block a redeemed voucher');
    }

    const updated = await this.prisma.voucher.update({
      where: { id },
      data: {
        status: VoucherStatus.BLOCKED,
        blockedAt: new Date(),
        blockedById: userId,
        blockedReason: dto.reason.trim(),
      },
    });

    await this.logAuditEvent(id, 'BLOCKED', 'SUCCESS', userId, { reason: dto.reason.trim() });
    return this.mapToResponse(updated);
  }

  /**
   * Unblock a blocked voucher
   */
  async unblockVoucher(id: string, userId: string): Promise<VoucherResponseDto> {
    const voucher = await this.prisma.voucher.findUnique({ where: { id } });
    if (!voucher) throw new NotFoundException(`Voucher with ID ${id} not found`);
    if (voucher.status !== VoucherStatus.BLOCKED) {
      throw new BadRequestException('Voucher is not blocked');
    }

    const now = new Date();
    const isExpiredNow = isVoucherExpired(voucher.expiresAt, now);
    const newStatus = isExpiredNow
      ? VoucherStatus.EXPIRED
      : voucher.validFrom > now
        ? VoucherStatus.SCHEDULED
        : VoucherStatus.ACTIVE;

    const updated = await this.prisma.voucher.update({
      where: { id },
      data: {
        status: newStatus,
        blockedAt: null,
        blockedById: null,
        blockedReason: null,
      },
    });

    await this.logAuditEvent(id, 'UNBLOCKED', 'SUCCESS', userId, { restoredStatus: newStatus });
    return this.mapToResponse(updated);
  }

  /**
   * Confirm pending bank transfer payment for a paid voucher and activate upon full settlement
   */
  async confirmVoucherSalePayment(paymentId: string, userId: string): Promise<VoucherResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.voucherSalePayment.findUnique({
        where: { id: paymentId },
        include: { voucherSale: { include: { voucher: true, payments: true } } },
      });
      if (!payment) {
        throw new NotFoundException(`Voucher payment ${paymentId} not found`);
      }
      if (payment.status === VoucherSalePaymentStatus.CONFIRMED) {
        return this.mapToResponse(payment.voucherSale.voucher);
      }

      await tx.voucherSalePayment.update({
        where: { id: paymentId },
        data: {
          status: VoucherSalePaymentStatus.CONFIRMED,
          bankVerifiedById: userId,
          bankVerifiedAt: new Date(),
        },
      });

      const allPayments = await tx.voucherSalePayment.findMany({
        where: { voucherSaleId: payment.voucherSaleId },
      });
      const allConfirmed = allPayments.every((p) => p.status === VoucherSalePaymentStatus.CONFIRMED);

      // Keep voucherSale.amountReceived in sync with confirmed payments
      const confirmedTotal = allPayments
        .filter((p) => p.status === VoucherSalePaymentStatus.CONFIRMED)
        .reduce((sum, p) => sum + Number(p.amount), 0);
      await tx.voucherSale.update({
        where: { id: payment.voucherSaleId },
        data: { amountReceived: confirmedTotal },
      });

      const voucher = payment.voucherSale.voucher;
      let updatedVoucher = voucher;
      if (allConfirmed && voucher.status === VoucherStatus.PENDING_PAYMENT) {
        const now = new Date();
        const newStatus = voucher.validFrom > now ? VoucherStatus.SCHEDULED : VoucherStatus.ACTIVE;
        updatedVoucher = await tx.voucher.update({
          where: { id: voucher.id },
          data: { status: newStatus },
          include: {
            purchaserCustomer: true,
            recipientCustomer: true,
            eligibleSections: { include: { section: true } },
            service: true,
            issuedBy: true,
          },
        });

        await tx.voucherAuditEvent.create({
          data: {
            voucherId: voucher.id,
            action: 'PAYMENT_CONFIRMED',
            status: 'SUCCESS',
            actorId: userId,
            details: { paymentId, newStatus },
          },
        });
      }

      return this.mapToResponse(updatedVoucher);
    });
  }

  /**
   * Reissue a voucher (Invalidate original, allocate new sequential code, link records)
   */
  async reissueVoucher(id: string, dto: ReissueVoucherDto, userId: string): Promise<VoucherResponseDto> {
    const original = await this.prisma.voucher.findUnique({
      where: { id },
      include: { eligibleSections: true },
    });
    if (!original) throw new NotFoundException(`Voucher with ID ${id} not found`);
    if (original.status === VoucherStatus.REDEEMED) {
      throw new BadRequestException('Cannot reissue a voucher that has already been redeemed');
    }

    return this.prisma.$transaction(async (tx) => {
      // 1. Cancel original
      await tx.voucher.update({
        where: { id },
        data: {
          status: VoucherStatus.CANCELLED,
          cancellationReason: `Reissued as replacement. Reason: ${dto.reason.trim()}`,
          cancelledAt: new Date(),
          cancelledById: userId,
        },
      });

      // 2. Allocate new sequential code
      const newCode = await this.allocateVoucherCode(tx);

      // 3. Create replacement voucher preserving exact financial terms and validity boundaries
      const replacement = await tx.voucher.create({
        data: {
          voucherCode: newCode,
          type: original.type,
          benefitType: original.benefitType,
          faceValue: original.faceValue,
          percentageValue: original.percentageValue,
          serviceId: original.serviceId,
          status: original.validFrom > new Date() ? VoucherStatus.SCHEDULED : VoucherStatus.ACTIVE,
          activationMode: original.activationMode,
          purchaserCustomerId: original.purchaserCustomerId,
          recipientCustomerId: original.recipientCustomerId,
          issuedById: userId,
          issuedAt: new Date(),
          validFrom: original.validFrom,
          expiresAt: original.expiresAt,
          issueReason: `Replacement for voucher #${original.voucherCode}. Reason: ${dto.reason.trim()}`,
          reissuedFromId: original.id,
          ...(original.eligibleSections?.length && {
            eligibleSections: {
              create: original.eligibleSections.map((es) => ({ sectionId: es.sectionId })),
            },
          }),
        },
      });

      await tx.voucherAuditEvent.create({
        data: {
          voucherId: replacement.id,
          action: 'REISSUED',
          status: 'SUCCESS',
          actorId: userId,
          details: {
            originalId: original.id,
            originalCode: original.voucherCode,
            newCode: replacement.voucherCode,
            reason: dto.reason,
          },
        },
      });

      return this.mapToResponse(replacement);
    });
  }

  /**
   * Get printable voucher representation & audit reprint count
   */
  async getPrintableVoucher(id: string, actorId: string, isReprint = false): Promise<PrintableVoucherDto> {
    const voucher = await this.prisma.voucher.findUnique({
      where: { id },
      include: {
        purchaserCustomer: true,
        recipientCustomer: true,
        eligibleSections: { include: { section: true } },
        service: true,
        issuedBy: true,
      },
    });
    if (!voucher) throw new NotFoundException(`Voucher with ID ${id} not found`);

    if (isReprint) {
      await this.logAuditEvent(voucher.id, 'REPRINTED', 'SUCCESS', actorId, {
        reprintedAt: new Date().toISOString(),
      });
    }

    let benefitSummary = '';
    if (voucher.type === VoucherType.PAID || voucher.benefitType === VoucherBenefitType.FIXED_AMOUNT) {
      benefitSummary = `LKR ${Number(voucher.faceValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
    } else if (voucher.benefitType === VoucherBenefitType.PERCENTAGE) {
      benefitSummary = `${Number(voucher.percentageValue)}% Discount`;
    } else if (voucher.benefitType === VoucherBenefitType.SERVICE) {
      benefitSummary = voucher.service?.name ? `Complimentary ${voucher.service.name}` : 'Complimentary Service';
    }

    const applicableSections =
      voucher.eligibleSections && voucher.eligibleSections.length > 0
        ? voucher.eligibleSections.map((s) => s.section.name)
        : ['All Salon Sections (Gents, Ladies, Weddings, Retail)'];

    return {
      salonName: SALON_INFO.name,
      branch: SALON_INFO.branch,
      address: SALON_INFO.address,
      phone: SALON_INFO.phone,
      voucherCode: voucher.voucherCode,
      type: voucher.type,
      benefitType: voucher.benefitType,
      benefitSummary,
      faceValue: voucher.faceValue ? Number(voucher.faceValue) : undefined,
      percentageValue: voucher.percentageValue ? Number(voucher.percentageValue) : undefined,
      serviceName: voucher.service?.name,
      issueDate: (voucher.issuedAt || new Date()).toISOString(),
      validFrom: (voucher.validFrom || new Date()).toISOString(),
      expiresAt: (voucher.expiresAt || new Date()).toISOString(),
      recipientName: voucher.recipientName || voucher.recipientCustomer?.fullName || undefined,
      applicableSections,
      issuedByName: voucher.issuedBy?.username || 'Authorized Staff',
      terms:
        'One-Time Use Only. Cannot be redeemed partially or exchanged for physical cash. Manual voucher code verification required at POS.',
      isReprint,
    };
  }

  /**
   * Find paginated vouchers with multi-criteria filtering
   */
  async findAll(filter: VoucherFilterDto): Promise<{ items: VoucherResponseDto[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, filter.page || 1);
    const limit = Math.max(1, Math.min(100, filter.limit || 20));
    const skip = (page - 1) * limit;

    const rawSearch = filter.search?.trim();
    const searchConditions: Prisma.VoucherWhereInput[] = [];

    if (rawSearch) {
      const strippedCode = rawSearch.replace(/^#+/, '').trim();
      const normalizedCode = normalizeVoucherCode(rawSearch);

      // 1. Voucher code search (match raw input, stripped '#' prefix, and zero-padded sequence)
      searchConditions.push({ voucherCode: { contains: rawSearch, mode: 'insensitive' } });
      if (strippedCode && strippedCode !== rawSearch) {
        searchConditions.push({ voucherCode: { contains: strippedCode, mode: 'insensitive' } });
      }
      if (normalizedCode && normalizedCode !== rawSearch && normalizedCode !== strippedCode) {
        searchConditions.push({ voucherCode: { contains: normalizedCode, mode: 'insensitive' } });
      }

      // 2. Direct voucher recipient fields (walk-in or manually documented recipient)
      searchConditions.push(
        { recipientName: { contains: rawSearch, mode: 'insensitive' } },
        { recipientPhone: { contains: rawSearch, mode: 'insensitive' } },
      );

      // 3. Purchaser customer fields
      searchConditions.push(
        { purchaserCustomer: { fullName: { contains: rawSearch, mode: 'insensitive' } } },
        { purchaserCustomer: { mobileNumber: { contains: rawSearch, mode: 'insensitive' } } },
        { purchaserCustomer: { customerCode: { contains: rawSearch, mode: 'insensitive' } } },
      );

      // 4. Recipient customer fields
      searchConditions.push(
        { recipientCustomer: { fullName: { contains: rawSearch, mode: 'insensitive' } } },
        { recipientCustomer: { mobileNumber: { contains: rawSearch, mode: 'insensitive' } } },
        { recipientCustomer: { customerCode: { contains: rawSearch, mode: 'insensitive' } } },
      );

      // If stripped text differs (e.g. user prefixed query with '#'), also match customer names with stripped string
      if (strippedCode && strippedCode !== rawSearch) {
        searchConditions.push(
          { recipientName: { contains: strippedCode, mode: 'insensitive' } },
          { purchaserCustomer: { fullName: { contains: strippedCode, mode: 'insensitive' } } },
          { recipientCustomer: { fullName: { contains: strippedCode, mode: 'insensitive' } } },
        );
      }
    }

    const where: Prisma.VoucherWhereInput = {
      ...(filter.type && filter.type !== ('ALL' as any) && { type: filter.type }),
      ...(filter.status && filter.status !== ('ALL' as any) && { status: filter.status }),
      ...(filter.sectionId && {
        eligibleSections: { some: { sectionId: filter.sectionId } },
      }),
      ...(filter.startDate && {
        issuedAt: { gte: new Date(filter.startDate) },
      }),
      ...(filter.endDate && {
        issuedAt: { lte: new Date(filter.endDate) },
      }),
      ...(searchConditions.length > 0 && {
        OR: searchConditions,
      }),
    };

    const [items, total] = await Promise.all([
      this.prisma.voucher.findMany({
        where,
        skip,
        take: limit,
        orderBy: { issuedAt: 'desc' },
        include: {
          purchaserCustomer: true,
          recipientCustomer: true,
          eligibleSections: { include: { section: true } },
          service: true,
          issuedBy: true,
          redeemedBy: true,
        },
      }),
      this.prisma.voucher.count({ where }),
    ]);

    return {
      items: items.map((item) => this.mapToResponse(item)),
      total,
      page,
      limit,
    };
  }

  /**
   * Get single voucher by ID
   */
  async findById(id: string): Promise<VoucherResponseDto> {
    const voucher = await this.prisma.voucher.findUnique({
      where: { id },
      include: {
        purchaserCustomer: true,
        recipientCustomer: true,
        eligibleSections: { include: { section: true } },
        service: true,
        issuedBy: true,
        redeemedBy: true,
        sales: { include: { payments: true } },
        redemptions: { include: { invoice: true, section: true } },
      },
    });
    if (!voucher) throw new NotFoundException(`Voucher with ID ${id} not found`);
    return this.mapToResponse(voucher);
  }

  /**
   * Get KPI Summary for Admin Dashboard
   */
  async getSummaryKpis(): Promise<VoucherSummaryKpiDto> {
    const vouchers = await this.prisma.voucher.findMany({
      select: {
        type: true,
        status: true,
        faceValue: true,
        expiresAt: true,
      },
    });

    const now = new Date();
    let totalIssued = vouchers.length;
    let totalPaidVouchers = 0;
    let totalFreeVouchers = 0;
    let totalActive = 0;
    let totalRedeemed = 0;
    let totalExpired = 0;
    let totalCancelled = 0;
    let totalBlocked = 0;
    let outstandingPaidVoucherLiability = 0;

    for (const v of vouchers) {
      if (v.type === VoucherType.PAID) totalPaidVouchers++;
      if (v.type === VoucherType.FREE) totalFreeVouchers++;

      const isExp = isVoucherExpired(v.expiresAt, now);
      if (v.status === VoucherStatus.REDEEMED) {
        totalRedeemed++;
      } else if (v.status === VoucherStatus.CANCELLED) {
        totalCancelled++;
      } else if (v.status === VoucherStatus.BLOCKED) {
        totalBlocked++;
      } else if (v.status === VoucherStatus.EXPIRED || (isExp && (v.status === VoucherStatus.ACTIVE || v.status === VoucherStatus.SCHEDULED))) {
        totalExpired++;
      } else if (v.status === VoucherStatus.ACTIVE) {
        totalActive++;
        if (v.type === VoucherType.PAID && v.faceValue) {
          outstandingPaidVoucherLiability += Number(v.faceValue);
        }
      }
    }

    const [paymentAgg, salesAgg] = await Promise.all([
      this.prisma.voucherSalePayment.aggregate({
        where: { status: VoucherSalePaymentStatus.CONFIRMED },
        _sum: { amount: true },
      }),
      this.prisma.voucherSale.aggregate({
        _sum: { amountReceived: true },
      }),
    ]);
    const totalPaidVoucherSalesVolume = Math.max(
      Number(paymentAgg._sum.amount || 0),
      Number(salesAgg._sum.amountReceived || 0),
    );

    const redemptions = await this.prisma.voucherRedemption.findMany({
      where: { complimentaryValue: { not: null } },
      select: { complimentaryValue: true },
    });
    const totalComplimentaryDiscountsRedeemed = redemptions.reduce(
      (sum, r) => sum + Number(r.complimentaryValue || 0),
      0,
    );

    return {
      totalIssued,
      totalPaidVouchers,
      totalFreeVouchers,
      totalActive,
      totalRedeemed,
      totalExpired,
      totalCancelled,
      totalBlocked,
      outstandingPaidVoucherLiability,
      totalPaidVoucherSalesVolume,
      totalComplimentaryDiscountsRedeemed,
    };
  }

  /**
   * Helper: audit event logger
   */
  private async logAuditEvent(
    voucherId: string | null,
    action: string,
    status: string,
    actorId?: string,
    details?: any,
  ) {
    try {
      await this.prisma.voucherAuditEvent.create({
        data: {
          voucherId: voucherId || null,
          action,
          status,
          actorId: actorId || null,
          details: details ? JSON.parse(JSON.stringify(details)) : Prisma.JsonNull,
        },
      });
    } catch (err: unknown) {
      this.logger.error('Failed to write voucher audit event', err);
    }
  }

  /**
   * Map database Voucher entity to VoucherResponseDto
   */
  private mapToResponse(voucher: any): VoucherResponseDto {
    const now = new Date();
    const expiresAt = voucher.expiresAt ? new Date(voucher.expiresAt) : new Date();
    const validFrom = voucher.validFrom ? new Date(voucher.validFrom) : new Date();
    const isExpired = isVoucherExpired(expiresAt, now);
    const msRemaining = expiresAt.getTime() - now.getTime();
    const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
    const isExpiringSoon = !isExpired && daysRemaining <= 7;

    return {
      id: voucher.id,
      voucherCode: voucher.voucherCode,
      type: voucher.type,
      benefitType: voucher.benefitType,
      faceValue: voucher.faceValue ? Number(voucher.faceValue) : undefined,
      percentageValue: voucher.percentageValue ? Number(voucher.percentageValue) : undefined,
      serviceId: voucher.serviceId || undefined,
      serviceName: voucher.service?.name,
      status: isExpired && voucher.status === VoucherStatus.ACTIVE ? VoucherStatus.EXPIRED : voucher.status,
      activationMode: voucher.activationMode,
      validFrom: validFrom.toISOString(),
      expiresAt: expiresAt.toISOString(),
      isExpired,
      isExpiringSoon,
      daysRemaining,
      purchaserCustomerId: voucher.purchaserCustomerId || undefined,
      purchaserName: voucher.purchaserCustomer?.fullName,
      recipientCustomerId: voucher.recipientCustomerId || undefined,
      recipientName: voucher.recipientName || voucher.recipientCustomer?.fullName || undefined,
      recipientPhone: voucher.recipientPhone || voucher.recipientCustomer?.mobileNumber || undefined,
      issuedById: voucher.issuedById,
      issuedByName: voucher.issuedBy?.fullName || voucher.issuedBy?.username,
      issuedAt: (voucher.issuedAt ? new Date(voucher.issuedAt) : new Date()).toISOString(),
      issueReason: voucher.issueReason || undefined,
      redeemedAt: voucher.redeemedAt ? new Date(voucher.redeemedAt).toISOString() : undefined,
      redeemedById: voucher.redeemedById || undefined,
      redeemedByName: voucher.redeemedBy?.fullName || voucher.redeemedBy?.username,
      cancellationReason: voucher.cancellationReason || undefined,
      cancelledAt: voucher.cancelledAt ? new Date(voucher.cancelledAt).toISOString() : undefined,
      blockedAt: voucher.blockedAt ? new Date(voucher.blockedAt).toISOString() : undefined,
      blockedReason: voucher.blockedReason || undefined,
      reissuedFromId: voucher.reissuedFromId || undefined,
      allowedSectionIds: voucher.eligibleSections?.map((es: any) => es.sectionId) || [],
      allowedSectionNames: voucher.eligibleSections?.map((es: any) => es.section?.name) || [],
      createdAt: (voucher.createdAt ? new Date(voucher.createdAt) : new Date()).toISOString(),
      updatedAt: (voucher.updatedAt ? new Date(voucher.updatedAt) : new Date()).toISOString(),
    };
  }
}
