import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';
import { AuditService } from '@/modules/auth/services/audit.service';
import { SmsService } from '@/modules/sms/sms.service';
import { InvoicesService } from './invoices.service';
import { SerializedRetailCheckoutService } from './serialized-retail-checkout.service';

describe('InvoicesService', () => {
  let service: InvoicesService;
  let prisma: any;
  let auditService: any;
  let smsService: any;

  const mockUser = {
    id: 'user-uuid-1',
    username: 'cashier1',
    fullName: 'Jane Cashier',
  };

  const mockGentsSection = {
    id: 'sec-gents-uuid',
    code: 'GENTS',
    name: 'Gents Section',
  };

  const mockLadiesSection = {
    id: 'sec-ladies-uuid',
    code: 'LADIES',
    name: 'Ladies Section',
  };

  const mockRetailSection = {
    id: 'sec-retail-uuid',
    code: 'RETAIL',
    name: 'Retail Section',
  };

  const mockServiceHaircut = {
    id: 'svc-haircut-uuid',
    serviceCode: 'GNT-CUT-001',
    name: 'Classic Gents Haircut',
    price: new Prisma.Decimal('1500.00'),
    sectionId: mockGentsSection.id,
    section: mockGentsSection,
    isActive: true,
  };

  const mockServiceColoring = {
    id: 'svc-coloring-uuid',
    serviceCode: 'LAD-COL-001',
    name: 'Ladies Hair Coloring',
    price: new Prisma.Decimal('4500.00'),
    sectionId: mockLadiesSection.id,
    section: mockLadiesSection,
    isActive: true,
  };

  const mockRetailProduct = {
    id: 'svc-shampoo-uuid',
    serviceCode: 'RET-SHM-001',
    name: 'Hair Shampoo Bottle',
    price: new Prisma.Decimal('2000.00'),
    sectionId: mockRetailSection.id,
    section: mockRetailSection,
    isActive: true,
  };

  const mockStylistGents = {
    id: 'emp-gents-stylist',
    employeeCode: 'EMP-00001',
    fullName: 'Kamal Stylist',
    isActive: true,
    designation: {
      id: 'desig-stylist',
      name: 'Hairdresser',
      canPerformServices: true,
    },
    sectionAssignments: [
      { sectionId: mockGentsSection.id },
    ],
  };

  const mockStylistLadies = {
    id: 'emp-ladies-stylist',
    employeeCode: 'EMP-00002',
    fullName: 'Sunil Ladies Stylist',
    isActive: true,
    designation: {
      id: 'desig-stylist',
      name: 'Hairdresser',
      canPerformServices: true,
    },
    sectionAssignments: [
      { sectionId: mockLadiesSection.id },
    ],
  };

  const mockReceptionist = {
    id: 'emp-receptionist',
    employeeCode: 'EMP-00003',
    fullName: 'Nimal FrontDesk',
    isActive: true,
    designation: {
      id: 'desig-cashier',
      name: 'Cashier',
      canPerformServices: false,
    },
    sectionAssignments: [
      { sectionId: mockGentsSection.id },
    ],
  };

  const mockCustomer = {
    id: 'cust-uuid-1',
    customerCode: 'CUST-00001',
    fullName: 'Nimal Perera',
    mobileNumber: '+94771234567',
    isActive: true,
  };

  beforeEach(async () => {
    prisma = {
      $transaction: jest.fn(async (cb: (tx: any) => any) => {
        return cb(prisma);
      }),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn().mockResolvedValue([{ seq: BigInt(1) }]),
      customer: {
        findUnique: jest.fn(),
      },
      appointment: {
        findUnique: jest.fn(),
      },
      service: {
        findUnique: jest.fn(),
      },
      employee: {
        findUnique: jest.fn(),
      },
      invoice: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      invoiceLine: {
        createMany: jest.fn(),
        deleteMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      invoiceHistory: {
        create: jest.fn(),
      },
      payment: {
        findFirst: jest.fn(),
      },
    };

    auditService = {
      logEvent: jest.fn().mockResolvedValue({ id: 'audit-1' }),
    };

    smsService = {
      notifyInvoiceIssuedAsync: jest.fn(),
    };

    const serializedRetailCheckout = {
      resolveProductLines: jest.fn().mockResolvedValue({
        linesToCreate: [],
        subtotal: new Prisma.Decimal(0),
      }),
      syncUnitReservations: jest.fn(),
      assertSerializedUnitsReservedForInvoice: jest.fn(),
      finalizeRetailOnInvoicePaid: jest.fn(),
      releaseAllReservationsForInvoice: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
        { provide: SmsService, useValue: smsService },
        { provide: SerializedRetailCheckoutService, useValue: serializedRetailCheckout },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
  });

  describe('createDraft', () => {
    it('should successfully create a single-service draft invoice', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.service.findUnique.mockResolvedValue(mockServiceHaircut);
      prisma.employee.findUnique.mockResolvedValue(mockStylistGents);

      const mockCreated = {
        id: 'inv-uuid-1',
        invoiceNumber: 'INV-00001',
        customerId: mockCustomer.id,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: new Prisma.Decimal('1500.00'),
        discountAmount: new Prisma.Decimal('0.00'),
        taxAmount: new Prisma.Decimal('0.00'),
        totalAmount: new Prisma.Decimal('1500.00'),
        paidAmount: new Prisma.Decimal('0.00'),
        outstandingAmount: new Prisma.Decimal('1500.00'),
        createdById: mockUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.invoice.create.mockResolvedValue(mockCreated);

      // Mock findById for return
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockCreated,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1500.00',
        paidAmount: '0.00',
        outstandingAmount: '1500.00',
        createdAt: mockCreated.createdAt.toISOString(),
        updatedAt: mockCreated.updatedAt.toISOString(),
        lines: [
          {
            id: 'line-1',
            invoiceId: mockCreated.id,
            serviceId: mockServiceHaircut.id,
            serviceCode: mockServiceHaircut.serviceCode,
            serviceName: mockServiceHaircut.name,
            sectionId: mockGentsSection.id,
            sectionCode: 'GENTS',
            sectionName: 'Gents Section',
            performerId: mockStylistGents.id,
            performerName: mockStylistGents.fullName,
            performerCode: mockStylistGents.employeeCode,
            unitPrice: '1500.00',
            quantity: 1,
            lineTotal: '1500.00',
            sequenceOrder: 1,
            createdAt: mockCreated.createdAt.toISOString(),
            updatedAt: mockCreated.updatedAt.toISOString(),
          },
        ],
      });

      const res = await service.createDraft(
        {
          customerId: mockCustomer.id,
          lines: [
            {
              serviceId: mockServiceHaircut.id,
              performerId: mockStylistGents.id,
              quantity: 1,
            },
          ],
        },
        mockUser.id,
      );

      expect(res.invoiceNumber).toBe('INV-00001');
      expect(res.status).toBe('DRAFT');
      expect(res.paymentStatus).toBe('UNPAID');
      expect(res.totalAmount).toBe('1500.00');
      expect(prisma.invoice.create).toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'INVOICE_DRAFT_CREATED',
          status: 'SUCCESS',
        }),
      );
    });

    it('should honor optional unitPrice override on draft lines', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.service.findUnique.mockResolvedValue(mockServiceHaircut);
      prisma.employee.findUnique.mockResolvedValue(mockStylistGents);

      const mockCreated = {
        id: 'inv-uuid-override',
        invoiceNumber: 'INV-00099',
        customerId: mockCustomer.id,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: new Prisma.Decimal('2800.00'),
        discountAmount: new Prisma.Decimal('0.00'),
        taxAmount: new Prisma.Decimal('0.00'),
        totalAmount: new Prisma.Decimal('2800.00'),
        paidAmount: new Prisma.Decimal('0.00'),
        outstandingAmount: new Prisma.Decimal('2800.00'),
        createdById: mockUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.invoice.create.mockResolvedValue(mockCreated);

      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockCreated,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '2800.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '2800.00',
        paidAmount: '0.00',
        outstandingAmount: '2800.00',
        createdAt: mockCreated.createdAt.toISOString(),
        updatedAt: mockCreated.updatedAt.toISOString(),
        lines: [],
      });

      const res = await service.createDraft(
        {
          customerId: mockCustomer.id,
          lines: [
            {
              serviceId: mockServiceHaircut.id,
              performerId: mockStylistGents.id,
              quantity: 1,
              unitPrice: 2800,
            },
          ],
        },
        mockUser.id,
      );

      expect(res.totalAmount).toBe('2800.00');
      const createArg = prisma.invoice.create.mock.calls[0][0];
      expect(createArg.data.lines.create[0].unitPrice.toString()).toBe('2800');
    });

    it('should successfully create a multi-section draft invoice (Gents + Ladies)', async () => {
      prisma.customer.findUnique.mockResolvedValue(mockCustomer);
      prisma.service.findUnique
        .mockResolvedValueOnce(mockServiceHaircut)
        .mockResolvedValueOnce(mockServiceColoring);
      prisma.employee.findUnique
        .mockResolvedValueOnce(mockStylistGents)
        .mockResolvedValueOnce(mockStylistLadies);

      const mockCreated = {
        id: 'inv-uuid-multi',
        invoiceNumber: 'INV-00002',
        customerId: mockCustomer.id,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: new Prisma.Decimal('6000.00'),
        discountAmount: new Prisma.Decimal('0.00'),
        taxAmount: new Prisma.Decimal('0.00'),
        totalAmount: new Prisma.Decimal('6000.00'),
        paidAmount: new Prisma.Decimal('0.00'),
        outstandingAmount: new Prisma.Decimal('6000.00'),
        createdById: mockUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.invoice.create.mockResolvedValue(mockCreated);

      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockCreated,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '6000.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '6000.00',
        paidAmount: '0.00',
        outstandingAmount: '6000.00',
        createdAt: mockCreated.createdAt.toISOString(),
        updatedAt: mockCreated.updatedAt.toISOString(),
        lines: [],
      });

      const res = await service.createDraft(
        {
          customerId: mockCustomer.id,
          lines: [
            {
              serviceId: mockServiceHaircut.id,
              performerId: mockStylistGents.id,
              quantity: 1, // 1500
            },
            {
              serviceId: mockServiceColoring.id,
              performerId: mockStylistLadies.id,
              quantity: 1, // 4500
            },
          ],
        },
        mockUser.id,
      );

      expect(res.totalAmount).toBe('6000.00');
      expect(prisma.invoice.create).toHaveBeenCalled();
    });

    it('should allow anonymous walk-in draft without customerId', async () => {
      prisma.service.findUnique.mockResolvedValue(mockServiceHaircut);
      prisma.employee.findUnique.mockResolvedValue(mockStylistGents);

      const mockCreated = {
        id: 'inv-uuid-walkin',
        invoiceNumber: 'INV-00003',
        customerId: null,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: new Prisma.Decimal('1500.00'),
        totalAmount: new Prisma.Decimal('1500.00'),
        paidAmount: new Prisma.Decimal('0.00'),
        outstandingAmount: new Prisma.Decimal('1500.00'),
        createdById: mockUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.invoice.create.mockResolvedValue(mockCreated);
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockCreated,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1500.00',
        paidAmount: '0.00',
        outstandingAmount: '1500.00',
        createdAt: mockCreated.createdAt.toISOString(),
        updatedAt: mockCreated.updatedAt.toISOString(),
        lines: [],
      });

      const res = await service.createDraft(
        {
          customerId: null,
          lines: [
            {
              serviceId: mockServiceHaircut.id,
              performerId: mockStylistGents.id,
              quantity: 1,
            },
          ],
        },
        mockUser.id,
      );

      expect(res.customerId).toBeNull();
      expect(prisma.customer.findUnique).not.toHaveBeenCalled();
    });

    it('should reject service lines belonging to RETAIL section', async () => {
      prisma.service.findUnique.mockResolvedValue(mockRetailProduct);

      await expect(
        service.createDraft(
          {
            lines: [
              {
                serviceId: mockRetailProduct.id,
                performerId: mockStylistGents.id,
                quantity: 1,
              },
            ],
          },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject inactive service', async () => {
      prisma.service.findUnique.mockResolvedValue({
        ...mockServiceHaircut,
        isActive: false,
      });

      await expect(
        service.createDraft(
          {
            lines: [
              {
                serviceId: mockServiceHaircut.id,
                performerId: mockStylistGents.id,
                quantity: 1,
              },
            ],
          },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject stylist whose designation cannot perform services', async () => {
      prisma.service.findUnique.mockResolvedValue(mockServiceHaircut);
      prisma.employee.findUnique.mockResolvedValue(mockReceptionist);

      await expect(
        service.createDraft(
          {
            lines: [
              {
                serviceId: mockServiceHaircut.id,
                performerId: mockReceptionist.id,
                quantity: 1,
              },
            ],
          },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow stylist from any section to perform a service (no section gate)', async () => {
      prisma.service.findUnique.mockResolvedValue(mockServiceColoring);
      prisma.employee.findUnique.mockResolvedValue(mockStylistGents);

      const mockCreated = {
        id: 'inv-cross-section',
        invoiceNumber: 'INV-00088',
        customerId: null,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: mockServiceColoring.price,
        discountAmount: new Prisma.Decimal('0.00'),
        taxAmount: new Prisma.Decimal('0.00'),
        totalAmount: mockServiceColoring.price,
        paidAmount: new Prisma.Decimal('0.00'),
        outstandingAmount: mockServiceColoring.price,
        createdById: mockUser.id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      prisma.invoice.create.mockResolvedValue(mockCreated);
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockCreated,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '4500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '4500.00',
        paidAmount: '0.00',
        outstandingAmount: '4500.00',
        createdAt: mockCreated.createdAt.toISOString(),
        updatedAt: mockCreated.updatedAt.toISOString(),
        lines: [],
      });

      const res = await service.createDraft(
        {
          lines: [
            {
              serviceId: mockServiceColoring.id,
              performerId: mockStylistGents.id,
              quantity: 1,
            },
          ],
        },
        mockUser.id,
      );

      expect(res.invoiceNumber).toBe('INV-00088');
      expect(prisma.invoice.create).toHaveBeenCalled();
    });
  });

  describe('issueInvoice', () => {
    it('should issue a DRAFT invoice and keep paymentStatus as UNPAID', async () => {
      const mockDraft = {
        id: 'inv-to-issue',
        invoiceNumber: 'INV-00004',
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        customerId: 'cust-1',
        totalAmount: new Prisma.Decimal('3000.00'),
        lines: [{ id: 'line-1' }],
        productLines: [],
      };
      prisma.invoice.findUnique.mockResolvedValue(mockDraft);
      prisma.customer.findUnique.mockResolvedValue({
        id: 'cust-1',
        fullName: 'Nimal Silva',
        isActive: true,
      });
      prisma.invoice.update.mockResolvedValue({
        ...mockDraft,
        status: 'ISSUED',
        issuedById: mockUser.id,
        issuedAt: new Date(),
      });
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockDraft,
        status: 'ISSUED',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '3000.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '3000.00',
        paidAmount: '0.00',
        outstandingAmount: '3000.00',
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [],
      });

      const res = await service.issueInvoice('inv-to-issue', {}, mockUser.id);
      expect(res.status).toBe('ISSUED');
      expect(res.paymentStatus).toBe('UNPAID');
      expect(prisma.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'ISSUED',
            issuedById: mockUser.id,
          }),
        }),
      );
      expect(auditService.logEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'INVOICE_ISSUED',
          status: 'SUCCESS',
        }),
      );
    });

    it('should return already issued invoice idempotently', async () => {
      const mockAlreadyIssued = {
        id: 'inv-already-issued',
        invoiceNumber: 'INV-00005',
        status: 'ISSUED',
        lines: [{ id: 'line-1' }],
      };
      prisma.invoice.findUnique.mockResolvedValue(mockAlreadyIssued);
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockAlreadyIssued,
        status: 'ISSUED',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1000.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1000.00',
        paidAmount: '0.00',
        outstandingAmount: '1000.00',
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [],
      });

      const res = await service.issueInvoice('inv-already-issued', {}, mockUser.id);
      expect(res.status).toBe('ISSUED');
      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });

    it('should reject issuing a VOID invoice', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-void',
        status: 'VOID',
        lines: [{ id: 'line-1' }],
        productLines: [],
      });

      await expect(
        service.issueInvoice('inv-void', {}, mockUser.id),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject issuing a draft with no registered customer', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-no-cust',
        invoiceNumber: 'INV-00099',
        status: 'DRAFT',
        customerId: null,
        lines: [{ id: 'line-1' }],
        productLines: [],
      });

      await expect(service.issueInvoice('inv-no-cust', {}, mockUser.id)).rejects.toThrow(
        BadRequestException,
      );
      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });
  });

  describe('voidInvoice', () => {
    it('should void an issued invoice with mandatory justification', async () => {
      const mockIssued = {
        id: 'inv-to-void',
        invoiceNumber: 'INV-00006',
        status: 'ISSUED',
      };
      prisma.invoice.findUnique.mockResolvedValue(mockIssued);
      prisma.invoice.update.mockResolvedValue({
        ...mockIssued,
        status: 'VOID',
        voidReason: 'Client had emergency before service commenced',
        voidedById: mockUser.id,
        voidedAt: new Date(),
      });
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockIssued,
        status: 'VOID',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1500.00',
        paidAmount: '0.00',
        outstandingAmount: '1500.00',
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [],
      });

      const res = await service.voidInvoice(
        'inv-to-void',
        { reason: 'Client had emergency before service commenced' },
        mockUser.id,
      );

      expect(res.status).toBe('VOID');
      expect(prisma.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'VOID',
            voidReason: 'Client had emergency before service commenced',
          }),
        }),
      );
    });

    it('should reject voiding an already voided invoice', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-already-void',
        invoiceNumber: 'INV-00007',
        status: 'VOID',
      });

      await expect(
        service.voidInvoice(
          'inv-already-void',
          { reason: 'Duplicate attempt' },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject voiding an invoice that has confirmed payments', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-with-payments',
        invoiceNumber: 'INV-00008',
        status: 'ISSUED',
        paidAmount: new Prisma.Decimal(2500),
      });

      await expect(
        service.voidInvoice(
          'inv-with-payments',
          { reason: 'Customer requested refund' },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject voiding an invoice that has unresolved pending bank transfers', async () => {
      prisma.invoice.findUnique.mockResolvedValue({
        id: 'inv-with-pending',
        invoiceNumber: 'INV-00009',
        status: 'ISSUED',
        paidAmount: new Prisma.Decimal(0),
      });

      prisma.payment.findFirst.mockResolvedValue({
        id: 'pay-pending-1',
        paymentNumber: 'PAY-00001',
        status: 'PENDING',
      });

      await expect(
        service.voidInvoice(
          'inv-with-pending',
          { reason: 'Customer walked out' },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('correctCompletedLineEmployee', () => {
    const issuedLine = {
      id: 'line-1',
      invoiceId: 'inv-issued-1',
      serviceId: mockServiceHaircut.id,
      serviceName: mockServiceHaircut.name,
      performerId: mockStylistGents.id,
      performer: mockStylistGents,
      invoice: {
        id: 'inv-issued-1',
        invoiceNumber: 'INV-00035',
        status: 'ISSUED',
      },
    };

    it('should correct performer on an issued invoice line', async () => {
      prisma.invoiceLine.findUnique.mockResolvedValue(issuedLine);
      prisma.employee.findUnique.mockResolvedValue(mockStylistLadies);
      prisma.invoiceLine.update.mockResolvedValue({
        ...issuedLine,
        performerId: mockStylistLadies.id,
      });
      prisma.invoiceHistory.create.mockResolvedValue({ id: 'hist-1' });
      jest.spyOn(service, 'findById').mockResolvedValue({
        id: 'inv-issued-1',
        invoiceNumber: 'INV-00035',
        status: 'ISSUED',
        paymentStatus: 'PAID',
        currency: 'LKR',
        subtotal: '2000.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '2000.00',
        paidAmount: '2000.00',
        outstandingAmount: '0.00',
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [
          {
            id: 'line-1',
            invoiceId: 'inv-issued-1',
            serviceId: mockServiceHaircut.id,
            serviceCode: mockServiceHaircut.serviceCode,
            serviceName: mockServiceHaircut.name,
            sectionId: mockGentsSection.id,
            sectionCode: 'GENTS',
            sectionName: 'Gents Section',
            performerId: mockStylistLadies.id,
            performerName: mockStylistLadies.fullName,
            performerCode: mockStylistLadies.employeeCode,
            unitPrice: '2000.00',
            quantity: 1,
            lineTotal: '2000.00',
            appointmentServiceId: null,
            sequenceOrder: 1,
            notes: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      });

      const res = await service.correctCompletedLineEmployee(
        'inv-issued-1',
        'line-1',
        {
          employeeId: mockStylistLadies.id,
          expectedPerformerId: mockStylistGents.id,
          reason: 'Incorrect employee selected during billing',
        },
        mockUser.id,
      );

      expect(res.lines[0].performerId).toBe(mockStylistLadies.id);
      expect(prisma.invoiceLine.update).toHaveBeenCalledWith({
        where: { id: 'line-1' },
        data: { performerId: mockStylistLadies.id },
      });
      expect(prisma.invoiceHistory.create).toHaveBeenCalled();
      expect(auditService.logEvent).toHaveBeenCalled();
    });

    it('should reject correction when expected performer is stale', async () => {
      prisma.invoiceLine.findUnique.mockResolvedValue(issuedLine);

      await expect(
        service.correctCompletedLineEmployee(
          'inv-issued-1',
          'line-1',
          {
            employeeId: mockStylistLadies.id,
            expectedPerformerId: 'stale-performer-id',
            reason: 'Incorrect employee selected during billing',
          },
          mockUser.id,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should reject correction on voided invoices', async () => {
      prisma.invoiceLine.findUnique.mockResolvedValue({
        ...issuedLine,
        invoice: { ...issuedLine.invoice, status: 'VOID' },
      });

      await expect(
        service.correctCompletedLineEmployee(
          'inv-issued-1',
          'line-1',
          {
            employeeId: mockStylistLadies.id,
            expectedPerformerId: mockStylistGents.id,
            reason: 'Incorrect employee selected during billing',
          },
          mockUser.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('convertAppointment', () => {
    it('should convert an appointment into a POS draft invoice', async () => {
      const mockAppointment = {
        id: 'apt-uuid-1',
        appointmentNumber: 'APT-00001',
        customerId: mockCustomer.id,
        customer: mockCustomer,
        sectionId: mockGentsSection.id,
        section: mockGentsSection,
        status: 'CONFIRMED',
        services: [
          {
            id: 'apt-svc-1',
            serviceId: mockServiceHaircut.id,
            service: mockServiceHaircut,
            performerId: mockStylistGents.id,
            performer: mockStylistGents,
            price: new Prisma.Decimal('1500.00'),
            sequenceOrder: 1,
            notes: null,
          },
        ],
      };

      prisma.appointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.invoice.findFirst.mockResolvedValue(null); // No existing invoice
      prisma.service.findUnique.mockResolvedValue(mockServiceHaircut);
      prisma.invoice.create.mockResolvedValue({
        id: 'inv-from-apt',
        invoiceNumber: 'INV-00008',
        customerId: mockCustomer.id,
        appointmentId: mockAppointment.id,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        totalAmount: new Prisma.Decimal('1500.00'),
      });
      jest.spyOn(service, 'findById').mockResolvedValue({
        id: 'inv-from-apt',
        invoiceNumber: 'INV-00008',
        customerId: mockCustomer.id,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1500.00',
        paidAmount: '0.00',
        outstandingAmount: '1500.00',
        appointmentId: mockAppointment.id,
        appointmentNumber: mockAppointment.appointmentNumber,
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [],
      });

      const res = await service.convertAppointment(mockAppointment.id, {}, mockUser.id);
      expect(res.invoiceNumber).toBe('INV-00008');
      expect(res.status).toBe('DRAFT');
      expect(res.appointmentId).toBe(mockAppointment.id);
    });

    it('should return existing draft if appointment already has a draft (idempotent)', async () => {
      const mockAppointment = {
        id: 'apt-uuid-2',
        appointmentNumber: 'APT-00002',
        status: 'CONFIRMED',
      };
      const mockExistingDraft = {
        id: 'inv-existing-draft',
        invoiceNumber: 'INV-00009',
        status: 'DRAFT',
      };

      prisma.appointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.invoice.findFirst.mockResolvedValue(mockExistingDraft);
      jest.spyOn(service, 'findById').mockResolvedValue({
        ...mockExistingDraft,
        status: 'DRAFT',
        paymentStatus: 'UNPAID',
        currency: 'LKR',
        subtotal: '1500.00',
        discountAmount: '0.00',
        taxAmount: '0.00',
        totalAmount: '1500.00',
        paidAmount: '0.00',
        outstandingAmount: '1500.00',
        createdById: mockUser.id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lines: [],
      });

      const res = await service.convertAppointment(mockAppointment.id, {}, mockUser.id);
      expect(res.id).toBe(mockExistingDraft.id);
      expect(prisma.invoice.create).not.toHaveBeenCalled();
    });

    it('should reject conversion with 409 Conflict if appointment already has an ISSUED invoice', async () => {
      const mockAppointment = {
        id: 'apt-uuid-3',
        appointmentNumber: 'APT-00003',
        status: 'COMPLETED',
      };
      const mockIssuedInvoice = {
        id: 'inv-issued',
        invoiceNumber: 'INV-00010',
        status: 'ISSUED',
      };

      prisma.appointment.findUnique.mockResolvedValue(mockAppointment);
      prisma.invoice.findFirst.mockResolvedValue(mockIssuedInvoice);

      await expect(
        service.convertAppointment(mockAppointment.id, {}, mockUser.id),
      ).rejects.toThrow(ConflictException);
    });
  });
});
