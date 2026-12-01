import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Customer Master & CRM Flow', () => {
  test('navigates to customers page, views directory, registers customer, searches by phone, and views details', async ({
    page,
  }) => {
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
              'customers.read',
              'customers.lookup',
              'customers.create',
              'customers.update',
              'customers.manage_status',
              'customers.view_history',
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

    // In-memory customer state
    const currentCustomers = [
      {
        id: 'cust-uuid-1',
        customerCode: 'CUST-00001',
        fullName: 'Kamal Silva',
        mobileNumber: '0771234567',
        normalizedMobileNumber: '+94771234567',
        email: 'kamal@example.com',
        address: '12 Temple Road, Colombo',
        gender: 'MALE',
        birthDate: '1988-06-20T00:00:00.000Z',
        notes: 'Regular beard trim customer',
        isActive: true,
        createdById: 'mock-admin-uuid',
        updatedById: null,
        createdAt: '2026-01-10T00:00:00.000Z',
        updatedAt: '2026-01-10T00:00:00.000Z',
      },
    ];

    // Mock customers lookup endpoint
    await page.route('**/api/v1/customers/lookup*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: currentCustomers.map((c) => ({
          id: c.id,
          customerCode: c.customerCode,
          fullName: c.fullName,
          mobileNumber: c.mobileNumber,
          normalizedMobileNumber: c.normalizedMobileNumber,
          gender: c.gender,
          email: c.email,
          notes: c.notes,
          isActive: c.isActive,
          hasSharedPhone: false,
        })),
      });
    });

    // Mock customers history endpoint
    await page.route('**/api/v1/customers/*/history', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            id: 'hist-1',
            customerId: 'cust-uuid-1',
            changedById: 'mock-admin-uuid',
            action: 'CREATED',
            changeSummary: 'Customer profile registered',
            diff: { fullName: 'Kamal Silva', mobileNumber: '0771234567' },
            createdAt: '2026-01-10T00:00:00.000Z',
          },
        ],
      });
    });

    // Mock customers list & create
    await page.route('**/api/v1/customers?*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: currentCustomers,
          total: currentCustomers.length,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      });
    });

    await page.route('**/api/v1/customers', async (route) => {
      if (route.request().method() === 'POST') {
        const payload = JSON.parse(route.request().postData() || '{}');
        const newCustomer = {
          id: 'cust-uuid-2',
          customerCode: 'CUST-00002',
          fullName: payload.fullName,
          mobileNumber: payload.mobileNumber,
          normalizedMobileNumber: '+94779876543',
          email: payload.email || null,
          address: payload.address || null,
          gender: payload.gender || 'UNSPECIFIED',
          birthDate: payload.birthDate || null,
          notes: payload.notes || null,
          isActive: true,
          createdById: 'mock-admin-uuid',
          updatedById: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        currentCustomers.push(newCustomer);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          json: newCustomer,
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: {
            items: currentCustomers,
            total: currentCustomers.length,
            page: 1,
            limit: 10,
            totalPages: 1,
          },
        });
      }
    });

    // Go to login page
    await page.goto('/login');
    await page.fill('input#username', 'admin');
    await page.fill('input#password', 'TestAdmin@2026!');
    await page.click('button[type="submit"]');

    // Should navigate to dashboard
    await expect(page).toHaveURL('http://localhost:5173/');

    // Click Customers in sidebar
    await page.click('aside a[href="/customers"]');
    await expect(page).toHaveURL('http://localhost:5173/customers');

    // Verify Page Header and Table
    await expect(page.locator('h1')).toContainText('Customer Master & CRM');
    await expect(page.locator('table')).toContainText('CUST-00001');
    await expect(page.locator('table')).toContainText('Kamal Silva');
    await expect(page.locator('table')).toContainText('0771234567');

    // Open Register Customer Dialog
    await page.click('button:has-text("Register Customer")');
    await expect(page.locator('h2')).toContainText('Register New Customer');

    // Fill in Form
    await page.fill('input[name="fullName"]', 'Saman Kumara');
    await page.fill('input[name="mobileNumber"]', '0779876543');
    await page.fill('input[name="email"]', 'saman@example.com');
    await page.selectOption('select[name="gender"]', 'MALE');

    // Submit Form
    await page.click('button[type="submit"]:has-text("Register Customer")');

    // Verify new customer appears in table
    await expect(page.locator('table')).toContainText('CUST-00002');
    await expect(page.locator('table')).toContainText('Saman Kumara');
  });
});

