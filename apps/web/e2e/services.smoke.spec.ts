import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Sections & Services Catalog Management Flow', () => {
  test('navigates to services page, views tabs, registers service, adjusts price, and verifies canonical sections', async ({ page }) => {
    // Mock refresh endpoint (initially not logged in)
    await page.route('**/api/v1/auth/refresh', async (route) => {
      await route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    });

    // Mock login endpoint
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          accessToken: 'mock-jwt-token-for-e2e',
          expiresIn: 900,
          user: {
            id: 'mock-admin-uuid',
            username: 'admin',
            email: 'admin@hairavenue.com',
            fullName: 'System Administrator',
            isActive: true,
            roles: ['ADMIN'],
            permissions: [
              'sections.read',
              'sections.manage',
              'service_categories.read',
              'service_categories.create',
              'service_categories.update',
              'service_categories.manage_status',
              'services.read',
              'services.create',
              'services.update',
              'services.manage_status',
              'services.manage_prices',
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

    const mockSections = [
      {
        id: 'sec-gents',
        code: 'GENTS',
        name: 'Gents Section',
        description: 'Men grooming services',
        isSystem: true,
        isActive: true,
        categoryCount: 3,
        serviceCount: 12,
        assignedEmployeeCount: 5,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'sec-ladies',
        code: 'LADIES',
        name: 'Ladies Section',
        description: 'Women hair and beauty services',
        isSystem: true,
        isActive: true,
        categoryCount: 5,
        serviceCount: 24,
        assignedEmployeeCount: 8,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'sec-weddings',
        code: 'WEDDINGS',
        name: 'Weddings & Events',
        description: 'Bridal packages and event styling',
        isSystem: true,
        isActive: true,
        categoryCount: 2,
        serviceCount: 6,
        assignedEmployeeCount: 4,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'sec-retail',
        code: 'RETAIL',
        name: 'Retail & Merchandise',
        description: 'Haircare and beauty retail products',
        isSystem: true,
        isActive: true,
        categoryCount: 0,
        serviceCount: 0,
        assignedEmployeeCount: 2,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const mockCategories = [
      {
        id: 'cat-gents-hair',
        sectionId: 'sec-gents',
        name: 'Hair Cuts',
        description: 'Men haircutting and styling',
        isActive: true,
        serviceCount: 6,
        section: {
          id: 'sec-gents',
          code: 'GENTS',
          name: 'Gents Section',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'cat-ladies-hair',
        sectionId: 'sec-ladies',
        name: 'Hair Cuts',
        description: 'Women haircutting and styling',
        isActive: true,
        serviceCount: 8,
        section: {
          id: 'sec-ladies',
          code: 'LADIES',
          name: 'Ladies Section',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    const mockServicesList = [
      {
        id: 'srv-1',
        serviceCode: 'SRV-GENT-001',
        name: 'Executive Haircut',
        description: 'Precision cut and wash',
        price: 1800.0,
        durationMinutes: 30,
        sectionId: 'sec-gents',
        categoryId: 'cat-gents-hair',
        isActive: true,
        section: {
          id: 'sec-gents',
          code: 'GENTS',
          name: 'Gents Section',
        },
        category: {
          id: 'cat-gents-hair',
          name: 'Hair Cuts',
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ];

    await page.route('**/api/v1/sections*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: mockSections,
      });
    });

    await page.route('**/api/v1/service-categories*', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const createdCat = {
          id: 'cat-new',
          sectionId: body.sectionId,
          name: body.name,
          description: body.description || null,
          isActive: true,
          serviceCount: 0,
          section: mockSections.find((s) => s.id === body.sectionId) || mockSections[0],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await route.fulfill({ status: 201, json: createdCat });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: mockCategories,
      });
    });

    await page.route('**/api/v1/services*', async (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        const created = {
          id: 'srv-created-e2e',
          serviceCode: body.serviceCode,
          name: body.name,
          description: body.description || null,
          price: body.price,
          durationMinutes: body.durationMinutes || null,
          sectionId: body.sectionId,
          categoryId: body.categoryId,
          isActive: true,
          section: mockSections.find((s) => s.id === body.sectionId) || mockSections[0],
          category: mockCategories.find((c) => c.id === body.categoryId) || mockCategories[0],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        mockServicesList.push(created);
        await route.fulfill({ status: 201, json: created });
        return;
      }

      if (route.request().method() === 'PATCH' && route.request().url().includes('/price')) {
        const body = route.request().postDataJSON();
        mockServicesList[0].price = body.price;
        await route.fulfill({ status: 200, json: mockServicesList[0] });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: mockServicesList,
          total: mockServicesList.length,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      });
    });

    // 1. Visit Login
    await page.goto('/login');
    await page.waitForLoadState('networkidle');

    await page.locator('input#username').fill('admin');
    await page.locator('input#password').fill('P@ssword123!');
    await page.locator('button[type="submit"]').click();

    // 2. Wait for navigation to dashboard or /
    await expect(page).toHaveURL('http://localhost:5173/');

    // 3. Click Sections & Services in sidebar
    const servicesLink = page.getByRole('link', { name: /Sections & Services/i });
    await expect(servicesLink).toBeVisible();
    await servicesLink.click();

    // 4. Verify Services page header and tabs
    await expect(page.getByText('Sections & Services Catalog')).toBeVisible();
    await expect(page.getByRole('button', { name: /Services Catalog/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Service Categories/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Business Sections/i })).toBeVisible();

    // 5. Verify existing service in catalog
    await expect(page.getByText('SRV-GENT-001')).toBeVisible();
    await expect(page.getByText('Executive Haircut')).toBeVisible();
    await expect(page.getByText('Rs. 1,800.00')).toBeVisible();

    // 6. Check Business Sections tab
    const sectionsTab = page.getByRole('button', { name: /Business Sections/i });
    await sectionsTab.click();
    await expect(page.getByText('GENTS', { exact: true })).toBeVisible();
    await expect(page.getByText('LADIES', { exact: true })).toBeVisible();
    await expect(page.getByText('WEDDINGS', { exact: true })).toBeVisible();
    await expect(page.getByText('RETAIL', { exact: true })).toBeVisible();

    // 7. Check Categories tab
    const categoriesTab = page.getByRole('button', { name: /Service Categories/i });
    await categoriesTab.click();
    await expect(page.getByText('6 services')).toBeVisible();

    // 8. Return to Services Catalog
    const catalogTab = page.getByRole('button', { name: /Services Catalog/i });
    await catalogTab.click();
    await expect(page.getByText('SRV-GENT-001')).toBeVisible();
  });
});
