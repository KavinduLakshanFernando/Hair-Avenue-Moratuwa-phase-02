import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';

const TEST_ADMIN_PASSWORD = 'E2eTest@Admin2026!';
const TEST_CASHIER_PASSWORD = 'E2eTest@Cashier2026!';

describe('Banking, Card Terminals & Payment Routing (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAccessToken: string;
  let cashierAccessToken: string;

  let gentsSectionId: string;
  let ladiesSectionId: string;
  let weddingsSectionId: string;
  let retailSectionId: string;

  let createdBankAccountId: string;
  let createdTerminalId: string;
  let ladiesBankAccountId: string;
  let ladiesTerminalId: string;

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

    // Setup admin user
    const passwordHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await prisma.userAccount.upsert({
      where: { username: 'admin' },
      update: {
        passwordHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
      create: {
        username: 'admin',
        email: 'admin@hairavenue.local',
        fullName: 'System Administrator',
        passwordHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });

    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: TEST_ADMIN_PASSWORD });

    adminAccessToken = adminLoginRes.body.data.accessToken;

    // Setup test cashier user
    const cashierHash = await argon2.hash(TEST_CASHIER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    const cashierRole = await prisma.role.findUnique({ where: { name: 'CASHIER' } });

    const cashierUser = await prisma.userAccount.upsert({
      where: { username: 'e2e_cashier' },
      update: { passwordHash: cashierHash, isActive: true, isPasswordChangeRequired: false },
      create: {
        username: 'e2e_cashier',
        email: 'cashier@hairavenue.local',
        fullName: 'E2E Cashier',
        passwordHash: cashierHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });

    if (cashierRole) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: cashierUser.id, roleId: cashierRole.id },
        },
        update: {},
        create: { userId: cashierUser.id, roleId: cashierRole.id },
      });

      let perm = await prisma.permission.findUnique({ where: { code: 'payment_routing.read' } });
      if (!perm) {
        perm = await prisma.permission.create({
          data: {
            code: 'payment_routing.read',
            name: 'View Payment Routing',
            module: 'Banking & Payment Routing',
          },
        });
      }

      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: cashierRole.id, permissionId: perm.id } },
        update: {},
        create: { roleId: cashierRole.id, permissionId: perm.id },
      });
    }

    const cashierLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'e2e_cashier', password: TEST_CASHIER_PASSWORD });

    cashierAccessToken = cashierLoginRes.body.data.accessToken;

    // Get section IDs
    const [gents, ladies, weddings, retail] = await Promise.all([
      prisma.section.findUnique({ where: { code: 'GENTS' } }),
      prisma.section.findUnique({ where: { code: 'LADIES' } }),
      prisma.section.findUnique({ where: { code: 'WEDDINGS' } }),
      prisma.section.findUnique({ where: { code: 'RETAIL' } }),
    ]);

    gentsSectionId = gents!.id;
    ladiesSectionId = ladies!.id;
    weddingsSectionId = weddings!.id;
    retailSectionId = retail!.id;
  });

  afterAll(async () => {
    // Cleanup created test records
    if (createdTerminalId) {
      await prisma.sectionCardTerminalAssignment.deleteMany({
        where: { cardTerminalId: createdTerminalId },
      });
      await prisma.cardTerminal.deleteMany({ where: { id: createdTerminalId } });
    }
    if (ladiesTerminalId) {
      await prisma.sectionCardTerminalAssignment.deleteMany({
        where: { cardTerminalId: ladiesTerminalId },
      });
      await prisma.cardTerminal.deleteMany({ where: { id: ladiesTerminalId } });
    }
    if (createdBankAccountId) {
      await prisma.sectionBankAccountAssignment.deleteMany({
        where: { bankAccountId: createdBankAccountId },
      });
      await prisma.bankAccount.deleteMany({ where: { id: createdBankAccountId } });
    }
    if (ladiesBankAccountId) {
      await prisma.sectionBankAccountAssignment.deleteMany({
        where: { bankAccountId: ladiesBankAccountId },
      });
      await prisma.bankAccount.deleteMany({ where: { id: ladiesBankAccountId } });
    }

    await prisma.userRole.deleteMany({
      where: { user: { username: 'e2e_cashier' } },
    });
    await prisma.userAccount.deleteMany({
      where: { username: 'e2e_cashier' },
    });

    await app.close();
  });

  describe('1. Bank Account Management', () => {
    it('POST /api/v1/bank-accounts - creates a new bank account with masked account number in response', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/bank-accounts')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          accountAlias: 'E2E Commercial Bank Gents',
          bankName: 'Commercial Bank of Ceylon',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '100099887766',
          branch: 'Bambalapitiya',
          currency: 'LKR',
          notes: 'Test Gents account',
        })
        .expect(201);

      expect(res.body.data).toHaveProperty('id');
      expect(res.body.data.accountAlias).toBe('E2E Commercial Bank Gents');
      expect(res.body.data.accountNumberMasked).toBe('•••• •••• 7766');
      expect(res.body.data).not.toHaveProperty('accountNumber'); // Sensitive plain number protected
      createdBankAccountId = res.body.data.id;
    });

    it('POST /api/v1/bank-accounts - creates a second bank account for Ladies section', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/bank-accounts')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          accountAlias: 'E2E Sampath Bank Ladies',
          bankName: 'Sampath Bank PLC',
          accountHolderName: 'Hair Avenue Pvt Ltd',
          accountNumber: '200088776655',
          branch: 'Colombo 07',
          currency: 'LKR',
        })
        .expect(201);

      expect(res.body.data.accountNumberMasked).toBe('•••• •••• 6655');
      ladiesBankAccountId = res.body.data.id;
    });

    it('GET /api/v1/bank-accounts - lists bank accounts with pagination and search', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/bank-accounts?search=E2E')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.data.data.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.data[0].accountNumberMasked).toContain('••••');
    });

    it('PATCH /api/v1/bank-accounts/:id - updates bank account details without overwriting account number', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/bank-accounts/${createdBankAccountId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          accountAlias: 'E2E Commercial Bank Gents Updated',
        })
        .expect(200);

      expect(res.body.data.accountAlias).toBe('E2E Commercial Bank Gents Updated');
      expect(res.body.data.accountNumberMasked).toBe('•••• •••• 7766');
    });

    it('PATCH /api/v1/bank-accounts/:id/status - toggles active status with reason', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/bank-accounts/${createdBankAccountId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          isActive: false,
          reason: 'Temporary maintenance',
        })
        .expect(200);

      expect(res.body.data.isActive).toBe(false);

      // Reactivate
      await request(app.getHttpServer())
        .patch(`/api/v1/bank-accounts/${createdBankAccountId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ isActive: true })
        .expect(200);
    });
  });

  describe('2. Card Terminal Management', () => {
    it('POST /api/v1/card-terminals - registers card terminal linked to settlement account', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/card-terminals')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          terminalCode: 'TERM-E2E-GENTS',
          terminalName: 'E2E Gents Counter Terminal',
          provider: 'Commercial Bank',
          model: 'Verifone V200t',
          tid: 'TID-E2E-001',
          settlementBankAccountId: createdBankAccountId,
        })
        .expect(201);

      expect(res.body.data.terminalCode).toBe('TERM-E2E-GENTS');
      expect(res.body.data.settlementBankAccount.accountAlias).toBe(
        'E2E Commercial Bank Gents Updated',
      );
      createdTerminalId = res.body.data.id;
    });

    it('POST /api/v1/card-terminals - registers card terminal for Ladies section', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/card-terminals')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          terminalCode: 'TERM-E2E-LADIES',
          terminalName: 'E2E Ladies Reception Terminal',
          provider: 'Sampath Bank',
          model: 'PAX A920',
          tid: 'TID-E2E-002',
          settlementBankAccountId: ladiesBankAccountId,
        })
        .expect(201);

      expect(res.body.data.terminalCode).toBe('TERM-E2E-LADIES');
      ladiesTerminalId = res.body.data.id;
    });

    it('POST /api/v1/card-terminals - rejects duplicate terminal code', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/card-terminals')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          terminalCode: 'TERM-E2E-GENTS',
          terminalName: 'Duplicate Code',
          provider: 'Commercial Bank',
        })
        .expect(409);
    });
  });

  describe('3. Section Payment Routing Configuration', () => {
    it('PUT /api/v1/payment-routing/sections/:id/bank-accounts - assigns bank account to Gents', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/payment-routing/sections/${gentsSectionId}/bank-accounts`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          bankAccountIds: [createdBankAccountId],
          defaultBankAccountId: createdBankAccountId,
        })
        .expect(200);

      expect(res.body.data.section.code).toBe('GENTS');
      expect(res.body.data.bankAccounts).toHaveLength(1);
      expect(res.body.data.bankAccounts[0].id).toBe(createdBankAccountId);
      expect(res.body.data.defaultBankAccount.id).toBe(createdBankAccountId);
    });

    it('PUT /api/v1/payment-routing/sections/:id/card-terminals - assigns card terminal to Gents', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/payment-routing/sections/${gentsSectionId}/card-terminals`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          cardTerminalIds: [createdTerminalId],
          defaultCardTerminalId: createdTerminalId,
        })
        .expect(200);

      expect(res.body.data.cardTerminals).toHaveLength(1);
      expect(res.body.data.defaultCardTerminal.id).toBe(createdTerminalId);
    });

    it('PUT /api/v1/payment-routing/sections/:id/bank-accounts - configures separate account for Ladies', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/payment-routing/sections/${ladiesSectionId}/bank-accounts`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          bankAccountIds: [ladiesBankAccountId],
          defaultBankAccountId: ladiesBankAccountId,
        })
        .expect(200);

      expect(res.body.data.section.code).toBe('LADIES');
      expect(res.body.data.defaultBankAccount.id).toBe(ladiesBankAccountId);
    });

    it('PUT /api/v1/payment-routing/sections/:id/card-terminals - configures separate terminal for Ladies', async () => {
      const res = await request(app.getHttpServer())
        .put(`/api/v1/payment-routing/sections/${ladiesSectionId}/card-terminals`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          cardTerminalIds: [ladiesTerminalId],
          defaultCardTerminalId: ladiesTerminalId,
        })
        .expect(200);

      expect(res.body.data.section.code).toBe('LADIES');
      expect(res.body.data.defaultCardTerminal.id).toBe(ladiesTerminalId);
    });

    it('PUT /api/v1/payment-routing/sections/:id/bank-accounts - rejects direct assignment to RETAIL', async () => {
      await request(app.getHttpServer())
        .put(`/api/v1/payment-routing/sections/${retailSectionId}/bank-accounts`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          bankAccountIds: [createdBankAccountId],
        })
        .expect(400);
    });
  });

  describe('4. Retail Parent Section Routing & Effective Resolution', () => {
    it('PUT /api/v1/payment-routing/retail - sets Retail parent section to Ladies', async () => {
      const res = await request(app.getHttpServer())
        .put('/api/v1/payment-routing/retail')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          parentSectionId: ladiesSectionId,
          reason: 'Initial routing to Ladies section',
        })
        .expect(200);

      expect(res.body.data.retailSection.code).toBe('RETAIL');
      expect(res.body.data.parentSection.code).toBe('LADIES');
      expect(res.body.data.isConfigured).toBe(true);
      expect(res.body.data.resolvedBankAccounts[0].id).toBe(ladiesBankAccountId);
      expect(res.body.data.resolvedCardTerminals[0].id).toBe(ladiesTerminalId);
    });

    it('GET /api/v1/payment-routing/resolve/:id - resolves effective Retail routing through Ladies (isRouted: true)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payment-routing/resolve/${retailSectionId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.data.originalSection.code).toBe('RETAIL');
      expect(res.body.data.effectiveSection.code).toBe('LADIES');
      expect(res.body.data.isRouted).toBe(true);
      expect(res.body.data.defaultBankAccount.id).toBe(ladiesBankAccountId);
      expect(res.body.data.defaultCardTerminal.id).toBe(ladiesTerminalId);
    });

    it('PUT /api/v1/payment-routing/retail - changes Retail parent section to Gents', async () => {
      const res = await request(app.getHttpServer())
        .put('/api/v1/payment-routing/retail')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          parentSectionId: gentsSectionId,
          reason: 'Transferred Retail payment collection to Gents desk',
        })
        .expect(200);

      expect(res.body.data.parentSection.code).toBe('GENTS');
      expect(res.body.data.resolvedBankAccounts[0].id).toBe(createdBankAccountId);
    });

    it('GET /api/v1/payment-routing/resolve/:id - verifies effective Retail routing now resolves Gents', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/payment-routing/resolve/${retailSectionId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.data.originalSection.code).toBe('RETAIL');
      expect(res.body.data.effectiveSection.code).toBe('GENTS');
      expect(res.body.data.isRouted).toBe(true);
      expect(res.body.data.defaultBankAccount.id).toBe(createdBankAccountId);
      expect(res.body.data.defaultCardTerminal.id).toBe(createdTerminalId);
    });

    it('GET /api/v1/payment-routing/retail/history - verifies configuration history captures changes and reason', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/payment-routing/retail/history')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      const latest = res.body.data[0];
      expect(latest.newParentSection.code).toBe('GENTS');
      expect(latest.previousParentSection.code).toBe('LADIES');
      expect(latest.reason).toBe('Transferred Retail payment collection to Gents desk');
    });

    it('PUT /api/v1/payment-routing/retail - rejects setting RETAIL as its own parent', async () => {
      await request(app.getHttpServer())
        .put('/api/v1/payment-routing/retail')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          parentSectionId: retailSectionId,
        })
        .expect(400);
    });
  });

  describe('5. Access Control & RBAC Enforcement', () => {
    it('Cashier can read payment routing', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/payment-routing/sections')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);
    });

    it('Cashier cannot update payment routing (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .put('/api/v1/payment-routing/retail')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({ parentSectionId: ladiesSectionId })
        .expect(403);
    });

    it('Cashier cannot create bank accounts (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/bank-accounts')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          accountAlias: 'Unauthorized Account',
          bankName: 'Sampath Bank',
          accountHolderName: 'Hair Avenue',
          accountNumber: '999999999',
        })
        .expect(403);
    });

    it('Unauthenticated requests are rejected (401 Unauthorized)', async () => {
      await request(app.getHttpServer()).get('/api/v1/bank-accounts').expect(401);
    });
  });

  describe('6. Referential Integrity & Safe Deletion Protection', () => {
    it('DELETE /api/v1/bank-accounts/:id - rejects deleting bank account in active section assignment (409 Conflict)', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/bank-accounts/${createdBankAccountId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(409);
    });

    it('DELETE /api/v1/card-terminals/:id - rejects deleting card terminal assigned to section (409 Conflict)', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/card-terminals/${createdTerminalId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(409);
    });
  });
});
