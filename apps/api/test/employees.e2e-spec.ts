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

describe('Employees Module (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let hairdresserDesignationId: string;
  let seniorHairdresserDesignationId: string;
  let createdEmployeeId: string;
  let createdTestUserId: string;
  let customDesignationId: string;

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

    // Set known admin password
    const passwordHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });

    await prisma.userAccount.upsert({
      where: { username: 'admin' },
      update: { passwordHash, isActive: true },
      create: {
        username: 'admin',
        email: 'admin@hairavenue.local',
        fullName: 'System Administrator',
        passwordHash,
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });

    // Login as admin
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: TEST_ADMIN_PASSWORD });

    expect(loginRes.status).toBe(200);
    adminAccessToken = loginRes.body.data.accessToken;

    // Retrieve initial designations
    const hairdresserDesig = await prisma.employeeDesignation.findFirst({
      where: { name: 'Hairdresser' },
    });
    hairdresserDesignationId = hairdresserDesig!.id;

    const seniorDesig = await prisma.employeeDesignation.findFirst({
      where: { name: 'Senior Hairdresser' },
    });
    seniorHairdresserDesignationId = seniorDesig!.id;
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      // Clean up test employee
      if (createdEmployeeId) {
        await prisma.employeeDesignationHistory.deleteMany({
          where: { employeeId: createdEmployeeId },
        });
        await prisma.employee.deleteMany({
          where: { id: createdEmployeeId },
        });
      }

      // Clean up any test employees with EMP-TEST code
      await prisma.employeeDesignationHistory.deleteMany({
        where: { employee: { employeeCode: { startsWith: 'EMP-TEST' } } },
      });
      await prisma.employee.deleteMany({
        where: { employeeCode: { startsWith: 'EMP-TEST' } },
      });

      // Clean up custom designation
      if (customDesignationId) {
        await prisma.employeeDesignation.deleteMany({
          where: { id: customDesignationId },
        });
      }

      // Clean up test user
      if (createdTestUserId) {
        await prisma.userRole.deleteMany({
          where: { userId: createdTestUserId },
        });
        await prisma.userAccount.deleteMany({
          where: { id: createdTestUserId },
        });
      }
    }
    await app.close();
  });

  describe('Designation Management', () => {
    it('GET /api/v1/designations — lists all designations including seeded Hairdresser', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/designations')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      const names = res.body.data.map((d: any) => d.name);
      expect(names).toContain('Hairdresser');
      expect(names).toContain('Senior Hairdresser');
      expect(names).toContain('Cashier');
    });

    it('POST /api/v1/designations — creates a custom designation', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/designations')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          name: 'E2E Colorist',
          description: 'Hair coloring and balayage specialist',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('E2E Colorist');
      customDesignationId = res.body.data.id;
    });

    it('POST /api/v1/designations — rejects duplicate designation name with 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/designations')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          name: 'E2E Colorist',
          description: 'Duplicate title',
        });

      expect(res.status).toBe(409);
    });

    it('PATCH /api/v1/designations/:id/status — toggles active status', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/designations/${customDesignationId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);

      // Re-activate
      await request(app.getHttpServer())
        .patch(`/api/v1/designations/${customDesignationId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ isActive: true });
    });
  });

  describe('Employee Lifecycle & Hairdresser Designation', () => {
    it('POST /api/v1/employees — creates employee with Hairdresser designation', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/employees')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          employeeCode: 'EMP-TEST-001',
          fullName: 'Kasun Bandara',
          phone: '+94771112233',
          email: 'kasun.b@hairavenue.local',
          address: '42 Galle Face, Colombo 03',
          joinDate: '2026-02-01',
          designationId: hairdresserDesignationId,
          assignedSections: ['GENTS', 'LADIES'],
          notes: 'Precision styling specialist',
        });

      expect(res.status).toBe(201);
      const data = res.body.data;
      expect(data.employeeCode).toBe('EMP-TEST-001');
      expect(data.fullName).toBe('Kasun Bandara');
      expect(data.designation.name).toBe('Hairdresser');
      expect(data.linkedUserAccount).toBeNull(); // No login account created automatically
      expect(data.designationHistory).toHaveLength(1);
      expect(data.designationHistory[0].designation.name).toBe('Hairdresser');

      createdEmployeeId = data.id;
    });

    it('POST /api/v1/employees — rejects duplicate employee code with 409', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/employees')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          employeeCode: 'EMP-TEST-001',
          fullName: 'Another Kasun',
          phone: '+94779998877',
          designationId: hairdresserDesignationId,
        });

      expect(res.status).toBe(409);
    });

    it('POST /api/v1/employees — rejects invalid section enum with 400', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/employees')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          employeeCode: 'EMP-TEST-002',
          fullName: 'Invalid Section Staff',
          phone: '+94779998877',
          designationId: hairdresserDesignationId,
          assignedSections: ['INVALID_SECTION'],
        });

      expect(res.status).toBe(400);
    });

    it('GET /api/v1/employees — lists employees with search and filters', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/employees?search=Bandara')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].employeeCode).toBe('EMP-TEST-001');
    });

    it('GET /api/v1/employees/hairdressers — returns performing stylists', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/employees/hairdressers')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      const codes = res.body.data.map((h: any) => h.employeeCode);
      expect(codes).toContain('EMP-TEST-001');
    });

    it('PATCH /api/v1/employees/:id — promotes employee and records career history', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/employees/${createdEmployeeId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          designationId: seniorHairdresserDesignationId,
          designationChangeReason: 'Promoted to Senior Hairdresser after excellence review',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.designation.name).toBe('Senior Hairdresser');
      expect(res.body.data.designationHistory).toHaveLength(2);
    });

    it('GET /api/v1/employees/:id/history — returns career transition timeline', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/employees/${createdEmployeeId}/history`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].designation.name).toBe('Senior Hairdresser');
      expect(res.body.data[0].previousDesignation.name).toBe('Hairdresser');
      expect(res.body.data[0].reason).toContain('Promoted');
    });
  });

  describe('UserAccount Linking (1-to-1 Mapping)', () => {
    it('links an existing user account to the employee', async () => {
      // Create a test user account
      const createUserRes = await request(app.getHttpServer())
        .post('/api/v1/users')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          username: 'e2e_stylist_user',
          email: 'stylist.user@hairavenue.local',
          fullName: 'Kasun Login Account',
          password: 'StylistPassword123!',
          roles: ['HAIRDRESSER'],
        });

      expect(createUserRes.status).toBe(201);
      createdTestUserId = createUserRes.body.data.id;

      // Link to employee
      const linkRes = await request(app.getHttpServer())
        .patch(`/api/v1/employees/${createdEmployeeId}/link-account`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ userId: createdTestUserId });

      expect(linkRes.status).toBe(200);
      expect(linkRes.body.data.linkedUserAccount).toBeDefined();
      expect(linkRes.body.data.linkedUserAccount.username).toBe('e2e_stylist_user');
    });

    it('unlinks the user account when userId is null', async () => {
      const unlinkRes = await request(app.getHttpServer())
        .patch(`/api/v1/employees/${createdEmployeeId}/link-account`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ userId: null });

      expect(unlinkRes.status).toBe(200);
      expect(unlinkRes.body.data.linkedUserAccount).toBeNull();
    });
  });

  describe('Status Management & Hairdresser Query Filtering', () => {
    it('PATCH /api/v1/employees/:id/status — deactivates employee and removes from hairdressers query', async () => {
      const toggleRes = await request(app.getHttpServer())
        .patch(`/api/v1/employees/${createdEmployeeId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          isActive: false,
          reason: 'Personal leave of absence',
        });

      expect(toggleRes.status).toBe(200);
      expect(toggleRes.body.data.isActive).toBe(false);

      // Verify inactive hairdresser is excluded from active hairdressers query
      const hairdressersRes = await request(app.getHttpServer())
        .get('/api/v1/employees/hairdressers')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(hairdressersRes.status).toBe(200);
      const codes = hairdressersRes.body.data.map((h: any) => h.employeeCode);
      expect(codes).not.toContain('EMP-TEST-001');
    });

    it('requires authentication for employee endpoints', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/employees');
      expect(res.status).toBe(401);
    });
  });
});

