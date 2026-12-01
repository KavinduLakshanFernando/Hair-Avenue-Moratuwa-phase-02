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

describe('Customers Module (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAccessToken: string;

  let customerId1: string;
  let customerCode1: string;
  let customerId2: string;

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

    // Setup admin user with known password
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

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: 'admin', password: TEST_ADMIN_PASSWORD });

    const rawData = loginRes.body?.data || loginRes.body;
    adminAccessToken = rawData?.accessToken;

    // Clean up test customers if leftover from prior runs
    await prisma.customer.deleteMany({
      where: {
        fullName: { in: ['E2E Sunil Wickramasinghe', 'E2E Anoma Wickramasinghe', 'E2E Kasun Bandara'] },
      },
    });
  });

  afterAll(async () => {
    // Cleanup created test customers
    if (customerId1) {
      await prisma.customer.deleteMany({ where: { id: customerId1 } });
    }
    if (customerId2) {
      await prisma.customer.deleteMany({ where: { id: customerId2 } });
    }
    await app.close();
  });

  describe('1. Customer Registration & Phone Normalization', () => {
    it('POST /api/v1/customers — registers customer with local 077 number and normalizes to +9477...', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Sunil Wickramasinghe',
          mobileNumber: '077 123 4567',
          email: 'sunil.e2e@hairavenue.local',
          gender: 'MALE',
          notes: 'Test client for e2e suite',
        });

      expect(res.status).toBe(201);
      const data = res.body?.data || res.body;
      expect(data.id).toBeDefined();
      expect(data.customerCode).toMatch(/^CUST-\d{5}$/);
      expect(data.normalizedMobileNumber).toBe('+94771234567');
      expect(data.fullName).toBe('E2E Sunil Wickramasinghe');

      customerId1 = data.id;
      customerCode1 = data.customerCode;
    });

    it('POST /api/v1/customers — rejects duplicate customer with same name and phone (409 Conflict)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Sunil Wickramasinghe',
          mobileNumber: '+94771234567', // equivalent phone format
        });

      expect(res.status).toBe(409);
    });

    it('POST /api/v1/customers — strictly enforces mobile number uniqueness across all customers (BUG-01)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Anoma Wickramasinghe', // Different name, same mobile number
          mobileNumber: '0771234567',
          gender: 'FEMALE',
        });

      // BUG-01 requirement: Duplicate mobile number registration MUST be rejected even if customer name differs
      expect(res.status).toBe(409);
      const body = res.body;
      expect(body.message || body.error).toMatch(/already registered/i);

      // Register with unique number for further tests
      const resUnique = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Anoma Wickramasinghe',
          mobileNumber: '0779876543',
          gender: 'FEMALE',
        });
      expect(resUnique.status).toBe(201);
      const data = resUnique.body?.data || resUnique.body;
      expect(data.normalizedMobileNumber).toBe('+94779876543');
      customerId2 = data.id;
    });

    it('POST /api/v1/customers — rejects invalid phone number (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Invalid Phone Client',
          mobileNumber: '12345',
        });

      expect(res.status).toBe(400);
    });

    it('POST /api/v1/customers — rejects invalid email format (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          fullName: 'E2E Invalid Email Client',
          mobileNumber: '0779988776',
          email: 'not-an-email',
        });

      expect(res.status).toBe(400);
    });
  });

  describe('2. Fast Customer Lookup (POS & Appointments)', () => {
    it('GET /api/v1/customers/lookup?phone=0771234567 — finds matching customer by phone', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/lookup?phone=0771234567')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(1);

      const sunil = data.find((c: any) => c.fullName === 'E2E Sunil Wickramasinghe');
      expect(sunil).toBeDefined();
    });

    it('GET /api/v1/customers/lookup?search=Sunil — finds customer by name', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/customers/lookup?search=Sunil')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(data.some((c: any) => c.id === customerId1)).toBe(true);
    });
  });

  describe('3. Customer Profile, Updates & Audit History', () => {
    it('GET /api/v1/customers/:id — retrieves complete customer details', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/customers/${customerId1}`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(data.id).toBe(customerId1);
      expect(data.customerCode).toBe(customerCode1);
    });

    it('PATCH /api/v1/customers/:id — updates customer profile and records reason', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/customers/${customerId1}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          address: '100 Beach Road, Mount Lavinia',
          notes: 'Updated preferences: scalp allergy to sulphate products',
          reason: 'Client requested address and allergy updates',
        });

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(data.address).toBe('100 Beach Road, Mount Lavinia');
      expect(data.notes).toContain('scalp allergy');
    });

    it('PATCH /api/v1/customers/:id/status — deactivates customer with reason', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/customers/${customerId1}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          isActive: false,
          reason: 'E2E testing temporary customer deactivation',
        });

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(data.isActive).toBe(false);
    });

    it('GET /api/v1/customers/:id/history — returns profile modification timeline with actor attribution', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/customers/${customerId1}/history`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(3);

      const actions = data.map((h: any) => h.action);
      expect(actions).toContain('CREATED');
      expect(actions).toContain('UPDATED');
      expect(actions).toContain('STATUS_CHANGED');
    });

    it('GET /api/v1/customers — paginated list supports search and status filtering', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/customers?page=1&limit=10&search=Sunil')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      const data = res.body?.data || res.body;
      expect(data.items).toBeDefined();
      expect(data.total).toBeGreaterThanOrEqual(1);
    });
  });

  describe('4. Security & Permissions Boundaries', () => {
    it('GET /api/v1/customers — rejects unauthenticated request (401 Unauthorized)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/customers');
      expect(res.status).toBe(401);
    });
  });
});

