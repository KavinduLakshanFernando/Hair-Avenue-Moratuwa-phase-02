import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { PrismaService } from '../src/database/prisma.service';
import { GrnStatus, InventoryType, ProductType, SupplierStatus } from '@prisma/client';

const TEST_ADMIN_PASSWORD = 'E2eTest@Admin2026!';

describe('Goods Received Note (GRN) & Serialized Barcodes (e2e integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let adminAccessToken: string;

  const runId = Date.now().toString().slice(-6);
  let testSupplierId: string;
  let testCategoryId: string;
  let testBrandId: string;
  let testRetailProductId: string;
  let testSalonProductId: string;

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

    // Setup Admin User
    const adminHash = await argon2.hash(TEST_ADMIN_PASSWORD, { type: argon2.argon2id });
    const adminUser = await prisma.userAccount.upsert({
      where: { username: `grn_admin_${runId}` },
      update: { passwordHash: adminHash, isActive: true },
      create: {
        username: `grn_admin_${runId}`,
        email: `grn_admin_${runId}@hairavenue.local`,
        fullName: 'GRN E2E Test Admin',
        passwordHash: adminHash,
        isActive: true,
      },
    });

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    if (adminRole) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: adminUser.id, roleId: adminRole.id },
        },
        update: {},
        create: { userId: adminUser.id, roleId: adminRole.id },
      });
    }

    // Login Admin
    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ username: `grn_admin_${runId}`, password: TEST_ADMIN_PASSWORD })
      .expect(200);

    adminAccessToken = loginRes.body.data.accessToken;

    // Create Test Supplier
    const supplier = await prisma.supplier.create({
      data: {
        supplierCode: `SUP-E2E-${runId}`,
        name: `L'Oréal Professional E2E ${runId}`,
        phone: '0771234567',
        status: SupplierStatus.ACTIVE,
        creditPeriodDays: 30,
      },
    });
    testSupplierId = supplier.id;

    // Create Test Category
    const category = await prisma.productCategory.create({
      data: {
        categoryCode: parseInt(runId.slice(-4), 10) || 8888,
        name: `Hair Care Category E2E ${runId}`,
        isActive: true,
      },
    });
    testCategoryId = category.id;

    // Create Test Brand
    const brand = await prisma.retailBrand.create({
      data: {
        brandCode: parseInt(runId.slice(-4), 10) || 7777,
        name: `Kérastase Paris E2E ${runId}`,
        isActive: true,
      },
    });
    testBrandId = brand.id;

    // Create Test Product 1: RETAIL
    const retailProduct = await prisma.product.create({
      data: {
        sku: `RET-KER-${runId}`,
        name: `Kérastase Bain Satin Shampoo ${runId}`,
        productType: ProductType.RETAIL,
        categoryId: testCategoryId,
        brandId: testBrandId,
        retailProductCode: parseInt(runId.slice(-4), 10) || 6666,
        sellingPrice: 8500.0,
        costPrice: 5000.0,
        currentStock: 0,
        retailStock: 0,
        dayToDayStock: 0,
        colorLabStock: 0,
        isActive: true,
      },
    });
    testRetailProductId = retailProduct.id;

    // Create Test Product 2: SALON_USE / DAY_TO_DAY
    const salonProduct = await prisma.product.create({
      data: {
        sku: `SAL-COND-${runId}`,
        name: `Salon Bulk Conditioner 5L ${runId}`,
        productType: ProductType.SALON_USE,
        categoryId: testCategoryId,
        brandId: testBrandId,
        sellingPrice: 0.0,
        costPrice: 12000.0,
        currentStock: 0,
        retailStock: 0,
        dayToDayStock: 0,
        colorLabStock: 0,
        isActive: true,
      },
    });
    testSalonProductId = salonProduct.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Phase 1: POST /api/v1/grns creates a Draft GRN with multi-product line items', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/grns')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        supplierId: testSupplierId,
        supplierInvoiceNumber: `INV-KER-${runId}`,
        receivedDate: '2026-11-26',
        notes: 'Monthly salon delivery',
        items: [
          {
            productId: testRetailProductId,
            inventoryType: InventoryType.RETAIL,
            quantityReceived: 4,
            unitCost: 5200.0,
            batchCode: `LOT-KER-${runId}`,
            expiryDate: '2028-10-31',
            notes: 'Retail display bottles',
          },
          {
            productId: testSalonProductId,
            inventoryType: InventoryType.DAY_TO_DAY,
            quantityReceived: 2,
            unitCost: 11500.0,
            batchCode: `LOT-SAL-${runId}`,
            expiryDate: '2027-05-31',
            notes: 'Backwash station stock',
          },
        ],
      })
      .expect(201);

    expect(res.body.success).toBe(true);
    const grn = res.body.data;
    expect(grn.grnNumber).toMatch(/^GRN-\d{5}$/);
    expect(grn.status).toBe(GrnStatus.DRAFT);
    expect(grn.items.length).toBe(2);
    // Total calculation: (4 * 5200) + (2 * 11500) = 20800 + 23000 = 43800
    expect(grn.totalAmount).toBe(43800);

    // Assert inventory untouched in draft state
    const retailProd = await prisma.product.findUnique({ where: { id: testRetailProductId } });
    expect(retailProd?.currentStock).toBe(0);
    expect(retailProd?.retailStock).toBe(0);

    const unitsCount = await prisma.retailInventoryUnit.count({ where: { grnId: grn.id } });
    expect(unitsCount).toBe(0);
  });

  it('Phase 2: POST /api/v1/grns/:id/confirm posts stock, mints structured barcodes for RETAIL, and updates quantities for DAY_TO_DAY', async () => {
    // 1. Create a fresh draft
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/grns')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        supplierId: testSupplierId,
        supplierInvoiceNumber: `BILL-${runId}-001`,
        items: [
          {
            productId: testRetailProductId,
            inventoryType: InventoryType.RETAIL,
            quantityReceived: 3,
            unitCost: 5000.0,
            batchCode: `LOT-R-${runId}`,
          },
          {
            productId: testSalonProductId,
            inventoryType: InventoryType.DAY_TO_DAY,
            quantityReceived: 1,
            unitCost: 12000.0,
            batchCode: `LOT-D-${runId}`,
          },
        ],
      })
      .expect(201);

    const grnId = draftRes.body.data.id;
    const idempotencyKey = `e2e-idem-${runId}`;

    // 2. Confirm GRN
    const confirmRes = await request(app.getHttpServer())
      .post(`/api/v1/grns/${grnId}/confirm`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        idempotencyKey,
        createSupplierInvoice: false,
      })
      .expect(201);

    expect(confirmRes.body.success).toBe(true);
    const confirmed = confirmRes.body.data;
    expect(confirmed.status).toBe(GrnStatus.CONFIRMED);
    expect(confirmed.confirmedAt).toBeTruthy();

    // 3. Verify Retail Product Stock & Minted Units
    const updatedRetailProd = await prisma.product.findUnique({ where: { id: testRetailProductId } });
    expect(updatedRetailProd?.currentStock).toBe(3);
    expect(updatedRetailProd?.retailStock).toBe(3);

    const retailUnits = await prisma.retailInventoryUnit.findMany({
      where: { grnId },
      orderBy: { unitSequence: 'asc' },
    });
    expect(retailUnits.length).toBe(3);

    for (const unit of retailUnits) {
      expect(unit.productId).toBe(testRetailProductId);
      expect(unit.lifecycle).toBe('UNVERIFIED');
      expect(unit.barcodeFormat).toBe('STRUCTURED');
      // Format: CATEGORY-BRAND-PRODUCT-SEQUENCE
      expect(unit.unitBarcode).toMatch(/^\d{4}-\d{4}-\d{4}-\d{6}$/);
      expect(Number(unit.purchaseCostSnapshot)).toBe(5000);
      expect(unit.batchCode).toBe(`LOT-R-${runId}`);
    }

    // 4. Verify Salon Product Stock & Invariants
    const updatedSalonProd = await prisma.product.findUnique({ where: { id: testSalonProductId } });
    expect(updatedSalonProd?.currentStock).toBe(1);
    expect(updatedSalonProd?.dayToDayStock).toBe(1);
    expect(updatedSalonProd?.retailStock).toBe(0);

    const salonUnitsCount = await prisma.retailInventoryUnit.count({
      where: { grnId, productId: testSalonProductId },
    });
    // ZERO serialized physical units for salon-use items (preserving quantity-only model)
    expect(salonUnitsCount).toBe(0);

    // 5. Verify Inventory Movement Records
    const movements = await prisma.inventoryMovement.findMany({ where: { grnId } });
    expect(movements.length).toBe(2);
    expect(movements.every((m) => m.movementType === 'GRN_RECEIPT')).toBe(true);

    // 6. Test Idempotency: re-sending the same confirmation returns existing record without duplicating stock
    const reConfirmRes = await request(app.getHttpServer())
      .post(`/api/v1/grns/${grnId}/confirm`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        idempotencyKey,
        createSupplierInvoice: false,
      })
      .expect(201);

    expect(reConfirmRes.body.data.id).toBe(grnId);

    // Verify stock did not double-increment
    const recheckedRetailProd = await prisma.product.findUnique({ where: { id: testRetailProductId } });
    expect(recheckedRetailProd?.currentStock).toBe(3);
    expect(recheckedRetailProd?.retailStock).toBe(3);
  });

  it('Phase 3: Optional Accounts Payable Integration creates SupplierInvoice only when requested', async () => {
    // 1. Create a draft with supplierInvoiceNumber
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/grns')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        supplierId: testSupplierId,
        supplierInvoiceNumber: `AP-BILL-${runId}`,
        items: [
          {
            productId: testRetailProductId,
            inventoryType: InventoryType.RETAIL,
            quantityReceived: 2,
            unitCost: 5000.0,
          },
        ],
      })
      .expect(201);

    const grnId = draftRes.body.data.id;

    // 2. Confirm with createSupplierInvoice: true
    await request(app.getHttpServer())
      .post(`/api/v1/grns/${grnId}/confirm`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        createSupplierInvoice: true,
        supplierInvoiceDueDate: '2026-12-26',
      })
      .expect(201);

    // 3. Verify SupplierInvoice in AP ledger
    const supplierInvoice = await prisma.supplierInvoice.findFirst({
      where: { grnId },
    });
    expect(supplierInvoice).toBeTruthy();
    expect(supplierInvoice?.invoiceNumber).toBe(`AP-BILL-${runId}`);
    expect(Number(supplierInvoice?.totalAmount)).toBe(10000.0);
    expect(Number(supplierInvoice?.outstandingAmount)).toBe(10000.0);
    expect(supplierInvoice?.status).toBe('UNPAID');
  });

  it('Phase 4: Draft Cancellation cancels GRN and leaves stock untouched', async () => {
    const draftRes = await request(app.getHttpServer())
      .post('/api/v1/grns')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        supplierId: testSupplierId,
        items: [
          {
            productId: testRetailProductId,
            inventoryType: InventoryType.RETAIL,
            quantityReceived: 10,
            unitCost: 5000.0,
          },
        ],
      })
      .expect(201);

    const grnId = draftRes.body.data.id;

    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/grns/${grnId}/cancel`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Shipment rejected due to water damage' })
      .expect(201);

    expect(cancelRes.body.data.status).toBe(GrnStatus.CANCELLED);

    // Verify it cannot be confirmed after cancellation
    await request(app.getHttpServer())
      .post(`/api/v1/grns/${grnId}/confirm`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({})
      .expect(409);
  });
});
