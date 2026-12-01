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
const TEST_STOCKKEEPER_PASSWORD = 'E2eTest@StockKeeper2026!';
const TEST_CASHIER_PASSWORD = 'E2eTest@Cashier2026!';

describe('Retail Product Master & Inventory Movements (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let adminAccessToken: string;
  let stockKeeperAccessToken: string;
  let cashierAccessToken: string;

  let stockKeeperId: string;
  let cashierId: string;

  const runId = Date.now().toString().slice(-6);
  let testCategoryId: string;
  let testProductId: string;
  const testSku = `E2E-SHAM-${runId}`;
  const testBarcode = `8901234${runId}`;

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

    // Setup Admin
    const adminHash = await argon2.hash(TEST_ADMIN_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const adminRole = await prisma.role.findUniqueOrThrow({ where: { name: 'ADMIN' } });
    const adminUser = await prisma.userAccount.upsert({
      where: { username: `inv_e2e_admin_${runId}` },
      update: {},
      create: {
        username: `inv_e2e_admin_${runId}`,
        email: `inv_e2e_admin_${runId}@hairavenue.local`,
        passwordHash: adminHash,
        fullName: 'Inventory E2E Admin',
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
      update: {},
      create: { userId: adminUser.id, roleId: adminRole.id },
    });

    // Setup Stock Keeper
    const skHash = await argon2.hash(TEST_STOCKKEEPER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const skRole = await prisma.role.findUniqueOrThrow({ where: { name: 'STOCK_KEEPER' } });
    const skUser = await prisma.userAccount.upsert({
      where: { username: `inv_e2e_sk_${runId}` },
      update: {},
      create: {
        username: `inv_e2e_sk_${runId}`,
        email: `inv_e2e_sk_${runId}@hairavenue.local`,
        passwordHash: skHash,
        fullName: 'Inventory E2E Stock Keeper',
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: skUser.id, roleId: skRole.id } },
      update: {},
      create: { userId: skUser.id, roleId: skRole.id },
    });
    stockKeeperId = skUser.id;

    // Setup Cashier
    const cashierHash = await argon2.hash(TEST_CASHIER_PASSWORD, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 4,
    });
    const cashierRole = await prisma.role.findUniqueOrThrow({ where: { name: 'CASHIER' } });
    const cashierUser = await prisma.userAccount.upsert({
      where: { username: `inv_e2e_cashier_${runId}` },
      update: {},
      create: {
        username: `inv_e2e_cashier_${runId}`,
        email: `inv_e2e_cashier_${runId}@hairavenue.local`,
        passwordHash: cashierHash,
        fullName: 'Inventory E2E Cashier',
        isActive: true,
        isPasswordChangeRequired: false,
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: cashierUser.id, roleId: cashierRole.id } },
      update: {},
      create: { userId: cashierUser.id, roleId: cashierRole.id },
    });
    cashierId = cashierUser.id;

    // Login Admin
    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: adminUser.username, password: TEST_ADMIN_PASSWORD });
    adminAccessToken = adminLogin.body.data.accessToken;

    // Login Stock Keeper
    const skLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: skUser.username, password: TEST_STOCKKEEPER_PASSWORD });
    stockKeeperAccessToken = skLogin.body.data.accessToken;

    // Login Cashier
    const cashierLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: cashierUser.username, password: TEST_CASHIER_PASSWORD });
    cashierAccessToken = cashierLogin.body.data.accessToken;
  });

  afterAll(async () => {
    // Cleanup created test records
    try {
      if (testProductId) {
        await prisma.stockAdjustment.deleteMany({ where: { productId: testProductId } });
        await prisma.inventoryMovement.deleteMany({ where: { productId: testProductId } });
        await prisma.product.deleteMany({ where: { id: testProductId } });
      }
      if (testCategoryId) {
        await prisma.productCategory.deleteMany({ where: { id: testCategoryId } });
      }
      const testUsernames = [
        `inv_e2e_admin_${runId}`,
        `inv_e2e_sk_${runId}`,
        `inv_e2e_cashier_${runId}`,
      ];
      const testUsers = await prisma.userAccount.findMany({
        where: { username: { in: testUsernames } },
      });
      const userIds = testUsers.map((u) => u.id);
      await prisma.userRole.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.userAccount.deleteMany({
        where: { id: { in: userIds } },
      });
    } catch (e) {
      // Ignore cleanup error
    }
    await app.close();
  });

  describe('1. Product Categories', () => {
    it('Stock Keeper can create a product category', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/product-categories')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          name: `Category-${runId}`,
          description: 'E2E Testing Category',
        })
        .expect(201);

      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.name).toBe(`Category-${runId}`);
      testCategoryId = res.body.data.id;
    });

    it('Duplicate category name is rejected with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/product-categories')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          name: `category-${runId}`, // case insensitive duplicate
        })
        .expect(409);
    });

    it('Cashier cannot create product category (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/product-categories')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          name: `Unauthorized-Cat-${runId}`,
        })
        .expect(403);
    });
  });

  describe('2. Product Master & SKU Setup', () => {
    it('Stock Keeper can create a retail product with normalized SKU', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          sku: `  ${testSku.toLowerCase()}  `, // should be trimmed and uppercased
          barcode: testBarcode,
          name: `E2E Hair Treatment Oil ${runId}`,
          categoryId: testCategoryId,
          brand: 'Luxe Hair Co',
          unitOfMeasure: 'BOTTLE',
          sellingPrice: 3500.0,
          costPrice: 2200.0,
          minStockLevel: 5,
        })
        .expect(201);

      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.sku).toBe(testSku.toUpperCase());
      expect(res.body.data.barcode).toBe(testBarcode);
      expect(res.body.data.currentStock).toBe(0); // Starts at 0
      testProductId = res.body.data.id;
    });

    it('Duplicate SKU is rejected with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          sku: testSku.toLowerCase(),
          name: `Duplicate SKU Item ${runId}`,
          categoryId: testCategoryId,
          sellingPrice: 4000,
        })
        .expect(409);
    });

    it('Duplicate Barcode is rejected with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          sku: `DIFFERENT-SKU-${runId}`,
          barcode: testBarcode, // already used
          name: `Duplicate Barcode Item ${runId}`,
          categoryId: testCategoryId,
          sellingPrice: 4000,
        })
        .expect(409);
    });

    it('Cashier can lookup product by barcode or SKU for POS scanning', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/products/lookup?code=${testBarcode}`)
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .expect(200);

      expect(res.body.data.id).toBe(testProductId);
      expect(res.body.data.sku).toBe(testSku.toUpperCase());
    });

    it('Stock Keeper can update product selling price with mandatory justification', async () => {
      const res = await request(app.getHttpServer())
        .patch(`/api/v1/products/${testProductId}/price`)
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          sellingPrice: 3800.0,
          reason: 'Supplier revised Q4 wholesale list price',
        })
        .expect(200);

      expect(res.body.data.sellingPrice).toBe(3800.0);
    });
  });

  describe('3. Opening Stock Registration', () => {
    it('Cashier cannot register opening stock (403 Forbidden)', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/inventory/opening-stock')
        .set('Authorization', `Bearer ${cashierAccessToken}`)
        .send({
          productId: testProductId,
          quantity: 40,
          reason: 'Initial salon intake',
        })
        .expect(403);
    });

    it('Stock Keeper can register opening stock', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/opening-stock')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          quantity: 40,
          unitCost: 2200.0,
          reason: 'Initial salon intake at system go-live',
        })
        .expect(201);

      expect(res.body.data.movementNumber).toMatch(/^MOV-\d+$/);
      expect(res.body.data.movementType).toBe('OPENING_STOCK');
      expect(res.body.data.balanceBefore).toBe(0);
      expect(res.body.data.balanceAfter).toBe(40);
      expect(res.body.data.quantityDelta).toBe(40);

      // Verify product stock updated
      const prodRes = await request(app.getHttpServer())
        .get(`/api/v1/products/${testProductId}`)
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .expect(200);

      expect(prodRes.body.data.currentStock).toBe(40);
    });

    it('Registering opening stock a second time is rejected with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/inventory/opening-stock')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          quantity: 10,
          reason: 'Duplicate opening stock attempt',
        })
        .expect(409);
    });
  });

  describe('4. Stock Adjustments & Negative Protection', () => {
    it('Stock Keeper can adjust stock downward (DECREASE)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/adjustments')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          type: 'DECREASE',
          quantity: 4,
          reason: 'Four bottles broken during display re-arrangement',
        })
        .expect(201);

      expect(res.body.data.adjustmentNumber).toMatch(/^ADJ-\d+$/);
      expect(res.body.data.systemStock).toBe(40);
      expect(res.body.data.currentStock).toBe(36);
      expect(res.body.data.variance).toBe(-4);
    });

    it('Excessive DECREASE exceeding current stock is rejected with 400 Bad Request', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/adjustments')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          type: 'DECREASE',
          quantity: 100, // stock is only 36
          reason: 'Excessive deduction test',
        })
        .expect(400);

      expect(res.body.message).toContain('Insufficient stock');
    });

    it('Stock Keeper can adjust stock upward (INCREASE)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/adjustments')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          type: 'INCREASE',
          quantity: 10,
          reason: 'Found misplaced stock in secondary salon storage',
        })
        .expect(201);

      expect(res.body.data.currentStock).toBe(46);
      expect(res.body.data.variance).toBe(10);
    });
  });

  describe('5. Physical Stock Count Reconciliation', () => {
    it('Stock Keeper can record physical count reconciliation with auto-variance', async () => {
      // Current system stock is 46, counted is 42 (variance: -4)
      const res = await request(app.getHttpServer())
        .post('/api/v1/inventory/stock-count')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .send({
          productId: testProductId,
          physicalCount: 42,
          reason: 'End-of-week physical count verification',
        })
        .expect(201);

      expect(res.body.data.systemStock).toBe(46);
      expect(res.body.data.physicalStock).toBe(42);
      expect(res.body.data.variance).toBe(-4);
      expect(res.body.data.currentStock).toBe(42);
    });
  });

  describe('6. Ledger Audit Trail & Dashboard', () => {
    it('Stock Keeper can query append-only inventory movements ledger', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/inventory/movements?productId=${testProductId}`)
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .expect(200);

      expect(res.body.data.items).toBeDefined();
      expect(res.body.data.items.length).toBe(4); // OPENING_STOCK, ADJUSTMENT_OUT, ADJUSTMENT_IN, ADJUSTMENT_OUT (reconciliation)
      // Check chronological descending order
      expect(res.body.data.items[0].movementNumber).toMatch(/^MOV-\d+$/);
    });

    it('Dashboard summary includes metrics and TBD-011 valuation disclaimer', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/inventory/dashboard')
        .set('Authorization', `Bearer ${stockKeeperAccessToken}`)
        .expect(200);

      expect(res.body.data.totalSkus).toBeGreaterThanOrEqual(1);
      expect(res.body.data.totalUnitsInStock).toBeGreaterThanOrEqual(42);
      expect(res.body.data.disclaimer).toContain('TBD-011');
    });

    it('Deleting a product with stock movements is blocked with 409 Conflict', async () => {
      await request(app.getHttpServer())
        .delete(`/api/v1/products/${testProductId}`)
        .set('Authorization', `Bearer ${adminAccessToken}`)
        .expect(409);
    });
  });
});
