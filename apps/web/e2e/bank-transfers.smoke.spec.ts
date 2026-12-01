import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Bank Transfer Payments & Manager Approval PIN Smoke Flow', () => {
  test('Manager navigates to Bank Approvals, manages PIN, reviews pending transfer, attests bank portal verification, and approves payment', async ({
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
          accessToken: 'mock-manager-jwt-token',
          expiresIn: 900,
          user: {
            id: 'mock-manager-id-1',
            username: 'manager.saman',
            email: 'saman@hairavenue.local',
            fullName: 'Saman Manager',
            isActive: true,
            roles: ['MANAGER'],
            permissions: [
              'invoices.read',
              'payments.read',
              'payments.read_bank_transfers',
              'payments.review_bank_transfers',
              'payments.approve_bank_transfer',
              'payments.reject_bank_transfer',
              'payments.view_bank_evidence',
              'payments.manage_own_approval_pin',
              'payments.view_receipts',
              'payments.print_receipts',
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

    // 4. Mock PIN status
    let pinState = {
      isEnrolled: true,
      isLocked: false,
      lastChangedAt: new Date().toISOString(),
    };

    await page.route('**/api/v1/manager-pin/status', async (route) => {
      await route.fulfill({
        status: 200,
        json: { success: true, data: pinState },
      });
    });

    // 5. Mock Bank Accounts
    await page.route('**/api/v1/bank-accounts*', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          success: true,
          data: [
            {
              id: 'ba-001',
              bankName: 'Commercial Bank of Ceylon',
              accountAlias: 'Main Gents Revenue',
              accountNumberMasked: '****3821',
              branch: 'Kollupitiya',
              isActive: true,
            },
          ],
        },
      });
    });

    // 6. Mock Pending Bank Transfers State
    let mockTransfers = [
      {
        id: 'pay-bank-101',
        paymentNumber: 'PAY-00050',
        method: 'BANK_TRANSFER',
        status: 'PENDING',
        amount: 8500.0,
        bankTransferRef: 'FT241106-9812',
        bankTransferDate: new Date().toISOString(),
        createdById: 'cashier-user-99', // Different user -> passes maker-checker
        createdBy: { id: 'cashier-user-99', username: 'kasun.cashier' },
        invoice: {
          id: 'inv-101',
          invoiceNumber: 'INV-00050',
          totalAmount: 8500.0,
          customer: { fullName: 'Amal Silva', phone: '0712345678' },
        },
        bankAccount: {
          id: 'ba-001',
          bankName: 'Commercial Bank of Ceylon',
          accountAlias: 'Main Gents Revenue',
          accountNumberMasked: '****3821',
        },
        evidence: {
          id: 'ev-101',
          originalName: 'hnb_transfer_slip.pdf',
          fileSize: 245000,
          mimeType: 'application/pdf',
        },
        createdAt: new Date().toISOString(),
      },
    ];

    await page.route('**/api/v1/payments/bank-transfers/pending*', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          success: true,
          data: {
            data: mockTransfers,
            meta: { total: mockTransfers.length, page: 1, limit: 10, totalPages: 1 },
          },
        },
      });
    });

    // Mock individual transfer retrieval
    await page.route('**/api/v1/payments/bank-transfers/pay-bank-101', async (route) => {
      if (route.request().method() === 'GET') {
        const found = mockTransfers.find((t) => t.id === 'pay-bank-101');
        await route.fulfill({
          status: 200,
          json: { success: true, data: found },
        });
      }
    });

    // Mock transfer approval
    await page.route('**/api/v1/payments/bank-transfers/pay-bank-101/approve', async (route) => {
      const body = route.request().postDataJSON();
      expect(body.bankVerifiedAccountChecked).toBe(true);
      expect(body.approvalPin).toBe('123456');

      mockTransfers[0].status = 'CONFIRMED';
      (mockTransfers[0] as any).bankVerifiedById = 'mock-manager-id-1';
      (mockTransfers[0] as any).receipt = {
        id: 'rec-0050',
        receiptNumber: 'REC-00050',
        paymentId: 'pay-bank-101',
        invoiceId: 'inv-101',
        receiptDate: new Date().toISOString(),
        salon: {
          name: 'Hair Avenue Salon',
          branch: 'Main Branch - Colombo',
          address: '123 Galle Road, Colombo 03',
          phone: '+94 11 234 5678',
        },
        invoice: {
          id: 'inv-101',
          invoiceNumber: 'INV-00050',
          issuedAt: new Date().toISOString(),
          totalAmount: 8500.0,
          paidAmount: 8500.0,
          outstandingAmount: 0.0,
          paymentStatus: 'PAID',
        },
        customer: { fullName: 'Amal Silva', mobileNumber: '0712345678' },
        cashier: { id: 'mock-manager-id-1', username: 'manager.saman' },
        section: { id: 'sec-gents', name: 'Gents Section', code: 'GENTS' },
        payment: {
          paymentNumber: 'PAY-00050',
          method: 'BANK_TRANSFER',
          amount: 8500.0,
          bankAccountAlias: 'Main Gents Revenue',
          bankTransferRef: 'FT241106-9812',
        },
      };

      await route.fulfill({
        status: 200,
        json: { success: true, data: mockTransfers[0] },
      });
    });

    // Step A: Login
    await page.goto('/login');
    await page.fill('input#username', 'manager.saman');
    await page.fill('input#password', 'ManagerPass123!');
    await page.click('button[type="submit"]');

    // Wait for system health
    await expect(page.locator('text=Hair Avenue v1.0')).toBeVisible();

    // Step B: Navigate to Bank Approvals via Sidebar
    const bankApprovalsNav = page.locator('a:has-text("Bank Approvals")');
    await expect(bankApprovalsNav).toBeVisible();
    await bankApprovalsNav.click();

    // Verify page header
    await expect(page.locator('h1:has-text("Bank Transfer Approvals")')).toBeVisible();
    await expect(page.locator('text=Pending Verification')).toBeVisible();
    await expect(page.locator('text=LKR 8,500.00').first()).toBeVisible();

    // Verify table has the transfer record
    await expect(page.locator('td:has-text("PAY-00050")')).toBeVisible();
    await expect(page.locator('td:has-text("FT241106-9812")')).toBeVisible();
    await expect(page.locator('td:has-text("Main Gents Revenue")')).toBeVisible();

    // Step C: Check Manager Approval PIN Status Dialog
    const pinBtn = page.locator('button:has-text("Approval PIN")');
    await expect(pinBtn).toBeVisible();
    await pinBtn.click();

    await expect(page.locator('h2:has-text("Manager Approval PIN")')).toBeVisible();
    await expect(page.locator('text=Approval PIN Configured')).toBeVisible();
    await page.click('button:has-text("Cancel")');

    // Step D: Open Review & Verify Dialog for the transfer
    const reviewBtn = page.locator('button:has-text("Review & Verify")');
    await expect(reviewBtn).toBeVisible();
    await reviewBtn.click();

    // Dialog appears
    await expect(page.locator('h2:has-text("Bank Transfer Verification")')).toBeVisible();
    await expect(page.locator('text=hnb_transfer_slip.pdf')).toBeVisible();

    // Step E: Fill attestation checkbox and PIN
    const attestationCheckbox = page.locator('input[type="checkbox"]');
    await attestationCheckbox.check();

    const pinInput = page.locator('input#approve-manager-pin');
    await pinInput.fill('123456');

    // Submit Approval
    const approveBtn = page.locator('button:has-text("Approve & Settle Payment")');
    await approveBtn.click();

    // Verify success banner and receipt dialog appear
    await expect(page.locator('text=Bank transfer PAY-00050 approved successfully!')).toBeVisible();
    await expect(page.locator('button:has-text("Print Receipt")').first()).toBeVisible();
  });
});
