import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Web Application E2E Flow', () => {
  test('redirects unauthenticated visitor to login page', async ({ page }) => {
    // Intercept refresh call to return 401 unauthenticated
    await page.route('**/api/v1/auth/refresh', async (route) => {
      await route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    });

    await page.goto('/');

    // Verify redirected to login page
    await expect(page).toHaveURL(/.*login/);
    await expect(page.locator('h3')).toContainText('Hair Avenue');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('completes login flow, visits users page, and logs out', async ({ page }) => {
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
              'users:read',
              'users:create',
              'users:update',
              'users:delete',
              'roles:read',
              'roles:create',
              'roles:update',
            ],
            createdAt: new Date().toISOString(),
          },
        },
      });
    });

    // Mock roles endpoint
    await page.route('**/api/v1/roles*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: [
          {
            id: 'mock-admin-role-id',
            name: 'ADMIN',
            description: 'System Administrator',
            isSystem: true,
            isActive: true,
            assignedUserCount: 1,
            permissions: [{ id: 'p1', code: 'users.read', name: 'View Users', module: 'Users' }],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      });
    });

    // Mock users list endpoint
    await page.route('**/api/v1/users*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          items: [
            {
              id: 'mock-admin-uuid',
              username: 'admin',
              email: 'admin@hairavenue.com',
              fullName: 'System Administrator',
              isActive: true,
              roles: ['ADMIN'],
              createdAt: '2026-11-05T00:00:00.000Z',
              updatedAt: '2026-11-05T00:00:00.000Z',
            },
          ],
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      });
    });

    // Mock logout endpoint
    await page.route('**/api/v1/auth/logout', async (route) => {
      await route.fulfill({ status: 200, json: { success: true } });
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

    await page.goto('/login');

    // Fill in credentials
    await page.fill('input#username', 'admin');
    await page.fill('input#password', 'TestAdmin@2026!');
    await page.click('button[type="submit"]');

    // Should navigate to dashboard
    await expect(page).toHaveURL('http://localhost:5173/');
    await expect(page.locator('header')).toContainText('System Administrator');
    await expect(page.locator('header')).toContainText('ADMIN');

    // Navigate to Staff & Access page
    await page.click('aside a[href="/users"]');
    await expect(page).toHaveURL('http://localhost:5173/users');
    await expect(page.locator('h1')).toContainText('Staff & User Accounts');
    await expect(page.locator('table')).toContainText('System Administrator');
    await expect(page.locator('table')).toContainText('@admin');

    // Navigate to Roles & Permissions page
    await page.click('aside a[href="/roles"]');
    await expect(page).toHaveURL('http://localhost:5173/roles');
    await expect(page.locator('h1')).toContainText('Roles & Permissions');
    await expect(page.locator('table')).toContainText('ADMIN');
    await expect(page.locator('table')).toContainText('System Administrator');

    // Click Sign Out
    await page.click('button[title="Sign Out"]');

    // Should be redirected back to /login
    await expect(page).toHaveURL(/.*login/);
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });
});
