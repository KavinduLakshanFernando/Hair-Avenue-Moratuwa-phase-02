import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

const TEST_ADMIN_PASSWORD = 'E2eTest@AdminPayments2026!';
const TEST_CASHIER_PASSWORD = 'E2eTest@CashierPayments2026!';
const TEST_HAIRDRESSER_PASSWORD = 'E2eTest@HairdresserPayments2026!';

describe('Payments & Multi-Tender Settlement (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let cashierAccessToken: string;
  let hairdresserAccessToken: string;

  let gentsSection: any;
  let ladiesSection: any;
  let gentsHaircutService: any;
  let ladiesColoringService: any;
  let gentsHairdresser: any;
  let testCustomer: any;
  let gentsCardTerminal: any;

  let issuedInvoice: any;
  let mixedInvoice: any;

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ||
      'postgresql://postgres:Ijse@1234@localhost:5432/hair_avenue_dev?schema=public';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new TransformInterceptor());

    await app.init();
    prisma = app.get(PrismaService);

    // 1. Fetch sections
    gentsSection = await prisma.section.findUniqueOrThrow({ where: { code: 'GENTS' } });
    ladiesSection = await prisma.section.findUniqueOrThrow({ where: { code: 'LADIES' } });

    // 2. Fetch or create test services
    const timestamp = Date.now();
    let category = await prisma.serviceCategory.findFirst({
      where: { sectionId: gentsSection.id },
    });
    if (!category) {
      category = await prisma.serviceCategory.create({
        data: {
          name: 'Payment Test Category',
          sectionId: gentsSection.id,
        },
      });
    }

    gentsHaircutService = await prisma.service.create({
      data: {
        serviceCode: `PAY-GNT-${timestamp}`,
        name: 'Gents Classic Cut',
        price: '3000.00',
        durationMinutes: 30,
        categoryId: category.id,
        sectionId: gentsSection.id,
        isActive: true,
      },
    });

    let ladiesCat = await prisma.serviceCategory.findFirst({
      where: { sectionId: ladiesSection.id },
    });
    if (!ladiesCat) {
      ladiesCat = await prisma.serviceCategory.create({
        data: {
          name: 'Ladies Test Category',
          sectionId: ladiesSection.id,
        },
      });
    }

    ladiesColoringService = await prisma.service.create({
      data: {
        serviceCode: `PAY-LAD-${timestamp}`,
        name: 'Ladies Full Color',
        price: '5000.00',
        durationMinutes: 60,
        categoryId: ladiesCat.id,
        sectionId: ladiesSection.id,
        isActive: true,
      },
    });

    // 3. Stylist
    let stylistDesig = await prisma.employeeDesignation.findFirst({
      where: { canPerformServices: true },
    });
    if (!stylistDesig) {
      stylistDesig = await prisma.employeeDesignation.create({
        data: {
          name: `Senior Stylist E2E ${timestamp}`,
          canPerformServices: true,
        },
      });
    }

    gentsHairdresser = await prisma.employee.create({
      data: {
        employeeCode: `EMP-PAY-${timestamp}`,
        fullName: 'Saman Perera',
        phone: `+9477${Math.floor(1000000 + Math.random() * 9000000)}`,
        designationId: stylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: {
            sectionId: gentsSection.id,
          },
        },
      },
    });

    const ladiesHairdresser = await prisma.employee.create({
      data: {
        employeeCode: `EMP-LAD-PAY-${timestamp}`,
        fullName: 'Chathuri Ladies Stylist',
        phone: `+9471${Math.floor(1000000 + Math.random() * 9000000)}`,
        designationId: stylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: {
            sectionId: ladiesSection.id,
          },
        },
      },
    });

    // 4. Test Customer
    testCustomer = await prisma.customer.findFirst({ where: { isActive: true } });
    if (!testCustomer) {
      testCustomer = await prisma.customer.create({
        data: {
          customerCode: 'CUST-PAY-001',
          fullName: 'Amal Silva',
          mobileNumber: '0779998877',
          normalizedMobileNumber: '+94779998877',
          isActive: true,
        },
      });
    }

    // 5. Card Terminal setup for Gents
    gentsCardTerminal = await prisma.cardTerminal.create({
      data: {
        terminalCode: `CT-PAY-GNT-${timestamp}`,
        terminalName: `Gents POS Terminal ${timestamp}`,
        provider: 'Commercial Bank',
        isActive: true,
        sectionAssignments: {
          create: {
            sectionId: gentsSection.id,
            isDefault: true,
            isActive: true,
          },
        },
      },
    });

    // 6. Test Users & Logins
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: 'CASHIER' } });
    const hairdresserRole = await prisma.role.findUniqueOrThrow({ where: { name: 'HAIRDRESSER' } });

    const passwordHashAdmin = await argon2.hash(TEST_ADMIN_PASSWORD);
    const passwordHashCashier = await argon2.hash(TEST_CASHIER_PASSWORD);
    const passwordHashHairdresser = await argon2.hash(TEST_HAIRDRESSER_PASSWORD);

    const adminUser = await prisma.userAccount.upsert({
      where: { username: 'test_admin_payments' },
      update: { passwordHash: passwordHashAdmin, isActive: true },
      create: {
        username: 'test_admin_payments',
        email: 'test_admin_payments@hairavenue.lk',
        fullName: 'Admin Test Payments',
        passwordHash: passwordHashAdmin,
        isActive: true,
        roles: { create: { roleId: adminRole.id } },
      },
    });

    const cashierUser = await prisma.userAccount.upsert({
      where: { username: 'test_cashier_payments' },
      update: { passwordHash: passwordHashCashier, isActive: true },
      create: {
        username: 'test_cashier_payments',
        email: 'test_cashier_payments@hairavenue.lk',
        fullName: 'Cashier Test Payments',
        passwordHash: passwordHashCashier,
        isActive: true,
        roles: { create: { roleId: cashierRole.id } },
      },
    });

    const hairdresserUser = await prisma.userAccount.upsert({
      where: { username: 'test_hairdresser_payments' },
      update: { passwordHash: passwordHashHairdresser, isActive: true },
      create: {
        username: 'test_hairdresser_payments',
        email: 'test_hairdresser_payments@hairavenue.lk',
        fullName: 'Hairdresser Test Payments',
        passwordHash: passwordHashHairdresser,
        isActive: true,
        roles: { create: { roleId: hairdresserRole.id } },
      },
    });

    // Obtain JWT Access Tokens
    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_admin_payments', password: TEST_ADMIN_PASSWORD });
    adminAccessToken = adminLoginRes.body.data.accessToken;

    const cashierLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_cashier_payments', password: TEST_CASHIER_PASSWORD });
    cashierAccessToken = cashierLoginRes.body.data.accessToken;

    const hairdresserLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_hairdresser_payments', password: TEST_HAIRDRESSER_PASSWORD });
    hairdresserAccessToken = hairdresserLoginRes.body.data.accessToken;

    // 7. Ensure singleton cash drawer is open for testing
    // Close any previous open session first
    const openSession = await prisma.cashDrawerSession.findFirst({
      where: { status: 'OPEN' },
    });
    if (!openSession) {
      await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/open')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({ openingCash: 10000.0, notes: 'E2E test opening cash' });
    }

    // 8. Create and Issue Single-Section Invoice (Gents: 2 x 3,000 = 6,000 LKR)
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({
        customerId: testCustomer.id,
        lines: [
          {
            serviceId: gentsHaircutService.id,
            performerId: gentsHairdresser.id,
            quantity: 2,
          },
        ],
      });
    const draftId = draftRes.body.data.id;

    const issueRes = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${draftId}/issue`)
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({ notes: 'Issued for payments E2E test' });
    issuedInvoice = issueRes.body.data;

    // 9. Create and Issue Mixed-Section Invoice (Gents + Ladies)
    const mixedDraftRes = await request(app.getHttpServer())
      .post('/api/v1/invoices')
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({
        customerId: testCustomer.id,
        lines: [
          {
            serviceId: gentsHaircutService.id,
            performerId: gentsHairdresser.id,
            quantity: 1,
          },
          {
            serviceId: ladiesColoringService.id,
            performerId: ladiesHairdresser.id,
            quantity: 1,
          },
        ],
      });
    const mixedDraftId = mixedDraftRes.body.data.id;

    const mixedIssueRes = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${mixedDraftId}/issue`)
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({ notes: 'Mixed section invoice' });
    mixedInvoice = mixedIssueRes.body.data;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Invoice Settlement Context', () => {
    it('GET /payments/invoice/:id/context — should return context for issued invoice', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/invoice/${issuedInvoice.id}/context`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      const ctx = res.body.data;
      expect(ctx.invoiceId).toBe(issuedInvoice.id);
      expect(ctx.invoiceNumber).toBe(issuedInvoice.invoiceNumber);
      expect(ctx.status).toBe('ISSUED');
      expect(ctx.totalAmount).toBe(6000.0);
      expect(ctx.paidAmount).toBe(0.0);
      expect(ctx.outstandingAmount).toBe(6000.0);
      expect(ctx.isMixedSection).toBe(false);
      expect(ctx.section.code).toBe('GENTS');
      expect(ctx.activeCashDrawerSession.hasActiveSession).toBe(true);
      expect(ctx.eligibleCardTerminals.length).toBeGreaterThanOrEqual(1);
      expect(ctx.canCollectCash).toBe(true);
      expect(ctx.canCollectCard).toBe(true);
      expect(ctx.settlementBlockedReason).toBeNull();
    });

    it('GET /payments/invoice/:id/context — should flag mixed section as blocked (TBD-004)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/invoice/${mixedInvoice.id}/context`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      const ctx = res.body.data;
      expect(ctx.isMixedSection).toBe(true);
      expect(ctx.canCollectCash).toBe(false);
      expect(ctx.canCollectCard).toBe(false);
      expect(ctx.settlementBlockedReason).toContain('Multi-section invoice settlement is currently blocked');
    });
  });

  describe('Cash Payment Collection & Drawer Ledger Integration', () => {
    it('POST /payments/cash — should reject payment on mixed section invoice with 422', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: mixedInvoice.id,
          amount: 2000.0,
        })
        .expect(422);
    });

    it('POST /payments/cash — should reject overpayment with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 10000.0, // invoice total is 6000.0
        })
        .expect(400);
    });

    it('POST /payments/cash — should collect partial cash payment, increase drawer cash, and create receipt', async () => {
      // Check drawer balance before payment
      const drawerBeforeRes = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      const expectedCashBefore = drawerBeforeRes.body.data.session.balance.expectedCash;

      // Partial cash payment of 2,500 LKR (tendered 3,000 note, change 500)
      const payRes = await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 2500.0,
          cashTendered: 3000.0,
          notes: 'Customer gave 3000 cash note',
          idempotencyKey: `pos_cash_test_${Date.now()}`,
        })
        .expect(201);

      const payment = payRes.body.data;
      expect(payment.paymentNumber).toMatch(/^PAY-\d{5}$/);
      expect(payment.method).toBe('CASH');
      expect(payment.status).toBe('CONFIRMED');
      expect(payment.amount).toBe(2500.0);
      expect(payment.cashTendered).toBe(3000.0);
      expect(payment.changeReturned).toBe(500.0);
      expect(payment.receipt).toBeDefined();
      expect(payment.receipt.receiptNumber).toMatch(/^REC-\d{5}$/);
      expect(payment.receipt.payment.amount).toBe(2500.0);
      expect(payment.receipt.invoice.paidAmount).toBe(2500.0);
      expect(payment.receipt.invoice.outstandingAmount).toBe(3500.0);
      expect(payment.receipt.invoice.paymentStatus).toBe('PARTIALLY_PAID');

      // Verify cash drawer ledger: expected cash must have increased by exactly 2,500
      const drawerAfterRes = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      const expectedCashAfter = drawerAfterRes.body.data.session.balance.expectedCash;
      expect(expectedCashAfter).toBe(expectedCashBefore + 2500.0);

      // Verify invoice status updated
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${issuedInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      expect(Number(invRes.body.data.paidAmount)).toBe(2500.0);
      expect(Number(invRes.body.data.outstandingAmount)).toBe(3500.0);
      expect(invRes.body.data.paymentStatus).toBe('PARTIALLY_PAID');
    });

    it('POST /payments/cash — idempotency should prevent double-collection on replay', async () => {
      const idempotencyKey = `pos_cash_idem_${Date.now()}`;

      // First attempt
      const firstRes = await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 500.0,
          idempotencyKey,
        })
        .expect(201);

      // Replay with identical key
      const replayRes = await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 500.0,
          idempotencyKey,
        })
        .expect(201);

      expect(replayRes.body.data.id).toBe(firstRes.body.data.id);
      expect(replayRes.body.data.paymentNumber).toBe(firstRes.body.data.paymentNumber);
    });
  });

  describe('Card Payment Initiation, Terminal Confirmation & Full Settlement', () => {
    let pendingCardPaymentId: string;

    it('POST /payments/card/initiate — should create PENDING payment without altering drawer balance', async () => {
      const drawerBeforeRes = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      const expectedCashBefore = drawerBeforeRes.body.data.session.balance.expectedCash;

      // Invoice currently has 3,000 LKR outstanding (6000 total - 2500 - 500)
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${issuedInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      const remainingBalance = Number(invRes.body.data.outstandingAmount);

      const initRes = await request(app.getHttpServer())
        .post('/api/v1/payments/card/initiate')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: remainingBalance,
          cardTerminalId: gentsCardTerminal.id,
          notes: 'Customer card payment via Commercial Bank POS',
        })
        .expect(201);

      const payment = initRes.body.data;
      pendingCardPaymentId = payment.id;
      expect(payment.status).toBe('PENDING');
      expect(payment.method).toBe('CARD');
      expect(payment.amount).toBe(remainingBalance);
      expect(payment.cardTerminal.id).toBe(gentsCardTerminal.id);

      // Drawer balance must be identical
      const drawerAfterRes = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      expect(drawerAfterRes.body.data.session.balance.expectedCash).toBe(expectedCashBefore);
    });

    it('POST /payments/card/:id/confirm — should confirm card payment with slip reference and finalize invoice to PAID', async () => {
      const confirmRes = await request(app.getHttpServer())
        .post(`/api/v1/payments/card/${pendingCardPaymentId}/confirm`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          terminalTxnRef: 'TXN-CB-889900',
          cardAuthCode: 'AUTH-49210',
          cardLast4: '4321',
          notes: 'Visa Contactless transaction approved',
        })
        .expect(200);

      const confirmed = confirmRes.body.data;
      expect(confirmed.status).toBe('CONFIRMED');
      expect(confirmed.terminalTxnRef).toBe('TXN-CB-889900');
      expect(confirmed.cardAuthCode).toBe('AUTH-49210');
      expect(confirmed.cardLast4).toBe('4321');
      expect(confirmed.receipt).toBeDefined();
      expect(confirmed.receipt.invoice.paymentStatus).toBe('PAID');
      expect(confirmed.receipt.invoice.outstandingAmount).toBe(0.0);

      // Verify invoice is now fully PAID
      const finalInvRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${issuedInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
      expect(Number(finalInvRes.body.data.paidAmount)).toBe(6000.0);
      expect(Number(finalInvRes.body.data.outstandingAmount)).toBe(0.0);
      expect(finalInvRes.body.data.paymentStatus).toBe('PAID');
    });

    it('Invoice Void Protection — should reject voiding invoice with confirmed payments with 400', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/invoices/${issuedInvoice.id}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Attempting to void settled bill' })
        .expect(400);
    });
  });

  describe('Official Payment Receipts & History Inspection', () => {
    it('GET /payments/invoice/:id/receipts — should return all sequential receipts', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/invoice/${issuedInvoice.id}/receipts`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      const receipts = res.body.data;
      expect(receipts.length).toBeGreaterThanOrEqual(2);
      expect(receipts[0].receiptNumber).toMatch(/^REC-\d{5}$/);
      expect(receipts[0].salon.name).toBe('Hair Avenue Salon');
    });

    it('GET /payments/invoice/:id/history — should return multi-tender payment breakdown', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/invoice/${issuedInvoice.id}/history`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      const history = res.body.data;
      expect(history.length).toBeGreaterThanOrEqual(2);
      const methods = history.map((p: any) => p.method);
      expect(methods).toContain('CASH');
      expect(methods).toContain('CARD');
    });

    it('RBAC Guard — unauthorized staff (Hairdresser) should be blocked from payment operations with 403', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/payments/cash')
        .set('Authorization', `Bearer ${hairdresserAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 500.0,
        })
        .expect(403);

      await request(app.getHttpServer())
        .post('/api/v1/payments/card/initiate')
        .set('Authorization', `Bearer ${hairdresserAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 500.0,
          cardTerminalId: gentsCardTerminal.id,
        })
        .expect(403);
    });
  });
});
