import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
  Logger,
} from '@nestjs/common';
import {
  Prisma,
  PaymentMethod,
  PaymentStatus,
  VoucherSalePaymentStatus,
  VoucherStatus,
  InvoiceStatus,
  InvoicePaymentStatus,
  CashDrawerSessionStatus,
  AppointmentStatus,
  AppointmentChangeType,
} from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { CashDrawerService } from '@/modules/cash-drawer/cash-drawer.service';
import { PaymentRoutingService } from '@/modules/payment-routing/payment-routing.service';
import { PaymentMethodQuery } from '@/modules/payment-routing/dto';
import { ManagerApprovalPinService } from './services/manager-approval-pin.service';
import { EvidenceStorageService } from './services/evidence-storage.service';
import { normalizeVoucherCode } from '@/modules/vouchers/utils/voucher-code.util';
import {
  CollectCashPaymentDto,
  InitiateCardPaymentDto,
  ConfirmCardPaymentDto,
  InitiateBankTransferDto,
  ApproveBankTransferDto,
  RejectBankTransferDto,
  BankTransferFilterDto,
  PaymentResponseDto,
  PaymentReceiptResponseDto,
  InvoiceSettlementContextResponseDto,
  SettlePosMixedTenderDto,
  PosMixedTenderVoucherPortionDto,
  SettlePosMixedTenderResponseDto,
  PaymentSettlementFilterDto,
  PaymentSettlementSummaryDto,
  PaginatedPaymentListDto,
  PaymentListItemDto,
  PaymentSettlementDetailDto,
  PaymentSettlementSortField,
  SortDirection,
} from './dto';
import {
  calculateInvoicePaymentBalances,
} from './utils/invoice-payment-balance.util';
import {
  buildPaymentSettlementWhere,
  buildVoucherSettlementWhere,
  voucherSettlementInclude,
  resolveMixedVoucherSaleIds,
  formatDecimalAmount,
  paymentSettlementInclude,
  resolveMixedInvoiceIds,
  sumPaymentsByMethodAndStatus,
} from './utils/payment-settlement-query.util';
import {
  analyzeInvoiceSectionMix,
  assertInvoicePayableSectionMix,
  resolvePaymentReceivingSectionId,
  resolveSettlementRoutingSection,
  UNSUPPORTED_MIXED_INVOICE_MESSAGE,
} from './utils/gents-ladies-mixed-policy.util';
import { recordInterSectionClearingsForPayment } from './utils/inter-section-clearing.util';
import { SerializedRetailCheckoutService } from '@/modules/invoices/serialized-retail-checkout.service';

import { PAYMENT_RECEIPT_SALON_INFO as SALON_INFO } from '@/common/constants/salon-branding.constants';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly cashDrawerService: CashDrawerService,
    private readonly paymentRoutingService: PaymentRoutingService,
    private readonly managerApprovalPinService: ManagerApprovalPinService,
    private readonly evidenceStorageService: EvidenceStorageService,
    private readonly serializedRetailCheckout: SerializedRetailCheckoutService,
  ) {}

  private maskAccountNumber(accountNumber: string | null | undefined): string {
    if (!accountNumber) return '••••';
    const clean = accountNumber.trim();
    if (clean.length <= 4) return clean;
    return `•••• •••• ${clean.slice(-4)}`;
  }

  /**
   * Helper: decimal to 2-decimal number conversion
   */
  private decimalToNumber(d: Prisma.Decimal | number | null | undefined): number {
    if (d == null) return 0;
    return Number(new Prisma.Decimal(d).toFixed(2));
  }

  private assertPosCounterBankConfirm(actor?: { permissions?: string[]; roles?: string[] }) {
    if (actor?.roles?.includes('ADMIN')) {
      return;
    }
    const normalize = (c: string) => c.replace(/[:_]/g, '.');
    const perms = (actor?.permissions || []).map(normalize);
    if (!perms.includes('pos.operate')) {
      throw new ForbiddenException('POS counter bank confirmation requires pos:operate permission.');
    }
  }

  private async listActiveCardTerminalsForSettlement(): Promise<
    Array<{
      id: string;
      terminalCode: string;
      terminalName: string;
      provider: string;
      isDefault: boolean;
    }>
  > {
    const rows = await this.prisma.cardTerminal.findMany({
      where: { isActive: true },
      orderBy: { terminalCode: 'asc' },
    });
    return rows.map((t) => ({
      id: t.id,
      terminalCode: t.terminalCode,
      terminalName: t.terminalName,
      provider: t.provider,
      isDefault: false,
    }));
  }

  /**
   * Validates card terminal against billing section. Retail-only bills may use any active salon terminal.
   */
  private async assertCardTerminalAllowedForBillingSection(
    billingSectionId: string,
    cardTerminalId: string,
    terminal: { terminalName: string; terminalCode: string },
    billingSectionLabel: string,
  ): Promise<void> {
    void cardTerminalId;
    const billingSection = await this.prisma.section.findUnique({
      where: { id: billingSectionId },
      select: { code: true, name: true },
    });
    if (billingSection?.code === 'RETAIL') {
      return;
    }

    const routing = await this.paymentRoutingService.resolvePaymentConfiguration(
      billingSectionId,
      PaymentMethodQuery.CARD,
    );
    const allowed = routing.cardTerminals.some((ct) => ct.id === cardTerminalId);
    if (allowed) {
      return;
    }
    const viaParent =
      routing.isRouted && routing.effectiveSection
        ? ` Configure parent routing or assign terminals to ${routing.effectiveSection.name}.`
        : '';
    throw new BadRequestException(
      `Card terminal '${terminal.terminalName}' (${terminal.terminalCode}) is not configured for billing section '${billingSectionLabel}'.${viaParent}`,
    );
  }

  /**
   * Reconcile invoice paid/outstanding/status from authoritative CONFIRMED payment rows.
   */
  async reconcileInvoicePaymentBalances(
    tx: Prisma.TransactionClient,
    invoiceId: string,
    actorId?: string,
  ): Promise<{ paidAmount: Prisma.Decimal; outstandingAmount: Prisma.Decimal; paymentStatus: InvoicePaymentStatus }> {
    const invoice =
      (await (tx.invoice as any).findUniqueOrThrow?.({ where: { id: invoiceId } })) ??
      (await tx.invoice.findUnique({ where: { id: invoiceId } }));
    if (!invoice) {
      return {
        paidAmount: new Prisma.Decimal(0),
        outstandingAmount: new Prisma.Decimal(0),
        paymentStatus: InvoicePaymentStatus.UNPAID,
      };
    }
    const payments = (await tx.payment?.findMany?.({ where: { invoiceId } })) ?? [];
    const snapshot = calculateInvoicePaymentBalances(invoice.totalAmount, payments);
    if (
      !invoice.paidAmount.eq(snapshot.paidAmount) ||
      !invoice.outstandingAmount.eq(snapshot.outstandingAmount) ||
      invoice.paymentStatus !== snapshot.paymentStatus
    ) {
      await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          paidAmount: snapshot.paidAmount,
          outstandingAmount: snapshot.outstandingAmount,
          paymentStatus: snapshot.paymentStatus,
          ...(actorId
            ? {
                history: {
                  create: {
                    action: 'PAYMENT_BALANCE_RECONCILED',
                    changeSummary: `Reconciled payment balances from payment ledger. Paid LKR ${snapshot.paidAmount.toFixed(2)}, Outstanding LKR ${snapshot.outstandingAmount.toFixed(2)}, Status ${snapshot.paymentStatus}`,
                    actorId,
                    diff: {
                      paidAmount: snapshot.paidAmount.toFixed(2),
                      outstandingAmount: snapshot.outstandingAmount.toFixed(2),
                      paymentStatus: snapshot.paymentStatus,
                    },
                  },
                },
              }
            : {}),
        },
      });
    }

    // Finalize serialized retail whenever ledger shows fully paid (idempotent if units already SOLD).
    // Payment flows often set paymentStatus=PAID on the invoice before reconcile runs; using only
    // `!wasPaid` skipped unit → SOLD and left VERIFIED_AVAILABLE/RESERVED units sellable again.
    if (snapshot.paymentStatus === InvoicePaymentStatus.PAID && actorId) {
      await this.serializedRetailCheckout.finalizeRetailOnInvoicePaid(tx, invoiceId, actorId);
    }

  return {
      paidAmount: snapshot.paidAmount,
      outstandingAmount: snapshot.outstandingAmount,
      paymentStatus: snapshot.paymentStatus,
    };
  }

  /**
   * Helper: Synchronize linked appointment lifecycle status upon full invoice payment settlement (BUG-17)
   */
  private async syncLinkedAppointmentOnSettlement(
    tx: Prisma.TransactionClient,
    appointmentId: string | null | undefined,
    invoiceNumber: string,
    paymentMethod: string,
    actorId: string,
  ): Promise<void> {
    if (!appointmentId) return;

    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) return;

    // Only update if not already in terminal status (COMPLETED, CANCELLED, NO_SHOW)
    if (
      appointment.status === AppointmentStatus.COMPLETED ||
      appointment.status === AppointmentStatus.CANCELLED ||
      appointment.status === AppointmentStatus.NO_SHOW
    ) {
      return;
    }

    const previousStatus = appointment.status;

    await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        status: AppointmentStatus.COMPLETED,
        updatedById: actorId,
        history: {
          create: {
            changeType: AppointmentChangeType.STATUS_CHANGED,
            actionSummary: `Completed upon full invoice payment settlement (Invoice ${invoiceNumber} via ${paymentMethod})`,
            diff: {
              status: { from: previousStatus, to: AppointmentStatus.COMPLETED },
              invoiceNumber,
              settlementMethod: paymentMethod,
            } as unknown as Prisma.InputJsonValue,
            changedById: actorId,
          },
        },
      },
    });

    this.logger.log(
      `Synchronized appointment ${appointment.appointmentNumber} (${appointment.id}) to COMPLETED following full payment of invoice ${invoiceNumber}`,
    );
  }

  /**
   * Retrieve authoritative settlement context for an invoice:
   * outstanding balance, section routing, active drawer session, eligible card terminals, and split tender history.
   */
  async getInvoiceSettlementContext(invoiceId: string): Promise<InvoiceSettlementContextResponseDto> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: { select: { id: true, fullName: true, mobileNumber: true, customerCode: true } },
        lines: {
          include: {
            section: { select: { id: true, code: true, name: true, isActive: true } },
          },
        },
        payments: {
          include: {
            cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
            bankAccount: { select: { id: true, accountAlias: true, bankName: true, accountNumber: true, branch: true } },
            evidence: true,
            createdBy: { select: { id: true, fullName: true, username: true } },
            cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
            bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
            section: { select: { id: true, code: true, name: true } },
            receipt: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID '${invoiceId}' was not found.`);
    }

    const mix = analyzeInvoiceSectionMix(invoice.lines);
    const isMixedSection = mix.isMixedSection;
    const singleSection = mix.sectionMap.size === 1 ? Array.from(mix.sectionMap.values())[0] : null;
    const routingSection = await resolveSettlementRoutingSection(invoice, this.prisma);

    // Check active cash drawer session
    const activeSession = await this.prisma.cashDrawerSession.findFirst({
      where: { status: CashDrawerSessionStatus.OPEN },
      include: { drawer: true },
    });

    // Card terminals / bank accounts: billing (receiving) section for Gents+Ladies combined bills
    let eligibleCardTerminals: any[] = [];
    let eligibleBankAccounts: any[] = [];
    if (routingSection && !mix.isUnsupportedMixed) {
      if (routingSection.code === 'RETAIL') {
        eligibleCardTerminals = await this.listActiveCardTerminalsForSettlement();
      }
      try {
        const routing = await this.paymentRoutingService.resolvePaymentConfiguration(
          routingSection.id,
          PaymentMethodQuery.ANY,
        );
        if (routingSection.code !== 'RETAIL') {
          eligibleCardTerminals = routing.cardTerminals.map((ct) => ({
            id: ct.id,
            terminalCode: ct.terminalCode,
            terminalName: ct.terminalName,
            provider: ct.provider,
            isDefault: ct.isDefault,
          }));
        }
        eligibleBankAccounts = routing.bankAccounts.map((ba) => ({
          id: ba.id,
          accountAlias: ba.accountAlias,
          bankName: ba.bankName,
          accountNumberMasked: ba.accountNumberMasked,
          branch: ba.branch,
          isDefault: ba.isDefault,
        }));
      } catch (err: any) {
        this.logger.warn(
          `Could not resolve payment configuration for section ${routingSection?.code ?? 'unknown'}: ${err.message}`,
        );
        if (routingSection.code !== 'RETAIL') {
          eligibleCardTerminals = [];
        }
        eligibleBankAccounts = [];
      }
    }

    // Determine settlement blocked reason
    let settlementBlockedReason: string | null = null;
    if (invoice.status === InvoiceStatus.DRAFT) {
      settlementBlockedReason = 'Invoice is still in DRAFT status. Please finalize and issue the invoice before collecting payment.';
    } else if (invoice.status === InvoiceStatus.VOID) {
      settlementBlockedReason = 'Invoice is VOID. Payments cannot be collected on voided invoices.';
    } else if (this.decimalToNumber(invoice.outstandingAmount) <= 0) {
      settlementBlockedReason = 'Invoice is already fully settled.';
    } else if (mix.isUnsupportedMixed) {
      settlementBlockedReason = UNSUPPORTED_MIXED_INVOICE_MESSAGE;
    }

    const canCollectCash =
      invoice.status === InvoiceStatus.ISSUED &&
      this.decimalToNumber(invoice.outstandingAmount) > 0 &&
      !mix.isUnsupportedMixed &&
      Boolean(activeSession);

    const canCollectCard =
      invoice.status === InvoiceStatus.ISSUED &&
      this.decimalToNumber(invoice.outstandingAmount) > 0 &&
      !mix.isUnsupportedMixed &&
      eligibleCardTerminals.length > 0;

    const canCollectBankTransfer =
      invoice.status === InvoiceStatus.ISSUED &&
      this.decimalToNumber(invoice.outstandingAmount) > 0 &&
      !mix.isUnsupportedMixed &&
      eligibleBankAccounts.length > 0;

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      paymentStatus: invoice.paymentStatus,
      totalAmount: this.decimalToNumber(invoice.totalAmount),
      paidAmount: this.decimalToNumber(invoice.paidAmount),
      outstandingAmount: this.decimalToNumber(invoice.outstandingAmount),
      currency: invoice.currency,
      isMixedSection,
      section: routingSection || singleSection || undefined,
      customer: invoice.customer
        ? {
            id: invoice.customer.id,
            fullName: invoice.customer.fullName,
            mobileNumber: invoice.customer.mobileNumber || undefined,
          }
        : undefined,
      activeCashDrawerSession: {
        hasActiveSession: Boolean(activeSession),
        sessionId: activeSession?.id,
        sessionNumber: activeSession?.sessionNumber,
        drawerName: activeSession?.drawer.name,
      },
      eligibleCardTerminals,
      eligibleBankAccounts,
      existingPayments: invoice.payments.map((p) => this.mapPaymentToDto(p, invoice)),
      canCollectCash,
      canCollectCard,
      canCollectBankTransfer,
      settlementBlockedReason,
    };
  }

  /**
   * Collect a CASH payment against an issued invoice with active cash drawer integration.
   */
  async collectCashPayment(userId: string, dto: CollectCashPaymentDto): Promise<PaymentResponseDto> {
    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    if (dto.cashTendered != null && dto.cashTendered < dto.amount) {
      throw new BadRequestException(
        `Cash tendered (LKR ${dto.cashTendered.toFixed(2)}) cannot be less than applied payment amount (LKR ${dto.amount.toFixed(2)}).`,
      );
    }

    // Idempotency check: if key already exists, return previous record safely
    if (dto.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: {
          invoice: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          receipt: true,
        },
      });
      if (existing) {
        this.logger.log(`Idempotent replay for cash payment with key '${dto.idempotencyKey}'`);
        return this.mapPaymentToDto(existing, existing.invoice);
      }
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock on invoice
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${dto.invoiceId}))
      `;

      // 2. Strict validation: active cash drawer session required
      const activeSession = await tx.cashDrawerSession.findFirst({
        where: { status: CashDrawerSessionStatus.OPEN },
        include: { drawer: true },
      });

      if (!activeSession) {
        throw new BadRequestException(
          'Cannot collect cash payment: No active cash drawer session is open. Please open a cash drawer session first.',
        );
      }

      // 3. Fetch invoice
      const invoice = await tx.invoice.findUnique({
        where: { id: dto.invoiceId },
        include: {
          customer: true,
          lines: {
            include: { section: true },
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice with ID '${dto.invoiceId}' was not found.`);
      }

      if (invoice.status === InvoiceStatus.DRAFT) {
        throw new BadRequestException(
          `Cannot collect payment on DRAFT invoice ${invoice.invoiceNumber}. Please finalize and issue the invoice first.`,
        );
      }

      if (invoice.status === InvoiceStatus.VOID) {
        throw new BadRequestException(`Cannot collect payment on VOID invoice ${invoice.invoiceNumber}.`);
      }

      const hasBillableLines =
        invoice.lines.length > 0 ||
        (await tx.invoiceProductLine.count({ where: { invoiceId: invoice.id } })) > 0;
      if (!hasBillableLines) {
        throw new BadRequestException(`Invoice ${invoice.invoiceNumber} has no billable lines.`);
      }

      await this.serializedRetailCheckout.assertSerializedUnitsReservedForInvoice(tx, invoice.id);

      if (invoice.lines.length > 0) {
        assertInvoicePayableSectionMix(invoice.lines);
      }
      const sectionId = resolvePaymentReceivingSectionId(invoice);
      const receivingSection = await tx.section.findUnique({
        where: { id: sectionId },
        select: { id: true, code: true, name: true },
      });
      if (!receivingSection) {
        throw new BadRequestException('Could not resolve payment receiving section for this invoice.');
      }

      // Overpayment check
      const appliedDecimal = new Prisma.Decimal(dto.amount);
      if (appliedDecimal.greaterThan(invoice.outstandingAmount)) {
        throw new BadRequestException(
          `Payment amount LKR ${appliedDecimal.toFixed(2)} exceeds invoice outstanding balance of LKR ${invoice.outstandingAmount.toFixed(2)}.`,
        );
      }

      // Tendered and change calculation
      const tenderedDecimal = dto.cashTendered != null ? new Prisma.Decimal(dto.cashTendered) : appliedDecimal;
      const changeDecimal = tenderedDecimal.sub(appliedDecimal);

      // Sequence numbers
      const paySeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('payment_number_seq')`;
      const paySeqNum = Number(paySeqRes[0].nextval);
      const paymentNumber = `PAY-${String(paySeqNum).padStart(5, '0')}`;

      const recSeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('receipt_number_seq')`;
      const recSeqNum = Number(recSeqRes[0].nextval);
      const receiptNumber = `REC-${String(recSeqNum).padStart(5, '0')}`;

      // 4. Create Payment record (CONFIRMED)
      const payment = await tx.payment.create({
        data: {
          paymentNumber,
          invoiceId: invoice.id,
          method: PaymentMethod.CASH,
          status: PaymentStatus.CONFIRMED,
          amount: appliedDecimal,
          cashTendered: tenderedDecimal,
          changeReturned: changeDecimal,
          currency: 'LKR',
          cashDrawerSessionId: activeSession.id,
          sectionId,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          notes: dto.notes?.trim() || null,
          createdById: userId,
        },
      });

      // 5. Post physical Cash Drawer CASH_IN movement atomically
      const drawerMovement = await this.cashDrawerService.recordPosPaymentMovement(tx, {
        sessionId: activeSession.id,
        amount: appliedDecimal,
        operatorId: userId,
        paymentId: payment.id,
        paymentNumber: payment.paymentNumber,
        invoiceNumber: invoice.invoiceNumber,
        idempotencyKey: dto.idempotencyKey ? `cdm_${dto.idempotencyKey}` : undefined,
      });

      // Link drawer movement to payment
      await tx.payment.update({
        where: { id: payment.id },
        data: { cashDrawerMovementId: drawerMovement.id },
      });

      await recordInterSectionClearingsForPayment(tx, invoice, payment);

      // 6. Recalculate and update Invoice balances
      const newPaidAmount = invoice.paidAmount.add(appliedDecimal);
      const newOutstandingAmount = invoice.outstandingAmount.sub(appliedDecimal);
      const newPaymentStatus = newOutstandingAmount.isZero()
        ? InvoicePaymentStatus.PAID
        : InvoicePaymentStatus.PARTIALLY_PAID;

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          outstandingAmount: newOutstandingAmount,
          paymentStatus: newPaymentStatus,
          history: {
            create: {
              action: 'PAYMENT_COLLECTED',
              changeSummary: `Collected CASH payment ${paymentNumber} of LKR ${appliedDecimal.toFixed(2)}. Total paid: LKR ${newPaidAmount.toFixed(2)}, Outstanding: LKR ${newOutstandingAmount.toFixed(2)}, Status: ${newPaymentStatus}`,
              actorId: userId,
              diff: {
                paymentNumber,
                method: PaymentMethod.CASH,
                amount: appliedDecimal.toFixed(2),
                cashTendered: tenderedDecimal.toFixed(2),
                changeReturned: changeDecimal.toFixed(2),
                paidAmount: newPaidAmount.toFixed(2),
                outstandingAmount: newOutstandingAmount.toFixed(2),
                paymentStatus: newPaymentStatus,
              },
            },
          },
        },
      });

      // Synchronize linked appointment lifecycle status upon full settlement (BUG-17)
      if (newPaymentStatus === InvoicePaymentStatus.PAID && invoice.appointmentId) {
        await this.syncLinkedAppointmentOnSettlement(
          tx,
          invoice.appointmentId,
          invoice.invoiceNumber,
          PaymentMethod.CASH,
          userId,
        );
      }

      // 7. Generate official printable Payment Receipt
      const receiptData = {
        salon: SALON_INFO,
        invoice: {
          id: updatedInvoice.id,
          invoiceNumber: updatedInvoice.invoiceNumber,
          issuedAt: updatedInvoice.issuedAt?.toISOString() || updatedInvoice.createdAt.toISOString(),
          totalAmount: this.decimalToNumber(updatedInvoice.totalAmount),
          paidAmount: this.decimalToNumber(updatedInvoice.paidAmount),
          outstandingAmount: this.decimalToNumber(updatedInvoice.outstandingAmount),
          paymentStatus: updatedInvoice.paymentStatus,
        },
        customer: invoice.customer
          ? {
              id: invoice.customer.id,
              fullName: invoice.customer.fullName,
              code: invoice.customer.customerCode,
              mobileNumber: invoice.customer.mobileNumber,
            }
          : undefined,
        section: receivingSection,
        payment: {
          paymentNumber,
          method: PaymentMethod.CASH,
          amount: this.decimalToNumber(appliedDecimal),
          cashTendered: this.decimalToNumber(tenderedDecimal),
          changeReturned: this.decimalToNumber(changeDecimal),
        },
      };

      const receipt = await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          invoiceId: invoice.id,
          receiptData: receiptData as Prisma.InputJsonValue,
          createdById: userId,
        },
      });

      // 8. Audit event
      await this.auditService.logEvent({
        action: 'PAYMENT_CASH_COLLECTED',
        status: 'SUCCESS',
        actorId: userId,
        targetId: payment.id,
        targetType: 'PAYMENT',
        details: {
          paymentNumber,
          receiptNumber,
          invoiceNumber: invoice.invoiceNumber,
          amount: this.decimalToNumber(appliedDecimal),
          cashTendered: this.decimalToNumber(tenderedDecimal),
          changeReturned: this.decimalToNumber(changeDecimal),
          drawerMovementNumber: drawerMovement.movementNumber,
          newOutstandingAmount: this.decimalToNumber(newOutstandingAmount),
          paymentStatus: newPaymentStatus,
        },
      });

      // Return fully hydrated payment DTO
      const fullPayment = await tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          receipt: true,
        },
      });

      await this.reconcileInvoicePaymentBalances(tx, updatedInvoice.id, userId);

      return this.mapPaymentToDto(fullPayment, updatedInvoice);
    });
  }

  /**
   * Step 1: Initiate a CARD payment routed to section terminal.
   * Creates a PENDING payment record awaiting operator confirmation from physical card terminal.
   */
  async initiateCardPayment(userId: string, dto: InitiateCardPaymentDto): Promise<PaymentResponseDto> {
    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero.');
    }

    if (dto.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: {
          invoice: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          receipt: true,
        },
      });
      if (existing) {
        this.logger.log(`Idempotent replay for card initiation with key '${dto.idempotencyKey}'`);
        return this.mapPaymentToDto(existing, existing.invoice);
      }
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock on invoice
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${dto.invoiceId}))
      `;

      // 2. Fetch invoice
      const invoice = await tx.invoice.findUnique({
        where: { id: dto.invoiceId },
        include: {
          customer: true,
          lines: { include: { section: true } },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice with ID '${dto.invoiceId}' was not found.`);
      }

      if (invoice.status === InvoiceStatus.DRAFT) {
        throw new BadRequestException(
          `Cannot collect payment on DRAFT invoice ${invoice.invoiceNumber}. Please finalize and issue the invoice first.`,
        );
      }

      if (invoice.status === InvoiceStatus.VOID) {
        throw new BadRequestException(`Cannot collect payment on VOID invoice ${invoice.invoiceNumber}.`);
      }

      const hasBillableLines =
        invoice.lines.length > 0 ||
        (await tx.invoiceProductLine.count({ where: { invoiceId: invoice.id } })) > 0;
      if (!hasBillableLines) {
        throw new BadRequestException(`Invoice ${invoice.invoiceNumber} has no billable lines.`);
      }

      await this.serializedRetailCheckout.assertSerializedUnitsReservedForInvoice(tx, invoice.id);

      if (invoice.lines.length > 0) {
        assertInvoicePayableSectionMix(invoice.lines);
      }
      const sectionId = resolvePaymentReceivingSectionId(invoice);
      const receivingSection = await tx.section.findUnique({
        where: { id: sectionId },
        select: { id: true, code: true, name: true },
      });
      if (!receivingSection) {
        throw new BadRequestException('Could not resolve payment receiving section for this invoice.');
      }

      // Overpayment check
      const appliedDecimal = new Prisma.Decimal(dto.amount);
      if (appliedDecimal.greaterThan(invoice.outstandingAmount)) {
        throw new BadRequestException(
          `Card payment amount LKR ${appliedDecimal.toFixed(2)} exceeds invoice outstanding balance of LKR ${invoice.outstandingAmount.toFixed(2)}.`,
        );
      }

      // 3. Verify Card Terminal is active and valid for this section
      const terminal = await tx.cardTerminal.findUnique({
        where: { id: dto.cardTerminalId },
      });

      if (!terminal || !terminal.isActive) {
        throw new BadRequestException('Selected card terminal is not found or is currently inactive.');
      }

      await this.assertCardTerminalAllowedForBillingSection(
        sectionId,
        dto.cardTerminalId,
        terminal,
        receivingSection.name,
      );

      // Generate payment sequence
      const paySeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('payment_number_seq')`;
      const paySeqNum = Number(paySeqRes[0].nextval);
      const paymentNumber = `PAY-${String(paySeqNum).padStart(5, '0')}`;

      // 4. Create PENDING Payment
      const payment = await tx.payment.create({
        data: {
          paymentNumber,
          invoiceId: invoice.id,
          method: PaymentMethod.CARD,
          status: PaymentStatus.PENDING,
          amount: appliedDecimal,
          currency: 'LKR',
          cardTerminalId: terminal.id,
          sectionId,
          idempotencyKey: dto.idempotencyKey?.trim() || null,
          notes: dto.notes?.trim() || null,
          createdById: userId,
        },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          receipt: true,
        },
      });

      // 5. Audit log
      await this.auditService.logEvent({
        action: 'PAYMENT_CARD_INITIATED',
        status: 'SUCCESS',
        actorId: userId,
        targetId: payment.id,
        targetType: 'PAYMENT',
        details: {
          paymentNumber,
          invoiceNumber: invoice.invoiceNumber,
          amount: this.decimalToNumber(appliedDecimal),
          terminalCode: terminal.terminalCode,
          terminalName: terminal.terminalName,
        },
      });

      return this.mapPaymentToDto(payment, invoice);
    });
  }

  /**
   * Step 2: Confirm physical card terminal approval and finalize card settlement.
   * Transitions payment status to CONFIRMED, updates invoice balances, and generates receipt.
   */
  async confirmCardPayment(paymentId: string, userId: string, dto: ConfirmCardPaymentDto): Promise<PaymentResponseDto> {
    if (!dto.terminalTxnRef || dto.terminalTxnRef.trim().length === 0) {
      throw new BadRequestException('Physical terminal transaction reference (slip reference) is required.');
    }

    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: {
          invoice: {
            include: {
              customer: true,
              lines: { include: { section: true } },
            },
          },
          cardTerminal: true,
          section: true,
        },
      });

      if (!payment) {
        throw new NotFoundException(`Payment transaction with ID '${paymentId}' was not found.`);
      }

      if (payment.method !== PaymentMethod.CARD) {
        throw new BadRequestException(`Payment ${payment.paymentNumber} is a ${payment.method} payment, not CARD.`);
      }

      if (payment.status === PaymentStatus.CONFIRMED) {
        this.logger.log(`Card payment ${payment.paymentNumber} is already confirmed.`);
        const full = await tx.payment.findUniqueOrThrow({
          where: { id: payment.id },
          include: {
            createdBy: { select: { id: true, fullName: true, username: true } },
            cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
            section: { select: { id: true, code: true, name: true } },
            cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
            receipt: true,
          },
        });
        return this.mapPaymentToDto(full, payment.invoice);
      }

      if (payment.status !== PaymentStatus.PENDING) {
        throw new BadRequestException(
          `Payment ${payment.paymentNumber} cannot be confirmed because its status is ${payment.status}.`,
        );
      }

      // Lock invoice
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${payment.invoiceId}))
      `;

      const invoice = await tx.invoice.findUniqueOrThrow({
        where: { id: payment.invoiceId },
        include: { lines: { include: { section: true } } },
      });

      if (payment.amount.greaterThan(invoice.outstandingAmount)) {
        throw new BadRequestException(
          `Pending card payment amount LKR ${payment.amount.toFixed(2)} exceeds current outstanding balance LKR ${invoice.outstandingAmount.toFixed(2)}.`,
        );
      }

      // Sequence numbers
      const recSeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('receipt_number_seq')`;
      const recSeqNum = Number(recSeqRes[0].nextval);
      const receiptNumber = `REC-${String(recSeqNum).padStart(5, '0')}`;

      // 1. Update Payment to CONFIRMED
      const now = new Date();
      const updatedNotes = dto.notes?.trim()
        ? payment.notes
          ? `${payment.notes}\n${dto.notes.trim()}`
          : dto.notes.trim()
        : payment.notes;

      const settlementBankAccountId = payment.cardTerminal?.settlementBankAccountId ?? null;
      const confirmedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CONFIRMED,
          terminalTxnRef: dto.terminalTxnRef.trim(),
          cardAuthCode: dto.cardAuthCode?.trim() || null,
          cardLast4: dto.cardLast4?.trim() || null,
          cardConfirmedAt: now,
          cardConfirmedById: userId,
          bankAccountId: settlementBankAccountId,
          notes: updatedNotes,
        },
      });

      await recordInterSectionClearingsForPayment(tx, invoice, confirmedPayment);

      // 2. Update Invoice balances
      const newPaidAmount = invoice.paidAmount.add(payment.amount);
      const newOutstandingAmount = invoice.outstandingAmount.sub(payment.amount);
      const newPaymentStatus = newOutstandingAmount.isZero()
        ? InvoicePaymentStatus.PAID
        : InvoicePaymentStatus.PARTIALLY_PAID;

      const updatedInvoice = await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          outstandingAmount: newOutstandingAmount,
          paymentStatus: newPaymentStatus,
          history: {
            create: {
              action: 'PAYMENT_COLLECTED',
              changeSummary: `Confirmed CARD payment ${payment.paymentNumber} of LKR ${payment.amount.toFixed(2)} via terminal ref ${dto.terminalTxnRef}. Paid: LKR ${newPaidAmount.toFixed(2)}, Outstanding: LKR ${newOutstandingAmount.toFixed(2)}, Status: ${newPaymentStatus}`,
              actorId: userId,
              diff: {
                paymentNumber: payment.paymentNumber,
                method: PaymentMethod.CARD,
                amount: payment.amount.toFixed(2),
                terminalTxnRef: dto.terminalTxnRef.trim(),
                cardAuthCode: dto.cardAuthCode?.trim() || null,
                cardLast4: dto.cardLast4?.trim() || null,
                paidAmount: newPaidAmount.toFixed(2),
                outstandingAmount: newOutstandingAmount.toFixed(2),
                paymentStatus: newPaymentStatus,
              },
            },
          },
        },
      });

      // Synchronize linked appointment lifecycle status upon full settlement (BUG-17)
      if (newPaymentStatus === InvoicePaymentStatus.PAID && invoice.appointmentId) {
        await this.syncLinkedAppointmentOnSettlement(
          tx,
          invoice.appointmentId,
          invoice.invoiceNumber,
          PaymentMethod.CARD,
          userId,
        );
      }

      // 3. Generate official printable Payment Receipt
      const receiptData = {
        salon: SALON_INFO,
        invoice: {
          id: updatedInvoice.id,
          invoiceNumber: updatedInvoice.invoiceNumber,
          issuedAt: updatedInvoice.issuedAt?.toISOString() || updatedInvoice.createdAt.toISOString(),
          totalAmount: this.decimalToNumber(updatedInvoice.totalAmount),
          paidAmount: this.decimalToNumber(updatedInvoice.paidAmount),
          outstandingAmount: this.decimalToNumber(updatedInvoice.outstandingAmount),
          paymentStatus: updatedInvoice.paymentStatus,
        },
        customer: payment.invoice.customer
          ? {
              id: payment.invoice.customer.id,
              fullName: payment.invoice.customer.fullName,
              code: payment.invoice.customer.customerCode,
              mobileNumber: payment.invoice.customer.mobileNumber,
            }
          : undefined,
        section: {
          id: payment.section.id,
          code: payment.section.code,
          name: payment.section.name,
        },
        payment: {
          paymentNumber: payment.paymentNumber,
          method: PaymentMethod.CARD,
          amount: this.decimalToNumber(payment.amount),
          cardTerminalCode: payment.cardTerminal?.terminalCode,
          terminalTxnRef: dto.terminalTxnRef.trim(),
          cardAuthCode: dto.cardAuthCode?.trim() || undefined,
          cardLast4: dto.cardLast4?.trim() || undefined,
        },
      };

      await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          invoiceId: invoice.id,
          receiptData: receiptData as Prisma.InputJsonValue,
          createdById: userId,
        },
      });

      // 4. Audit Log
      await this.auditService.logEvent({
        action: 'PAYMENT_CARD_CONFIRMED',
        status: 'SUCCESS',
        actorId: userId,
        targetId: payment.id,
        targetType: 'PAYMENT',
        details: {
          paymentNumber: payment.paymentNumber,
          receiptNumber,
          invoiceNumber: updatedInvoice.invoiceNumber,
          amount: this.decimalToNumber(payment.amount),
          terminalTxnRef: dto.terminalTxnRef.trim(),
          cardAuthCode: dto.cardAuthCode?.trim() || null,
          cardLast4: dto.cardLast4?.trim() || null,
          newOutstandingAmount: this.decimalToNumber(newOutstandingAmount),
          paymentStatus: newPaymentStatus,
        },
      });

      const fullPayment = await tx.payment.findUniqueOrThrow({
        where: { id: payment.id },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          receipt: true,
        },
      });

      await this.reconcileInvoicePaymentBalances(tx, updatedInvoice.id, userId);

      return this.mapPaymentToDto(fullPayment, updatedInvoice);
    });
  }

  /**
   * Cancel a pending card payment attempt before terminal authorization
   */
  async cancelCardPayment(paymentId: string, userId: string, reason?: string): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: true,
        createdBy: { select: { id: true, fullName: true, username: true } },
        cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
        section: { select: { id: true, code: true, name: true } },
        cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
        receipt: true,
      },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID '${paymentId}' not found.`);
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(`Only PENDING payments can be cancelled. Current status is ${payment.status}.`);
    }

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: PaymentStatus.CANCELLED,
        notes: reason ? `${payment.notes ? payment.notes + '\n' : ''}Cancelled: ${reason}` : payment.notes,
      },
      include: {
        createdBy: { select: { id: true, fullName: true, username: true } },
        cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
        section: { select: { id: true, code: true, name: true } },
        cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
        receipt: true,
      },
    });

    await this.auditService.logEvent({
      action: 'PAYMENT_CANCELLED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: payment.id,
      targetType: 'PAYMENT',
      details: {
        paymentNumber: payment.paymentNumber,
        invoiceNumber: payment.invoice.invoiceNumber,
        reason: reason || null,
      },
    });

    return this.mapPaymentToDto(updated, payment.invoice);
  }

  /**
   * Initiate a BANK_TRANSFER payment in PENDING state awaiting independent manager verification.
   * Does NOT reduce outstanding balance or affect cash drawer.
   */
  async initiateBankTransfer(
    userId: string,
    dto: InitiateBankTransferDto,
    actor?: { permissions?: string[]; roles?: string[] },
  ): Promise<PaymentResponseDto> {
    if (dto.amount <= 0) {
      throw new BadRequestException('Transfer amount must be strictly greater than zero.');
    }

    const counterConfirmAtPos = Boolean(dto.counterConfirmAtPos);
    if (counterConfirmAtPos) {
      this.assertPosCounterBankConfirm(actor);
    }

    // Idempotency check: if key already exists, return previous record safely
    if (dto.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
        include: {
          invoice: true,
          bankAccount: true,
          evidence: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          receipt: true,
        },
      });
      if (existing) {
        this.logger.log(`Idempotent replay for bank transfer payment with key '${dto.idempotencyKey}'`);
        return this.mapPaymentToDto(existing, existing.invoice);
      }
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: dto.invoiceId },
      include: {
        customer: true,
        lines: {
          include: { section: true },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID '${dto.invoiceId}' was not found.`);
    }

    if (invoice.status === InvoiceStatus.DRAFT) {
      throw new BadRequestException(
        'Invoice is in DRAFT status. Please finalize and issue the invoice before initiating payments.',
      );
    }
    if (invoice.status === InvoiceStatus.VOID) {
      throw new BadRequestException('Invoice is VOID. Payments cannot be initiated against voided invoices.');
    }

    assertInvoicePayableSectionMix(invoice.lines);
    const receivingSection = await resolveSettlementRoutingSection(invoice, this.prisma);
    if (!receivingSection) {
      throw new BadRequestException('Invoice does not have a valid section assigned to its service lines.');
    }

    const routing = await this.paymentRoutingService.resolvePaymentConfiguration(
      receivingSection.id,
      PaymentMethodQuery.BANK_TRANSFER,
    );

    const validAccount = routing.bankAccounts.find((ba) => ba.id === dto.bankAccountId);
    if (!validAccount) {
      throw new BadRequestException(
        `Selected destination bank account is not actively assigned to receiving section '${receivingSection.name}'.`,
      );
    }

    // Check outstanding amount
    const outstanding = this.decimalToNumber(invoice.outstandingAmount);
    if (dto.amount > outstanding) {
      throw new BadRequestException(
        `Transfer amount (LKR ${dto.amount.toFixed(2)}) exceeds current invoice outstanding balance (LKR ${outstanding.toFixed(2)}).`,
      );
    }

    // Reference validation & duplicate prevention
    const normalizedRef = dto.transferRef.trim().toUpperCase();

    const existingConfirmed = await this.prisma.payment.findFirst({
      where: {
        bankAccountId: dto.bankAccountId,
        bankTransferRef: normalizedRef,
        status: PaymentStatus.CONFIRMED,
      },
    });
    if (existingConfirmed) {
      throw new ConflictException(
        `This bank transfer reference '${normalizedRef}' has already been verified and confirmed for payment '${existingConfirmed.paymentNumber}'. Duplicate credit settlement is strictly prevented.`,
      );
    }

    const existingPending = await this.prisma.payment.findFirst({
      where: {
        bankAccountId: dto.bankAccountId,
        bankTransferRef: normalizedRef,
        status: PaymentStatus.PENDING,
      },
    });
    if (existingPending) {
      throw new ConflictException(
        `A pending bank transfer with reference '${normalizedRef}' is already awaiting manager verification (payment '${existingPending.paymentNumber}').`,
      );
    }

    // Generate atomic sequence payment number
    const seqResult = await this.prisma.$queryRaw<{ nextval: bigint }[]>`
      SELECT nextval('payment_number_seq')
    `;
    const nextSeq = seqResult[0].nextval.toString();
    const paymentNumber = `PAY-${nextSeq.padStart(5, '0')}`;

    const paymentInclude = {
      invoice: true,
      bankAccount: true,
      evidence: true,
      createdBy: { select: { id: true, fullName: true, username: true } },
      cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
      bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
      section: { select: { id: true, code: true, name: true } },
    } as const;

    if (counterConfirmAtPos) {
      const payment = await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`
          SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${invoice.id}))
        `;
        const now = new Date();
        const created = await tx.payment.create({
          data: {
            paymentNumber,
            invoiceId: invoice.id,
            method: PaymentMethod.BANK_TRANSFER,
            status: PaymentStatus.CONFIRMED,
            amount: new Prisma.Decimal(dto.amount.toFixed(2)),
            currency: 'LKR',
            bankAccountId: dto.bankAccountId,
            bankTransferRef: normalizedRef,
            bankTransferDate: dto.transferDate ? new Date(dto.transferDate) : now,
            sectionId: receivingSection.id,
            createdById: userId,
            bankVerifiedById: userId,
            bankVerifiedAt: now,
            bankVerifiedAccountChecked: true,
            notes: dto.notes?.trim() || 'POS counter-confirmed bank transfer',
            idempotencyKey: dto.idempotencyKey || null,
          },
          include: paymentInclude,
        });
        await this.reconcileInvoicePaymentBalances(tx, invoice.id, userId);
        return created;
      });

      await this.auditService.logEvent({
        action: 'BANK_TRANSFER_POS_COUNTER_CONFIRMED',
        status: 'SUCCESS',
        actorId: userId,
        targetId: payment.id,
        targetType: 'PAYMENT',
        details: {
          paymentNumber,
          invoiceNumber: invoice.invoiceNumber,
          amount: dto.amount,
          bankAccountId: dto.bankAccountId,
          bankTransferRef: normalizedRef,
          status: 'CONFIRMED',
        },
      });

      this.logger.log(
        `POS counter-confirmed bank transfer ${paymentNumber} (LKR ${dto.amount}) for invoice ${invoice.invoiceNumber}`,
      );

      return this.mapPaymentToDto(payment, payment.invoice);
    }

    const payment = await this.prisma.payment.create({
      data: {
        paymentNumber,
        invoiceId: invoice.id,
        method: PaymentMethod.BANK_TRANSFER,
        status: PaymentStatus.PENDING,
        amount: new Prisma.Decimal(dto.amount.toFixed(2)),
        currency: 'LKR',
        bankAccountId: dto.bankAccountId,
        bankTransferRef: normalizedRef,
        bankTransferDate: dto.transferDate ? new Date(dto.transferDate) : null,
        sectionId: receivingSection.id,
        createdById: userId,
        notes: dto.notes ? dto.notes.trim() : null,
        idempotencyKey: dto.idempotencyKey || null,
      },
      include: paymentInclude,
    });

    await this.auditService.logEvent({
      action: 'BANK_TRANSFER_PAYMENT_INITIATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: payment.id,
      targetType: 'PAYMENT',
      details: {
        paymentNumber,
        invoiceNumber: invoice.invoiceNumber,
        amount: dto.amount,
        bankAccountId: dto.bankAccountId,
        bankTransferRef: normalizedRef,
        status: 'PENDING',
      },
    });

    this.logger.log(
      `Pending bank transfer payment ${paymentNumber} (LKR ${dto.amount}) initiated for invoice ${invoice.invoiceNumber}`,
    );

    return this.mapPaymentToDto(payment, invoice);
  }

  /**
   * Atomic POS mixed tender: cash (drawer) + card (confirmed) + bank transfer (pending) in one transaction.
   */
  async settlePosMixedTender(
    userId: string,
    dto: SettlePosMixedTenderDto,
    actor?: { permissions?: string[]; roles?: string[] },
  ): Promise<SettlePosMixedTenderResponseDto> {
    if (dto.bankTransfer?.counterConfirmAtPos) {
      this.assertPosCounterBankConfirm(actor);
    }
    const existing = await this.prisma.payment.findFirst({
      where: { idempotencyKey: dto.idempotencyKey },
      include: { invoice: true },
    });
    if (existing) {
      const invoice = existing.invoice;
      const payments = await this.prisma.payment.findMany({
        where: { invoiceId: invoice.id },
        include: {
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
          bankAccount: true,
          receipt: true,
        },
        orderBy: { createdAt: 'asc' },
      });
      return {
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        paymentStatus: invoice.paymentStatus,
        paidAmount: this.formatMoney(invoice.paidAmount),
        outstandingAmount: this.formatMoney(invoice.outstandingAmount),
        payments: payments.map((p) => this.mapPaymentToDto(p, invoice)),
      };
    }

    const cashAmt = dto.cash?.amount ?? 0;
    const cardAmt = dto.card?.amount ?? 0;
    const bankAmt = dto.bankTransfer?.amount ?? 0;
    // Consolidate single voucher and multi-voucher portions
    const rawVouchers = [
      ...(dto.vouchers || []),
      ...(dto.voucher ? [dto.voucher] : []),
    ];
    const voucherPortions: PosMixedTenderVoucherPortionDto[] = [];
    const seenCodes = new Set<string>();
    for (const vp of rawVouchers) {
      if (vp && vp.voucherCode) {
        const code = vp.voucherCode.trim().toUpperCase();
        if (!seenCodes.has(code)) {
          seenCodes.add(code);
          voucherPortions.push({
            ...vp,
            voucherCode: code,
          });
        }
      }
    }
    const voucherAmt = voucherPortions.reduce((sum, v) => sum + (v.amount || 0), 0);

    const portionCount = [cashAmt, cardAmt, bankAmt, voucherAmt].filter((n) => n > 0).length;
    if (portionCount === 0) {
      throw new BadRequestException('At least one payment portion or voucher must have a positive amount.');
    }

    return await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${dto.invoiceId}))
      `;

      const invoice = await tx.invoice.findUnique({
        where: { id: dto.invoiceId },
        include: {
          customer: true,
          lines: { include: { section: true } },
        },
      });
      if (!invoice) {
        throw new NotFoundException(`Invoice with ID '${dto.invoiceId}' was not found.`);
      }
      if (invoice.status !== InvoiceStatus.ISSUED) {
        throw new BadRequestException(`Invoice ${invoice.invoiceNumber} must be ISSUED before mixed settlement.`);
      }

      await this.serializedRetailCheckout.assertSerializedUnitsReservedForInvoice(tx, invoice.id);

      if (invoice.lines.length > 0) {
        assertInvoicePayableSectionMix(invoice.lines);
      }
      const sectionId = resolvePaymentReceivingSectionId(invoice);
      const receivingSection = await tx.section.findUnique({
        where: { id: sectionId },
        select: { id: true, name: true, code: true },
      });
      if (!receivingSection) {
        throw new BadRequestException('Could not resolve payment receiving section for this invoice.');
      }

      const allocated = new Prisma.Decimal(cashAmt).add(cardAmt).add(bankAmt).add(voucherAmt);
      if (!allocated.eq(invoice.outstandingAmount)) {
        throw new BadRequestException(
          `Mixed tender total LKR ${allocated.toFixed(2)} must equal invoice outstanding LKR ${invoice.outstandingAmount.toFixed(2)} (after discounts).`,
        );
      }

      const createdPayments: any[] = [];

      if (cashAmt > 0) {
        const activeSession = await tx.cashDrawerSession.findFirst({
          where: { status: CashDrawerSessionStatus.OPEN },
        });
        if (!activeSession) {
          throw new BadRequestException(
            'Cannot collect cash portion: no active cash drawer session. Open the drawer first.',
          );
        }
        const appliedDecimal = new Prisma.Decimal(cashAmt);
        const tenderedDecimal = new Prisma.Decimal(
          dto.cash?.cashTendered != null && dto.cash.cashTendered >= cashAmt ? dto.cash.cashTendered : cashAmt,
        );
        const changeDecimal = tenderedDecimal.sub(appliedDecimal);

        const paySeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('payment_number_seq')`;
        const paymentNumber = `PAY-${Number(paySeqRes[0].nextval).toString().padStart(5, '0')}`;

        const payment = await tx.payment.create({
          data: {
            paymentNumber,
            invoiceId: invoice.id,
            method: PaymentMethod.CASH,
            status: PaymentStatus.CONFIRMED,
            amount: appliedDecimal,
            cashTendered: tenderedDecimal,
            changeReturned: changeDecimal,
            currency: 'LKR',
            cashDrawerSessionId: activeSession.id,
            sectionId,
            idempotencyKey: dto.idempotencyKey,
            notes: dto.notes?.trim() || 'POS mixed tender (cash portion)',
            createdById: userId,
          },
        });

        const drawerMovement = await this.cashDrawerService.recordPosPaymentMovement(tx, {
          sessionId: activeSession.id,
          amount: appliedDecimal,
          operatorId: userId,
          paymentId: payment.id,
          paymentNumber: payment.paymentNumber,
          invoiceNumber: invoice.invoiceNumber,
          idempotencyKey: `cdm_${dto.idempotencyKey}`,
        });
        await tx.payment.update({
          where: { id: payment.id },
          data: { cashDrawerMovementId: drawerMovement.id },
        });
        createdPayments.push(payment);
      }

      if (cardAmt > 0) {
        if (!dto.card?.cardTerminalId || !dto.card.terminalTxnRef?.trim()) {
          throw new BadRequestException('Card portion requires a section-assigned terminal and slip reference.');
        }
        const terminal = await tx.cardTerminal.findUnique({ where: { id: dto.card.cardTerminalId } });
        if (!terminal?.isActive) {
          throw new BadRequestException('Selected card terminal is not found or inactive.');
        }
        await this.assertCardTerminalAllowedForBillingSection(
          sectionId,
          dto.card.cardTerminalId,
          terminal,
          receivingSection.name,
        );

        const appliedDecimal = new Prisma.Decimal(cardAmt);
        const paySeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('payment_number_seq')`;
        const paymentNumber = `PAY-${Number(paySeqRes[0].nextval).toString().padStart(5, '0')}`;
        const now = new Date();

        const payment = await tx.payment.create({
          data: {
            paymentNumber,
            invoiceId: invoice.id,
            method: PaymentMethod.CARD,
            status: PaymentStatus.CONFIRMED,
            amount: appliedDecimal,
            currency: 'LKR',
            cardTerminalId: terminal.id,
            bankAccountId: terminal.settlementBankAccountId ?? null,
            sectionId,
            terminalTxnRef: dto.card.terminalTxnRef.trim(),
            cardAuthCode: dto.card.cardAuthCode?.trim() || null,
            cardLast4: dto.card.cardLast4?.trim() || '0000',
            cardConfirmedAt: now,
            cardConfirmedById: userId,
            idempotencyKey: `${dto.idempotencyKey}-card`,
            notes: dto.notes?.trim() || 'POS mixed tender (card portion)',
            createdById: userId,
          },
        });
        createdPayments.push(payment);
      }

      if (bankAmt > 0) {
        if (!dto.bankTransfer?.bankAccountId || !dto.bankTransfer.transferRef?.trim()) {
          throw new BadRequestException('Bank transfer portion requires destination account and transfer reference.');
        }
        const routing = await this.paymentRoutingService.resolvePaymentConfiguration(
          sectionId,
          PaymentMethodQuery.BANK_TRANSFER,
        );
        const validAccount = routing.bankAccounts.find((ba) => ba.id === dto.bankTransfer!.bankAccountId);
        if (!validAccount) {
          throw new BadRequestException(
            `Destination bank account is not assigned to section '${receivingSection.name}'.`,
          );
        }
        const normalizedRef = dto.bankTransfer.transferRef.trim().toUpperCase();
        const appliedDecimal = new Prisma.Decimal(bankAmt);
        const paySeqRes = await tx.$queryRaw<{ nextval: bigint }[]>`SELECT nextval('payment_number_seq')`;
        const paymentNumber = `PAY-${Number(paySeqRes[0].nextval).toString().padStart(5, '0')}`;

        const bankCounterConfirm = Boolean(dto.bankTransfer.counterConfirmAtPos);
        const bankNow = new Date();
        const payment = await tx.payment.create({
          data: {
            paymentNumber,
            invoiceId: invoice.id,
            method: PaymentMethod.BANK_TRANSFER,
            status: bankCounterConfirm ? PaymentStatus.CONFIRMED : PaymentStatus.PENDING,
            amount: appliedDecimal,
            currency: 'LKR',
            bankAccountId: dto.bankTransfer.bankAccountId,
            bankTransferRef: normalizedRef,
            bankTransferDate: dto.bankTransfer.transferDate
              ? new Date(dto.bankTransfer.transferDate)
              : bankNow,
            sectionId,
            idempotencyKey: `${dto.idempotencyKey}-bank`,
            notes: bankCounterConfirm
              ? dto.notes?.trim() || 'POS mixed tender (bank transfer — counter confirmed)'
              : dto.notes?.trim() || 'POS mixed tender (bank transfer portion — pending verification)',
            createdById: userId,
            ...(bankCounterConfirm
              ? {
                  bankVerifiedById: userId,
                  bankVerifiedAt: bankNow,
                  bankVerifiedAccountChecked: true,
                }
              : {}),
          },
        });
        createdPayments.push(payment);
      }

      // Multiple Voucher Portion Handling (Paid or Complimentary Voucher Tender)
      if (voucherPortions.length > 0) {
        let totalVoucherApplied = new Prisma.Decimal(0);

        for (const vp of voucherPortions) {
          const rawVCode = vp.voucherCode.trim().toUpperCase();
          const cleanVCode = vp.voucherCode.trim().replace(/^#+/, '').trim().toUpperCase();
          const vCode = normalizeVoucherCode(vp.voucherCode) || rawVCode;

          // Advisory lock on voucher to prevent concurrent double-redemption
          await tx.$executeRaw`
            SELECT pg_advisory_xact_lock(hashtext('voucher_redeem_' || ${vCode}))
          `;

          let voucher = await tx.voucher.findUnique({
            where: { voucherCode: vCode },
            include: { eligibleSections: true },
          });

          if (!voucher && cleanVCode !== vCode) {
            voucher = await tx.voucher.findUnique({
              where: { voucherCode: cleanVCode },
              include: { eligibleSections: true },
            });
          }

          if (!voucher && rawVCode !== vCode && rawVCode !== cleanVCode) {
            voucher = await tx.voucher.findUnique({
              where: { voucherCode: rawVCode },
              include: { eligibleSections: true },
            });
          }

          if (!voucher) {
            throw new NotFoundException(`Voucher #${cleanVCode || vCode} not found.`);
          }
          if (voucher.status === 'REDEEMED') {
            throw new BadRequestException('This voucher has already been redeemed.');
          }
          if (voucher.status === 'BLOCKED') {
            throw new BadRequestException('This voucher is blocked. Please contact a manager.');
          }
          if (voucher.status !== 'ACTIVE') {
            throw new BadRequestException(`Voucher #${voucher.voucherCode} is not ACTIVE (status: ${voucher.status}).`);
          }
          const now = new Date();
          if (now < voucher.validFrom || now >= voucher.expiresAt) {
            throw new BadRequestException(`Voucher #${vCode} is outside its validity period.`);
          }

          // Section restrictions
          if (voucher.eligibleSections.length > 0) {
            const isEligibleSec = voucher.eligibleSections.some((es) => es.sectionId === sectionId);
            if (!isEligibleSec) {
              throw new BadRequestException(`Voucher #${vCode} is not eligible for use in section ${receivingSection.name}.`);
            }
          }

          const vFace = Number(voucher.faceValue || 0);
          if (vp.amount > vFace && voucher.benefitType !== 'PERCENTAGE') {
            throw new BadRequestException(
              `Voucher redemption amount LKR ${vp.amount.toFixed(2)} exceeds voucher face value LKR ${vFace.toFixed(2)}.`,
            );
          }

          // Mark voucher REDEEMED (Strict single-use invariant, balance permanently forfeited)
          await tx.voucher.update({
            where: { id: voucher.id },
            data: {
              status: 'REDEEMED',
              redeemedAt: now,
              redeemedById: userId,
            },
          });

          // Record VoucherRedemption audit record
          await tx.voucherRedemption.create({
            data: {
              voucherId: voucher.id,
              invoiceId: invoice.id,
              sectionId,
              customerId: invoice.customerId,
              appliedValue: new Prisma.Decimal(vp.amount),
              complimentaryValue: voucher.type === 'FREE' ? new Prisma.Decimal(vp.amount) : null,
              operatorId: userId,
            },
          });

          await tx.voucherAuditEvent.create({
            data: {
              voucherId: voucher.id,
              action: 'REDEEMED',
              status: 'SUCCESS',
              actorId: userId,
              details: {
                invoiceId: invoice.id,
                invoiceNumber: invoice.invoiceNumber,
                appliedValue: vp.amount,
                type: voucher.type,
              },
            },
          });

          totalVoucherApplied = totalVoucherApplied.add(new Prisma.Decimal(vp.amount));
        }

        // Apply voucher deductions to invoice (Paid vouchers as tender deduction, free vouchers as discount)
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            discountAmount: invoice.discountAmount.add(totalVoucherApplied),
            totalAmount: invoice.totalAmount.sub(totalVoucherApplied),
            outstandingAmount: invoice.outstandingAmount.sub(totalVoucherApplied),
          },
        });
      }

      const balances = await this.reconcileInvoicePaymentBalances(tx, invoice.id, userId);
      const updatedInvoice =
        (await (tx.invoice as any).findUniqueOrThrow?.({ where: { id: invoice.id } })) ??
        (await tx.invoice.findUnique({ where: { id: invoice.id } }));

      if (balances.paymentStatus === InvoicePaymentStatus.PAID && updatedInvoice.appointmentId) {
        await this.syncLinkedAppointmentOnSettlement(
          tx,
          updatedInvoice.appointmentId,
          updatedInvoice.invoiceNumber,
          'MIXED',
          userId,
        );
      }

      const hydrated = await Promise.all(
        createdPayments.map((p) =>
          tx.payment.findUniqueOrThrow({
            where: { id: p.id },
            include: {
              createdBy: { select: { id: true, fullName: true, username: true } },
              cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
              section: { select: { id: true, code: true, name: true } },
              cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
              bankAccount: true,
              receipt: true,
            },
          }),
        ),
      );

      return {
        invoiceId: updatedInvoice.id,
        invoiceNumber: updatedInvoice.invoiceNumber,
        paymentStatus: balances.paymentStatus,
        paidAmount: balances.paidAmount.toFixed(2),
        outstandingAmount: balances.outstandingAmount.toFixed(2),
        payments: hydrated.map((p) => this.mapPaymentToDto(p, updatedInvoice)),
      };
    });
  }

  private formatMoney(d: Prisma.Decimal): string {
    return new Prisma.Decimal(d).toFixed(2);
  }

  /**
   * Upload supporting bank transfer evidence (slip/receipt image or PDF)
   */
  async uploadBankTransferEvidence(
    paymentId: string,
    file: Express.Multer.File,
    userId: string,
  ): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { invoice: true },
    });

    if (!payment) {
      throw new NotFoundException(`Payment with ID '${paymentId}' not found.`);
    }

    if (payment.method !== PaymentMethod.BANK_TRANSFER) {
      throw new BadRequestException('Evidence upload is only permitted for bank transfer payments.');
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(
        `Cannot upload evidence: Payment is in '${payment.status}' status (evidence can only be attached to PENDING transfers).`,
      );
    }

    await this.evidenceStorageService.saveEvidence(paymentId, file, userId);

    await this.auditService.logEvent({
      action: 'BANK_TRANSFER_EVIDENCE_UPLOADED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: paymentId,
      targetType: 'PAYMENT',
      details: {
        paymentNumber: payment.paymentNumber,
        fileName: file.originalname,
        fileSize: file.size,
      },
    });

    return this.getBankTransferById(paymentId);
  }

  /**
   * Retrieve supporting bank transfer evidence file buffer for secure viewing
   */
  async getBankTransferEvidence(paymentId: string) {
    return this.evidenceStorageService.getEvidence(paymentId);
  }

  /**
   * Retrieve list of pending (or filtered) bank transfers for Manager verification queue
   */
  async getPendingBankTransfers(filter: BankTransferFilterDto): Promise<{
    data: PaymentResponseDto[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const page = filter.page || 1;
    const limit = filter.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.PaymentWhereInput = {
      method: PaymentMethod.BANK_TRANSFER,
    };

    const voucherWhere: Prisma.VoucherSalePaymentWhereInput = {
      method: PaymentMethod.BANK_TRANSFER,
    };

    if (filter.status) {
      where.status = filter.status;
      voucherWhere.status = filter.status as unknown as VoucherSalePaymentStatus;
    }

    if (filter.bankAccountId) {
      where.bankAccountId = filter.bankAccountId;
      voucherWhere.bankAccountId = filter.bankAccountId;
    }

    if (filter.fromDate || filter.toDate) {
      where.createdAt = {};
      voucherWhere.createdAt = {};
      if (filter.fromDate) {
        where.createdAt.gte = new Date(filter.fromDate);
        voucherWhere.createdAt.gte = new Date(filter.fromDate);
      }
      if (filter.toDate) {
        where.createdAt.lte = new Date(filter.toDate);
        voucherWhere.createdAt.lte = new Date(filter.toDate);
      }
    }

    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { paymentNumber: { contains: q, mode: 'insensitive' } },
        { bankTransferRef: { contains: q, mode: 'insensitive' } },
        { invoice: { invoiceNumber: { contains: q, mode: 'insensitive' } } },
        { invoice: { customer: { fullName: { contains: q, mode: 'insensitive' } } } },
        { invoice: { customer: { mobileNumber: { contains: q, mode: 'insensitive' } } } },
      ];
      voucherWhere.OR = [
        { bankTransferRef: { contains: q, mode: 'insensitive' } },
        { voucherSale: { voucher: { voucherCode: { contains: q, mode: 'insensitive' } } } },
        { voucherSale: { voucher: { purchaserCustomer: { fullName: { contains: q, mode: 'insensitive' } } } } },
        { voucherSale: { voucher: { purchaserCustomer: { mobileNumber: { contains: q, mode: 'insensitive' } } } } },
      ];
    }

    const fetchLimit = skip + limit;
    const [totalPayments, totalVoucherPayments, payments, voucherPayments] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.voucherSalePayment.count({ where: voucherWhere }),
      this.prisma.payment.findMany({
        where,
        include: {
          invoice: {
            include: { customer: true },
          },
          bankAccount: true,
          evidence: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
          receipt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: fetchLimit,
      }),
      this.prisma.voucherSalePayment.findMany({
        where: voucherWhere,
        include: voucherSettlementInclude,
        orderBy: { createdAt: 'desc' },
        take: fetchLimit,
      }),
    ]);

    const mapped = [
      ...payments.map((p) => this.mapPaymentToDto(p, p.invoice)),
      ...voucherPayments.map((vp) => this.mapVoucherPaymentToListItem(vp)),
    ];
    mapped.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const data = mapped.slice(skip, skip + limit);
    const total = totalPayments + totalVoucherPayments;

    return {
      data,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  /**
   * Retrieve single bank transfer details by payment ID
   */
  async getBankTransferById(paymentId: string): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: {
          include: { customer: true },
        },
        bankAccount: true,
        evidence: true,
        createdBy: { select: { id: true, fullName: true, username: true } },
        cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
        bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
        section: { select: { id: true, code: true, name: true } },
        receipt: true,
      },
    });

    if (!payment) {
      const voucherPayment = await this.prisma.voucherSalePayment.findUnique({
        where: { id: paymentId },
        include: voucherSettlementInclude,
      });

      if (!voucherPayment) {
        throw new NotFoundException(`Payment with ID '${paymentId}' was not found.`);
      }

      return this.mapVoucherPaymentToListItem(voucherPayment);
    }

    return this.mapPaymentToDto(payment, payment.invoice);
  }

  /**
   * Approve a PENDING bank transfer payment with independent manager verification & private PIN.
   * Concurrency-safe atomic transaction with advisory locking.
   */
  async approveBankTransfer(
    paymentId: string,
    reviewerId: string,
    dto: ApproveBankTransferDto,
  ): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: {
          include: {
            customer: true,
            lines: { include: { section: true } },
          },
        },
        bankAccount: true,
        section: true,
        createdBy: true,
      },
    });

    if (!payment) {
      const voucherPayment = await this.prisma.voucherSalePayment.findUnique({
        where: { id: paymentId },
        include: voucherSettlementInclude,
      });

      if (!voucherPayment) {
        throw new NotFoundException(`Payment with ID '${paymentId}' was not found.`);
      }

      if (voucherPayment.method !== PaymentMethod.BANK_TRANSFER) {
        throw new BadRequestException('Payment is not a bank transfer transaction.');
      }

      if (voucherPayment.status !== VoucherSalePaymentStatus.PENDING) {
        throw new BadRequestException(
          `Cannot approve payment: Status is '${voucherPayment.status}' (only PENDING payments can be approved).`,
        );
      }

      // Maker-checker invariant: Submitter != Reviewer
      if (voucherPayment.createdById === reviewerId) {
        throw new ForbiddenException(
          'Maker-checker violation: You cannot verify and approve a bank transfer that you submitted. An independent manager must verify and approve it.',
        );
      }

      // Verify Manager Approval PIN
      await this.managerApprovalPinService.verifyPin(reviewerId, dto.approvalPin);

      // Verify Manager attestation
      if (!dto.bankVerifiedAccountChecked) {
        throw new BadRequestException(
          'You must attest that you have independently verified the credit in the actual destination bank account records.',
        );
      }

      return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const sale = voucherPayment.voucherSale;
        const voucher = sale.voucher;

        await tx.$executeRaw`
          SELECT pg_advisory_xact_lock(hashtext('voucher_redeem_' || ${voucher.voucherCode}))
        `;

        if (voucherPayment.bankAccountId && voucherPayment.bankTransferRef) {
          const duplicateConfirmed = await tx.payment.findFirst({
            where: {
              bankAccountId: voucherPayment.bankAccountId,
              bankTransferRef: { equals: voucherPayment.bankTransferRef, mode: 'insensitive' },
              status: PaymentStatus.CONFIRMED,
            },
          });
          const duplicateVoucherConfirmed = await tx.voucherSalePayment.findFirst({
            where: {
              id: { not: voucherPayment.id },
              bankAccountId: voucherPayment.bankAccountId,
              bankTransferRef: { equals: voucherPayment.bankTransferRef, mode: 'insensitive' },
              status: VoucherSalePaymentStatus.CONFIRMED,
            },
          });
          if (duplicateConfirmed || duplicateVoucherConfirmed) {
            throw new ConflictException(
              `A confirmed payment already exists with bank reference '${voucherPayment.bankTransferRef}' for this destination bank account.`,
            );
          }
        }

        const now = new Date();
        const updatedVp = await tx.voucherSalePayment.update({
          where: { id: voucherPayment.id },
          data: {
            status: VoucherSalePaymentStatus.CONFIRMED,
            bankVerifiedById: reviewerId,
            bankVerifiedAt: now,
          },
          include: voucherSettlementInclude,
        });

        const siblingPayments = await tx.voucherSalePayment.findMany({
          where: { voucherSaleId: sale.id },
        });
        const allConfirmed = siblingPayments.every((p) => p.status === VoucherSalePaymentStatus.CONFIRMED);
        if (allConfirmed && voucher.status === VoucherStatus.PENDING_PAYMENT) {
          const newStatus = voucher.validFrom > now ? VoucherStatus.SCHEDULED : VoucherStatus.ACTIVE;
          await tx.voucher.update({
            where: { id: voucher.id },
            data: { status: newStatus },
          });
        }

        await tx.voucherAuditEvent.create({
          data: {
            voucherId: voucher.id,
            action: 'BANK_TRANSFER_APPROVED',
            status: 'SUCCESS',
            actorId: reviewerId,
            details: { paymentId, verifiedAt: now.toISOString() },
          },
        });

        return this.mapVoucherPaymentToListItem(updatedVp);
      });
    }

    if (payment.method !== PaymentMethod.BANK_TRANSFER) {
      throw new BadRequestException('Payment is not a bank transfer transaction.');
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(
        `Cannot approve payment: Status is '${payment.status}' (only PENDING payments can be approved).`,
      );
    }

    // Maker-checker invariant: Submitter != Reviewer
    if (payment.createdById === reviewerId) {
      throw new ForbiddenException(
        'Maker-checker violation: You cannot verify and approve a bank transfer that you submitted. An independent manager must verify and approve it.',
      );
    }

    // Verify Manager Approval PIN
    await this.managerApprovalPinService.verifyPin(reviewerId, dto.approvalPin);

    // Verify Manager attestation
    if (!dto.bankVerifiedAccountChecked) {
      throw new BadRequestException(
        'You must attest that you have independently verified the credit in the actual destination bank account records.',
      );
    }

    // Execute interactive transaction with invoice advisory lock
    return await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // Advisory lock on invoice ID
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_payment_' || ${payment.invoiceId}))
      `;

      // Check duplicate bank transfer reference across CONFIRMED payments
      if (payment.bankAccountId && payment.bankTransferRef) {
        const duplicateConfirmed = await tx.payment.findFirst({
          where: {
            bankAccountId: payment.bankAccountId,
            bankTransferRef: payment.bankTransferRef,
            status: PaymentStatus.CONFIRMED,
            id: { not: payment.id },
          },
        });
        if (duplicateConfirmed) {
          throw new ConflictException(
            `Bank transfer reference '${payment.bankTransferRef}' has already been verified and confirmed for payment '${duplicateConfirmed.paymentNumber}'. Duplicate credit settlement is prevented.`,
          );
        }
      }

      // Re-fetch invoice inside transaction with confirmed payments
      const invoice = await tx.invoice.findUnique({
        where: { id: payment.invoiceId },
        include: {
          customer: true,
          lines: { include: { section: true } },
          payments: {
            where: { status: PaymentStatus.CONFIRMED },
          },
        },
      });

      if (!invoice) {
        throw new NotFoundException(`Invoice with ID '${payment.invoiceId}' was not found.`);
      }

      if (invoice.status !== InvoiceStatus.ISSUED) {
        throw new BadRequestException(
          `Cannot approve payment: Invoice is in '${invoice.status}' status (must be ISSUED).`,
        );
      }

      // Calculate confirmed paid amount so far
      let confirmedPaid = new Prisma.Decimal(0);
      for (const p of invoice.payments) {
        confirmedPaid = confirmedPaid.add(p.amount);
      }

      const totalAmount = new Prisma.Decimal(invoice.totalAmount);
      const remainingBalance = totalAmount.sub(confirmedPaid);

      if (remainingBalance.lessThanOrEqualTo(0)) {
        throw new ConflictException('Invoice is already fully settled by other confirmed payments.');
      }

      const transferAmount = new Prisma.Decimal(payment.amount);
      if (transferAmount.greaterThan(remainingBalance)) {
        throw new ConflictException(
          `Cannot approve bank transfer: Transfer amount (LKR ${this.decimalToNumber(transferAmount).toFixed(2)}) exceeds current outstanding balance (LKR ${this.decimalToNumber(remainingBalance).toFixed(2)}) due to concurrent payments.`,
        );
      }

      // State transition to CONFIRMED
      const now = new Date();
      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: PaymentStatus.CONFIRMED,
          bankVerifiedById: reviewerId,
          bankVerifiedAt: now,
          bankVerifiedAccountChecked: true,
          notes: dto.verificationNotes ? dto.verificationNotes.trim() : payment.notes,
        },
        include: {
          invoice: true,
          bankAccount: true,
          evidence: true,
          createdBy: { select: { id: true, fullName: true, username: true } },
          bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
          cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
          section: { select: { id: true, code: true, name: true } },
        },
      });

      // Update invoice paid & outstanding amounts
      const newPaidAmount = confirmedPaid.add(transferAmount);
      const newOutstandingAmount = totalAmount.sub(newPaidAmount);
      const newPaymentStatus = newOutstandingAmount.isZero()
        ? InvoicePaymentStatus.PAID
        : InvoicePaymentStatus.PARTIALLY_PAID;

      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          outstandingAmount: newOutstandingAmount,
          paymentStatus: newPaymentStatus,
          history: {
            create: {
              action: 'BANK_TRANSFER_PAYMENT_CONFIRMED',
              changeSummary: `Bank transfer payment ${payment.paymentNumber} of LKR ${this.decimalToNumber(transferAmount).toFixed(2)} confirmed by Manager. Balance: LKR ${this.decimalToNumber(newOutstandingAmount).toFixed(2)} (${newPaymentStatus})`,
              actorId: reviewerId,
              diff: {
                paymentId: payment.id,
                paymentNumber: payment.paymentNumber,
                amount: this.decimalToNumber(transferAmount),
                previousPaymentStatus: invoice.paymentStatus,
                newPaymentStatus,
                previousPaidAmount: this.decimalToNumber(confirmedPaid),
                newPaidAmount: this.decimalToNumber(newPaidAmount),
                bankTransferRef: payment.bankTransferRef,
                bankAccountId: payment.bankAccountId,
              },
            },
          },
        },
      });

      // Synchronize linked appointment lifecycle status upon full settlement (BUG-17)
      if (newPaymentStatus === InvoicePaymentStatus.PAID && invoice.appointmentId) {
        await this.syncLinkedAppointmentOnSettlement(
          tx,
          invoice.appointmentId,
          invoice.invoiceNumber,
          PaymentMethod.BANK_TRANSFER,
          reviewerId,
        );
      }

      // Generate sequential receipt REC-00001
      const receiptSeqResult = await tx.$queryRaw<{ nextval: bigint }[]>`
        SELECT nextval('receipt_number_seq')
      `;
      const nextSeq = receiptSeqResult[0].nextval.toString();
      const receiptNumber = `REC-${nextSeq.padStart(5, '0')}`;

      const receiptData = {
        salon: SALON_INFO,
        invoice: {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          issuedAt: invoice.issuedAt?.toISOString() || invoice.createdAt?.toISOString() || new Date().toISOString(),
          totalAmount: this.decimalToNumber(invoice.totalAmount),
          paidAmount: this.decimalToNumber(newPaidAmount),
          outstandingAmount: this.decimalToNumber(newOutstandingAmount),
          paymentStatus: newPaymentStatus,
        },
        customer: invoice.customer
          ? {
              fullName: invoice.customer.fullName,
              code: invoice.customer.customerCode,
              mobileNumber: invoice.customer.mobileNumber,
            }
          : undefined,
        cashier: {
          id: payment.createdBy.id,
          fullName: payment.createdBy.fullName,
          username: payment.createdBy.username,
        },
        verifier: {
          id: updatedPayment.bankVerifiedBy?.id,
          fullName: updatedPayment.bankVerifiedBy?.fullName,
          username: updatedPayment.bankVerifiedBy?.username,
        },
        section: {
          id: payment.section.id,
          code: payment.section.code,
          name: payment.section.name,
        },
        payment: {
          paymentNumber: payment.paymentNumber,
          method: PaymentMethod.BANK_TRANSFER,
          amount: this.decimalToNumber(transferAmount),
          bankAccountAlias: updatedPayment.bankAccount?.accountAlias,
          bankName: updatedPayment.bankAccount?.bankName,
          accountNumberMasked: updatedPayment.bankAccount
            ? this.maskAccountNumber(updatedPayment.bankAccount.accountNumber)
            : undefined,
          bankTransferRef: payment.bankTransferRef,
          bankTransferDate: payment.bankTransferDate?.toISOString(),
          verifiedAt: now.toISOString(),
        },
      };

      const receipt = await tx.paymentReceipt.create({
        data: {
          receiptNumber,
          paymentId: payment.id,
          invoiceId: invoice.id,
          receiptData: receiptData as any,
          createdById: reviewerId,
        },
      });

      await this.auditService.logEvent({
        action: 'BANK_TRANSFER_PAYMENT_APPROVED',
        status: 'SUCCESS',
        actorId: reviewerId,
        targetId: payment.id,
        targetType: 'PAYMENT',
        details: {
          paymentNumber: payment.paymentNumber,
          invoiceNumber: invoice.invoiceNumber,
          amount: this.decimalToNumber(transferAmount),
          bankTransferRef: payment.bankTransferRef,
          bankAccountId: payment.bankAccountId,
          receiptNumber,
          newPaymentStatus,
        },
      });

      this.logger.log(
        `Bank transfer payment ${payment.paymentNumber} (LKR ${this.decimalToNumber(transferAmount)}) confirmed. Receipt ${receiptNumber} generated.`,
      );

      await this.reconcileInvoicePaymentBalances(tx, invoice.id, reviewerId);

      return this.mapPaymentToDto({ ...updatedPayment, receipt }, invoice);
    });
  }

  /**
   * Reject a PENDING bank transfer payment with mandatory justification reason & private PIN.
   * Does NOT reduce invoice balance or affect cash drawer.
   */
  async rejectBankTransfer(
    paymentId: string,
    reviewerId: string,
    dto: RejectBankTransferDto,
  ): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: true,
        bankAccount: true,
        section: true,
        createdBy: true,
      },
    });

    if (!payment) {
      const voucherPayment = await this.prisma.voucherSalePayment.findUnique({
        where: { id: paymentId },
        include: voucherSettlementInclude,
      });

      if (!voucherPayment) {
        throw new NotFoundException(`Payment with ID '${paymentId}' was not found.`);
      }

      if (voucherPayment.method !== PaymentMethod.BANK_TRANSFER) {
        throw new BadRequestException('Payment is not a bank transfer transaction.');
      }

      if (voucherPayment.status !== VoucherSalePaymentStatus.PENDING) {
        throw new BadRequestException(
          `Cannot reject payment: Status is '${voucherPayment.status}' (only PENDING payments can be rejected).`,
        );
      }

      // Maker-checker invariant: Submitter != Reviewer
      if (voucherPayment.createdById === reviewerId) {
        throw new ForbiddenException(
          'Maker-checker violation: You cannot reject a bank transfer that you submitted. An independent manager must verify and reject it.',
        );
      }

      // Verify Manager Approval PIN
      await this.managerApprovalPinService.verifyPin(reviewerId, dto.approvalPin);

      // Verify Rejection reason
      if (!dto.rejectionReason || dto.rejectionReason.trim().length < 5) {
        throw new BadRequestException('A valid rejection reason of at least 5 characters is required.');
      }

      const now = new Date();
      const updatedVp = await this.prisma.voucherSalePayment.update({
        where: { id: voucherPayment.id },
        data: {
          status: VoucherSalePaymentStatus.REJECTED,
          bankVerifiedById: reviewerId,
          bankVerifiedAt: now,
        },
        include: voucherSettlementInclude,
      });

      await this.prisma.voucherAuditEvent.create({
        data: {
          voucherId: voucherPayment.voucherSale.voucher.id,
          action: 'BANK_TRANSFER_REJECTED',
          status: 'SUCCESS',
          actorId: reviewerId,
          details: { paymentId, rejectionReason: dto.rejectionReason.trim() },
        },
      });

      return this.mapVoucherPaymentToListItem(updatedVp);
    }

    if (payment.method !== PaymentMethod.BANK_TRANSFER) {
      throw new BadRequestException('Payment is not a bank transfer transaction.');
    }

    if (payment.status !== PaymentStatus.PENDING) {
      throw new BadRequestException(
        `Cannot reject payment: Status is '${payment.status}' (only PENDING payments can be rejected).`,
      );
    }

    // Maker-checker invariant: Submitter != Reviewer
    if (payment.createdById === reviewerId) {
      throw new ForbiddenException(
        'Maker-checker violation: You cannot reject a bank transfer that you submitted. An independent manager must verify and reject it.',
      );
    }

    // Verify Manager Approval PIN
    await this.managerApprovalPinService.verifyPin(reviewerId, dto.approvalPin);

    // Verify Rejection reason
    if (!dto.rejectionReason || dto.rejectionReason.trim().length < 5) {
      throw new BadRequestException('A valid rejection reason of at least 5 characters is required.');
    }

    const now = new Date();
    const updatedPayment = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.REJECTED,
        bankVerifiedById: reviewerId,
        bankVerifiedAt: now,
        bankRejectionReason: dto.rejectionReason.trim(),
      },
      include: {
        invoice: true,
        bankAccount: true,
        evidence: true,
        createdBy: { select: { id: true, fullName: true, username: true } },
        cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
        bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
        section: { select: { id: true, code: true, name: true } },
        receipt: true,
      },
    });

    await this.auditService.logEvent({
      action: 'BANK_TRANSFER_PAYMENT_REJECTED',
      status: 'SUCCESS',
      actorId: reviewerId,
      targetId: payment.id,
      targetType: 'PAYMENT',
      details: {
        paymentNumber: payment.paymentNumber,
        invoiceNumber: payment.invoice.invoiceNumber,
        amount: this.decimalToNumber(payment.amount),
        bankTransferRef: payment.bankTransferRef,
        rejectionReason: dto.rejectionReason.trim(),
      },
    });

    this.logger.log(
      `Bank transfer payment ${payment.paymentNumber} rejected by manager ${reviewerId}: ${dto.rejectionReason.trim()}`,
    );

    return this.mapPaymentToDto(updatedPayment, payment.invoice);
  }

  /**
   * Get printable official payment receipt by ID
   */
  async getReceiptById(receiptId: string): Promise<PaymentReceiptResponseDto> {
    const receipt = await this.prisma.paymentReceipt.findUnique({
      where: { id: receiptId },
      include: {
        createdBy: { select: { id: true, fullName: true, username: true } },
        payment: {
          include: {
            cardTerminal: true,
            section: true,
          },
        },
        invoice: {
          include: { customer: true },
        },
      },
    });

    if (!receipt) {
      throw new NotFoundException(`Payment receipt with ID '${receiptId}' was not found.`);
    }

    return this.mapReceiptToDto(receipt);
  }

  /**
   * Get all official payment receipts for an invoice
   */
  async getInvoiceReceipts(invoiceId: string): Promise<PaymentReceiptResponseDto[]> {
    const receipts = await this.prisma.paymentReceipt.findMany({
      where: { invoiceId },
      include: {
        createdBy: { select: { id: true, fullName: true, username: true } },
        payment: {
          include: {
            cardTerminal: true,
            section: true,
          },
        },
        invoice: {
          include: { customer: true },
        },
      },
      orderBy: { receiptDate: 'asc' },
    });

    return receipts.map((r) => this.mapReceiptToDto(r));
  }

  /**
   * Get all payment transactions for an invoice
   */
  async getInvoicePayments(invoiceId: string): Promise<PaymentResponseDto[]> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        payments: {
          include: {
            createdBy: { select: { id: true, fullName: true, username: true } },
            cardConfirmedBy: { select: { id: true, fullName: true, username: true } },
            bankVerifiedBy: { select: { id: true, fullName: true, username: true } },
            section: { select: { id: true, code: true, name: true } },
            cardTerminal: { select: { id: true, terminalCode: true, terminalName: true, provider: true } },
            bankAccount: true,
            evidence: true,
            receipt: {
              include: {
                createdBy: { select: { id: true, fullName: true, username: true } },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID '${invoiceId}' was not found.`);
    }

    return invoice.payments.map((p) => this.mapPaymentToDto(p, invoice));
  }

  /**
   * Paginated payment settlement ledger for the Payments & Settlements workspace.
   */
  async findPaymentSettlements(filter: PaymentSettlementFilterDto): Promise<PaginatedPaymentListDto> {
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = await this.buildSettlementWhereWithMixed(filter);
    const voucherWhere = await this.buildVoucherSettlementWhereWithMixed(filter);

    const sortField = filter.sortBy ?? PaymentSettlementSortField.CREATED_AT;
    const sortDir = filter.sortDir ?? SortDirection.DESC;
    const orderBy =
      sortField === PaymentSettlementSortField.PAYMENT_NUMBER
        ? { paymentNumber: sortDir }
        : sortField === PaymentSettlementSortField.AMOUNT
          ? { amount: sortDir }
          : { createdAt: sortDir };

    const voucherOrderBy =
      sortField === PaymentSettlementSortField.AMOUNT
        ? { amount: sortDir }
        : { createdAt: sortDir };

    const [totalPayments, totalVoucherPayments, mixedInvoiceIds, mixedVoucherIds] = await Promise.all([
      this.prisma.payment.count({ where }),
      this.prisma.voucherSalePayment.count({ where: voucherWhere }),
      resolveMixedInvoiceIds(this.prisma),
      resolveMixedVoucherSaleIds(this.prisma),
    ]);

    const total = totalPayments + totalVoucherPayments;
    const mixedSet = new Set(mixedInvoiceIds);
    const mixedVoucherSet = new Set(mixedVoucherIds);

    const fetchLimit = skip + limit;
    const [payments, voucherPayments] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        include: paymentSettlementInclude,
        orderBy,
        take: fetchLimit,
      }),
      this.prisma.voucherSalePayment.findMany({
        where: voucherWhere,
        include: voucherSettlementInclude,
        orderBy: voucherOrderBy,
        take: fetchLimit,
      }),
    ]);

    const mappedPaymentItems = payments.map((p) => this.mapPaymentListItem(p, mixedSet));
    const mappedVoucherItems = voucherPayments.map((vp) => this.mapVoucherPaymentToListItem(vp, mixedVoucherSet));

    const combined = [...mappedPaymentItems, ...mappedVoucherItems];

    combined.sort((a, b) => {
      let comparison = 0;
      if (sortField === PaymentSettlementSortField.PAYMENT_NUMBER) {
        comparison = a.paymentNumber.localeCompare(b.paymentNumber);
      } else if (sortField === PaymentSettlementSortField.AMOUNT) {
        comparison = a.amount - b.amount;
      } else {
        comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return sortDir === SortDirection.DESC ? -comparison : comparison;
    });

    const items = combined.slice(skip, skip + limit);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  /**
   * KPI summary for active settlement filters (authoritative backend aggregation).
   */
  async getPaymentSettlementsSummary(filter: PaymentSettlementFilterDto): Promise<PaymentSettlementSummaryDto> {
    const where = await this.buildSettlementWhereWithMixed(filter);
    const voucherWhere = await this.buildVoucherSettlementWhereWithMixed(filter);

    const [payments, voucherPayments] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        select: { method: true, status: true, amount: true },
      }),
      this.prisma.voucherSalePayment.findMany({
        where: voucherWhere,
        select: { method: true, status: true, amount: true },
      }),
    ]);

    const allPayments = [
      ...payments,
      ...voucherPayments.map((vp) => ({
        method: vp.method,
        status: vp.status === VoucherSalePaymentStatus.CONFIRMED ? PaymentStatus.CONFIRMED : PaymentStatus.PENDING,
        amount: vp.amount,
      })),
    ];

    const { totalConfirmed, cash, card, bank, pendingVerification } = sumPaymentsByMethodAndStatus(allPayments);
    const refunds = new Prisma.Decimal(0);
    const net = totalConfirmed.minus(refunds);

    return {
      totalConfirmedCollections: formatDecimalAmount(totalConfirmed),
      cashCollections: formatDecimalAmount(cash),
      cardCollections: formatDecimalAmount(card),
      bankTransferCollections: formatDecimalAmount(bank),
      pendingVerification: formatDecimalAmount(pendingVerification),
      refunds: formatDecimalAmount(refunds),
      netCollections: formatDecimalAmount(net),
      transactionCount: allPayments.length,
    };
  }

  /**
   * Settlement detail drawer payload: allocations, invoice balances, audit trail.
   */
  async getPaymentSettlementDetail(paymentId: string): Promise<PaymentSettlementDetailDto> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: paymentSettlementInclude,
    });

    if (payment) {
      const mixedSet = new Set(await resolveMixedInvoiceIds(this.prisma));
      const invoice = payment.invoice;

      const [allocations, auditTrail] = await Promise.all([
        this.getInvoicePayments(invoice.id),
        this.prisma.securityAuditEvent.findMany({
          where: {
            OR: [{ targetId: paymentId }, { targetId: invoice.id }],
          },
          orderBy: { createdAt: 'desc' },
          take: 40,
        }),
      ]);

      const discountAmount =
        invoice.discountAmount != null ? this.decimalToNumber(invoice.discountAmount) : undefined;

      return {
        payment: this.mapPaymentListItem(payment, mixedSet),
        invoice: {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          paymentStatus: invoice.paymentStatus,
          totalAmount: this.decimalToNumber(invoice.totalAmount),
          paidAmount: this.decimalToNumber(invoice.paidAmount),
          outstandingAmount: this.decimalToNumber(invoice.outstandingAmount),
          discountAmount,
        },
        invoiceAllocations: allocations,
        auditTrail: auditTrail.map((e) => ({
          id: e.id,
          action: e.action,
          status: e.status,
          actorUsername: e.actorUsername ?? undefined,
          createdAt: e.createdAt.toISOString(),
          details: e.details ?? undefined,
        })),
      };
    }

    const voucherPayment = await this.prisma.voucherSalePayment.findUnique({
      where: { id: paymentId },
      include: voucherSettlementInclude,
    });

    if (!voucherPayment) {
      throw new NotFoundException(`Payment with ID '${paymentId}' was not found.`);
    }

    const sale = voucherPayment.voucherSale;
    const voucher = sale?.voucher;

    const siblingPayments = await this.prisma.voucherSalePayment.findMany({
      where: { voucherSaleId: sale.id },
      include: voucherSettlementInclude,
      orderBy: { createdAt: 'asc' },
    });

    const mixedVoucherIds = new Set(await resolveMixedVoucherSaleIds(this.prisma));

    const auditTrail = await this.prisma.voucherAuditEvent.findMany({
      where: { voucherId: voucher.id },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    return {
      payment: this.mapVoucherPaymentToListItem(voucherPayment, mixedVoucherIds),
      invoice: {
        id: voucher.id,
        invoiceNumber: `Voucher #${voucher.voucherCode}`,
        status: voucher.status,
        paymentStatus: voucher.status === 'PENDING_PAYMENT' ? 'PARTIALLY_PAID' : 'PAID',
        totalAmount: this.decimalToNumber(voucher.faceValue),
        paidAmount: this.decimalToNumber(sale.amountReceived),
        outstandingAmount: 0,
        discountAmount: undefined,
      },
      invoiceAllocations: siblingPayments.map((sp) => this.mapVoucherPaymentToListItem(sp, mixedVoucherIds)),
      auditTrail: auditTrail.map((e) => ({
        id: e.id,
        action: e.action,
        status: e.status,
        actorUsername: undefined,
        createdAt: e.createdAt.toISOString(),
        details: e.details ? JSON.stringify(e.details) : undefined,
      })),
    };
  }

  private async buildSettlementWhereWithMixed(
    filter: PaymentSettlementFilterDto,
  ): Promise<Prisma.PaymentWhereInput> {
    const where = buildPaymentSettlementWhere(filter);

    if (filter.mixedOnly) {
      const mixedIds = await resolveMixedInvoiceIds(this.prisma);
      if (mixedIds.length === 0) {
        where.id = '00000000-0000-0000-0000-000000000000';
      } else {
        where.invoiceId = { in: mixedIds };
      }
    }

    return where;
  }

  private async buildVoucherSettlementWhereWithMixed(
    filter: PaymentSettlementFilterDto,
  ): Promise<Prisma.VoucherSalePaymentWhereInput> {
    const where = buildVoucherSettlementWhere(filter);

    if (filter.mixedOnly) {
      const mixedIds = await resolveMixedVoucherSaleIds(this.prisma);
      if (mixedIds.length === 0) {
        where.id = '00000000-0000-0000-0000-000000000000';
      } else {
        where.voucherSaleId = { in: mixedIds };
      }
    }

    return where;
  }

  private mapPaymentListItem(p: any, mixedInvoiceIds: Set<string>): PaymentListItemDto {
    const base = this.mapPaymentToDto(p, p.invoice);
    const customer = p.invoice?.customer;
    const slipOrBankReference = p.terminalTxnRef || p.bankTransferRef || undefined;

    return {
      ...base,
      customer: customer
        ? {
            id: customer.id,
            customerCode: customer.customerCode,
            fullName: customer.fullName,
            mobileNumber: customer.mobileNumber ?? undefined,
          }
        : undefined,
      invoicePaymentStatus: p.invoice?.paymentStatus,
      isMixedInvoice: mixedInvoiceIds.has(p.invoiceId),
      slipOrBankReference,
    };
  }

  private mapVoucherPaymentToListItem(vp: any, mixedVoucherSaleIds?: Set<string>): PaymentListItemDto {
    const voucher = vp.voucherSale?.voucher;
    const customer = voucher?.purchaserCustomer;
    const voucherCode = voucher?.voucherCode || '—';
    const isSplit = mixedVoucherSaleIds
      ? mixedVoucherSaleIds.has(vp.voucherSaleId)
      : (vp.voucherSale?.payments?.length || 0) > 1;
    const slipOrBankReference = vp.terminalTxnRef || vp.bankTransferRef || undefined;

    const sectionEntity =
      voucher?.eligibleSections?.[0]?.section ??
      vp.bankAccount?.sectionAssignments?.[0]?.section ??
      vp.cardTerminal?.sectionAssignments?.[0]?.section;

    const section = sectionEntity
      ? {
          id: sectionEntity.id,
          code: sectionEntity.code,
          name: sectionEntity.name,
        }
      : undefined;

    const createdBy = vp.createdBy
      ? {
          id: vp.createdBy.id,
          fullName: vp.createdBy.fullName,
          username: vp.createdBy.username,
        }
      : undefined;

    let status: PaymentStatus = PaymentStatus.PENDING;
    if (vp.status === 'CONFIRMED') status = PaymentStatus.CONFIRMED;
    else if (vp.status === 'FAILED') status = PaymentStatus.FAILED;
    else if (vp.status === 'REJECTED') status = PaymentStatus.REJECTED;
    else if (vp.status === 'CANCELLED') status = PaymentStatus.CANCELLED;

    return {
      id: vp.id,
      createdById: vp.createdById,
      paymentNumber: `VOUCHER-${voucherCode}`,
      invoiceId: voucher?.id || vp.voucherSaleId,
      invoiceNumber: `Voucher #${voucherCode}`,
      invoice: {
        id: voucher?.id || vp.voucherSaleId,
        invoiceNumber: `Voucher #${voucherCode}`,
        customer: customer
          ? {
              fullName: customer.fullName,
              phone: customer.mobileNumber ?? undefined,
            }
          : undefined,
      },
      method: vp.method,
      status,
      amount: this.decimalToNumber(vp.amount),
      cashTendered: vp.cashTendered != null ? this.decimalToNumber(vp.cashTendered) : undefined,
      changeReturned: vp.changeReturned != null ? this.decimalToNumber(vp.changeReturned) : undefined,
      currency: 'LKR',
      cashDrawerSessionId: vp.cashDrawerSessionId || undefined,
      cashDrawerMovementId: vp.cashDrawerMovementId || undefined,
      cardTerminal: vp.cardTerminal
        ? {
            id: vp.cardTerminal.id,
            terminalCode: vp.cardTerminal.terminalCode,
            terminalName: vp.cardTerminal.terminalName,
            provider: vp.cardTerminal.provider,
          }
        : undefined,
      terminalTxnRef: vp.terminalTxnRef || undefined,
      cardAuthCode: vp.cardAuthCode || undefined,
      cardLast4: vp.cardLast4 || undefined,
      bankAccount: vp.bankAccount
        ? {
            id: vp.bankAccount.id,
            accountAlias: vp.bankAccount.accountAlias,
            bankName: vp.bankAccount.bankName,
            accountNumberMasked: this.maskAccountNumber(vp.bankAccount.accountNumber),
            branch: vp.bankAccount.branch || undefined,
          }
        : undefined,
      bankTransferRef: vp.bankTransferRef || undefined,
      bankTransferDate: vp.bankTransferDate
        ? (vp.bankTransferDate instanceof Date ? vp.bankTransferDate.toISOString() : vp.bankTransferDate)
        : (vp.createdAt instanceof Date ? vp.createdAt.toISOString() : vp.createdAt),
      bankVerifiedBy: vp.bankVerifiedBy
        ? {
            id: vp.bankVerifiedBy.id,
            fullName: vp.bankVerifiedBy.fullName,
            username: vp.bankVerifiedBy.username,
          }
        : undefined,
      bankVerifiedAt: vp.bankVerifiedAt
        ? vp.bankVerifiedAt instanceof Date
          ? vp.bankVerifiedAt.toISOString()
          : vp.bankVerifiedAt
        : undefined,
      section,
      createdBy,
      createdAt: vp.createdAt instanceof Date ? vp.createdAt.toISOString() : (vp.createdAt || new Date().toISOString()),
      updatedAt: vp.updatedAt instanceof Date ? vp.updatedAt.toISOString() : (vp.updatedAt || new Date().toISOString()),
      customer: customer
        ? {
            id: customer.id,
            customerCode: customer.customerCode,
            fullName: customer.fullName,
            mobileNumber: customer.mobileNumber ?? undefined,
          }
        : undefined,
      invoicePaymentStatus: voucher?.status === 'ACTIVE' ? 'PAID' : 'PENDING_PAYMENT',
      isMixedInvoice: isSplit,
      slipOrBankReference,
    };
  }

  /**
   * Map raw database Payment entity to PaymentResponseDto
   */
  private mapPaymentToDto(p: any, invoice: any): PaymentResponseDto {
    return {
      id: p.id,
      createdById: p.createdById || p.createdBy?.id,
      paymentNumber: p.paymentNumber,
      invoiceId: p.invoiceId,
      invoiceNumber: invoice?.invoiceNumber || '',
      invoice: invoice
        ? {
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            customer: invoice.customer
              ? {
                  fullName: invoice.customer.fullName,
                  phone: invoice.customer.mobileNumber ?? undefined,
                }
              : undefined,
          }
        : undefined,
      method: p.method,
      status: p.status,
      amount: this.decimalToNumber(p.amount),
      cashTendered: p.cashTendered != null ? this.decimalToNumber(p.cashTendered) : undefined,
      changeReturned: p.changeReturned != null ? this.decimalToNumber(p.changeReturned) : undefined,
      currency: p.currency,
      cashDrawerSessionId: p.cashDrawerSessionId || undefined,
      cashDrawerMovementId: p.cashDrawerMovementId || undefined,
      cardTerminal: p.cardTerminal
        ? {
            id: p.cardTerminal.id,
            terminalCode: p.cardTerminal.terminalCode,
            terminalName: p.cardTerminal.terminalName,
            provider: p.cardTerminal.provider,
          }
        : undefined,
      terminalTxnRef: p.terminalTxnRef || undefined,
      cardAuthCode: p.cardAuthCode || undefined,
      cardLast4: p.cardLast4 || undefined,
      cardConfirmedAt: p.cardConfirmedAt?.toISOString() || undefined,
      cardConfirmedBy: p.cardConfirmedBy
        ? {
            id: p.cardConfirmedBy.id,
            fullName: p.cardConfirmedBy.fullName,
            username: p.cardConfirmedBy.username,
          }
        : undefined,
      bankAccount: p.bankAccount
        ? {
            id: p.bankAccount.id,
            accountAlias: p.bankAccount.accountAlias,
            bankName: p.bankAccount.bankName,
            accountNumberMasked: this.maskAccountNumber(p.bankAccount.accountNumber),
            branch: p.bankAccount.branch || undefined,
          }
        : undefined,
      bankTransferRef: p.bankTransferRef || undefined,
      bankTransferDate: p.bankTransferDate ? p.bankTransferDate.toISOString() : undefined,
      bankVerifiedAt: p.bankVerifiedAt ? p.bankVerifiedAt.toISOString() : undefined,
      bankVerifiedBy: p.bankVerifiedBy
        ? {
            id: p.bankVerifiedBy.id,
            fullName: p.bankVerifiedBy.fullName,
            username: p.bankVerifiedBy.username,
          }
        : undefined,
      bankVerifiedAccountChecked: Boolean(p.bankVerifiedAccountChecked),
      bankRejectionReason: p.bankRejectionReason || undefined,
      evidence: p.evidence
        ? {
            id: p.evidence.id,
            fileName: p.evidence.fileName,
            fileSize: p.evidence.fileSize,
            mimeType: p.evidence.mimeType,
            originalName: p.evidence.originalName,
            createdAt: p.evidence.createdAt.toISOString(),
          }
        : undefined,
      section: {
        id: p.section.id,
        code: p.section.code,
        name: p.section.name,
      },
      notes: p.notes || undefined,
      createdBy: {
        id: p.createdBy.id,
        fullName: p.createdBy.fullName,
        username: p.createdBy.username,
      },
      createdAt: p.createdAt ? (p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt) : new Date().toISOString(),
      updatedAt: p.updatedAt ? (p.updatedAt instanceof Date ? p.updatedAt.toISOString() : p.updatedAt) : new Date().toISOString(),
      receipt: p.receipt
        ? {
            id: p.receipt.id,
            receiptNumber: p.receipt.receiptNumber,
            paymentId: p.id,
            invoiceId: p.invoiceId,
            receiptDate: p.receipt.receiptDate.toISOString(),
            salon: (p.receipt.receiptData as any)?.salon || SALON_INFO,
            invoice: (p.receipt.receiptData as any)?.invoice || {
              id: invoice.id,
              invoiceNumber: invoice.invoiceNumber,
              issuedAt: invoice.issuedAt?.toISOString() || invoice.createdAt?.toISOString() || new Date().toISOString(),
              totalAmount: this.decimalToNumber(invoice.totalAmount),
              paidAmount: this.decimalToNumber(invoice.paidAmount),
              outstandingAmount: this.decimalToNumber(invoice.outstandingAmount),
              paymentStatus: invoice.paymentStatus,
            },
            customer: (p.receipt.receiptData as any)?.customer,
            cashier: {
              id: p.createdBy.id,
              fullName: p.createdBy.fullName,
              username: p.createdBy.username,
            },
            section: (p.receipt.receiptData as any)?.section || {
              id: p.section.id,
              code: p.section.code,
              name: p.section.name,
            },
            payment: (p.receipt.receiptData as any)?.payment || {
              paymentNumber: p.paymentNumber,
              method: p.method,
              amount: this.decimalToNumber(p.amount),
              cashTendered: p.cashTendered != null ? this.decimalToNumber(p.cashTendered) : undefined,
              changeReturned: p.changeReturned != null ? this.decimalToNumber(p.changeReturned) : undefined,
              terminalTxnRef: p.terminalTxnRef,
              cardAuthCode: p.cardAuthCode,
              cardLast4: p.cardLast4,
            },
          }
        : undefined,
    };
  }

  /**
   * Map raw database PaymentReceipt entity to PaymentReceiptResponseDto
   */
  private mapReceiptToDto(r: any): PaymentReceiptResponseDto {
    const data = (r.receiptData || {}) as any;
    return {
      id: r.id,
      receiptNumber: r.receiptNumber,
      paymentId: r.paymentId,
      invoiceId: r.invoiceId,
      receiptDate: r.receiptDate.toISOString(),
      salon: data.salon || SALON_INFO,
      invoice: data.invoice || {
        id: r.invoice.id,
        invoiceNumber: r.invoice.invoiceNumber,
        issuedAt: r.invoice.issuedAt?.toISOString() || r.invoice.createdAt.toISOString(),
        totalAmount: this.decimalToNumber(r.invoice.totalAmount),
        paidAmount: this.decimalToNumber(r.invoice.paidAmount),
        outstandingAmount: this.decimalToNumber(r.invoice.outstandingAmount),
        paymentStatus: r.invoice.paymentStatus,
      },
      customer: data.customer || (r.invoice.customer ? {
        fullName: r.invoice.customer.fullName,
        code: r.invoice.customer.customerCode,
        mobileNumber: r.invoice.customer.mobileNumber,
      } : undefined),
      cashier: {
        id: r.createdBy.id,
        fullName: r.createdBy.fullName,
        username: r.createdBy.username,
      },
      section: data.section || {
        id: r.payment.section.id,
        code: r.payment.section.code,
        name: r.payment.section.name,
      },
      payment: data.payment || {
        paymentNumber: r.payment.paymentNumber,
        method: r.payment.method,
        amount: this.decimalToNumber(r.payment.amount),
        cashTendered: r.payment.cashTendered != null ? this.decimalToNumber(r.payment.cashTendered) : undefined,
        changeReturned: r.payment.changeReturned != null ? this.decimalToNumber(r.payment.changeReturned) : undefined,
        cardTerminalCode: r.payment.cardTerminal?.terminalCode,
        terminalTxnRef: r.payment.terminalTxnRef,
        cardAuthCode: r.payment.cardAuthCode,
        cardLast4: r.payment.cardLast4,
      },
    };
  }
}
