import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Employees & Hairdressers Management Flow', () => {
  test('navigates to employees page, registers a new employee, and views details', async ({ page }) => {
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
              'employees.read',
              'employees.create',
              'employees.update',
              'employees.manage_status',
              'employees.manage_designations',
              'employees.view_history',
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

    // Mock designations
    await page.route('**/api/v1/designations*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            id: 'desig-hairdresser-id',
            name: 'Hairdresser',
            description: 'Stylist',
            isActive: true,
            employeeCount: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
          {
            id: 'desig-cashier-id',
            name: 'Cashier',
            description: 'Cashier staff',
            isActive: true,
            employeeCount: 1,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      });
    });

    let currentEmployees = [
      {
        id: 'emp-1',
        employeeCode: 'EMP-001',
        fullName: 'Kamal Perera',
        phone: '+94771234567',
        email: 'kamal@hairavenue.local',
        address: '123 Galle Road, Colombo',
        joinDate: '2026-01-15T00:00:00.000Z',
        designationId: 'desig-hairdresser-id',
        isActive: true,
        assignedSections: ['GENTS', 'LADIES'],
        notes: 'Senior hair artist',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        designation: {
          id: 'desig-hairdresser-id',
          name: 'Hairdresser',
          description: 'Stylist',
          isActive: true,
        },
        linkedUserAccount: null,
      },
    ];

    // Mock employees list & create
    await page.route('**/api/v1/employees*', async (route) => {
      if (route.request().method() === 'POST') {
        const payload = JSON.parse(route.request().postData() || '{}');
        const newEmp = {
          id: 'emp-2',
          employeeCode: payload.employeeCode,
          fullName: payload.fullName,
          phone: payload.phone,
          email: payload.email || null,
          address: payload.address || null,
          joinDate: payload.joinDate,
          designationId: payload.designationId,
          isActive: true,
          assignedSections: payload.assignedSections || [],
          notes: payload.notes || null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          designation: {
            id: payload.designationId,
            name: 'Hairdresser',
            description: 'Stylist',
            isActive: true,
          },
          linkedUserAccount: null,
          designationHistory: [
            {
              id: 'hist-2',
              designationId: payload.designationId,
              previousDesignationId: null,
              changedById: 'mock-admin-uuid',
              reason: 'Initial designation assignment upon employee creation',
              effectiveDate: payload.joinDate,
              createdAt: new Date().toISOString(),
              designation: {
                id: payload.designationId,
                name: 'Hairdresser',
                description: 'Stylist',
                isActive: true,
              },
              previousDesignation: null,
            },
          ],
        };
        currentEmployees.push(newEmp as any);
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          json: newEmp,
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: {
            items: currentEmployees,
            total: currentEmployees.length,
            page: 1,
            limit: 10,
            totalPages: 1,
          },
        });
      }
    });

    // Mock employee history endpoint
    await page.route('**/api/v1/employees/*/history', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            id: 'hist-1',
            designation: {
              id: 'desig-hairdresser-id',
              name: 'Hairdresser',
              description: 'Stylist',
              isActive: true,
            },
            previousDesignation: null,
            changedById: 'mock-admin-uuid',
            reason: 'Initial designation assignment upon employee creation',
            effectiveDate: '2026-01-15T00:00:00.000Z',
            createdAt: '2026-01-15T00:00:00.000Z',
          },
        ],
      });
    });

    // Go to login page
    await page.goto('/login');
    await page.fill('input#username', 'admin');
    await page.fill('input#password', 'TestAdmin@2026!');
    await page.click('button[type="submit"]');

    // Should navigate to dashboard
    await expect(page).toHaveURL('http://localhost:5173/');

    // Click on Employees in the sidebar
    await page.click('aside a[href="/employees"]');
    await expect(page).toHaveURL('http://localhost:5173/employees');

    // Verify Page Header and Table
    await expect(page.locator('h1')).toContainText('Employee Master & Staff');
    await expect(page.locator('table')).toContainText('EMP-001');
    await expect(page.locator('table')).toContainText('Kamal Perera');
    await expect(page.locator('table')).toContainText('Hairdresser');

    // Open Register Employee Dialog
    await page.click('button:has-text("Register Employee")');
    await expect(page.locator('h2')).toContainText('Register New Employee');
    await expect(
      page.getByText('does not create a login account', { exact: false }),
    ).toBeVisible();

    // Fill in Form
    await page.fill('input[name="employeeCode"]', 'EMP-002');
    await page.fill('input[name="fullName"]', 'Kasun Bandara');
    await page.fill('input[name="phone"]', '+94772223344');
    await page.selectOption('select[name="designationId"]', 'desig-hairdresser-id');

    // Submit Form
    await page.click('button[type="submit"]:has-text("Register Employee")');

    // Verify employee appears in the table
    await expect(page.locator('table')).toContainText('EMP-002');
    await expect(page.locator('table')).toContainText('Kasun Bandara');
  });
});

