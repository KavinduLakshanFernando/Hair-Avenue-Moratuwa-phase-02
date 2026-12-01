import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

const TEST_ADMIN_PASSWORD = 'E2eTest@AdminInvoices2026!';
const TEST_CASHIER_PASSWORD = 'E2eTest@CashierInvoices2026!';
const TEST_HAIRDRESSER_PASSWORD = 'E2eTest@Hairdresser2026!';

describe('Invoices & POS Cart (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let cashierAccessToken: string;
  let hairdresserAccessToken: string;

  let gentsSection: any;
  let ladiesSection: any;
  let retailSection: any;

  let gentsHaircutService: any;
  let ladiesColoringService: any;
  let retailProductService: any;

  let gentsHairdresser: any;
  let ladiesHairdresser: any;
  let nonStylistEmployee: any;

  let testCustomer: any;
  let testAppointment: any;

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
    prisma = app.get<PrismaService>(PrismaService);

    // 1. Fetch sections
    gentsSection = await prisma.section.findUnique({ where: { code: 'GENTS' } });
    ladiesSection = await prisma.section.findUnique({ where: { code: 'LADIES' } });
    retailSection = await prisma.section.findUnique({ where: { code: 'RETAIL' } });

    // 2. Fetch or create category
    let gentsCat = await prisma.serviceCategory.findFirst({
      where: { sectionId: gentsSection.id },
    });
    if (!gentsCat) {
      gentsCat = await prisma.serviceCategory.create({
        data: {
          sectionId: gentsSection.id,
          name: 'Gents Hair E2E',
        },
      });
    }

    let ladiesCat = await prisma.serviceCategory.findFirst({
      where: { sectionId: ladiesSection.id },
    });
    if (!ladiesCat) {
      ladiesCat = await prisma.serviceCategory.create({
        data: {
          sectionId: ladiesSection.id,
          name: 'Ladies Color E2E',
        },
      });
    }

    let retailCat = await prisma.serviceCategory.findFirst({
      where: { sectionId: retailSection.id },
    });
    if (!retailCat) {
      retailCat = await prisma.serviceCategory.create({
        data: {
          sectionId: retailSection.id,
          name: 'Retail Hair Care E2E',
        },
      });
    }

    // 3. Create test services
    const timestamp = Date.now();
    gentsHaircutService = await prisma.service.create({
      data: {
        serviceCode: `GNT-E2E-${timestamp}`,
        name: 'Gents Beard & Cut E2E',
        price: '1800.00',
        sectionId: gentsSection.id,
        categoryId: gentsCat.id,
        isActive: true,
      },
    });

    ladiesColoringService = await prisma.service.create({
      data: {
        serviceCode: `LAD-E2E-${timestamp}`,
        name: 'Ladies Balayage E2E',
        price: '5500.00',
        sectionId: ladiesSection.id,
        categoryId: ladiesCat.id,
        isActive: true,
      },
    });

    retailProductService = await prisma.service.create({
      data: {
        serviceCode: `RET-E2E-${timestamp}`,
        name: 'Retail Hair Serum E2E',
        price: '2500.00',
        sectionId: retailSection.id,
        categoryId: retailCat.id,
        isActive: true,
      },
    });

    // 4. Create designations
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

    let nonStylistDesig = await prisma.employeeDesignation.findFirst({
      where: { canPerformServices: false },
    });
    if (!nonStylistDesig) {
      nonStylistDesig = await prisma.employeeDesignation.create({
        data: {
          name: `Assistant E2E ${timestamp}`,
          canPerformServices: false,
        },
      });
    }

    // 5. Create employees & section assignments
    gentsHairdresser = await prisma.employee.create({
      data: {
        employeeCode: `EMP-GNT-${timestamp}`,
        fullName: 'Nimal Gents Stylist',
        phone: '+94711112233',
        designationId: stylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: { sectionId: gentsSection.id },
        },
      },
    });

    ladiesHairdresser = await prisma.employee.create({
      data: {
        employeeCode: `EMP-LAD-${timestamp}`,
        fullName: 'Chathuri Ladies Stylist',
        phone: '+94722223344',
        designationId: stylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: { sectionId: ladiesSection.id },
        },
      },
    });

    nonStylistEmployee = await prisma.employee.create({
      data: {
        employeeCode: `EMP-NON-${timestamp}`,
        fullName: 'Sunil Desk Assistant',
        phone: '+94733334455',
        designationId: nonStylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: { sectionId: gentsSection.id },
        },
      },
    });

    // 6. Create test customer
    testCustomer = await prisma.customer.create({
      data: {
        customerCode: `CUST-E2E-${timestamp}`,
        fullName: 'Anura Fernando',
        mobileNumber: '0778899001',
        normalizedMobileNumber: '+94778899001',
        isActive: true,
      },
    });

    // 7. Create test appointment
    const appointmentDate = new Date();
    const startTime = new Date();
    startTime.setHours(10, 0, 0, 0);
    const endTime = new Date();
    endTime.setHours(10, 45, 0, 0);

    testAppointment = await prisma.appointment.create({
      data: {
        appointmentNumber: `APT-E2E-${timestamp}`,
        customerId: testCustomer.id,
        sectionId: gentsSection.id,
        appointmentDate,
        startTime,
        endTime,
        totalDurationMinutes: 45,
        status: 'CONFIRMED',
        services: {
          create: {
            serviceId: gentsHaircutService.id,
            performerId: gentsHairdresser.id,
            price: '1800.00',
            durationMinutes: 45,
            startTime,
            endTime,
            sequenceOrder: 1,
          },
        },
      },
    });

    // 8. Auth setup: Admin, Cashier, Hairdresser users
    const adminHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const adminUser = await prisma.userAccount.upsert({
      where: { username: `admin_invoices_e2e_${timestamp}` },
      update: { passwordHash: adminHash, isActive: true },
      create: {
        username: `admin_invoices_e2e_${timestamp}`,
        email: `admin_invoices_${timestamp}@hairavenue.lk`,
        fullName: 'Admin Invoices E2E',
        passwordHash: adminHash,
        isActive: true,
      },
    });
    if (adminRole) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
        update: {},
        create: { userId: adminUser.id, roleId: adminRole.id },
      });
    }

    const cashierHash = await argon2.hash(TEST_CASHIER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });
    const cashierUser = await prisma.userAccount.upsert({
      where: { username: `cashier_invoices_e2e_${timestamp}` },
      update: { passwordHash: cashierHash, isActive: true },
      create: {
        username: `cashier_invoices_e2e_${timestamp}`,
        email: `cashier_invoices_${timestamp}@hairavenue.lk`,
        fullName: 'Cashier Invoices E2E',
        passwordHash: cashierHash,
        isActive: true,
      },
    });
    if (cashierRole) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: cashierUser.id, roleId: cashierRole.id } },
        update: {},
        create: { userId: cashierUser.id, roleId: cashierRole.id },
      });
    }

    const hairdresserHash = await argon2.hash(TEST_HAIRDRESSER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const hairdresserRole = await prisma.role.findUnique({ where: { name: 'HAIRDRESSER' } });
    const hairdresserUser = await prisma.userAccount.upsert({
      where: { username: `hairdresser_e2e_${timestamp}` },
      update: { passwordHash: hairdresserHash, isActive: true },
      create: {
        username: `hairdresser_e2e_${timestamp}`,
        email: `hairdresser_${timestamp}@hairavenue.lk`,
        fullName: 'Hairdresser Only E2E',
        passwordHash: hairdresserHash,
        isActive: true,
      },
    });
    if (hairdresserRole) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: hairdresserUser.id, roleId: hairdresserRole.id } },
        update: {},
        create: { userId: hairdresserUser.id, roleId: hairdresserRole.id },
      });
    }

    // Login users to get access tokens
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: adminUser.username, password: TEST_ADMIN_PASSWORD });
    adminAccessToken = adminLogin.body.data.accessToken;

    const cashierLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: cashierUser.username, password: TEST_CASHIER_PASSWORD });
    cashierAccessToken = cashierLogin.body.data.accessToken;

    const hairdresserLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: hairdresserUser.username, password: TEST_HAIRDRESSER_PASSWORD });
    hairdresserAccessToken = hairdresserLogin.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Draft Creation & Pricing Invariants', () => {
    it('should create a draft invoice with single service line and correct decimal totals', async () => {
      const res = await request(app.getHttpServer())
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

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.invoiceNumber).toMatch(/^INV-\d{5}$/);
      expect(data.status).toBe('DRAFT');
      expect(data.paymentStatus).toBe('UNPAID');
      expect(data.currency).toBe('LKR');
      expect(data.subtotal).toBe('3600.00'); // 1800 * 2
      expect(data.totalAmount).toBe('3600.00');
      expect(data.outstandingAmount).toBe('3600.00');
      expect(data.lines.length).toBe(1);
      expect(data.lines[0].serviceCode).toBe(gentsHaircutService.serviceCode);
      expect(data.lines[0].unitPrice).toBe('1800.00');
      expect(data.lines[0].lineTotal).toBe('3600.00');
      expect(data.lines[0].performerName).toBe('Nimal Gents Stylist');
    });

    it('should create a multi-section draft invoice (Gents + Ladies)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          customerId: testCustomer.id,
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 1, // 1800.00
            },
            {
              serviceId: ladiesColoringService.id,
              performerId: ladiesHairdresser.id,
              quantity: 1, // 5500.00
            },
          ],
        });

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.status).toBe('DRAFT');
      expect(data.totalAmount).toBe('7300.00');
      expect(data.lines.length).toBe(2);
      expect(data.lines[0].sectionCode).toBe('GENTS');
      expect(data.lines[1].sectionCode).toBe('LADIES');
    });

    it('should allow walk-in (anonymous) draft invoice without customerId', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          customerId: null,
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 1,
            },
          ],
        });

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.customerId).toBeNull();
      expect(data.customerName).toBeNull();
      expect(data.totalAmount).toBe('1800.00');
    });

    it('should reject service belonging to RETAIL section with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          lines: [
            {
              serviceId: retailProductService.id,
              performerId: gentsHairdresser.id,
              quantity: 1,
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Retail products cannot be billed as salon services');
    });

    it('should reject employee whose designation cannot perform services', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: nonStylistEmployee.id,
              quantity: 1,
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('not authorized to perform salon services');
    });

    it('should allow stylist from another section on a service line', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          lines: [
            {
              serviceId: ladiesColoringService.id,
              performerId: gentsHairdresser.id,
              quantity: 1,
            },
          ],
        });

      expect(res.status).toBe(201);
      expect(res.body.invoiceNumber).toBeDefined();
    });
  });

  describe('2. Draft Modification & Total Recalculation', () => {
    let draftInvoiceId: string;

    beforeAll(async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 1, // 1800.00
            },
          ],
        });
      draftInvoiceId = createRes.body.data.id;
    });

    it('should update draft lines and authoritatively recalculate totals', async () => {
      const updateRes = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${draftInvoiceId}/draft`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          customerId: testCustomer.id,
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 3, // 1800 * 3 = 5400.00
            },
          ],
        });

      expect(updateRes.status).toBe(200);
      const data = updateRes.body.data;
      expect(data.customerId).toBe(testCustomer.id);
      expect(data.totalAmount).toBe('5400.00');
      expect(data.lines[0].quantity).toBe(3);
    });
  });

  describe('3. Invoice Issuance & Financial Integrity', () => {
    let invoiceId: string;

    beforeAll(async () => {
      const createRes = await request(app.getHttpServer())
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
          ],
        });
      invoiceId = createRes.body.data.id;
    });

    it('should issue an invoice, record issuedAt, and leave paymentStatus as UNPAID', async () => {
      // Record cash drawer movement count before
      const movementsBefore = await prisma.cashDrawerMovement.count();

      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceId}/issue`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({ idempotencyKey: `issue-${Date.now()}` });

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.status).toBe('ISSUED');
      expect(data.paymentStatus).toBe('UNPAID');
      expect(data.issuedAt).toBeTruthy();
      expect(data.issuedByName).toBeTruthy();

      // INVARIANT: Invoicing does NOT touch cash drawer
      const movementsAfter = await prisma.cashDrawerMovement.count();
      expect(movementsAfter).toBe(movementsBefore);
    });

    it('should be idempotent when re-issuing an already issued invoice', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceId}/issue`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('ISSUED');
    });

    it('should reject editing lines on an already ISSUED invoice', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceId}/draft`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 10,
            },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain("Only DRAFT invoices may be modified");
    });

    it('should preserve historical line price snapshots even if service catalog price changes later', async () => {
      // 1. Change service price in catalog from 1800 to 2500
      await prisma.service.update({
        where: { id: gentsHaircutService.id },
        data: { price: '2500.00' },
      });

      // 2. Fetch previously issued invoice
      const res = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceId}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      // Invariant: Snapshot price must remain 1800.00, not 2500.00!
      expect(data.lines[0].unitPrice).toBe('1800.00');
      expect(data.totalAmount).toBe('1800.00');

      // Restore price
      await prisma.service.update({
        where: { id: gentsHaircutService.id },
        data: { price: '1800.00' },
      });
    });
  });

  describe('4. Invoice Voiding with Audit', () => {
    let invoiceToVoidId: string;

    beforeAll(async () => {
      const createRes = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 1,
            },
          ],
        });
      invoiceToVoidId = createRes.body.data.id;

      await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceToVoidId}/issue`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send();
    });

    it('should reject voiding with reason shorter than 5 characters', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceToVoidId}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'No' });

      expect(res.status).toBe(400);
    });

    it('should void an issued invoice with valid justification reason and record audit', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceToVoidId}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Client cancelled right before stylist started' });

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.status).toBe('VOID');
      expect(data.voidReason).toBe('Client cancelled right before stylist started');
      expect(data.voidedAt).toBeTruthy();
    });

    it('should reject voiding an already voided invoice', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceToVoidId}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Second void attempt' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('has already been voided');
    });
  });

  describe('5. Appointment-to-Invoice Conversion & Double-Invoicing Prevention', () => {
    it('should convert an appointment into a draft invoice and link appointmentId', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/from-appointment/${testAppointment.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send();

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.status).toBe('DRAFT');
      expect(data.appointmentId).toBe(testAppointment.id);
      expect(data.customerId).toBe(testCustomer.id);
      expect(data.lines.length).toBe(1);
      expect(data.lines[0].serviceCode).toBe(gentsHaircutService.serviceCode);

      // Invariant: Appointment status is NOT automatically set to COMPLETED or PAID
      const aptInDb = await prisma.appointment.findUnique({
        where: { id: testAppointment.id },
      });
      expect(aptInDb?.status).toBe('CONFIRMED');
    });

    it('should return existing draft invoice on idempotent re-conversion', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/from-appointment/${testAppointment.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send();

      expect(res.status).toBe(201);
      expect(res.body.data.appointmentId).toBe(testAppointment.id);
    });

    it('should prevent double-invoicing with 409 Conflict once appointment invoice is issued', async () => {
      // 1. Find the draft invoice for this appointment and issue it
      const existingDraft = await prisma.invoice.findFirst({
        where: { appointmentId: testAppointment.id },
      });
      await request(app.getHttpServer())
        .post(`/api/v1/invoices/${existingDraft!.id}/issue`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send();

      // 2. Attempt to convert appointment again
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/from-appointment/${testAppointment.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send();

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already been invoiced');
    });
  });

  describe('6. Printable Invoice & Customer History', () => {
    it('should return complete printable invoice with salon header and awaiting settlement notice', async () => {
      // List invoices to pick an issued one
      const listRes = await request(app.getHttpServer())
        .get('/api/v1/invoices?status=ISSUED&limit=1')
        .set('Authorization', `Bearer ${cashierAccessToken}`);

      const invoiceId = listRes.body.data.items[0].id;

      const res = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceId}/printable`)
        .set('Authorization', `Bearer ${cashierAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.salon.salonName).toBe('HAIR AVENUE');
      expect(data.paymentNotice).toContain('Awaiting Settlement');
      expect(data.lines.length).toBeGreaterThanOrEqual(1);
    });

    it('should filter invoices by customerId', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/invoices?customerId=${testCustomer.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.total).toBeGreaterThanOrEqual(1);
      expect(data.items.every((inv: any) => inv.customerId === testCustomer.id)).toBe(true);
    });
  });

  describe('7. RBAC Permission Guards', () => {
    it('should reject hairdresser trying to create invoice with 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${hairdresserAccessToken}`)
        .send({
          lines: [
            {
              serviceId: gentsHaircutService.id,
              performerId: gentsHairdresser.id,
              quantity: 1,
            },
          ],
        });

      expect(res.status).toBe(403);
    });

    it('should reject cashier trying to void invoice with 403 Forbidden (requires manager/admin)', async () => {
      // Find an issued invoice
      const listRes = await request(app.getHttpServer())
        .get('/api/v1/invoices?status=ISSUED&limit=1')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      const invoiceId = listRes.body.data.items[0].id;

      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${invoiceId}/void`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({ reason: 'Cashier trying to void without permission' });

      expect(res.status).toBe(403);
    });
  });
});

