import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import {
  buildPrintablePaymentNotice,
  calculateInvoicePaymentBalances,
} from '@/modules/payments/utils/invoice-payment-balance.util';
import { AuditService } from '@/modules/auth/services/audit.service';
import { SmsService } from '@/modules/sms/sms.service';
import {
  ConvertAppointmentToInvoiceDto,
  CreateInvoiceDraftDto,
  CreateInvoiceLineDto,
  CreateInvoiceProductLineDto,
  InvoiceFilterDto,
  InvoiceSettlementTenderFilter,
  InvoiceHistoryResponseDto,
  InvoiceVoucherRedemptionDto,
  InvoiceLineResponseDto,
  InvoiceProductLineResponseDto,
  InvoiceListResponseDto,
  InvoiceResponseDto,
  IssueInvoiceDto,
  PrintableInvoiceResponseDto,
  UpdateInvoiceDraftDto,
  VoidInvoiceDto,
  CorrectCompletedLineEmployeeDto,
} from './dto';
import { PRINTABLE_SALON_HEADER } from '@/common/constants/salon-branding.constants';
import { SerializedRetailCheckoutService } from './serialized-retail-checkout.service';

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly smsService: SmsService,
    private readonly serializedRetailCheckout: SerializedRetailCheckoutService,
  ) {}

  /**
   * Helper to format Prisma Decimal to 2 decimal places string
   */
  private formatDecimal(val: Prisma.Decimal | number | null | undefined): string {
    if (val === null || val === undefined) return '0.00';
    if (typeof val === 'number') return val.toFixed(2);
    return val.toFixed(2);
  }

  private employeeDisplayName(emp: {
    displayName?: string | null;
    nameWithInitials?: string | null;
    fullName: string;
  }): string {
    return emp.displayName?.trim() || emp.nameWithInitials?.trim() || emp.fullName?.trim() || '';
  }

  /**
   * Generate sequential invoice number atomically via PostgreSQL sequence
   */
  private async getNextInvoiceNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ seq: bigint }[]>`
      SELECT nextval('invoice_number_seq') AS seq
    `;
    const seq = Number(result[0].seq);
    return `INV-${String(seq).padStart(5, '0')}`;
  }

  /**
   * Validate and resolve line items authoritatively from database:
   * - service exists, is active, is NOT in RETAIL section
   * - authoritative price taken from service.price
   * - performer exists, is active, designation has canPerformServices: true (section assignment not required)
   */
  private async validateAndResolveLines(
    tx: Prisma.TransactionClient,
    rawLines: CreateInvoiceLineDto[],
  ): Promise<{
    linesToCreate: {
      serviceId: string;
      sectionId: string;
      performerId: string;
      serviceCode: string;
      serviceName: string;
      unitPrice: Prisma.Decimal;
      quantity: number;
      lineTotal: Prisma.Decimal;
      appointmentServiceId?: string | null;
      sequenceOrder: number;
      notes?: string | null;
    }[];
    subtotal: Prisma.Decimal;
  }> {
    if (!rawLines || rawLines.length === 0) {
      throw new BadRequestException('An invoice must contain at least one service line');
    }

    const linesToCreate: any[] = [];
    let subtotal = new Prisma.Decimal(0);

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (line.quantity < 1) {
        throw new BadRequestException(`Line ${i + 1}: Quantity must be at least 1`);
      }

      // 1. Fetch and validate Service
      const service = await tx.service.findUnique({
        where: { id: line.serviceId },
        include: { section: true },
      });
      if (!service) {
        throw new NotFoundException(`Line ${i + 1}: Service with ID ${line.serviceId} not found`);
      }
      if (!service.isActive) {
        throw new BadRequestException(`Line ${i + 1}: Service '${service.name}' is deactivated and cannot be billed`);
      }
      if (service.section.code === 'RETAIL') {
        throw new BadRequestException(
          `Line ${i + 1}: Retail products cannot be billed as salon services. Retail sales will be enabled in the Inventory module`,
        );
      }

      // 2. Fetch and validate Performer
      const performer = await tx.employee.findUnique({
        where: { id: line.performerId },
        include: {
          designation: true,
          sectionAssignments: true,
        },
      });
      if (!performer) {
        throw new NotFoundException(`Line ${i + 1}: Stylist with ID ${line.performerId} not found`);
      }
      if (!performer.isActive) {
        throw new BadRequestException(
          `Line ${i + 1}: Stylist '${performer.fullName}' is inactive and cannot be assigned to services`,
        );
      }
      if (!performer.designation || !performer.designation.canPerformServices) {
        throw new BadRequestException(
          `Line ${i + 1}: Stylist '${performer.fullName}' has designation '${performer.designation?.name || 'Unassigned'}' which is not authorized to perform salon services`,
        );
      }

      // 3. Compute authoritatively using Decimal (catalog price unless POS override supplied)
      const unitPrice =
        line.unitPrice !== undefined && line.unitPrice !== null
          ? new Prisma.Decimal(line.unitPrice)
          : new Prisma.Decimal(service.price);
      const lineTotal = unitPrice.mul(line.quantity);
      subtotal = subtotal.add(lineTotal);

      linesToCreate.push({
        serviceId: service.id,
        sectionId: service.sectionId,
        performerId: performer.id,
        serviceCode: service.serviceCode,
        serviceName: service.name,
        unitPrice,
        quantity: line.quantity,
        lineTotal,
        appointmentServiceId: line.appointmentServiceId || null,
        sequenceOrder: i + 1,
        notes: line.notes || null,
      });
    }

    return { linesToCreate, subtotal };
  }

  /**
   * One serialized unit may appear on only one invoice_product_line (unique FK).
   * Move units off abandoned draft / unpaid-issued invoices before attaching to a new checkout.
   */
  private async detachSerializedUnitsFromOtherInvoices(
    tx: Prisma.TransactionClient,
    unitIds: string[],
    targetInvoiceId: string | null,
    actorId: string,
  ): Promise<void> {
    const uniqueUnitIds = Array.from(new Set(unitIds.filter(Boolean)));
    if (uniqueUnitIds.length === 0) return;

    for (const unitId of uniqueUnitIds) {
      const existing = await tx.invoiceProductLine.findFirst({
        where: { retailInventoryUnitId: unitId },
        include: { invoice: true },
      });
      if (!existing) continue;
      if (targetInvoiceId && existing.invoiceId === targetInvoiceId) continue;

      const inv = existing.invoice;
      const reclaimable =
        inv.status === 'DRAFT' ||
        (inv.status === 'ISSUED' &&
          inv.paymentStatus !== 'PAID' &&
          inv.paidAmount.eq(0) &&
          inv.outstandingAmount.gt(0));

      if (!reclaimable) {
        throw new ConflictException(
          `Scanned unit is already on invoice ${inv.invoiceNumber} (${inv.status}, ${inv.paymentStatus}). Void that invoice or remove the unit there first.`,
        );
      }

      await tx.invoiceProductLine.delete({ where: { id: existing.id } });

      const remainingProducts = await tx.invoiceProductLine.findMany({
        where: { invoiceId: inv.id },
      });
      const serviceSubtotal = (
        await tx.invoiceLine.aggregate({
          where: { invoiceId: inv.id },
          _sum: { lineTotal: true },
        })
      )._sum.lineTotal ?? new Prisma.Decimal(0);
      const productSubtotal = remainingProducts.reduce(
        (sum, l) => sum.add(l.lineTotal),
        new Prisma.Decimal(0),
      );
      const subtotal = serviceSubtotal.add(productSubtotal);
      const totalAmount = subtotal.sub(inv.discountAmount).add(inv.taxAmount);
      const outstandingAmount = totalAmount.sub(inv.paidAmount);

      await tx.invoice.update({
        where: { id: inv.id },
        data: { subtotal, totalAmount, outstandingAmount },
      });

      const remainingUnitIds = remainingProducts
        .map((l) => l.retailInventoryUnitId)
        .filter((id): id is string => Boolean(id));
      await this.serializedRetailCheckout.syncUnitReservations(tx, inv.id, remainingUnitIds, actorId);
    }
  }

  private assertHasBillableLines(
    serviceLines: CreateInvoiceLineDto[] | undefined,
    productLines: CreateInvoiceProductLineDto[] | undefined,
  ): void {
    const serviceCount = serviceLines?.length ?? 0;
    const productCount = productLines?.length ?? 0;
    if (serviceCount + productCount < 1) {
      throw new BadRequestException('An invoice must contain at least one service or retail product line');
    }
  }

  private async syncDraftBillableContent(
    tx: Prisma.TransactionClient,
    id: string,
    dto: {
      lines?: CreateInvoiceLineDto[];
      productLines?: CreateInvoiceProductLineDto[];
      customerId?: string | null;
      discountAmount?: number;
      notes?: string;
      reserveRetailUnits?: boolean;
      billingSectionId?: string;
    },
    userId: string,
  ) {
    const existing = await tx.invoice.findUnique({
      where: { id },
      include: { lines: true, productLines: true },
    });
    if (!existing) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }
    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        `Cannot update invoice in '${existing.status}' status. Only DRAFT invoices may be modified`,
      );
    }

    let newBillingSectionId = existing.billingSectionId;
    if (dto.billingSectionId !== undefined) {
      newBillingSectionId = dto.billingSectionId || null;
    }

    let newCustomerId = existing.customerId;
    if (dto.customerId !== undefined) {
      if (dto.customerId) {
        const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
        if (!customer) {
          throw new NotFoundException(`Customer with ID ${dto.customerId} not found`);
        }
        if (!customer.isActive) {
          throw new BadRequestException(`Customer '${customer.fullName}' is inactive`);
        }
        newCustomerId = customer.id;
      } else {
        newCustomerId = null;
      }
    }

    let subtotal = existing.subtotal;
    let discountAmount = existing.discountAmount;
    if (dto.discountAmount !== undefined) {
      discountAmount = new Prisma.Decimal(Math.max(0, dto.discountAmount));
    }

    const nextServiceLines = dto.lines ?? [];
    const nextProductLines = dto.productLines ?? [];
    this.assertHasBillableLines(nextServiceLines, nextProductLines);

    const { linesToCreate, subtotal: serviceSubtotal } =
      nextServiceLines.length > 0
        ? await this.validateAndResolveLines(tx, nextServiceLines)
        : { linesToCreate: [], subtotal: new Prisma.Decimal(0) };
    const { linesToCreate: productsToCreate, subtotal: productSubtotal } =
      await this.serializedRetailCheckout.resolveProductLines(tx, nextProductLines, id);
    subtotal = serviceSubtotal.add(productSubtotal);

    await tx.invoiceLine.deleteMany({ where: { invoiceId: id } });
    if (linesToCreate.length > 0) {
      await tx.invoiceLine.createMany({
        data: linesToCreate.map((l) => ({ ...l, invoiceId: id })),
      });
    }

    const unitIds = productsToCreate
      .map((l) => l.retailInventoryUnitId)
      .filter((uid): uid is string => Boolean(uid));
    await this.detachSerializedUnitsFromOtherInvoices(tx, unitIds, id, userId);

    await tx.invoiceProductLine.deleteMany({ where: { invoiceId: id } });
    if (productsToCreate.length > 0) {
      await tx.invoiceProductLine.createMany({
        data: productsToCreate.map((l) => ({ ...l, invoiceId: id })),
      });
    }

    const holdUnits = dto.reserveRetailUnits !== false;
    if (holdUnits) {
      await this.serializedRetailCheckout.syncUnitReservations(tx, id, unitIds, userId);
    } else {
      await this.serializedRetailCheckout.syncUnitReservations(tx, id, [], userId);
    }

    if (discountAmount.gt(subtotal)) {
      throw new BadRequestException('Discount amount cannot exceed the subtotal');
    }

    const totalAmount = subtotal.sub(discountAmount).add(existing.taxAmount);
    const outstandingAmount = totalAmount.sub(existing.paidAmount);

    return tx.invoice.update({
      where: { id },
      data: {
        customerId: newCustomerId,
        billingSectionId: newBillingSectionId,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
        subtotal,
        discountAmount,
        totalAmount,
        outstandingAmount,
        history: {
          create: {
            action: 'UPDATED_DRAFT',
            changeSummary: `Updated draft invoice details and service lines. New total: LKR ${this.formatDecimal(totalAmount)}`,
            actorId: userId,
            diff: {
              totalAmount: totalAmount.toString(),
              newCustomerId,
              billingSectionId: newBillingSectionId,
            },
          },
        },
      },
    });
  }

  /**
   * Create a new draft invoice
   */
  async createDraft(dto: CreateInvoiceDraftDto, userId: string): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Customer validation if provided
      let customer = null;
      if (dto.customerId) {
        customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
        if (!customer) {
          throw new NotFoundException(`Customer with ID ${dto.customerId} not found`);
        }
        if (!customer.isActive) {
          throw new BadRequestException(`Customer '${customer.fullName}' is inactive`);
        }
      }

      // 2. Appointment validation if provided
      if (dto.appointmentId) {
        const appointment = await tx.appointment.findUnique({
          where: { id: dto.appointmentId },
        });
        if (!appointment) {
          throw new NotFoundException(`Appointment with ID ${dto.appointmentId} not found`);
        }
        // Check for existing invoice
        const existingInvoice = await tx.invoice.findFirst({
          where: {
            appointmentId: dto.appointmentId,
            status: { in: ['DRAFT', 'ISSUED'] },
          },
        });
        if (existingInvoice) {
          if (existingInvoice.status === 'ISSUED') {
            throw new ConflictException(
              `Appointment has already been invoiced under invoice ${existingInvoice.invoiceNumber}`,
            );
          }
          // Sync incoming cart lines onto the existing appointment draft (reservations, totals).
          const synced = await this.syncDraftBillableContent(
            tx,
            existingInvoice.id,
            dto,
            userId,
          );
          return synced;
        }
      }

      // 3. Validate lines and compute subtotal
      this.assertHasBillableLines(dto.lines, dto.productLines);
      const serviceLines = dto.lines ?? [];
      const { linesToCreate, subtotal: serviceSubtotal } =
        serviceLines.length > 0
          ? await this.validateAndResolveLines(tx, serviceLines)
          : { linesToCreate: [], subtotal: new Prisma.Decimal(0) };
      const { linesToCreate: productsToCreate, subtotal: productSubtotal } =
        await this.serializedRetailCheckout.resolveProductLines(tx, dto.productLines ?? [], null);
      const subtotal = serviceSubtotal.add(productSubtotal);
      const discountVal = dto.discountAmount !== undefined ? Math.max(0, dto.discountAmount) : 0;
      const discountAmount = new Prisma.Decimal(discountVal);
      if (discountAmount.gt(subtotal)) {
        throw new BadRequestException('Discount amount cannot exceed the subtotal');
      }
      const taxAmount = new Prisma.Decimal(0);
      const totalAmount = subtotal.sub(discountAmount).add(taxAmount);
      const paidAmount = new Prisma.Decimal(0);
      const outstandingAmount = totalAmount.sub(paidAmount);

      // 4. Generate invoice number
      const invoiceNumber = await this.getNextInvoiceNumber(tx);

      const unitIdsForDetach = productsToCreate
        .map((l) => l.retailInventoryUnitId)
        .filter((uid): uid is string => Boolean(uid));
      await this.detachSerializedUnitsFromOtherInvoices(tx, unitIdsForDetach, null, userId);

      // 5. Create invoice record
      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: dto.customerId || null,
          appointmentId: dto.appointmentId || null,
          status: 'DRAFT',
          paymentStatus: 'UNPAID',
          currency: 'LKR',
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          paidAmount,
          outstandingAmount,
          notes: dto.notes || null,
          billingSectionId: dto.billingSectionId || null,
          createdById: userId,
          lines: linesToCreate.length > 0 ? { create: linesToCreate } : undefined,
          productLines: productsToCreate.length > 0 ? { create: productsToCreate } : undefined,
          history: {
            create: {
              action: 'CREATED_DRAFT',
              changeSummary: `Created draft invoice with ${linesToCreate.length} service and ${productsToCreate.length} product line(s). Total: LKR ${this.formatDecimal(totalAmount)}`,
              actorId: userId,
              diff: {
                totalAmount: totalAmount.toString(),
                linesCount: linesToCreate.length,
                productLinesCount: productsToCreate.length,
                isWalkIn: !dto.customerId,
              },
            },
          },
        },
      });

      const unitIds = productsToCreate
        .map((l) => l.retailInventoryUnitId)
        .filter((id): id is string => Boolean(id));
      if (dto.reserveRetailUnits !== false && unitIds.length > 0) {
        await this.serializedRetailCheckout.syncUnitReservations(tx, created.id, unitIds, userId);
      }

      return created;
    });

    // 6. Audit logging
    await this.auditService.logEvent({
      action: 'INVOICE_DRAFT_CREATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: invoice.id,
      targetType: 'INVOICE',
      details: {
        invoiceNumber: invoice.invoiceNumber,
        status: invoice.status,
        totalAmount: this.formatDecimal(invoice.totalAmount),
        customerId: invoice.customerId,
      },
    });

    return this.findById(invoice.id);
  }

  /**
   * Update an existing draft invoice (lines, customer, notes)
   */
  async updateDraft(
    id: string,
    dto: UpdateInvoiceDraftDto,
    userId: string,
  ): Promise<InvoiceResponseDto> {
    const updated = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (dto.lines === undefined && dto.productLines === undefined) {
        const existing = await tx.invoice.findUnique({
          where: { id },
          include: { lines: true, productLines: true },
        });
        if (!existing) {
          throw new NotFoundException(`Invoice with ID ${id} not found`);
        }
        if (existing.status !== 'DRAFT') {
          throw new BadRequestException(
            `Cannot update invoice in '${existing.status}' status. Only DRAFT invoices may be modified`,
          );
        }

        let newCustomerId = existing.customerId;
        if (dto.customerId !== undefined) {
          if (dto.customerId) {
            const customer = await tx.customer.findUnique({ where: { id: dto.customerId } });
            if (!customer) {
              throw new NotFoundException(`Customer with ID ${dto.customerId} not found`);
            }
            if (!customer.isActive) {
              throw new BadRequestException(`Customer '${customer.fullName}' is inactive`);
            }
            newCustomerId = customer.id;
          } else {
            newCustomerId = null;
          }
        }

        let discountAmount = existing.discountAmount;
        if (dto.discountAmount !== undefined) {
          discountAmount = new Prisma.Decimal(Math.max(0, dto.discountAmount));
        }
        if (discountAmount.gt(existing.subtotal)) {
          throw new BadRequestException('Discount amount cannot exceed the subtotal');
        }

        const totalAmount = existing.subtotal.sub(discountAmount).add(existing.taxAmount);
        const outstandingAmount = totalAmount.sub(existing.paidAmount);

        return tx.invoice.update({
          where: { id },
          data: {
            customerId: newCustomerId,
            notes: dto.notes !== undefined ? dto.notes : existing.notes,
            discountAmount,
            totalAmount,
            outstandingAmount,
            history: {
              create: {
                action: 'UPDATED_DRAFT',
                changeSummary: `Updated draft invoice details. New total: LKR ${this.formatDecimal(totalAmount)}`,
                actorId: userId,
                diff: {
                  totalAmount: totalAmount.toString(),
                  newCustomerId,
                },
              },
            },
          },
        });
      }

      return this.syncDraftBillableContent(tx, id, dto, userId);
    });

    await this.auditService.logEvent({
      action: 'INVOICE_DRAFT_UPDATED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: updated.id,
      targetType: 'INVOICE',
      details: {
        invoiceNumber: updated.invoiceNumber,
        newTotal: this.formatDecimal(updated.totalAmount),
      },
    });

    return this.findById(updated.id);
  }

  /**
   * Finalize and issue an invoice
   * Serialized with transactional advisory lock
   * Leaves paymentStatus as UNPAID (does NOT post cash drawer movements)
   */
  async issueInvoice(id: string, dto: IssueInvoiceDto, userId: string): Promise<InvoiceResponseDto> {
    const issueResult = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      // 1. Transactional advisory lock
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_issue_' || ${id}))
      `;

      // 2. Fetch invoice with lines
      const existing = await tx.invoice.findUnique({
        where: { id },
        include: { lines: true, productLines: true },
      });
      if (!existing) {
        throw new NotFoundException(`Invoice with ID ${id} not found`);
      }
      if (existing.status === 'ISSUED') {
        // Idempotent retry: return already issued invoice
        return { invoice: existing, notifyCustomerSms: false };
      }
      if (existing.status === 'VOID') {
        throw new BadRequestException('Cannot issue a voided invoice');
      }
      if (existing.lines.length === 0 && existing.productLines.length === 0) {
        throw new BadRequestException('Cannot issue an invoice with no billable lines');
      }
      if (!existing.customerId) {
        throw new BadRequestException(
          'A registered customer is required before issuing this invoice. Update the draft with a valid customer and try again.',
        );
      }

      const customer = await tx.customer.findUnique({ where: { id: existing.customerId } });
      if (!customer) {
        throw new NotFoundException(`Customer with ID ${existing.customerId} not found`);
      }
      if (!customer.isActive) {
        throw new BadRequestException(`Customer '${customer.fullName}' is inactive and cannot be billed`);
      }

      const serializedUnitIds = existing.productLines
        .map((l) => l.retailInventoryUnitId)
        .filter((uid): uid is string => Boolean(uid));
      if (serializedUnitIds.length > 0) {
        await this.serializedRetailCheckout.syncUnitReservations(tx, id, serializedUnitIds, userId);
        await this.serializedRetailCheckout.assertSerializedUnitsReservedForInvoice(tx, id);
      }

      // 3. Update status to ISSUED (retail stock finalized on PAID — see SerializedRetailCheckoutService)
      const now = new Date();
      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: 'ISSUED',
          issuedById: userId,
          issuedAt: now,
          notes: dto.notes ? (existing.notes ? `${existing.notes}\n${dto.notes}` : dto.notes) : existing.notes,
          history: {
            create: {
              action: 'ISSUED',
              changeSummary: `Invoice ${existing.invoiceNumber} formally issued. Status: ISSUED, Payment Status: UNPAID`,
              actorId: userId,
              diff: {
                issuedAt: now.toISOString(),
                totalAmount: existing.totalAmount.toString(),
                idempotencyKey: dto.idempotencyKey || null,
              },
            },
          },
        },
      });

      return { invoice: updated, notifyCustomerSms: true };
    });

    const { invoice: issued, notifyCustomerSms } = issueResult;

    await this.auditService.logEvent({
      action: 'INVOICE_ISSUED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: issued.id,
      targetType: 'INVOICE',
      details: {
        invoiceNumber: issued.invoiceNumber,
        totalAmount: this.formatDecimal(issued.totalAmount),
        paymentStatus: issued.paymentStatus,
      },
    });

    const response = await this.findById(issued.id);

    if (notifyCustomerSms) {
      this.smsService.notifyInvoiceIssuedAsync(response, (smsResult) => {
        if (smsResult.skipped) return;
        void this.auditService.logEvent({
          action: smsResult.ok ? 'INVOICE_SMS_SENT' : 'INVOICE_SMS_FAILED',
          status: smsResult.ok ? 'SUCCESS' : 'FAILURE',
          actorId: userId,
          targetId: issued.id,
          targetType: 'INVOICE',
          details: {
            invoiceNumber: issued.invoiceNumber,
            provider: smsResult.provider,
            providerMessage: smsResult.providerMessage,
            skipReason: smsResult.skipReason,
          },
        });
      });
    }

    return response;
  }

  /**
   * Resend customer invoice SMS (e-bill link) for an already ISSUED invoice.
   */
  async resendCustomerInvoiceSms(
    id: string,
    userId: string,
  ): Promise<{ sent: boolean; message: string }> {
    const invoice = await this.findById(id);
    if (invoice.status !== 'ISSUED') {
      throw new BadRequestException('Customer SMS can only be resent for ISSUED invoices');
    }

    const result = await this.smsService.sendInvoiceIssuedNotification(invoice);

    if (!result.skipped) {
      await this.auditService.logEvent({
        action: result.ok ? 'INVOICE_SMS_SENT' : 'INVOICE_SMS_FAILED',
        status: result.ok ? 'SUCCESS' : 'FAILURE',
        actorId: userId,
        targetId: id,
        targetType: 'INVOICE',
        details: {
          invoiceNumber: invoice.invoiceNumber,
          provider: result.provider,
          providerMessage: result.providerMessage,
          manualResend: true,
        },
      });
    }

    if (result.ok) {
      return { sent: true, message: 'Invoice SMS sent successfully' };
    }
    return {
      sent: false,
      message: result.skipReason || result.providerMessage || 'SMS send failed',
    };
  }

  /**
   * Release serialized unit reservations when checkout did not complete (UNPAID draft or issued).
   */
  /**
   * Idempotent repair: mark serialized units SOLD for a fully paid issued invoice (fixes missed finalize).
   */
  async finalizeSerializedRetailIfPaid(id: string, userId: string): Promise<{ finalized: boolean }> {
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice) {
        throw new NotFoundException(`Invoice with ID ${id} not found`);
      }
      if (invoice.status !== 'ISSUED') {
        throw new BadRequestException('Only issued invoices can finalize retail unit sales.');
      }
      if (invoice.paymentStatus !== 'PAID' || invoice.outstandingAmount.gt(0)) {
        throw new BadRequestException(
          `Invoice ${invoice.invoiceNumber} must be fully paid before finalizing retail unit sales.`,
        );
      }
      await this.serializedRetailCheckout.finalizeRetailOnInvoicePaid(tx, id, userId);
      await tx.invoiceHistory.create({
        data: {
          invoiceId: id,
          action: 'RETAIL_SALE_FINALIZED',
          changeSummary: `Serialized retail units finalized (SOLD) for paid invoice ${invoice.invoiceNumber}`,
          actorId: userId,
        },
      });
    });
    return { finalized: true };
  }

  async releaseRetailHoldsIfUnpaid(
    id: string,
    userId: string,
    reason?: string,
  ): Promise<{ released: boolean }> {
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice) {
        throw new NotFoundException(`Invoice with ID ${id} not found`);
      }
      if (invoice.status === 'VOID') {
        return;
      }
      if (invoice.paymentStatus === 'PAID') {
        throw new BadRequestException(
          `Cannot release retail holds on paid invoice ${invoice.invoiceNumber}`,
        );
      }
      if (invoice.paidAmount.gt(0)) {
        throw new BadRequestException(
          `Cannot release retail holds while invoice ${invoice.invoiceNumber} has confirmed payments`,
        );
      }

      await this.serializedRetailCheckout.releaseAllReservationsForInvoice(
        tx,
        id,
        userId,
        reason?.trim() || 'Retail hold released — checkout not completed',
      );

      await tx.invoiceHistory.create({
        data: {
          invoiceId: id,
          action: 'RETAIL_HOLDS_RELEASED',
          changeSummary: reason?.trim() || 'Serialized unit reservations released',
          actorId: userId,
          diff: { reason: reason?.trim() || null },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'INVOICE_RETAIL_HOLDS_RELEASED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: id,
      targetType: 'INVOICE',
      details: { reason: reason?.trim() || null },
    });

    return { released: true };
  }

  /**
   * Void an issued (or draft) invoice with mandatory justification
   */
  async voidInvoice(id: string, dto: VoidInvoiceDto, userId: string): Promise<InvoiceResponseDto> {
    const voided = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_void_' || ${id}))
      `;

      const existing = await tx.invoice.findUnique({ where: { id } });
      if (!existing) {
        throw new NotFoundException(`Invoice with ID ${id} not found`);
      }
      if (existing.status === 'VOID') {
        throw new BadRequestException(`Invoice ${existing.invoiceNumber} has already been voided`);
      }
      if (existing.paidAmount && Number(existing.paidAmount) > 0) {
        throw new BadRequestException(
          `Cannot void invoice ${existing.invoiceNumber} with confirmed payments (paid: LKR ${Number(existing.paidAmount).toFixed(2)}). Payment reversal/refund workflow is required.`,
        );
      }

      // Invariant: Cannot void invoice with unresolved pending payments (e.g. pending bank transfers)
      const pendingPayment = await tx.payment.findFirst({
        where: { invoiceId: id, status: 'PENDING' },
      });
      if (pendingPayment) {
        throw new BadRequestException(
          `Cannot void invoice ${existing.invoiceNumber} with pending bank transfer payments (${pendingPayment.paymentNumber}). Please resolve (approve or reject) all pending payments before voiding.`,
        );
      }

      await this.serializedRetailCheckout.releaseAllReservationsForInvoice(
        tx,
        id,
        userId,
        `Invoice ${existing.invoiceNumber} voided`,
      );

      const now = new Date();
      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: 'VOID',
          voidReason: dto.reason,
          voidedById: userId,
          voidedAt: now,
          history: {
            create: {
              action: 'VOIDED',
              changeSummary: `Invoice ${existing.invoiceNumber} voided. Reason: ${dto.reason}`,
              actorId: userId,
              diff: {
                previousStatus: existing.status,
                voidReason: dto.reason,
                voidedAt: now.toISOString(),
              },
            },
          },
        },
      });

      return updated;
    });

    await this.auditService.logEvent({
      action: 'INVOICE_VOIDED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: voided.id,
      targetType: 'INVOICE',
      details: {
        invoiceNumber: voided.invoiceNumber,
        voidReason: dto.reason,
      },
    });

    return this.findById(voided.id);
  }

  /**
   * Correct performer attribution on a single issued invoice service line.
   * Financial fields, payments, and stock movements are intentionally untouched.
   */
  async correctCompletedLineEmployee(
    invoiceId: string,
    lineId: string,
    dto: CorrectCompletedLineEmployeeDto,
    userId: string,
  ): Promise<InvoiceResponseDto> {
    await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('invoice_line_employee_' || ${lineId}))
      `;

      const line = await tx.invoiceLine.findUnique({
        where: { id: lineId },
        include: {
          performer: true,
          invoice: { select: { id: true, invoiceNumber: true, status: true } },
        },
      });

      if (!line) {
        throw new NotFoundException(`Invoice line with ID ${lineId} not found`);
      }
      if (line.invoiceId !== invoiceId) {
        throw new BadRequestException(`Line ${lineId} does not belong to invoice ${invoiceId}`);
      }

      const invoice = line.invoice;
      if (invoice.status === 'VOID') {
        throw new BadRequestException(
          `Cannot correct employee attribution on voided invoice ${invoice.invoiceNumber}`,
        );
      }
      if (invoice.status !== 'ISSUED') {
        throw new BadRequestException(
          `Employee correction is only allowed on issued (completed) invoices. Current status: ${invoice.status}`,
        );
      }

      if (line.performerId !== dto.expectedPerformerId) {
        throw new ConflictException(
          'This service line was updated by another correction. Reload the invoice and try again.',
        );
      }

      if (line.performerId === dto.employeeId) {
        throw new BadRequestException('The selected employee is already assigned to this service line');
      }

      const newPerformer = await tx.employee.findUnique({
        where: { id: dto.employeeId },
        include: { designation: true },
      });
      if (!newPerformer) {
        throw new NotFoundException(`Employee with ID ${dto.employeeId} not found`);
      }
      if (!newPerformer.designation?.canPerformServices) {
        throw new BadRequestException(
          `Employee '${newPerformer.fullName}' is not authorized to perform salon services`,
        );
      }

      const previousPerformerName = this.employeeDisplayName(line.performer);
      const newPerformerName = this.employeeDisplayName(newPerformer);

      await tx.invoiceLine.update({
        where: { id: lineId },
        data: { performerId: newPerformer.id },
      });

      const summary = `Service "${line.serviceName}": ${previousPerformerName || 'Unassigned'} → ${newPerformerName}. Reason: ${dto.reason.trim()}`;

      await tx.invoiceHistory.create({
        data: {
          invoiceId: invoice.id,
          action: 'LINE_EMPLOYEE_CORRECTED',
          changeSummary: summary,
          actorId: userId,
          diff: {
            lineId,
            serviceId: line.serviceId,
            serviceName: line.serviceName,
            previousPerformerId: line.performerId,
            previousPerformerName,
            previousPerformerCode: line.performer.employeeCode ?? null,
            newPerformerId: newPerformer.id,
            newPerformerName,
            newPerformerCode: newPerformer.employeeCode ?? null,
            reason: dto.reason.trim(),
            commissionAdjustmentNote:
              'No stored commission ledger; performer attribution updated for performance reporting.',
          },
        },
      });
    });

    await this.auditService.logEvent({
      action: 'INVOICE_LINE_EMPLOYEE_CORRECTED',
      status: 'SUCCESS',
      actorId: userId,
      targetId: invoiceId,
      targetType: 'INVOICE',
      details: {
        lineId,
        newEmployeeId: dto.employeeId,
        expectedPerformerId: dto.expectedPerformerId,
        reason: dto.reason.trim(),
      },
    });

    return this.findById(invoiceId);
  }

  /**
   * Convert an existing booked/confirmed/completed appointment into a POS draft invoice
   * Concurrency-safe & idempotent
   */
  async convertAppointment(
    appointmentId: string,
    dto: ConvertAppointmentToInvoiceDto,
    userId: string,
  ): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext('appointment_invoice_' || ${appointmentId}))
      `;

      // 1. Fetch appointment
      const appointment = await tx.appointment.findUnique({
        where: { id: appointmentId },
        include: {
          customer: true,
          section: true,
          services: {
            include: {
              service: { include: { section: true } },
              performer: {
                include: {
                  designation: true,
                  sectionAssignments: true,
                },
              },
            },
            orderBy: { sequenceOrder: 'asc' },
          },
        },
      });

      if (!appointment) {
        throw new NotFoundException(`Appointment with ID ${appointmentId} not found`);
      }
      if (appointment.status === 'CANCELLED' || appointment.status === 'NO_SHOW') {
        throw new BadRequestException(
          `Cannot create invoice from appointment in '${appointment.status}' status`,
        );
      }

      // 2. Check for existing invoice
      const existingInvoice = await tx.invoice.findFirst({
        where: {
          appointmentId,
          status: { in: ['DRAFT', 'ISSUED'] },
        },
      });
      if (existingInvoice) {
        if (existingInvoice.status === 'ISSUED') {
          throw new ConflictException(
            `Appointment ${appointment.appointmentNumber} has already been invoiced under invoice ${existingInvoice.invoiceNumber}`,
          );
        }
        // If draft already exists, return it (idempotency)
        return existingInvoice;
      }

      if (appointment.services.length === 0) {
        throw new BadRequestException('Appointment does not contain any booked services to bill');
      }

      // 3. Build lines from appointment services using current active service prices
      const linesToCreate: any[] = [];
      let subtotal = new Prisma.Decimal(0);

      for (let i = 0; i < appointment.services.length; i++) {
        const aptSvc = appointment.services[i];
        const currentService = await tx.service.findUnique({
          where: { id: aptSvc.serviceId },
          include: { section: true },
        });

        if (!currentService || !currentService.isActive) {
          throw new BadRequestException(
            `Booked service '${aptSvc.service.name}' is deactivated or no longer available`,
          );
        }

        // Validate performer
        const performer = aptSvc.performer;
        if (!performer || !performer.isActive || !performer.designation || !performer.designation.canPerformServices) {
          throw new BadRequestException(
            `Stylist '${performer?.fullName || 'Unknown'}' is not eligible to perform services`,
          );
        }

        const unitPrice = new Prisma.Decimal(currentService.price);
        const quantity = 1;
        const lineTotal = unitPrice.mul(quantity);
        subtotal = subtotal.add(lineTotal);

        linesToCreate.push({
          serviceId: currentService.id,
          sectionId: currentService.sectionId,
          performerId: performer.id,
          serviceCode: currentService.serviceCode,
          serviceName: currentService.name,
          unitPrice,
          quantity,
          lineTotal,
          appointmentServiceId: aptSvc.id,
          sequenceOrder: i + 1,
          notes: aptSvc.notes || null,
        });
      }

      const invoiceNumber = await this.getNextInvoiceNumber(tx);
      const discountAmount = new Prisma.Decimal(0);
      const taxAmount = new Prisma.Decimal(0);
      const totalAmount = subtotal.sub(discountAmount).add(taxAmount);
      const paidAmount = new Prisma.Decimal(0);
      const outstandingAmount = totalAmount.sub(paidAmount);

      const created = await tx.invoice.create({
        data: {
          invoiceNumber,
          customerId: appointment.customerId,
          appointmentId: appointment.id,
          status: 'DRAFT',
          paymentStatus: 'UNPAID',
          currency: 'LKR',
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          paidAmount,
          outstandingAmount,
          notes: dto.notes || `Generated from appointment ${appointment.appointmentNumber}`,
          createdById: userId,
          lines: {
            create: linesToCreate,
          },
          history: {
            create: {
              action: 'APPOINTMENT_CONVERTED',
              changeSummary: `Converted from appointment ${appointment.appointmentNumber} with ${linesToCreate.length} service line(s). Total: LKR ${this.formatDecimal(totalAmount)}`,
              actorId: userId,
              diff: {
                appointmentNumber: appointment.appointmentNumber,
                totalAmount: totalAmount.toString(),
                linesCount: linesToCreate.length,
              },
            },
          },
        },
      });

      return created;
    });

    await this.auditService.logEvent({
      action: 'APPOINTMENT_CONVERTED_TO_INVOICE',
      status: 'SUCCESS',
      actorId: userId,
      targetId: invoice.id,
      targetType: 'INVOICE',
      details: {
        invoiceNumber: invoice.invoiceNumber,
        appointmentId,
        totalAmount: this.formatDecimal(invoice.totalAmount),
      },
    });

    return this.findById(invoice.id);
  }

  /**
   * Find single invoice by ID with full details, lines, and history
   */
  async findById(id: string): Promise<InvoiceResponseDto> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        appointment: true,
        billingSection: true,
        createdBy: true,
        issuedBy: true,
        voidedBy: true,
        lines: {
          include: {
            section: true,
            performer: true,
          },
          orderBy: { sequenceOrder: 'asc' },
        },
        productLines: {
          orderBy: { sequenceOrder: 'asc' },
        },
        history: {
          orderBy: { createdAt: 'desc' },
        },
        voucherRedemptions: {
          where: { reversedAt: null },
          include: {
            voucher: { select: { voucherCode: true, type: true } },
          },
          orderBy: { redeemedAt: 'asc' },
        },
        payments: {
          where: { status: PaymentStatus.CONFIRMED },
          select: { method: true, amount: true, status: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${id} not found`);
    }

    return this.mapToResponse(invoice);
  }

  private appendInvoiceWhereAnd(
    where: Prisma.InvoiceWhereInput,
    clause: Prisma.InvoiceWhereInput,
  ): void {
    const prev = where.AND;
    where.AND = [...(Array.isArray(prev) ? prev : prev ? [prev] : []), clause];
  }

  private applySettlementTenderFilter(
    where: Prisma.InvoiceWhereInput,
    tender: InvoiceSettlementTenderFilter,
  ): void {
    const confirmed = PaymentStatus.CONFIRMED;
    const nonCash = [PaymentMethod.CARD, PaymentMethod.BANK_TRANSFER];
    const nonCard = [PaymentMethod.CASH, PaymentMethod.BANK_TRANSFER];
    const nonBank = [PaymentMethod.CASH, PaymentMethod.CARD];
    const noVoucher = { voucherRedemptions: { none: { reversedAt: null } } };

    switch (tender) {
      case InvoiceSettlementTenderFilter.CASH:
        this.appendInvoiceWhereAnd(where, {
          AND: [
            { payments: { some: { status: confirmed, method: PaymentMethod.CASH } } },
            { payments: { none: { status: confirmed, method: { in: nonCash } } } },
            noVoucher,
          ],
        });
        break;
      case InvoiceSettlementTenderFilter.CARD:
        this.appendInvoiceWhereAnd(where, {
          AND: [
            { payments: { some: { status: confirmed, method: PaymentMethod.CARD } } },
            { payments: { none: { status: confirmed, method: { in: nonCard } } } },
            noVoucher,
          ],
        });
        break;
      case InvoiceSettlementTenderFilter.BANK_TRANSFER:
        this.appendInvoiceWhereAnd(where, {
          AND: [
            { payments: { some: { status: confirmed, method: PaymentMethod.BANK_TRANSFER } } },
            { payments: { none: { status: confirmed, method: { in: nonBank } } } },
            noVoucher,
          ],
        });
        break;
      case InvoiceSettlementTenderFilter.VOUCHER:
        this.appendInvoiceWhereAnd(where, {
          voucherRedemptions: { some: { reversedAt: null } },
          payments: { none: { status: confirmed } },
        });
        break;
      case InvoiceSettlementTenderFilter.MIX:
        this.appendInvoiceWhereAnd(where, {
          OR: [
            {
              AND: [
                { payments: { some: { status: confirmed, method: PaymentMethod.CASH } } },
                { payments: { some: { status: confirmed, method: PaymentMethod.CARD } } },
              ],
            },
            {
              AND: [
                { payments: { some: { status: confirmed, method: PaymentMethod.CASH } } },
                { payments: { some: { status: confirmed, method: PaymentMethod.BANK_TRANSFER } } },
              ],
            },
            {
              AND: [
                { payments: { some: { status: confirmed, method: PaymentMethod.CARD } } },
                { payments: { some: { status: confirmed, method: PaymentMethod.BANK_TRANSFER } } },
              ],
            },
            {
              AND: [
                { voucherRedemptions: { some: { reversedAt: null } } },
                { payments: { some: { status: confirmed } } },
              ],
            },
          ],
        });
        break;
      default:
        break;
    }
  }

  /**
   * List invoices with filtering and pagination
   */
  async findAll(filter: InvoiceFilterDto): Promise<InvoiceListResponseDto> {
    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(100, Math.max(1, filter.limit || 20));
    const skip = (page - 1) * limit;

    const where: Prisma.InvoiceWhereInput = {};

    if (filter.status) {
      where.status = filter.status;
    }
    if (filter.paymentStatus) {
      where.paymentStatus = filter.paymentStatus;
    }
    if (filter.customerId) {
      where.customerId = filter.customerId;
    }
    if (filter.sectionId || filter.performerId) {
      where.lines = {
        some: {
          ...(filter.sectionId ? { sectionId: filter.sectionId } : {}),
          ...(filter.performerId ? { performerId: filter.performerId } : {}),
        },
      };
    }
    if (filter.startDate || filter.endDate) {
      where.createdAt = {};
      if (filter.startDate) {
        where.createdAt.gte = new Date(filter.startDate);
      }
      if (filter.endDate) {
        // Include full day
        const end = new Date(filter.endDate);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }
    if (filter.search && filter.search.trim()) {
      const q = filter.search.trim();
      where.OR = [
        { invoiceNumber: { contains: q, mode: 'insensitive' } },
        {
          customer: {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { mobileNumber: { contains: q } },
              { customerCode: { contains: q, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    if (filter.settlementTender) {
      this.applySettlementTenderFilter(where, filter.settlementTender);
    }

    const [items, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: true,
          appointment: true,
          billingSection: true,
          createdBy: true,
          issuedBy: true,
          voidedBy: true,
          lines: {
            include: {
              section: true,
              performer: true,
            },
            orderBy: { sequenceOrder: 'asc' },
          },
          history: {
            take: 5,
            orderBy: { createdAt: 'desc' },
          },
          voucherRedemptions: {
            where: { reversedAt: null },
            include: {
              voucher: { select: { voucherCode: true, type: true } },
            },
          },
          payments: {
            where: { status: PaymentStatus.CONFIRMED },
            select: { method: true, amount: true, status: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      items: items.map((inv: any) => this.mapToResponse(inv)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Get printable invoice data
   */
  async getPrintableInvoice(id: string): Promise<PrintableInvoiceResponseDto> {
    const raw = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        appointment: true,
        createdBy: { select: { fullName: true, username: true } },
        issuedBy: { select: { fullName: true, username: true } },
        lines: {
          include: {
            service: true,
            performer: true,
            section: true,
          },
          orderBy: { sequenceOrder: 'asc' },
        },
        productLines: {
          orderBy: { sequenceOrder: 'asc' },
        },
        payments: {
          orderBy: { createdAt: 'asc' },
          include: {
            bankVerifiedBy: { select: { fullName: true } },
          },
        },
        voucherRedemptions: {
          where: { reversedAt: null },
          include: {
            voucher: { select: { voucherCode: true, type: true } },
          },
          orderBy: { redeemedAt: 'asc' },
        },
      },
    });
    if (!raw) {
      throw new NotFoundException(`Invoice with ID '${id}' was not found.`);
    }

    const snapshot = calculateInvoicePaymentBalances(raw.totalAmount, raw.payments);
    const pendingBankTotal = this.decimalToNumber(
      snapshot.pendingByMethod.BANK_TRANSFER || new Prisma.Decimal(0),
    );

    if (
      !raw.paidAmount.eq(snapshot.paidAmount) ||
      !raw.outstandingAmount.eq(snapshot.outstandingAmount) ||
      raw.paymentStatus !== snapshot.paymentStatus
    ) {
      await this.prisma.invoice.update({
        where: { id: raw.id },
        data: {
          paidAmount: snapshot.paidAmount,
          outstandingAmount: snapshot.outstandingAmount,
          paymentStatus: snapshot.paymentStatus,
        },
      });
    }

    const invoice = this.mapToResponse({ ...raw, paidAmount: snapshot.paidAmount, outstandingAmount: snapshot.outstandingAmount, paymentStatus: snapshot.paymentStatus });

    const methodLabels: Record<string, string> = {
      CASH: 'Cash',
      CARD: 'Card',
      BANK_TRANSFER: 'Bank Transfer',
    };

    const paymentBreakdown = raw.payments
      .filter((p) => p.status === PaymentStatus.CONFIRMED || p.status === PaymentStatus.PENDING)
      .map((p) => {
        const isBankPending =
          p.method === PaymentMethod.BANK_TRANSFER && p.status === PaymentStatus.PENDING;
        const statusLabel = isBankPending
          ? 'Pending Manager Approval'
          : p.status === PaymentStatus.CONFIRMED
            ? 'Confirmed'
            : p.status;
        return {
          method: p.method,
          amount: this.formatDecimal(p.amount),
          status: p.status,
          label: `${methodLabels[p.method] || p.method} — ${statusLabel}`,
          approvalStatus: isBankPending
            ? 'PENDING_APPROVAL'
            : p.method === PaymentMethod.BANK_TRANSFER && p.status === PaymentStatus.CONFIRMED
              ? 'APPROVED'
              : null,
          approvedAt: p.bankVerifiedAt?.toISOString() ?? null,
          approvedByName: p.bankVerifiedBy?.fullName ?? null,
        };
      });

    const hasPendingBank = raw.payments.some(
      (p) => p.method === PaymentMethod.BANK_TRANSFER && p.status === PaymentStatus.PENDING,
    );
    const hasConfirmedBank = raw.payments.some(
      (p) => p.method === PaymentMethod.BANK_TRANSFER && p.status === PaymentStatus.CONFIRMED,
    );
    const bankApprovalStatus = hasPendingBank
      ? 'PENDING_APPROVAL'
      : hasConfirmedBank
        ? 'APPROVED'
        : 'NONE';

    return {
      salon: { ...PRINTABLE_SALON_HEADER },
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      paymentStatus: invoice.paymentStatus,
      invoiceDate: invoice.issuedAt || invoice.createdAt,
      cashierName: invoice.issuedByName || invoice.createdByName || 'Cashier',
      customerName: invoice.customerName || 'Walk-in Client',
      customerCode: invoice.customerCode || null,
      customerMobile: invoice.customerMobile || null,
      lines: invoice.lines,
      productLines: invoice.productLines ?? [],
      currency: invoice.currency,
      subtotal: invoice.subtotal,
      discountAmount: invoice.discountAmount,
      taxAmount: invoice.taxAmount,
      totalAmount: invoice.totalAmount,
      paidAmount: invoice.paidAmount,
      outstandingAmount: invoice.outstandingAmount,
      notes: invoice.notes || null,
      sourceAppointmentNumber: invoice.appointmentNumber || null,
      paymentNotice: buildPrintablePaymentNotice(snapshot.paymentStatus, pendingBankTotal),
      paymentBreakdown,
      pendingApprovalAmount:
        pendingBankTotal > 0 ? pendingBankTotal.toFixed(2) : null,
      bankApprovalStatus,
      voucherBreakdown: this.mapVoucherRedemptions(raw),
    };
  }

  private decimalToNumber(d: Prisma.Decimal): number {
    return Number(d.toFixed(2));
  }

  private paymentMethodTenderLabel(method: PaymentMethod): string {
    switch (method) {
      case PaymentMethod.CASH:
        return 'Cash';
      case PaymentMethod.CARD:
        return 'Card';
      case PaymentMethod.BANK_TRANSFER:
        return 'Bank Transfer';
      default:
        return String(method);
    }
  }

  private buildInvoiceTenderSummary(invoice: {
    payments?: Array<{ method: PaymentMethod; amount: Prisma.Decimal }>;
    voucherRedemptions?: Array<{
      appliedValue: Prisma.Decimal;
      voucher: { voucherCode: string; type: string };
    }>;
  }): {
    settlementTenderLabel: string | null;
    paymentTenderLines: Array<{ method: string; amount: string }>;
  } {
    const totalsByLabel = new Map<string, Prisma.Decimal>();

    for (const payment of invoice.payments ?? []) {
      const label = this.paymentMethodTenderLabel(payment.method);
      const prev = totalsByLabel.get(label) ?? new Prisma.Decimal(0);
      totalsByLabel.set(label, prev.add(payment.amount));
    }

    const voucherRedemptions = invoice.voucherRedemptions ?? [];
    if (voucherRedemptions.length > 0) {
      let voucherTotal = new Prisma.Decimal(0);
      for (const r of voucherRedemptions) {
        voucherTotal = voucherTotal.add(r.appliedValue);
      }
      if (voucherTotal.gt(0)) {
        totalsByLabel.set('Voucher', voucherTotal);
      }
    }

    const paymentTenderLines = [...totalsByLabel.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([method, amount]) => ({
        method,
        amount: this.formatDecimal(amount),
      }));

    let settlementTenderLabel: string | null = null;
    if (paymentTenderLines.length === 0) {
      settlementTenderLabel = null;
    } else if (paymentTenderLines.length > 1) {
      settlementTenderLabel = 'Mix';
    } else {
      settlementTenderLabel = paymentTenderLines[0].method;
    }

    return { settlementTenderLabel, paymentTenderLines };
  }

  private mapVoucherRedemptions(invoice: {
    voucherRedemptions?: Array<{
      appliedValue: Prisma.Decimal;
      complimentaryValue: Prisma.Decimal | null;
      redeemedAt: Date;
      voucher: { voucherCode: string; type: string };
    }>;
  }): InvoiceVoucherRedemptionDto[] {
    return (invoice.voucherRedemptions ?? []).map((r) => {
      const type = r.voucher.type as 'PAID' | 'FREE';
      const label =
        type === 'FREE'
          ? `Complimentary voucher #${r.voucher.voucherCode}`
          : `Paid gift voucher #${r.voucher.voucherCode}`;
      return {
        voucherCode: r.voucher.voucherCode,
        voucherType: type,
        appliedValue: this.formatDecimal(r.appliedValue),
        complimentaryValue:
          r.complimentaryValue != null ? this.formatDecimal(r.complimentaryValue) : null,
        label,
        redeemedAt: r.redeemedAt.toISOString(),
      };
    });
  }

  /**
   * Helper to map Prisma invoice entity to InvoiceResponseDto
   */
  private mapToResponse(invoice: any): InvoiceResponseDto {
    const tenderSummary = this.buildInvoiceTenderSummary(invoice);
    return {
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId || null,
      customerName: invoice.customer?.fullName || null,
      customerMobile:
        invoice.customer?.mobileNumber || invoice.customer?.normalizedMobileNumber || null,
      customerCode: invoice.customer?.customerCode || null,
      status: invoice.status,
      paymentStatus: invoice.paymentStatus,
      currency: invoice.currency,
      subtotal: this.formatDecimal(invoice.subtotal),
      discountAmount: this.formatDecimal(invoice.discountAmount),
      taxAmount: this.formatDecimal(invoice.taxAmount),
      totalAmount: this.formatDecimal(invoice.totalAmount),
      paidAmount: this.formatDecimal(invoice.paidAmount),
      outstandingAmount: this.formatDecimal(invoice.outstandingAmount),
      notes: invoice.notes || null,
      voidReason: invoice.voidReason || null,
      appointmentId: invoice.appointmentId || null,
      appointmentNumber: invoice.appointment?.appointmentNumber || null,
      billingSectionId: invoice.billingSectionId || null,
      billingSectionCode: invoice.billingSection?.code || null,
      billingSectionName: invoice.billingSection?.name || null,
      createdById: invoice.createdById,
      createdByName: invoice.createdBy?.fullName || invoice.createdBy?.username || null,
      issuedById: invoice.issuedById || null,
      issuedByName: invoice.issuedBy?.fullName || invoice.issuedBy?.username || null,
      voidedById: invoice.voidedById || null,
      voidedByName: invoice.voidedBy?.fullName || invoice.voidedBy?.username || null,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
      issuedAt: invoice.issuedAt ? invoice.issuedAt.toISOString() : null,
      voidedAt: invoice.voidedAt ? invoice.voidedAt.toISOString() : null,
      lines: (invoice.lines || []).map((l: any): InvoiceLineResponseDto => ({
        id: l.id,
        invoiceId: l.invoiceId,
        serviceId: l.serviceId,
        serviceCode: l.serviceCode,
        serviceName: l.serviceName,
        sectionId: l.sectionId,
        sectionCode: l.section?.code || '',
        sectionName: l.section?.name || '',
        performerId: l.performerId,
        performerName: l.performer?.displayName || l.performer?.nameWithInitials || l.performer?.fullName || '',
        performerCode: l.performer?.employeeCode || '',
        unitPrice: this.formatDecimal(l.unitPrice),
        quantity: l.quantity,
        lineTotal: this.formatDecimal(l.lineTotal),
        appointmentServiceId: l.appointmentServiceId || null,
        sequenceOrder: l.sequenceOrder,
        notes: l.notes || null,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      })),
      productLines: (invoice.productLines || []).map((l: any): InvoiceProductLineResponseDto => ({
        id: l.id,
        invoiceId: l.invoiceId,
        productId: l.productId,
        retailInventoryUnitId: l.retailInventoryUnitId || null,
        unitBarcode: l.unitBarcode || null,
        productSku: l.productSku,
        productName: l.productName,
        unitPrice: this.formatDecimal(l.unitPrice),
        quantity: l.quantity,
        lineTotal: this.formatDecimal(l.lineTotal),
        sequenceOrder: l.sequenceOrder,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
      })),
      history: (invoice.history || []).map((h: any): InvoiceHistoryResponseDto => ({
        id: h.id,
        invoiceId: h.invoiceId,
        action: h.action,
        changeSummary: h.changeSummary,
        diff: h.diff,
        actorId: h.actorId || null,
        actorName: null,
        createdAt: h.createdAt.toISOString(),
      })),
      voucherRedemptions: this.mapVoucherRedemptions(invoice),
      settlementTenderLabel: tenderSummary.settlementTenderLabel,
      paymentTenderLines: tenderSummary.paymentTenderLines,
    };
  }
}
