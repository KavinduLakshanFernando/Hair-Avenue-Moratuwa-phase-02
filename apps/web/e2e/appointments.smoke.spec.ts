import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Appointment Management & Scheduling Flow', () => {
  test('navigates to appointments page, views calendar, switches to list view, and opens scheduling dialog', async ({
    page,
  }) => {
    // Mock refresh endpoint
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
              'appointments.read',
              'appointments.create',
              'appointments.update',
              'appointments.reschedule',
              'appointments.cancel',
              'appointments.manage_status',
              'appointments.view_history',
              'customers.read',
              'customers.lookup',
              'sections.read',
              'services.read',
              'employees.read',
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
        description: "Men's grooming",
        isSystem: true,
        isActive: true,
      },
    ];

    const mockEmployees = [
      {
        id: 'emp-1',
        employeeCode: 'EMP-00001',
        fullName: 'Nimal Perera',
        isActive: true,
        designation: {
          id: 'desig-1',
          name: 'Hairdresser',
          canPerformServices: true,
          isActive: true,
        },
        sectionAssignments: [{ sectionId: 'sec-gents' }],
      },
    ];

    const mockAppointments = [
      {
        id: 'apt-1',
        appointmentNumber: 'APT-00001',
        customerId: 'cust-1',
        customer: {
          id: 'cust-1',
          customerCode: 'CUST-00001',
          fullName: 'Sunil Wickramasinghe',
          mobileNumber: '0771234567',
          normalizedMobileNumber: '+94771234567',
        },
        sectionId: 'sec-gents',
        section: {
          id: 'sec-gents',
          code: 'GENTS',
          name: 'Gents Section',
        },
        appointmentDate: new Date().toISOString().slice(0, 10),
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
        totalDurationMinutes: 45,
        status: 'BOOKED',
        notes: 'VIP customer',
        cancellationReason: null,
        createdById: 'mock-admin-uuid',
        updatedById: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        services: [
          {
            id: 'asrv-1',
            serviceId: 'srv-1',
            serviceName: 'Hair Cut & Styling',
            serviceCode: 'SRV-GENT-001',
            performerId: 'emp-1',
            performerName: 'Nimal Perera',
            price: '1500.00',
            durationMinutes: 45,
            startTime: new Date().toISOString(),
            endTime: new Date(Date.now() + 45 * 60 * 1000).toISOString(),
            sequenceOrder: 1,
            notes: null,
          },
        ],
      },
    ];

    // Mock sections endpoint
    await page.route('**/api/v1/sections*', async (route) => {
      await route.fulfill({ status: 200, json: mockSections });
    });

    // Mock employees endpoint
    await page.route('**/api/v1/employees*', async (route) => {
      await route.fulfill({
        status: 200,
        json: { items: mockEmployees, total: 1, page: 1, limit: 100, totalPages: 1 },
      });
    });

    // Mock calendar endpoint
    await page.route('**/api/v1/appointments/calendar*', async (route) => {
      await route.fulfill({ status: 200, json: mockAppointments });
    });

    // Mock appointments list endpoint
    await page.route('**/api/v1/appointments?*', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          items: mockAppointments,
          total: 1,
          page: 1,
          limit: 20,
          totalPages: 1,
        },
      });
    });

    // Go to login page
    await page.goto('/login');
    await page.fill('input#username', 'admin');
    await page.fill('input#password', 'TestAdmin@2026!');
    await page.click('button[type="submit"]');

    // Should navigate to dashboard
    await expect(page).toHaveURL('http://localhost:5173/');

    // Click Appointments in sidebar
    await page.click('aside a[href="/appointments"]');
    await expect(page).toHaveURL('http://localhost:5173/appointments');

    // Verify Page Header
    await expect(page.locator('h1')).toContainText('Appointment Scheduling');

    // Verify Calendar View elements
    await expect(page.getByRole('button', { name: 'Today' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Day', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Week', exact: true })).toBeVisible();

    // Switch to List & Table View
    await page.click('button:has-text("List & Table View")');
    await expect(page.locator('table')).toContainText('APT-00001');
    await expect(page.locator('table')).toContainText('Sunil Wickramasinghe');
    await expect(page.locator('table')).toContainText('Booked');

    // Open Schedule Appointment Dialog
    await page.click('button:has-text("Schedule Appointment")');
    await expect(page.locator('h3:has-text("Schedule New Appointment")')).toBeVisible();

    // Verify customer search and section in dialog
    await expect(page.locator('text=1. Customer Details')).toBeVisible();
    await expect(page.locator('text=2. Salon Business Section')).toBeVisible();

    // Close Dialog
    await page.click('button:has-text("Cancel")');
    await expect(page.locator('h3:has-text("Schedule New Appointment")')).not.toBeVisible();
  });
});
