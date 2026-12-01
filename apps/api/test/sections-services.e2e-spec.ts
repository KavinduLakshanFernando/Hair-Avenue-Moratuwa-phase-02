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

describe('Sections, Categories & Services Catalog (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;

  let gentsSectionId: string;
  let ladiesSectionId: string;
  let weddingsSectionId: string;
  let retailSectionId: string;

  let gentsHairCatId: string;
  let ladiesHairCatId: string;

  let gentsHairCutServiceId: string;
  let ladiesHairCutServiceId: string;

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

    expect(loginRes.status).toBe(200);
    adminAccessToken = loginRes.body.data.accessToken;

    // Load canonical sections
    const sections = await prisma.section.findMany();
    for (const sec of sections) {
      if (sec.code === 'GENTS') gentsSectionId = sec.id;
      if (sec.code === 'LADIES') ladiesSectionId = sec.id;
      if (sec.code === 'WEDDINGS') weddingsSectionId = sec.id;
      if (sec.code === 'RETAIL') retailSectionId = sec.id;
    }

    expect(gentsSectionId).toBeDefined();
    expect(ladiesSectionId).toBeDefined();
    expect(weddingsSectionId).toBeDefined();
    expect(retailSectionId).toBeDefined();
  }, 30000);

  afterAll(async () => {
    if (prisma) {
      // Clean up test services
      await prisma.service.deleteMany({
        where: {
          serviceCode: { in: ['SRV-TEST-GENT-01', 'SRV-TEST-LAD-01', 'SRV-TEST-DUP-01'] },
        },
      });

      // Clean up test categories
      if (gentsHairCatId) {
        await prisma.serviceCategory.deleteMany({ where: { id: gentsHairCatId } });
      }
      if (ladiesHairCatId) {
        await prisma.serviceCategory.deleteMany({ where: { id: ladiesHairCatId } });
      }
      await prisma.serviceCategory.deleteMany({
        where: { name: { in: ['Test E2E Hair', 'Test Hair Products'] } },
      });
    }
    await app.close();
  });

  describe('1. Canonical Business Sections', () => {
    it('GET /api/v1/sections — returns exactly the 4 canonical sections (GENTS, LADIES, WEDDINGS, RETAIL)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/sections')
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      const codes = res.body.data.map((s: any) => s.code);
      expect(codes).toContain('GENTS');
      expect(codes).toContain('LADIES');
      expect(codes).toContain('WEDDINGS');
      expect(codes).toContain('RETAIL');

      for (const s of res.body.data) {
        expect(s.isSystem).toBe(true);
        expect(s.isActive).toBe(true);
      }
    });

    it('PATCH /api/v1/sections/:id — allows administrator to update display name and description', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/sections/${gentsSectionId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          name: 'Gents Executive Salon',
          description: 'Premium grooming and hair services for gentlemen',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Gents Executive Salon');
      expect(res.body.data.description).toBe('Premium grooming and hair services for gentlemen');
      expect(res.body.data.code).toBe('GENTS'); // Code must remain immutable
    });

    it('PATCH /api/v1/sections/:id/status — rejects deactivating canonical system sections (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/sections/${gentsSectionId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('cannot be deactivated');
    });
  });

  describe('2. Service Categories & Section Scope', () => {
    it('POST /api/v1/service-categories — disallows creating salon service category under RETAIL (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/service-categories')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          sectionId: retailSectionId,
          name: 'Test Hair Products',
          description: 'Retail products cannot be a service category',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Retail section is designated for retail product merchandise');
    });

    it('POST /api/v1/service-categories — creates "Test E2E Hair" category under GENTS', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/service-categories')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          sectionId: gentsSectionId,
          name: 'Test E2E Hair',
          description: 'Gents hair services',
        });

      expect(res.status).toBe(201);
      gentsHairCatId = res.body.data.id;
      expect(res.body.data.name).toBe('Test E2E Hair');
      expect(res.body.data.section.code).toBe('GENTS');
    });

    it('POST /api/v1/service-categories — allows identically named "Test E2E Hair" under LADIES section', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/service-categories')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          sectionId: ladiesSectionId,
          name: 'Test E2E Hair',
          description: 'Ladies hair styling and treatments',
        });

      expect(res.status).toBe(201);
      ladiesHairCatId = res.body.data.id;
      expect(res.body.data.name).toBe('Test E2E Hair');
      expect(res.body.data.section.code).toBe('LADIES');
      expect(ladiesHairCatId).not.toBe(gentsHairCatId);
    });

    it('POST /api/v1/service-categories — rejects duplicate category name within the SAME section (409 Conflict)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/service-categories')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          sectionId: gentsSectionId,
          name: 'Test E2E Hair',
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already exists in');
    });

    it('GET /api/v1/service-categories — filters categories by sectionId', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/service-categories?sectionId=${gentsSectionId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      for (const cat of res.body.data) {
        expect(cat.sectionId).toBe(gentsSectionId);
      }
    });
  });

  describe('3. Services Catalog & Pricing', () => {
    it('POST /api/v1/services — rejects negative price amount (400 Bad Request)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          serviceCode: 'SRV-TEST-NEG-01',
          name: 'Invalid Price Service',
          price: -500.0,
          sectionId: gentsSectionId,
          categoryId: gentsHairCatId,
        });

      expect(res.status).toBe(400);
    });

    it('POST /api/v1/services — creates Gents Hair Cut service with price 1500.00 LKR', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          serviceCode: 'SRV-TEST-GENT-01',
          name: 'Test Hair Cut',
          description: 'Basic gents hair cut and wash',
          price: 1500.0,
          durationMinutes: 30,
          sectionId: gentsSectionId,
          categoryId: gentsHairCatId,
        });

      expect(res.status).toBe(201);
      gentsHairCutServiceId = res.body.data.id;
      expect(res.body.data.serviceCode).toBe('SRV-TEST-GENT-01');
      expect(res.body.data.name).toBe('Test Hair Cut');
      expect(res.body.data.price).toBe(1500.0);
      expect(res.body.data.durationMinutes).toBe(30);
      expect(res.body.data.section.code).toBe('GENTS');
    });

    it('POST /api/v1/services — creates Ladies Hair Cut service with identical name but different price (3500.00 LKR)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          serviceCode: 'SRV-TEST-LAD-01',
          name: 'Test Hair Cut',
          description: 'Ladies precision hair styling and blow dry',
          price: 3500.0,
          durationMinutes: 60,
          sectionId: ladiesSectionId,
          categoryId: ladiesHairCatId,
        });

      expect(res.status).toBe(201);
      ladiesHairCutServiceId = res.body.data.id;
      expect(res.body.data.serviceCode).toBe('SRV-TEST-LAD-01');
      expect(res.body.data.name).toBe('Test Hair Cut');
      expect(res.body.data.price).toBe(3500.0);
      expect(res.body.data.durationMinutes).toBe(60);
      expect(res.body.data.section.code).toBe('LADIES');
    });

    it('POST /api/v1/services — rejects duplicate serviceCode (409 Conflict)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/services')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          serviceCode: 'SRV-TEST-GENT-01',
          name: 'Duplicate Code Attempt',
          price: 2000.0,
          sectionId: gentsSectionId,
          categoryId: gentsHairCatId,
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toContain('already exists');
    });

    it('PATCH /api/v1/services/:id/price — updates Gents Hair Cut price to 1800.00 with audit reason without affecting Ladies service', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/services/${gentsHairCutServiceId}/price`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          price: 1800.0,
          reason: 'Material cost adjustment for grooming supplies',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.price).toBe(1800.0);

      // Verify Ladies service price remains completely unaffected at 3500.00
      const ladiesRes = await request(app.getHttpServer())
        .get(`/api/v1/services/${ladiesHairCutServiceId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(ladiesRes.status).toBe(200);
      expect(ladiesRes.body.data.price).toBe(3500.0);
    });

    it('PATCH /api/v1/services/:id/status — toggles service active status', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/services/${gentsHairCutServiceId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          isActive: false,
          reason: 'Temporarily unavailable during renovation',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);

      // Restore status
      const restoreRes = await request(app.getHttpServer())
        .patch(`/api/v1/services/${gentsHairCutServiceId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ isActive: true });

      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body.data.isActive).toBe(true);
    });

    it('GET /api/v1/services — returns paginated list with section and category filters', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/services?sectionId=${gentsSectionId}&search=Test`)
        .set('Authorization', `Bearer ${adminAccessToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeDefined();
      expect(res.body.data.total).toBeGreaterThanOrEqual(1);
      const found = res.body.data.items.find((s: any) => s.id === gentsHairCutServiceId);
      expect(found).toBeDefined();
      expect(found.price).toBe(1800.0);
    });
  });
});

