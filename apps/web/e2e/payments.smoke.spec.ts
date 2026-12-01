import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Multi-Tender Payment Settlement Smoke Flow', () => {
  test('Cashier navigates to Invoices, opens settlement modal, pays partial cash, verifies drawer receipt, then pays remainder on card with terminal attestation', async ({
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
          accessToken: 'mock-payments-jwt-token',
          expiresIn: 900,
          user: {
            id: 'mock-cashier-id-1',
            username: 'kasun.p',
            email: 'kasun@hairavenue.local',
            fullName: 'Kasun Perera',
            isActive: true,
            roles: ['CASHIER'],
            permissions: [
              'pos.access',
              'invoices.read',
              'invoices.create',
              'invoices.issue',
              'invoices.print',
              'payments.read',
              'payments.collect_cash',
              'payments.initiate_card',
              'payments.confirm_card',
              'payments.view_receipts',
              'payments.print_receipts',
              'payments.view_history',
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

    // 4. Invoices and settlement state
    let invoiceSettlementState = {
      id: 'inv-uuid-001',
      invoiceNumber: 'INV-00001',
      customerId: 'cust-1',
      customerName: 'Kavindu Perera',
      customerMobile: '+94771234567',
      status: 'ISSUED',
      paymentStatus: 'UNPAID',
      currency: 'LKR',
      subtotal: 6000.0,
      totalAmount: 6000.0,
      paidAmount: 0.0,
      outstandingAmount: 6000.0,
      createdAt: new Date().toISOString(),
      issuedAt: new Date().toISOString(),
      lines: [
        {
          id: 'line-1',
          serviceCode: 'GNT-01',
          serviceName: 'Executive Cut',
          sectionName: 'Gents Section',
          quantity: 2,
          unitPrice: 3000.0,
          lineTotal: 6000.0,
        },
      ],
    };

    // 5. Mock Invoices List
    await page.route(/\/api\/v1\/invoices(\?.*)?$/, async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          json: {
            data: {
              items: [invoiceSettlementState],
              total: 1,
              page: 1,
              limit: 15,
              totalPages: 1,
            },
          },
        });
      }
    });

    // 6. Mock Settlement Context
    await page.route(/\/api\/v1\/payments\/invoice\/.*\/context/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          data: {
            invoiceId: invoiceSettlementState.id,
            invoiceNumber: invoiceSettlementState.invoiceNumber,
            status: invoiceSettlementState.status,
            paymentStatus: invoiceSettlementState.paymentStatus,
            totalAmount: invoiceSettlementState.totalAmount,
            paidAmount: invoiceSettlementState.paidAmount,
            outstandingAmount: invoiceSettlementState.outstandingAmount,
            currency: 'LKR',
            isMixedSection: false,
            section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            customer: { id: 'cust-1', fullName: 'Kavindu Perera', mobileNumber: '+94771234567' },
            activeCashDrawerSession: {
              hasActiveSession: true,
              sessionId: 'session-001',
              sessionNumber: 'CDS-00001',
              drawerName: 'Main Salon Cash Drawer',
            },
            eligibleCardTerminals: [
              {
                id: 'term-001',
                terminalCode: 'CT-GENTS-01',
                terminalName: 'Gents Counter POS Terminal',
                provider: 'Commercial Bank',
                isDefault: true,
              },
            ],
            existingPayments: [],
            canCollectCash: true,
            canCollectCard: true,
            settlementBlockedReason: null,
          },
        },
      });
    });

    // 7. Mock Cash Payment Collection
    await page.route(/\/api\/v1\/payments\/cash$/, async (route) => {
      invoiceSettlementState = {
        ...invoiceSettlementState,
        paidAmount: 2500.0,
        outstandingAmount: 3500.0,
        paymentStatus: 'PARTIALLY_PAID',
      };

      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        json: {
          data: {
            id: 'pay-cash-001',
            paymentNumber: 'PAY-00001',
            invoiceId: 'inv-uuid-001',
            invoiceNumber: 'INV-00001',
            method: 'CASH',
            status: 'CONFIRMED',
            amount: 2500.0,
            cashTendered: 3000.0,
            changeReturned: 500.0,
            currency: 'LKR',
            section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            createdBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            receipt: {
              id: 'rec-001',
              receiptNumber: 'REC-00001',
              paymentId: 'pay-cash-001',
              invoiceId: 'inv-uuid-001',
              receiptDate: new Date().toISOString(),
              salon: {
                name: 'Hair Avenue Salon',
                branch: 'Main Branch - Colombo',
                address: '123 Galle Road, Colombo 03',
                phone: '+94 11 234 5678',
              },
              invoice: {
                id: 'inv-uuid-001',
                invoiceNumber: 'INV-00001',
                totalAmount: 6000.0,
                paidAmount: 2500.0,
                outstandingAmount: 3500.0,
                paymentStatus: 'PARTIALLY_PAID',
              },
              customer: { fullName: 'Kavindu Perera', mobileNumber: '+94771234567' },
              cashier: { fullName: 'Kasun Perera' },
              section: { name: 'Gents Section' },
              payment: {
                paymentNumber: 'PAY-00001',
                method: 'CASH',
                amount: 2500.0,
                cashTendered: 3000.0,
                changeReturned: 500.0,
              },
            },
          },
        },
      });
    });

    // 8. Mock Card Initiate
    await page.route(/\/api\/v1\/payments\/card\/initiate$/, async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        json: {
          data: {
            id: 'pay-card-001',
            paymentNumber: 'PAY-00002',
            invoiceId: 'inv-uuid-001',
            invoiceNumber: 'INV-00001',
            method: 'CARD',
            status: 'PENDING',
            amount: 3500.0,
            cardTerminal: { id: 'term-001', terminalCode: 'CT-GENTS-01', terminalName: 'Gents Counter POS Terminal' },
            section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            createdBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });
    });

    // 9. Mock Card Confirm
    await page.route(/\/api\/v1\/payments\/card\/.*\/confirm$/, async (route) => {
      invoiceSettlementState = {
        ...invoiceSettlementState,
        paidAmount: 6000.0,
        outstandingAmount: 0.0,
        paymentStatus: 'PAID',
      };

      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        json: {
          data: {
            id: 'pay-card-001',
            paymentNumber: 'PAY-00002',
            invoiceId: 'inv-uuid-001',
            invoiceNumber: 'INV-00001',
            method: 'CARD',
            status: 'CONFIRMED',
            amount: 3500.0,
            terminalTxnRef: 'TXN-CB-889900',
            cardAuthCode: 'AUTH-49210',
            cardLast4: '4321',
            cardTerminal: { id: 'term-001', terminalCode: 'CT-GENTS-01', terminalName: 'Gents Counter POS Terminal' },
            section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            createdBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            receipt: {
              id: 'rec-002',
              receiptNumber: 'REC-00002',
              paymentId: 'pay-card-001',
              invoiceId: 'inv-uuid-001',
              receiptDate: new Date().toISOString(),
              salon: {
                name: 'Hair Avenue Salon',
                branch: 'Main Branch - Colombo',
                address: '123 Galle Road, Colombo 03',
                phone: '+94 11 234 5678',
              },
              invoice: {
                id: 'inv-uuid-001',
                invoiceNumber: 'INV-00001',
                totalAmount: 6000.0,
                paidAmount: 6000.0,
                outstandingAmount: 0.0,
                paymentStatus: 'PAID',
              },
              customer: { fullName: 'Kavindu Perera', mobileNumber: '+94771234567' },
              cashier: { fullName: 'Kasun Perera' },
              section: { name: 'Gents Section' },
              payment: {
                paymentNumber: 'PAY-00002',
                method: 'CARD',
                amount: 3500.0,
                terminalTxnRef: 'TXN-CB-889900',
                cardAuthCode: 'AUTH-49210',
                cardLast4: '4321',
              },
            },
          },
        },
      });
    });

    // Step A: Login
    await page.goto('/login');
    await page.fill('#username', 'kasun.p');
    await page.fill('#password', 'CorrectHorseStapleBattery2026!');
    await page.click('button[type="submit"]');

    // Wait for Dashboard
    await expect(page.locator('text=System Health')).toBeVisible();

    // Step B: Navigate to Invoices Directory
    await page.click('text=Invoices');
    await expect(page.locator('h1')).toContainText('Invoices & Billing History');

    // Verify invoice row renders with Pay button
    await expect(page.locator('text=INV-00001')).toBeVisible();
    await expect(page.locator('text=OUTSTANDING')).toBeVisible();
    const payButton = page.locator('button:has-text("Pay")');
    await expect(payButton).toBeVisible();

    // Step C: Open Payment Settlement Dialog
    await payButton.click();
    await expect(page.locator('text=Collect invoice payment')).toBeVisible();
    await expect(page.locator('text=INV-00001').first()).toBeVisible();
    await expect(page.locator('text=LKR 6,000.00').first()).toBeVisible();
    await expect(page.locator('text=CDS-00001')).toBeVisible();

    // Step D: Settle partial cash (apply 2500, tender 3000 -> change 500)
    const appliedInput = page.locator('#cash-applied-amount');
    await appliedInput.fill('2500');
    const tenderedInput = page.locator('#cash-tendered-amount');
    await tenderedInput.fill('3000');
    await expect(page.locator('text=LKR 500.00')).toBeVisible();

    // Submit Cash Payment
    await page.click('button:has-text("Confirm Cash Settlement")');

    // Step E: Verify Official Receipt Slip Modal
    await expect(page.locator('text=Official Payment Receipt')).toBeVisible();
    await expect(page.locator('text=REC-00001')).toBeVisible();
    await expect(page.locator('text=Hair Avenue Salon')).toBeVisible();
    await expect(page.locator('text=Print Receipt')).toBeVisible();

    // Close Receipt Dialog
    await page.click('button[aria-label="Close Receipt"]');

    // Step F: Settle remainder with Card
    await page.click('button:has-text("Card Terminal Tender")');
    await expect(page.locator('button:has-text("Initiate Card Charge on Terminal")')).toBeVisible();

    // Click Initiate Card Charge
    await page.click('button:has-text("Initiate Card Charge on Terminal")');

    // Step G: Terminal Attestation
    await expect(page.locator('text=Step 2: Terminal Attestation')).toBeVisible();
    await expect(page.locator('text=PENDING SLIP ATTESTATION')).toBeVisible();

    // Fill slip reference
    const refInput = page.locator('input[placeholder*="TXN-984210"]');
    await refInput.fill('TXN-CB-889900');

    // Confirm Card Payment
    await page.click('button:has-text("Confirm & Settle Card Payment")');

    // Step H: Verify Second Receipt Slip (Card Settlement)
    await expect(page.locator('text=REC-00002')).toBeVisible();
    await expect(page.locator('text=TXN-CB-889900')).toBeVisible();
    await expect(page.locator('.fixed.inset-0 >> text=PAID').first()).toBeVisible();
  });
});
