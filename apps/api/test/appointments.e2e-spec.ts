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

describe('Appointments Module (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAccessToken: string;

  let testCustomerId: string;
  let testSectionId: string;
  let testServiceId: string;
  let testStylistId1: string;
  let testStylistId2: string;
  let testAppointmentId: string;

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
      update: { passwordHash, isActive: true, isPasswordChangeRequired: false },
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
      .send({
        username: 'admin',
        password: TEST_ADMIN_PASSWORD,
      })
      .expect(200);

    const rawData = loginRes.body?.data || loginRes.body;
    adminAccessToken = rawData?.accessToken;

    // 1. Setup canonical Gents section
    const gentsSection = await prisma.section.upsert({
      where: { code: 'GENTS' },
      update: { isActive: true },
      create: {
        code: 'GENTS',
        name: 'Gents Section',
        description: "Men's grooming",
        isSystem: true,
        isActive: true,
      },
    });
    testSectionId = gentsSection.id;

    // 2. Setup category and service
    const category = await prisma.serviceCategory.upsert({
      where: {
        sectionId_name: {
          sectionId: testSectionId,
          name: 'E2E Hair Cuts',
        },
      },
      update: { isActive: true },
      create: {
        sectionId: testSectionId,
        name: 'E2E Hair Cuts',
        isActive: true,
      },
    });

    const service = await prisma.service.upsert({
      where: { serviceCode: 'SRV-APT-E2E-001' },
      update: { isActive: true, price: 1500, durationMinutes: 45 },
      create: {
        serviceCode: 'SRV-APT-E2E-001',
        name: 'E2E Classic Haircut',
        price: 1500,
        durationMinutes: 45,
        sectionId: testSectionId,
        categoryId: category.id,
        isActive: true,
      },
    });
    testServiceId = service.id;

    // 3. Setup Hairdresser designation and stylists
    const designation = await prisma.employeeDesignation.upsert({
      where: { name: 'Senior Hairdresser' },
      update: { canPerformServices: true, isActive: true },
      create: {
        name: 'Senior Hairdresser',
        description: 'Lead stylist',
        canPerformServices: true,
        isActive: true,
      },
    });

    const stylist1 = await prisma.employee.upsert({
      where: { employeeCode: 'EMP-APT-E2E-01' },
      update: { isActive: true },
      create: {
        employeeCode: 'EMP-APT-E2E-01',
        fullName: 'E2E Performer One',
        phone: '0771112233',
        designationId: designation.id,
        isActive: true,
        sectionAssignments: {
          create: { sectionId: testSectionId },
        },
      },
    });
    testStylistId1 = stylist1.id;

    // Ensure section assignment exists
    await prisma.employeeSectionAssignment.upsert({
      where: {
        employeeId_sectionId: {
          employeeId: testStylistId1,
          sectionId: testSectionId,
        },
      },
      update: {},
      create: {
        employeeId: testStylistId1,
        sectionId: testSectionId,
      },
    });

    const stylist2 = await prisma.employee.upsert({
      where: { employeeCode: 'EMP-APT-E2E-02' },
      update: { isActive: true },
      create: {
        employeeCode: 'EMP-APT-E2E-02',
        fullName: 'E2E Performer Two',
        phone: '0772223344',
        designationId: designation.id,
        isActive: true,
        sectionAssignments: {
          create: { sectionId: testSectionId },
        },
      },
    });
    testStylistId2 = stylist2.id;

    await prisma.employeeSectionAssignment.upsert({
      where: {
        employeeId_sectionId: {
          employeeId: testStylistId2,
          sectionId: testSectionId,
        },
      },
      update: {},
      create: {
        employeeId: testStylistId2,
        sectionId: testSectionId,
      },
    });

    // 4. Setup customer
    const customer = await prisma.customer.upsert({
      where: { customerCode: 'CUST-APT-E2E-01' },
      update: { isActive: true },
      create: {
        customerCode: 'CUST-APT-E2E-01',
        fullName: 'E2E Customer One',
        mobileNumber: '0778889900',
        normalizedMobileNumber: '+94778889900',
        isActive: true,
      },
    });
    testCustomerId = customer.id;

    // Clean up any test appointments from previous runs
    await prisma.appointment.deleteMany({
      where: { customerId: testCustomerId },
    });
  });

  afterAll(async () => {
    if (testCustomerId) {
      await prisma.appointment.deleteMany({
        where: { customerId: testCustomerId },
      });
    }
    await app.close();
  });

  describe('POST /api/v1/appointments — Scheduling & Conflict Engine', () => {
    it('should create an appointment and sequence service intervals', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          customerId: testCustomerId,
          sectionId: testSectionId,
          appointmentDate: '2026-11-20',
          startTime: '2026-11-20T10:00:00.000Z',
          services: [
            {
              serviceId: testServiceId,
              performerId: testStylistId1,
              durationMinutes: 45,
              notes: 'Clean razor cut',
            },
          ],
          notes: 'Test VIP appointment',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      const apt = res.body.data;
      testAppointmentId = apt.id;
      expect(apt.id).toBeDefined();
      expect(apt.appointmentNumber).toMatch(/^APT-\d{5}$/);
      expect(apt.status).toBe('BOOKED');
      expect(apt.totalDurationMinutes).toBe(45);
      expect(apt.services).toHaveLength(1);
      expect(apt.services[0].price).toBe('1500.00');
      expect(apt.services[0].startTime).toBe('2026-11-20T10:00:00.000Z');
      expect(apt.services[0].endTime).toBe('2026-11-20T10:45:00.000Z');

      testAppointmentId = apt.id;
    });

    it('should reject overlapping appointment for the same stylist with 409 Conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          customerId: testCustomerId,
          sectionId: testSectionId,
          appointmentDate: '2026-11-20',
          startTime: '2026-11-20T10:15:00.000Z', // Overlaps 10:00 - 10:45
          services: [
            {
              serviceId: testServiceId,
              performerId: testStylistId1,
              durationMinutes: 45,
            },
          ],
        })
        .expect(409);

      expect(res.body.message).toContain('already scheduled for appointment');
    });

    it('should permit appointment at the exact same time for a different stylist', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          customerId: testCustomerId,
          sectionId: testSectionId,
          appointmentDate: '2026-11-20',
          startTime: '2026-11-20T10:00:00.000Z',
          services: [
            {
              serviceId: testServiceId,
              performerId: testStylistId2, // Stylist 2 is free!
              durationMinutes: 45,
            },
          ],
        })
        .expect(201);

      expect(res.body.success).toBe(true);
    });

    it('should permit back-to-back appointment for Stylist 1 starting at 10:45', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          customerId: testCustomerId,
          sectionId: testSectionId,
          appointmentDate: '2026-11-20',
          startTime: '2026-11-20T10:45:00.000Z', // Back-to-back, starts exactly when previous ends
          services: [
            {
              serviceId: testServiceId,
              performerId: testStylistId1,
              durationMinutes: 45,
            },
          ],
        })
        .expect(201);

      expect(res.body.success).toBe(true);
    });
  });

  describe('GET /api/v1/appointments/calendar & List Queries', () => {
    it('should return appointments within calendar date range', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/appointments/calendar')
        .query({
          startDate: '2026-11-20T00:00:00.000Z',
          endDate: '2026-11-20T23:59:59.999Z',
          sectionId: testSectionId,
        })
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });

    it('should list paginated appointments with customer filter', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/appointments')
        .query({
          customerId: testCustomerId,
          page: 1,
          limit: 10,
        })
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data.total).toBeGreaterThanOrEqual(1);
    });
  });

  describe('PATCH /api/v1/appointments/:id/reschedule', () => {
    it('should reschedule appointment to a new date and time', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${testAppointmentId}/reschedule`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({
          newStartTime: '2026-11-21T14:00:00.000Z',
          newAppointmentDate: '2026-11-21',
          reason: 'Customer requested reschedule',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.startTime).toBe('2026-11-21T14:00:00.000Z');
      expect(res.body.data.endTime).toBe('2026-11-21T14:45:00.000Z');
    });
  });

  describe('PATCH /api/v1/appointments/:id/status & Transitions', () => {
    it('should transition status from BOOKED to CONFIRMED to CHECKED_IN', async () => {
      // 1. To CONFIRMED
      const res1 = await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${testAppointmentId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ status: 'CONFIRMED', reason: 'Customer phoned' })
        .expect(200);
      expect(res1.body.data.status).toBe('CONFIRMED');

      // 2. To CHECKED_IN
      const res2 = await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${testAppointmentId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ status: 'CHECKED_IN' })
        .expect(200);
      expect(res2.body.data.status).toBe('CHECKED_IN');
    });

    it('should reject invalid transition jumping from CHECKED_IN to COMPLETED', async () => {
      await request(app.getHttpServer())
        .patch(`/api/v1/appointments/${testAppointmentId}/status`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ status: 'COMPLETED' })
        .expect(400);
    });
  });

  describe('POST /api/v1/appointments/:id/cancel', () => {
    it('should cancel appointment with a reason', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/appointments/${testAppointmentId}/cancel`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .send({ reason: 'Emergency cancellation by client' })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('CANCELLED');
      expect(res.body.data.cancellationReason).toBe('Emergency cancellation by client');
    });
  });

  describe('GET /api/v1/appointments/:id/history', () => {
    it('should return complete modification history audit log', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/appointments/${testAppointmentId}/history`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const history = res.body.data;
      expect(Array.isArray(history)).toBe(true);
      expect(history.length).toBeGreaterThanOrEqual(3);

      const changeTypes = history.map((h: any) => h.changeType);
      expect(changeTypes).toContain('CREATED');
      expect(changeTypes).toContain('RESCHEDULED');
      expect(changeTypes).toContain('CANCELLED');
    });
  });

  describe('Security & Access Control Enforcement', () => {
    it('should reject unauthenticated requests with 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/appointments')
        .expect(401);
    });
  });
});
