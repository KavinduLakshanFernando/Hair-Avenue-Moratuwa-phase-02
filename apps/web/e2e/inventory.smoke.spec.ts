import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Retail Inventory Management Flow', () => {
  test('navigates to retail inventory, views KPI metrics, interacts with catalog, category, and adjustment dialogs', async ({
    page,
  }) => {

    // Mock refresh endpoint (initially not logged in)
    await page.route('**/api/v1/auth/refresh', async (route) => {
      await route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    });

    // Mock login endpoint with full inventory permissions
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          accessToken: 'mock-jwt-token-for-e2e',
          expiresIn: 900,
          user: {
            id: 'mock-stockkeeper-uuid',
            username: 'stockkeeper',
            email: 'stockkeeper@hairavenue.com',
            fullName: 'Kasun Stockkeeper',
            isActive: true,
            roles: ['STOCK_KEEPER'],
            permissions: [
              'products.read',
              'products.create',
              'products.update',
              'products.manage_status',
              'products.manage_prices',
              'product_categories.read',
              'product_categories.manage',
              'inventory.read',
              'inventory.view_movements',
              'inventory.opening_stock',
              'inventory.adjust',
              'inventory.stock_count',
            ],
            createdAt: new Date().toISOString(),
          },
        },
      });
    });

    // Mock health endpoint
    await page.route('**/api/v1/health', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          status: 'OK',
          service: 'Hair Avenue Salon Management API',
          environment: 'test',
          uptime: 100,
          timestamp: new Date().toISOString(),
          database: { status: 'UP', latencyMs: 2, message: 'Connected' },
        },
      });
    });

    const mockDashboardSummary = {
      totalSkus: 12,
      inStockSkus: 9,
      lowStockSkus: 2,
      outOfStockSkus: 1,
      totalUnitsInStock: 245,
      disclaimer:
        'Total units represent aggregate physical quantities across all SKUs and must not be interpreted as an inventory financial valuation (TBD-011).',
      lowStockProducts: [],
      recentMovements: [],
    };

    const mockCategories = [
      {
        id: 'cat-1',
        name: 'Hair Shampoos',
        description: 'Professional cleansing shampoos',
        isActive: true,
        productCount: 8,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'cat-2',
        name: 'Styling Waxes',
        description: 'Men pomades and matte clay',
        isActive: true,
        productCount: 4,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const mockProducts = [
      {
        id: 'prod-1',
        sku: 'SHAM-001',
        barcode: '8901234567890',
        name: "L'Oréal Expert Absolut Repair Shampoo 250ml",
        category: { id: 'cat-1', name: 'Hair Shampoos' },
        brand: "L'Oréal",
        description: 'Restructuring shampoo',
        unitOfMeasure: 'BOTTLE',
        sellingPrice: 4500.0,
        costPrice: 3200.0,
        minStockLevel: 5,
        currentStock: 25,
        isLowStock: false,
        isOutOfStock: false,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'prod-2',
        sku: 'WAX-002',
        barcode: '8909876543210',
        name: 'Uppercut Deluxe Matt Clay 100g',
        category: { id: 'cat-2', name: 'Styling Waxes' },
        brand: 'Uppercut',
        unitOfMeasure: 'TIN',
        sellingPrice: 3800.0,
        minStockLevel: 4,
        currentStock: 3,
        isLowStock: true,
        isOutOfStock: false,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const mockMovements = [
      {
        id: 'mov-1',
        movementNumber: 'MOV-00001',
        productId: 'prod-1',
        product: { id: 'prod-1', sku: 'SHAM-001', name: "L'Oréal Expert Absolut Repair Shampoo 250ml" },
        movementType: 'OPENING_STOCK',
        quantity: 25,
        quantityDelta: 25,
        balanceBefore: 0,
        balanceAfter: 25,
        sourceType: 'OPENING_STOCK',
        reason: 'Initial salon intake at system launch',
        operator: { id: 'op-1', username: 'stockkeeper', fullName: 'Kasun Stockkeeper' },
        createdAt: new Date().toISOString(),
      },
    ];

    // Route mocks
    await page.route('**/api/v1/inventory/dashboard', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: mockDashboardSummary,
      });
    });

    await page.route('**/api/v1/product-categories*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: mockCategories,
      });
    });

    await page.route('**/api/v1/products/lookup*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: mockProducts[0],
      });
    });

    await page.route('**/api/v1/products?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: mockProducts,
          total: mockProducts.length,
          page: 1,
          limit: 15,
          totalPages: 1,
        },
      });
    });

    await page.route('**/api/v1/products', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: mockProducts,
          total: mockProducts.length,
          page: 1,
          limit: 15,
          totalPages: 1,
        },
      });
    });

    await page.route('**/api/v1/inventory/movements*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: mockMovements,
          total: 1,
          page: 1,
          limit: 50,
          totalPages: 1,
        },
      });
    });

    // 1. Visit App & Login
    await page.goto('/login');
    await page.fill('input#username', 'stockkeeper');
    await page.fill('input#password', 'ValidPass123!');
    await page.click('button[type="submit"]');

    // 2. Navigate to Retail Inventory via Sidebar
    await expect(page.locator('text=Retail Inventory')).toBeVisible();
    await page.click('text=Retail Inventory');

    await expect(page).toHaveURL(/.*inventory/);
    await expect(page.locator('h1')).toContainText('Retail Inventory Master');

    // 3. Verify Summary Metric Cards
    await expect(page.locator('text=Registered SKUs')).toBeVisible();
    await expect(page.getByText('12', { exact: true })).toBeVisible();
    await expect(page.locator('text=Physical Units In Stock')).toBeVisible();
    await expect(page.getByText('245', { exact: true })).toBeVisible();
    await expect(page.locator('text=Low Stock Alerts')).toBeVisible();
    await expect(page.locator('text=Out of Stock SKUs')).toBeVisible();

    // 4. Verify Catalog Table rendered
    await expect(page.locator('text=SHAM-001')).toBeVisible();
    await expect(page.locator('text=L\'Oréal Expert Absolut Repair Shampoo 250ml')).toBeVisible();
    await expect(page.locator('text=LKR 4500.00')).toBeVisible();
    await expect(page.locator('text=WAX-002')).toBeVisible();
    await expect(page.locator('text=3 (Low)')).toBeVisible();

    // 5. Test Barcode Scanner Bar
    const barcodeInput = page.locator('input[placeholder*="Scan barcode"]');
    await expect(barcodeInput).toBeVisible();
    await barcodeInput.fill('8901234567890');
    await page.click('button:has-text("Scan / Lookup")');
    await expect(page.locator('text=Manage Stock')).toBeVisible();

    // 6. Test Switching to Categories Tab
    await page.click('button:has-text("Product Categories")');
    await expect(page.getByRole('cell', { name: 'Hair Shampoos' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Styling Waxes' })).toBeVisible();

    // 7. Test Switching to Movement Ledger Tab
    await page.click('button:has-text("Movement Ledger")');
    await expect(page.locator('text=MOV-00001')).toBeVisible();
    await expect(page.locator('text=OPENING_STOCK')).toBeVisible();
    await expect(page.locator('text=+25')).toBeVisible();

    // 8. Test Add Product Dialog Modal
    await page.click('button:has-text("Add Product (SKU)")');
    await expect(page.locator('text=Add New Retail Product')).toBeVisible();
    await expect(page.locator('input[placeholder="e.g. SHAM-001"]')).toBeVisible();
    await page.click('button:has-text("Cancel")');
    await expect(page.locator('text=Add New Retail Product')).not.toBeVisible();

    // 9. Test New Category Dialog Modal
    await page.click('button:has-text("New Category")');
    await expect(page.locator('text=Create Product Category')).toBeVisible();
    await expect(page.locator('input[placeholder*="Hair Shampoos"]')).toBeVisible();
    await page.click('button:has-text("Cancel")');
    await expect(page.locator('text=Create Product Category')).not.toBeVisible();
  });
});
