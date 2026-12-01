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
const TEST_CASHIER1_PASSWORD = 'E2eTest@Cashier1_2026!';
const TEST_CASHIER2_PASSWORD = 'E2eTest@Cashier2_2026!';
const TEST_MANAGER_PASSWORD = 'E2eTest@Manager2026!';

describe('Shared Cash Drawer & Sessions (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let cashier1AccessToken: string;
  let cashier2AccessToken: string;
  let managerAccessToken: string;

  let cashier1Id: string;
  let cashier2Id: string;
  let managerId: string;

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

    // 1. Setup Admin user
    const adminHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await prisma.userAccount.upsert({
      where: { username: 'admin' },
      update: {
        passwordHash: adminHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
      create: {
        username: 'admin',
        email: 'admin@hairavenue.local',
        fullName: 'System Administrator',
        passwordHash: adminHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });

    const adminLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: TEST_ADMIN_PASSWORD });
    adminAccessToken = adminLoginRes.body.data.accessToken;

    // Helper to ensure role & permissions
    const ensureRoleWithPermissions = async (
      roleName: string,
      permissionCodes: string[],
    ) => {
      let role = await prisma.role.findUnique({ where: { name: roleName } });
      if (!role) {
        role = await prisma.role.create({
          data: { name: roleName, description: `${roleName} Role`, isSystem: true },
        });
      }

      for (const code of permissionCodes) {
        let perm = await prisma.permission.findUnique({ where: { code } });
        if (perm) {
          await prisma.rolePermission.upsert({
            where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
            update: {},
            create: { roleId: role.id, permissionId: perm.id },
          });
        }
      }
      return role;
    };

    const cashierDrawerPermissions = [
      'cash_drawer.read',
      'cash_drawer.open',
      'cash_drawer.close',
      'cash_drawer.record_cash_in',
      'cash_drawer.record_cash_out',
      'cash_drawer.cash_drop',
      'cash_drawer.view_history',
      'cash_drawer.view_reconciliation',
    ];

    const managerDrawerPermissions = [
      ...cashierDrawerPermissions,
      'cash_drawer.manager_override',
    ];

    const cashierRole = await ensureRoleWithPermissions('CASHIER', cashierDrawerPermissions);
    const managerRole = await ensureRoleWithPermissions('MANAGER', managerDrawerPermissions);

    // 2. Setup Cashier 1
    const cashier1Hash = await argon2.hash(TEST_CASHIER1_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const c1 = await prisma.userAccount.upsert({
      where: { username: 'e2e_cashier1' },
      update: { passwordHash: cashier1Hash, isActive: true, isPasswordChangeRequired: false },
      create: {
        username: 'e2e_cashier1',
        email: 'cashier1@hairavenue.local',
        fullName: 'E2E Cashier One',
        passwordHash: cashier1Hash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    cashier1Id = c1.id;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: c1.id, roleId: cashierRole.id } },
      update: {},
      create: { userId: c1.id, roleId: cashierRole.id },
    });

    const c1LoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'e2e_cashier1', password: TEST_CASHIER1_PASSWORD });
    cashier1AccessToken = c1LoginRes.body.data.accessToken;

    // 3. Setup Cashier 2
    const cashier2Hash = await argon2.hash(TEST_CASHIER2_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const c2 = await prisma.userAccount.upsert({
      where: { username: 'e2e_cashier2' },
      update: { passwordHash: cashier2Hash, isActive: true, isPasswordChangeRequired: false },
      create: {
        username: 'e2e_cashier2',
        email: 'cashier2@hairavenue.local',
        fullName: 'E2E Cashier Two',
        passwordHash: cashier2Hash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    cashier2Id = c2.id;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: c2.id, roleId: cashierRole.id } },
      update: {},
      create: { userId: c2.id, roleId: cashierRole.id },
    });

    const c2LoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'e2e_cashier2', password: TEST_CASHIER2_PASSWORD });
    cashier2AccessToken = c2LoginRes.body.data.accessToken;

    // 4. Setup Manager
    const managerHash = await argon2.hash(TEST_MANAGER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const mgr = await prisma.userAccount.upsert({
      where: { username: 'e2e_manager' },
      update: { passwordHash: managerHash, isActive: true, isPasswordChangeRequired: false },
      create: {
        username: 'e2e_manager',
        email: 'manager@hairavenue.local',
        fullName: 'E2E Salon Manager',
        passwordHash: managerHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    managerId = mgr.id;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: mgr.id, roleId: managerRole.id } },
      update: {},
      create: { userId: mgr.id, roleId: managerRole.id },
    });

    const mgrLoginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'e2e_manager', password: TEST_MANAGER_PASSWORD });
    managerAccessToken = mgrLoginRes.body.data.accessToken;

    // 5. Clean up any open sessions in the database so tests start with a clean state
    await prisma.cashDrawerSession.updateMany({
      where: { status: 'OPEN' },
      data: {
        status: 'CLOSED',
        closedAt: new Date(),
        closedById: adminLoginRes.body.data.user.id,
        expectedClosingCash: 0,
        actualCountedCash: 0,
        cashVariance: 0,
        closingNotes: 'Closed by test setup',
      },
    });
  });

  afterAll(async () => {
    // Clean up test sessions created during test
    await prisma.cashDrawerMovement.deleteMany({
      where: {
        session: {
          openedById: { in: [cashier1Id, cashier2Id, managerId] },
        },
      },
    });
    await prisma.cashDrawerSession.deleteMany({
      where: {
        openedById: { in: [cashier1Id, cashier2Id, managerId] },
      },
    });

    await prisma.$disconnect();
    await app.close();
  });

  let testSessionId: string;
  let testSessionNumber: string;

  describe('1. Current Session Initial Status', () => {
    it('GET /cash-drawer/current should report hasActiveSession: false initially', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.hasActiveSession).toBe(false);
      expect(res.body.data.session).toBeNull();
    });
  });

  describe('2. Open Drawer Session & Invariants', () => {
    it('POST /cash-drawer/open should reject negative opening cash with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/open')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({ openingCash: -250 })
        .expect(400);

      expect(res.body.success).toBe(false);
    });

    it('POST /cash-drawer/open should successfully open session with manual float for Cashier 1', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/open')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({ openingCash: 5000, notes: 'Morning cash float' })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.sessionNumber).toMatch(/^CDS-\d{5}$/);
      expect(res.body.data.drawerCode).toBe('MAIN');
      expect(res.body.data.status).toBe('OPEN');
      expect(res.body.data.openingCash).toBe(5000);
      expect(res.body.data.openedBy.id).toBe(cashier1Id);

      testSessionId = res.body.data.id;
      testSessionNumber = res.body.data.sessionNumber;
    });

    it('POST /cash-drawer/open should enforce single active session globally with 409 Conflict', async () => {
      // Cashier 2 attempts to open a second session while Cashier 1 has an active session
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/open')
        .set('Authorization', `Bearer ${cashier2AccessToken}`)
        .send({ openingCash: 10000 })
        .expect(409);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('active cash drawer session is already open');
    });

    it('GET /cash-drawer/current should now report hasActiveSession: true with active session details', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/current')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.data.hasActiveSession).toBe(true);
      expect(res.body.data.session.id).toBe(testSessionId);
      expect(res.body.data.session.balance.expectedCash).toBe(5000);
      expect(res.body.data.session.balance.movementCount).toBe(0);
    });
  });

  describe('3. Real-Time Balance & Cash Movements Ledger', () => {
    it('GET /cash-drawer/balance should return initial balance equal to opening float', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/balance')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.data.openingCash).toBe(5000);
      expect(res.body.data.totalCashIn).toBe(0);
      expect(res.body.data.totalCashOut).toBe(0);
      expect(res.body.data.totalCashDrop).toBe(0);
      expect(res.body.data.expectedCash).toBe(5000);
    });

    it('POST /cash-drawer/movements should successfully record CASH_IN with positive signedAmount', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_IN',
          amount: 2500,
          reason: 'Additional change coins float',
          reference: 'COIN-BAG-1',
          idempotencyKey: 'idemp-key-coin-001',
        })
        .expect(201);

      expect(res.body.data.movementNumber).toMatch(/^CDM-\d{5}$/);
      expect(res.body.data.type).toBe('CASH_IN');
      expect(res.body.data.amount).toBe(2500);
      expect(res.body.data.signedAmount).toBe(2500);
      expect(res.body.data.operator.id).toBe(cashier1Id);
    });

    it('POST /cash-drawer/movements should return existing record on duplicate idempotency key', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_IN',
          amount: 2500,
          reason: 'Additional change coins float',
          reference: 'COIN-BAG-1',
          idempotencyKey: 'idemp-key-coin-001',
        })
        .expect(201);

      expect(res.body.data.amount).toBe(2500);
      expect(res.body.data.signedAmount).toBe(2500);
    });

    it('POST /cash-drawer/movements should enforce overdraw protection on excessive CASH_OUT with 400 Bad Request', async () => {
      // Opening = 5000, Cash In = 2500 -> Available = 7500. Attempt 10000
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_OUT',
          amount: 10000,
          reason: 'Excessive payout attempt',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Insufficient funds in cash drawer');
    });

    it('POST /cash-drawer/movements should successfully record valid CASH_OUT with negative signedAmount', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_OUT',
          amount: 1500,
          reason: 'Emergency courier payment',
          reference: 'RCPT-0981',
        })
        .expect(201);

      expect(res.body.data.type).toBe('CASH_OUT');
      expect(res.body.data.amount).toBe(1500);
      expect(res.body.data.signedAmount).toBe(-1500);
    });

    it('POST /cash-drawer/movements should successfully record CASH_DROP transferring cash to safe', async () => {
      // Available = 5000 + 2500 - 1500 = 6000. Drop 3000 to safe.
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_DROP',
          amount: 3000,
          reason: 'Mid-day safe deposit transfer',
          reference: 'SAFE-ENV-01',
        })
        .expect(201);

      expect(res.body.data.type).toBe('CASH_DROP');
      expect(res.body.data.amount).toBe(3000);
      expect(res.body.data.signedAmount).toBe(-3000);
    });

    it('GET /cash-drawer/balance should accurately report expected cash: 5000 + 2500 - 1500 - 3000 = 3000', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/balance')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.data.openingCash).toBe(5000);
      expect(res.body.data.totalCashIn).toBe(2500);
      expect(res.body.data.totalCashOut).toBe(1500);
      expect(res.body.data.totalCashDrop).toBe(3000);
      expect(res.body.data.expectedCash).toBe(3000);
      expect(res.body.data.movementCount).toBe(3);
    });
  });

  describe('4. Closing Ownership, Reconciliation & Discrepancies', () => {
    it('POST /cash-drawer/close should reject ordinary close by different cashier with 403 Forbidden', async () => {
      // Opened by Cashier 1, attempted ordinary close by Cashier 2
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/close')
        .set('Authorization', `Bearer ${cashier2AccessToken}`)
        .send({ actualCountedCash: 3000 })
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Only the opening cashier');
    });

    it('POST /cash-drawer/close should successfully close session by opening cashier with shortage calculation', async () => {
      // Expected = 3000. Counted = 2950 -> shortage of -50
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/close')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          actualCountedCash: 2950,
          closingNotes: 'Shortage of LKR 50 noted in petty coins',
        })
        .expect(200);

      expect(res.body.data.status).toBe('CLOSED');
      expect(res.body.data.openingCash).toBe(5000);
      expect(res.body.data.expectedCash).toBe(3000);
      expect(res.body.data.actualCountedCash).toBe(2950);
      expect(res.body.data.cashVariance).toBe(-50);
      expect(res.body.data.varianceStatus).toBe('SHORTAGE');
      expect(res.body.data.isManagerOverride).toBe(false);
      expect(res.body.data.closedBy.id).toBe(cashier1Id);
      expect(res.body.data.movements).toHaveLength(3);
    });

    it('POST /cash-drawer/movements should reject new movements on closed session with 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/movements')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({
          type: 'CASH_IN',
          amount: 500,
          reason: 'Post-close attempt',
        })
        .expect(409);

      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('No active cash drawer session is open');
    });

    it('GET /cash-drawer/sessions/:id/reconciliation should return permanent reconciliation statement', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/cash-drawer/sessions/${testSessionId}/reconciliation`)
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.data.sessionId).toBe(testSessionId);
      expect(res.body.data.sessionNumber).toBe(testSessionNumber);
      expect(res.body.data.status).toBe('CLOSED');
      expect(res.body.data.cashVariance).toBe(-50);
      expect(res.body.data.varianceStatus).toBe('SHORTAGE');
    });
  });

  describe('5. Manager Emergency Override Workflow & No Auto Carry-Forward', () => {
    let secondSessionId: string;

    it('POST /cash-drawer/open should allow opening a new session with independent float (no carry-forward)', async () => {
      // Previous closing was 2950. New session opens with 8000.
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/open')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .send({ openingCash: 8000, notes: 'Evening shift float' })
        .expect(201);

      expect(res.body.data.openingCash).toBe(8000);
      expect(res.body.data.status).toBe('OPEN');
      secondSessionId = res.body.data.id;
    });

    it('POST /cash-drawer/manager-close should reject override with short justification (< 5 chars)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/manager-close')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          actualCountedCash: 8000,
          overrideReason: 'sick',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      const msg = Array.isArray(res.body.message) ? res.body.message.join(' ') : res.body.message;
      expect(msg).toContain('at least 5 characters');
    });

    it('POST /cash-drawer/manager-close should successfully close Cashier 1 session via Manager override', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/cash-drawer/manager-close')
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({
          actualCountedCash: 8000,
          overrideReason: 'Cashier Kasun taken ill suddenly, manager emergency takeover and count',
          closingNotes: 'Drawer reconciled balanced by salon manager',
        })
        .expect(200);

      expect(res.body.data.status).toBe('CLOSED');
      expect(res.body.data.isManagerOverride).toBe(true);
      expect(res.body.data.overrideReason).toBe(
        'Cashier Kasun taken ill suddenly, manager emergency takeover and count',
      );
      expect(res.body.data.openedBy.id).toBe(cashier1Id);
      expect(res.body.data.closedBy.id).toBe(managerId);
      expect(res.body.data.overrideManager.id).toBe(managerId);
      expect(res.body.data.cashVariance).toBe(0);
      expect(res.body.data.varianceStatus).toBe('BALANCED');
    });

    it('GET /cash-drawer/sessions should list historical sessions with pagination and filters', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cash-drawer/sessions?limit=10&page=1')
        .set('Authorization', `Bearer ${cashier1AccessToken}`)
        .expect(200);

      expect(res.body.data.data.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.total).toBeGreaterThanOrEqual(2);
    });
  });
});
