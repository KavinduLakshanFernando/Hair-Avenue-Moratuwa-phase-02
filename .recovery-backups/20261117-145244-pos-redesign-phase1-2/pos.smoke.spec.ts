import { test, expect } from '@playwright/test';

test.describe('Hair Avenue POS Cart, Service Billing & Invoice Management Smoke Flow', () => {
  test('navigates to POS, adds services, assigns stylist, associates customer, saves draft, issues invoice, views printable slip, and verifies invoices directory', async ({
    page,
  }) => {
    // 1. Mock refresh endpoint
    await page.route('**/api/v1/auth/refresh', async (route) => {
      await route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    });

    // 2. Mock login endpoint
    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          accessToken: 'mock-pos-jwt-token',
          expiresIn: 900,
          user: {
            id: 'mock-cashier-id-1',
            username: 'kasun.p',
            email: 'kasun@hairavenue.local',
            fullName: 'Kasun Perera',
            isActive: true,
            roles: ['CASHIER', 'ADMIN'],
            permissions: [
              'pos.access',
              'invoices.read',
              'invoices.create',
              'invoices.update_draft',
              'invoices.issue',
              'invoices.view_history',
              'invoices.print',
            ],
            createdAt: new Date().toISOString(),
          },
        },
      });
    });

    // 3. Mock health endpoint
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

    // 4. Mock Sections
    const mockSections = [
      { id: 'sec-gents', name: 'Gents Saloon', code: 'GENTS', isActive: true, sortOrder: 1 },
      { id: 'sec-ladies', name: 'Ladies Saloon', code: 'LADIES', isActive: true, sortOrder: 2 },
      { id: 'sec-weddings', name: 'Weddings & Events', code: 'WEDDINGS', isActive: true, sortOrder: 3 },
      { id: 'sec-retail', name: 'Retail & Merchandise', code: 'RETAIL', isActive: true, sortOrder: 4 },
    ];
    await page.route('**/api/v1/sections*', async (route) => {
      await route.fulfill({ status: 200, json: mockSections });
    });

    // 5. Mock Service Categories
    const mockCategories = [
      { id: 'cat-hair', name: 'Hair Services', code: 'HAIR', sectionId: 'sec-gents', isActive: true },
      { id: 'cat-shave', name: 'Shaving & Grooming', code: 'SHAVE', sectionId: 'sec-gents', isActive: true },
    ];
    await page.route('**/api/v1/service-categories*', async (route) => {
      await route.fulfill({ status: 200, json: mockCategories });
    });

    // 6. Mock Services Catalog
    const mockServices = [
      {
        id: 'srv-1',
        name: 'Executive Haircut',
        serviceCode: 'GENT-HC',
        sectionId: 'sec-gents',
        categoryId: 'cat-hair',
        price: 2500,
        durationMinutes: 45,
        isActive: true,
        section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Saloon' },
        category: { id: 'cat-hair', name: 'Hair Services' },
      },
      {
        id: 'srv-2',
        name: 'Beard Trim & Shape',
        serviceCode: 'GENT-BT',
        sectionId: 'sec-gents',
        categoryId: 'cat-shave',
        price: 1200,
        durationMinutes: 20,
        isActive: true,
        section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Saloon' },
        category: { id: 'cat-shave', name: 'Shaving & Grooming' },
      },
    ];
    await page.route('**/api/v1/services*', async (route) => {
      await route.fulfill({ status: 200, json: mockServices });
    });

    // 7. Mock Employees (Eligible Stylists)
    const mockEmployees = [
      {
        id: 'emp-1',
        firstName: 'Kamal',
        lastName: 'Silva',
        fullName: 'Kamal Silva',
        employeeNumber: 'EMP-001',
        isActive: true,
        designation: {
          id: 'des-1',
          name: 'Senior Stylist',
          canPerformServices: true,
        },
        assignedSections: ['sec-gents'],
        assignedSectionDetails: [{ id: 'sec-gents', code: 'GENTS', name: 'Gents Saloon' }],
      },
    ];
    await page.route('**/api/v1/employees*', async (route) => {
      await route.fulfill({ status: 200, json: mockEmployees });
    });

    // 8. Mock Customer Lookup & Search
    const mockCustomers = [
      {
        id: 'cust-1',
        customerCode: 'CUST-00001',
        fullName: 'Roshan Fernando',
        mobileNumber: '0771234567',
        normalizedMobileNumber: '+94771234567',
        isActive: true,
        hasSharedPhone: false,
      },
    ];
    await page.route('**/api/v1/customers/lookup*', async (route) => {
      await route.fulfill({ status: 200, json: mockCustomers });
    });

    // Invoices State Container for Mock Lifecycle
    let currentInvoice: any = null;
    const invoicesList: any[] = [];

    // 9. Centralized Invoices Routing
    await page.route(/\/api\/v1\/invoices/, async (route) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/issue')) {
        if (currentInvoice) {
          currentInvoice.status = 'ISSUED';
          currentInvoice.issuedAt = new Date().toISOString();
        }
        await route.fulfill({ status: 200, json: currentInvoice });
        return;
      }

      if (url.includes('/printable')) {
        await route.fulfill({
          status: 200,
          json: {
            salon: {
              salonName: 'HAIR AVENUE SALON',
              address: '123 Galle Road, Colombo 03, Sri Lanka',
              phone: '+94 11 234 5678',
              email: 'info@hairavenue.lk',
            },
            invoiceNumber: currentInvoice?.invoiceNumber || 'INV-00001',
            status: currentInvoice?.status || 'ISSUED',
            paymentStatus: 'UNPAID',
            invoiceDate: new Date().toISOString(),
            cashierName: 'Kasun Perera',
            customerName: currentInvoice?.customerName || 'Roshan Fernando',
            customerCode: currentInvoice?.customerCode || 'CUST-00001',
            customerMobile: currentInvoice?.customerMobile || '0771234567',
            lines: currentInvoice?.lines || [],
            currency: 'LKR',
            subtotal: '3700.00',
            discountAmount: '0.00',
            taxAmount: '0.00',
            totalAmount: '3700.00',
            paidAmount: '0.00',
            outstandingAmount: '3700.00',
            paymentNotice: 'This is a formal tax invoice awaiting payment settlement.',
            notes: currentInvoice?.notes,
          },
        });
        return;
      }

      if (method === 'POST') {
        const body = JSON.parse(route.request().postData() || '{}');
        currentInvoice = {
          id: 'inv-uuid-001',
          invoiceNumber: 'INV-00001',
          status: 'DRAFT',
          paymentStatus: 'UNPAID',
          customerId: body.customerId || null,
          customerName: body.customerId ? 'Roshan Fernando' : null,
          customerMobile: body.customerId ? '0771234567' : null,
          customerCode: body.customerId ? 'CUST-00001' : null,
          currency: 'LKR',
          subtotal: 3700,
          discountAmount: 0,
          taxAmount: 0,
          totalAmount: 3700,
          paidAmount: 0,
          balanceAmount: 3700,
          notes: body.notes || null,
          lines: (body.lines || []).map((l: any, idx: number) => ({
            id: `line-${idx + 1}`,
            invoiceId: 'inv-uuid-001',
            serviceId: l.serviceId,
            serviceCode: l.serviceId === 'srv-1' ? 'GENT-HC' : 'GENT-BT',
            serviceName: l.serviceId === 'srv-1' ? 'Executive Haircut' : 'Beard Trim & Shape',
            sectionId: 'sec-gents',
            sectionCode: 'GENTS',
            sectionName: 'Gents Saloon',
            unitPrice: l.serviceId === 'srv-1' ? 2500 : 1200,
            quantity: l.quantity,
            lineTotal: (l.serviceId === 'srv-1' ? 2500 : 1200) * l.quantity,
            performerId: l.performerId,
            performerName: 'Kamal Silva',
            performerNumber: 'EMP-001',
            appointmentServiceId: null,
            notes: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })),
          createdById: 'mock-cashier-id-1',
          createdBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
          issuedAt: null,
          voidedAt: null,
          voidReason: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        invoicesList.unshift(currentInvoice);

        await route.fulfill({
          status: 201,
          json: currentInvoice,
        });
        return;
      }

      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          json: {
            items: invoicesList,
            total: invoicesList.length,
            page: 1,
            limit: 15,
            totalPages: 1,
          },
        });
        return;
      }

      await route.fallback();
    });

    // --- STEP 1: Login ---
    await page.goto('/login');
    await page.fill('#username', 'kasun.p');
    await page.fill('#password', 'ValidPass123!');
    await page.click('button[type="submit"]');

    // Wait for Dashboard
    await expect(page.locator('text=System Health')).toBeVisible();

    // --- STEP 2: Navigate to POS via Sidebar ---
    await page.click('text=POS Billing');
    await expect(page.locator('h3:has-text("POS Billing Cart")')).toBeVisible();

    // Verify Catalog section tabs and empty cart
    await expect(page.getByRole('button', { name: /Gents Saloon/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Ladies Saloon/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Weddings & Events/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Retail & Merchandise/i })).toBeVisible();
    await expect(page.locator('text=POS Cart is Empty')).toBeVisible();

    // --- STEP 3: Verify Retail Section Disabled Banner ---
    await page.getByRole('button', { name: /Retail & Merchandise/i }).click();
    await expect(page.locator('text=Retail Sales Disabled')).toBeVisible();
    await expect(
      page.locator('text=physical product checkout and barcode scanning remain disabled'),
    ).toBeVisible();

    // Switch back to Gents Saloon
    await page.getByRole('button', { name: /Gents Saloon/i }).click();
    await expect(page.locator('text=Executive Haircut')).toBeVisible();
    await expect(page.locator('text=Beard Trim & Shape')).toBeVisible();

    // --- STEP 4: Add Services to Cart ---
    const addButtons = page.locator('button:has-text("Add")');
    await addButtons.nth(0).click(); // Add Executive Haircut
    await addButtons.nth(1).click(); // Add Beard Trim & Shape

    // Verify cart items rendered
    await expect(page.locator('div:has-text("Executive Haircut")').first()).toBeVisible();
    await expect(page.locator('div:has-text("Beard Trim & Shape")').first()).toBeVisible();

    // --- STEP 5: Assign Stylist to Lines ---
    const stylistSelects = page.locator('select');
    await stylistSelects.nth(0).selectOption({ value: 'emp-1' });
    await stylistSelects.nth(1).selectOption({ value: 'emp-1' });

    // Verify decimal arithmetic (2500 + 1200 = 3,700.00)
    await expect(page.locator('text=LKR 3,700.00').first()).toBeVisible();

    // --- STEP 6: Customer Attribution (Existing Customer) ---
    await page.click('button:has-text("Existing / New")');
    const customerSearchInput = page.locator('input[placeholder*="Search client"]');
    await customerSearchInput.fill('Roshan');
    await page.click('text=Roshan Fernando');

    // Verify customer badge
    await expect(page.locator('p:has-text("Roshan Fernando")')).toBeVisible();
    await expect(page.locator('text=CUST-00001')).toBeVisible();

    // --- STEP 7: Save Draft Invoice ---
    await page.click('button:has-text("Save Draft")');
    await expect(page.locator('text=Draft invoice INV-00001 saved successfully')).toBeVisible();
    await expect(page.locator('text=Draft: INV-00001')).toBeVisible();

    // --- STEP 8: Issue Invoice ---
    await page.click('button:has-text("Issue Invoice")');
    await expect(page.locator('text=Invoice INV-00001 issued successfully')).toBeVisible();

    // --- STEP 9: Verify Printable Invoice Dialog ---
    await expect(page.locator('text=Printable Salon Invoice')).toBeVisible();
    await expect(page.locator('h2:has-text("HAIR AVENUE SALON")')).toBeVisible();
    await expect(page.locator('div:has-text("INV-00001")').first()).toBeVisible();
    await expect(page.locator('text=STATUS: ISSUED')).toBeVisible();
    await expect(page.locator('span:has-text("UNPAID")').first()).toBeVisible();
    await expect(page.locator('text=Payment Notice:')).toBeVisible();

    // Close printable dialog
    await page.getByRole('button', { name: 'Close' }).click({ force: true });
    await expect(page.locator('text=Printable Salon Invoice')).not.toBeVisible();

    // --- STEP 10: Verify Invoices Directory Page ---
    await page.click('a[href="/invoices"]');
    await expect(page.locator('h1:has-text("Invoices & Billing History")')).toBeVisible();
    await expect(page.locator('text=INV-00001')).toBeVisible();
    await expect(page.locator('text=Roshan Fernando')).toBeVisible();
    await expect(page.locator('text=LKR 3,700.00').first()).toBeVisible();
    await expect(page.locator('span:has-text("ISSUED")').first()).toBeVisible();
    await expect(page.locator('span:has-text("UNPAID")').first()).toBeVisible();
  });
});
