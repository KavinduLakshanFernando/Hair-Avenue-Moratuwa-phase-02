import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

const TEST_ADMIN_PASSWORD = 'E2eTest@AdminBT2026!';
const TEST_MANAGER_PASSWORD = 'E2eTest@ManagerBT2026!';
const TEST_CASHIER_PASSWORD = 'E2eTest@CashierBT2026!';
const TEST_HAIRDRESSER_PASSWORD = 'E2eTest@HairdresserBT2026!';

const MANAGER_PIN = '654321';

describe('Bank Transfers & Manager Approval PIN (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let managerAccessToken: string;
  let cashierAccessToken: string;
  let hairdresserAccessToken: string;

  let managerUser: any;
  let cashierUser: any;

  let gentsSection: any;
  let gentsHaircutService: any;
  let gentsHairdresser: any;
  let testCustomer: any;
  let gentsBankAccount: any;

  let issuedInvoice: any;
  let secondInvoice: any;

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

    const timestamp = Date.now();

    // 1. Fetch section
    gentsSection = await prisma.section.findUniqueOrThrow({ where: { code: 'GENTS' } });

    // 2. Fetch or create test category and service
    let category = await prisma.serviceCategory.findFirst({
      where: { sectionId: gentsSection.id },
    });
    if (!category) {
      category = await prisma.serviceCategory.create({
        data: {
          name: 'BT Test Category',
          sectionId: gentsSection.id,
        },
      });
    }

    gentsHaircutService = await prisma.service.create({
      data: {
        serviceCode: `BT-GNT-${timestamp}`,
        name: 'Gents VIP Grooming',
        price: '10000.00',
        durationMinutes: 45,
        categoryId: category.id,
        sectionId: gentsSection.id,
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
          name: `Master Stylist BT ${timestamp}`,
          canPerformServices: true,
        },
      });
    }

    gentsHairdresser = await prisma.employee.create({
      data: {
        employeeCode: `EMP-BT-${timestamp}`,
        fullName: 'Kusal Mendis',
        phone: `+9471${Math.floor(1000000 + Math.random() * 9000000)}`,
        designationId: stylistDesig.id,
        isActive: true,
        sectionAssignments: {
          create: {
            sectionId: gentsSection.id,
          },
        },
      },
    });

    // 4. Test Customer
    testCustomer = await prisma.customer.findFirst({ where: { isActive: true } });
    if (!testCustomer) {
      testCustomer = await prisma.customer.create({
        data: {
          customerCode: `CUST-BT-${timestamp}`,
          fullName: 'Dinesh Chandimal',
          mobileNumber: '0771122334',
          normalizedMobileNumber: '+94771122334',
          isActive: true,
        },
      });
    }

    // 5. Dedicated Bank Account for Gents section
    gentsBankAccount = await prisma.bankAccount.create({
      data: {
        accountAlias: `BT Sampath Bank Gents ${timestamp}`,
        bankName: 'Sampath Bank PLC',
        accountHolderName: 'Hair Avenue Salon Pvt Ltd',
        accountNumber: `1001${timestamp.toString().slice(-8)}`,
        branch: 'Bambalapitiya',
        currency: 'LKR',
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

    // 6. Test Users & Roles
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const managerRole = await prisma.role.findUniqueOrThrow({ where: { name: 'MANAGER' } });
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: 'CASHIER' } });
    const hairdresserRole = await prisma.role.findUniqueOrThrow({ where: { name: 'HAIRDRESSER' } });

    const passwordHashAdmin = await argon2.hash(TEST_ADMIN_PASSWORD);
    const passwordHashManager = await argon2.hash(TEST_MANAGER_PASSWORD);
    const passwordHashCashier = await argon2.hash(TEST_CASHIER_PASSWORD);
    const passwordHashHairdresser = await argon2.hash(TEST_HAIRDRESSER_PASSWORD);

    await prisma.userAccount.upsert({
      where: { username: 'test_admin_bt' },
      update: { passwordHash: passwordHashAdmin, isActive: true },
      create: {
        username: 'test_admin_bt',
        email: 'test_admin_bt@hairavenue.lk',
        fullName: 'Admin Test BT',
        passwordHash: passwordHashAdmin,
        isActive: true,
        roles: { create: { roleId: adminRole.id } },
      },
    });

    managerUser = await prisma.userAccount.upsert({
      where: { username: 'test_manager_bt' },
      update: { passwordHash: passwordHashManager, isActive: true },
      create: {
        username: 'test_manager_bt',
        email: 'test_manager_bt@hairavenue.lk',
        fullName: 'Manager Test BT',
        passwordHash: passwordHashManager,
        isActive: true,
        roles: { create: { roleId: managerRole.id } },
      },
    });

    cashierUser = await prisma.userAccount.upsert({
      where: { username: 'test_cashier_bt' },
      update: { passwordHash: passwordHashCashier, isActive: true },
      create: {
        username: 'test_cashier_bt',
        email: 'test_cashier_bt@hairavenue.lk',
        fullName: 'Cashier Test BT',
        passwordHash: passwordHashCashier,
        isActive: true,
        roles: { create: { roleId: cashierRole.id } },
      },
    });

    await prisma.userAccount.upsert({
      where: { username: 'test_hairdresser_bt' },
      update: { passwordHash: passwordHashHairdresser, isActive: true },
      create: {
        username: 'test_hairdresser_bt',
        email: 'test_hairdresser_bt@hairavenue.lk',
        fullName: 'Hairdresser Test BT',
        passwordHash: passwordHashHairdresser,
        isActive: true,
        roles: { create: { roleId: hairdresserRole.id } },
      },
    });

    // Obtain JWT Access Tokens
    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_admin_bt', password: TEST_ADMIN_PASSWORD });
    adminAccessToken = adminLoginRes.body.data.accessToken;

    const managerLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_manager_bt', password: TEST_MANAGER_PASSWORD });
    managerAccessToken = managerLoginRes.body.data.accessToken;

    const cashierLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_cashier_bt', password: TEST_CASHIER_PASSWORD });
    cashierAccessToken = cashierLoginRes.body.data.accessToken;

    const hairdresserLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'test_hairdresser_bt', password: TEST_HAIRDRESSER_PASSWORD });
    hairdresserAccessToken = hairdresserLoginRes.body.data.accessToken;

    // 7. Create Issued Invoice 1 (LKR 10,000)
    const draftRes = await request(app.getHttpServer())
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
    const draftId = draftRes.body.data.id;

    const issueRes = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${draftId}/issue`)
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({ notes: 'Issued for BT test 1' });
    issuedInvoice = issueRes.body.data;

    // 8. Create Issued Invoice 2 (LKR 10,000)
    const draft2Res = await request(app.getHttpServer())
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
    const draft2Id = draft2Res.body.data.id;

    const issue2Res = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${draft2Id}/issue`)
      .set('Authorization', `Bearer ${cashierAccessToken}`)
      .send({ notes: 'Issued for BT test 2' });
    secondInvoice = issue2Res.body.data;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('1. Manager Private Approval PIN Management', () => {
    it('GET /api/v1/manager-pin/status - returns isEnrolled: false initially', async () => {
      // Clear any prior credential for clean test
      await prisma.managerApprovalCredential.deleteMany({ where: { userId: managerUser.id } });

      const res = await request(app.getHttpServer())
        .get('/api/v1/manager-pin/status')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .expect(200);

      expect(res.body.data.isEnrolled).toBe(false);
      expect(res.body.data.isLocked).toBe(false);
    });

    it('POST /api/v1/manager-pin/enroll - rejects wrong login password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/manager-pin/enroll')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          currentPassword: 'WrongPassword!',
          newPin: MANAGER_PIN,
          confirmPin: MANAGER_PIN,
        })
        .expect(401);
    });

    it('POST /api/v1/manager-pin/enroll - enrolls private PIN with valid password re-authentication', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/manager-pin/enroll')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          currentPassword: TEST_MANAGER_PASSWORD,
          newPin: MANAGER_PIN,
          confirmPin: MANAGER_PIN,
        })
        .expect(200);

      expect(res.body.data.isEnrolled).toBe(true);
      expect(res.body.data.isLocked).toBe(false);
    });

    it('POST /api/v1/manager-pin/change - changes private PIN successfully', async () => {
      const newPin = '789123';
      const res = await request(app.getHttpServer())
        .post('/api/v1/manager-pin/change')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          currentPassword: TEST_MANAGER_PASSWORD,
          currentPin: MANAGER_PIN,
          newPin: newPin,
          confirmPin: newPin,
        })
        .expect(200);

      expect(res.body.data.isEnrolled).toBe(true);

      // Revert back to MANAGER_PIN for the rest of tests
      await request(app.getHttpServer())
        .post('/api/v1/manager-pin/change')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          currentPassword: TEST_MANAGER_PASSWORD,
          currentPin: newPin,
          newPin: MANAGER_PIN,
          confirmPin: MANAGER_PIN,
        })
        .expect(200);
    });

    it('RBAC Guard - Cashier cannot access manager-pin endpoints (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/manager-pin/status')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(403);
    });
  });

  describe('2. Bank Transfer Payment Initiation & Zero Settlement Invariant', () => {
    let pendingPaymentId: string;
    const transferRef = `TXN-REF-${Date.now()}`;

    it('POST /api/v1/payments/bank-transfer - Cashier initiates pending transfer', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/bank-transfer')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: issuedInvoice.id,
          amount: 6000.0,
          bankAccountId: gentsBankAccount.id,
          transferRef: transferRef,
          notes: 'Customer transferred via mobile banking',
        })
        .expect(201);

      const p = res.body.data;
      expect(p.paymentNumber).toMatch(/^PAY-\d{5}$/);
      expect(p.status).toBe('PENDING');
      expect(p.method).toBe('BANK_TRANSFER');
      expect(p.amount).toBe(6000.0);
      expect(p.bankTransferRef).toBe(transferRef);
      expect(p.bankAccount.id).toBe(gentsBankAccount.id);
      expect(p.createdBy.id).toBe(cashierUser.id);
      expect(p.receipt).toBeUndefined(); // NO receipt when pending
      pendingPaymentId = p.id;
    });

    it('Invariant: Pending bank transfer does NOT affect invoice confirmed paid amount', async () => {
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${issuedInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      expect(Number(invRes.body.data.paidAmount)).toBe(0.0);
      expect(Number(invRes.body.data.outstandingAmount)).toBe(10000.0);
      expect(invRes.body.data.paymentStatus).toBe('UNPAID');
    });

    it('Invariant: Pending bank transfer does NOT create CashDrawerMovement', async () => {
      const movements = await prisma.cashDrawerMovement.findMany({
        where: { reason: { contains: transferRef } },
      });
      expect(movements).toHaveLength(0);
    });

    it('POST /api/v1/payments/bank-transfers/:id/evidence - Cashier uploads supporting PDF evidence', async () => {
      const samplePdfBuffer = Buffer.from('%PDF-1.4 sample bank transfer receipt evidence');

      const res = await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/evidence`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .attach('file', samplePdfBuffer, 'slip.pdf')
        .expect(200);

      expect(res.body.data.evidence).toBeDefined();
      expect(res.body.data.evidence.mimeType).toBe('application/pdf');
    });

    it('GET /api/v1/payments/bank-transfers/:id/evidence - streams evidence to authorized user', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payments/bank-transfers/${pendingPaymentId}/evidence`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .expect(200);

      expect(res.headers['content-type']).toBe('application/pdf');
    });

    it('Unauthorized evidence access - Hairdresser blocked (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/payments/bank-transfers/${pendingPaymentId}/evidence`)
        .set('Authorization', `Bearer ${hairdresserAccessToken}`)
        .expect(403);
    });

    it('Duplicate prevention - Reject initiating second transfer with same reference (409 Conflict)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/payments/bank-transfer')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: secondInvoice.id,
          amount: 5000.0,
          bankAccountId: gentsBankAccount.id,
          transferRef: transferRef, // Same reference
        })
        .expect(409);
    });

    it('Maker-Checker Invariant: Submitter (Cashier) CANNOT approve own transfer (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/approve`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          bankVerifiedAccountChecked: true,
        })
        .expect(403);
    });

    it('Unauthorized staff (Hairdresser) CANNOT approve transfer (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/approve`)
        .set('Authorization', `Bearer ${hairdresserAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          bankVerifiedAccountChecked: true,
        })
        .expect(403);
    });

    it('Manager with wrong PIN CANNOT approve transfer (401 Unauthorized)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/approve`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          approvalPin: '000000', // Incorrect PIN
          bankVerifiedAccountChecked: true,
        })
        .expect(401);
    });

    it('Manager without attestation checkbox CANNOT approve transfer (400 Bad Request)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/approve`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          bankVerifiedAccountChecked: false, // Not attested
        })
        .expect(400);
    });

    it('Independent Manager approves bank transfer with correct PIN and attestation', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${pendingPaymentId}/approve`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          bankVerifiedAccountChecked: true,
          verificationNotes: 'Verified on Sampath Vishwa Corporate portal',
        })
        .expect(200);

      const p = res.body.data;
      expect(p.status).toBe('CONFIRMED');
      expect(p.bankVerifiedAccountChecked).toBe(true);
      expect(p.bankVerifiedBy.id).toBe(managerUser.id);
      expect(p.receipt).toBeDefined();
      expect(p.receipt.receiptNumber).toMatch(/^REC-\d{5}$/);
    });

    it('Invoice balance updates to PARTIALLY_PAID after approval (6,000 paid / 4,000 remaining)', async () => {
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${issuedInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      expect(Number(invRes.body.data.paidAmount)).toBe(6000.0);
      expect(Number(invRes.body.data.outstandingAmount)).toBe(4000.0);
      expect(invRes.body.data.paymentStatus).toBe('PARTIALLY_PAID');
    });

    it('Approved bank transfer does NOT modify physical cash drawer', async () => {
      const drawerMovements = await prisma.cashDrawerMovement.findMany({
        where: { sourceType: 'POS_RECEIPT' },
      });
      // Ensure no movement references this bank payment
      const btMovements = drawerMovements.filter((m) => (m.reason || '').includes(transferRef));
      expect(btMovements).toHaveLength(0);
    });

    it('Invoice with confirmed payments CANNOT be voided (400 Bad Request)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/invoices/${issuedInvoice.id}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Try void paid invoice' })
        .expect(400);
    });
  });

  describe('3. Bank Transfer Rejection Workflow', () => {
    let secondPendingId: string;
    const rejectionRef = `TXN-REJ-${Date.now()}`;

    beforeAll(async () => {
      // Initiate pending payment on secondInvoice
      const res = await request(app.getHttpServer())
        .post('/api/v1/payments/bank-transfer')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          invoiceId: secondInvoice.id,
          amount: 4000.0,
          bankAccountId: gentsBankAccount.id,
          transferRef: rejectionRef,
        });
      secondPendingId = res.body.data.id;
    });

    it('Invoice with pending transfer CANNOT be voided (400 Bad Request)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/invoices/${secondInvoice.id}/void`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Try void with pending payment' })
        .expect(400);
    });

    it('Submitter (Cashier) CANNOT reject own transfer (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${secondPendingId}/reject`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          rejectionReason: 'Invalid transfer details',
        })
        .expect(403);
    });

    it('Manager rejects bank transfer with reason and PIN', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/payments/bank-transfers/${secondPendingId}/reject`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          approvalPin: MANAGER_PIN,
          rejectionReason: 'Funds not received in destination account after checking bank statement',
        })
        .expect(200);

      expect(res.body.data.status).toBe('REJECTED');
      expect(res.body.data.bankRejectionReason).toContain('Funds not received');
      expect(res.body.data.receipt).toBeUndefined(); // NO receipt
    });

    it('Rejected transfer preserves invoice balance at 0.00 paid', async () => {
      const invRes = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${secondInvoice.id}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      expect(Number(invRes.body.data.paidAmount)).toBe(0.0);
      expect(Number(invRes.body.data.outstandingAmount)).toBe(10000.0);
      expect(invRes.body.data.paymentStatus).toBe('UNPAID');
    });

    it('Rejected transfer remains in historical verification queue', async () => {
      const queueRes = await request(app.getHttpServer())
        .get(`/api/v1/payments/bank-transfers/pending?status=REJECTED`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .expect(200);

      const found = queueRes.body.data.data.find((p: any) => p.id === secondPendingId);
      expect(found).toBeDefined();
      expect(found.status).toBe('REJECTED');
    });
  });

  describe('4. Admin PIN Reset & Lockout Protection', () => {
    it('Admin resets manager approval PIN requiring re-enrollment', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/manager-pin/reset/${managerUser.id}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Administrative credential cycle' })
        .expect(200);

      expect(res.body.data.success).toBe(true);

      // Verify status is now unenrolled
      const statusRes = await request(app.getHttpServer())
        .get('/api/v1/manager-pin/status')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .expect(200);

      expect(statusRes.body.data.isEnrolled).toBe(false);
    });
  });
});
