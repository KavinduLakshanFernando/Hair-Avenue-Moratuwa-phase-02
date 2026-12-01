import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Banking & Payment Routing Flow', () => {
  test('navigates to banking page, views tabs, checks bank accounts, card terminals, section routing, and retail routing', async ({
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
              'bank_accounts.read',
              'bank_accounts.create',
              'bank_accounts.update',
              'bank_accounts.manage_status',
              'card_terminals.read',
              'card_terminals.create',
              'card_terminals.update',
              'card_terminals.manage_status',
              'payment_routing.read',
              'payment_routing.update',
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

    // Mock Bank Accounts GET
    await page.route('**/api/v1/bank-accounts*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          json: {
            data: [
              {
                id: 'bank-1',
                accountAlias: 'CommBank - Gents Ops',
                bankName: 'Commercial Bank of Ceylon',
                accountHolderName: 'Hair Avenue (Pvt) Ltd',
                accountNumberMasked: '•••• •••• 5678',
                branch: 'Kollupitiya Branch',
                currency: 'LKR',
                isActive: true,
                notes: 'Main operating account for gents grooming',
                assignedSections: [
                  { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
                ],
                linkedTerminalCount: 1,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            limit: 10,
            totalPages: 1,
          },
        });
      } else {
        await route.continue();
      }
    });

    // Mock Card Terminals GET
    await page.route('**/api/v1/card-terminals*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          json: {
            data: [
              {
                id: 'term-1',
                terminalCode: 'TERM-GENTS-01',
                terminalName: 'Gents Main POS Terminal',
                provider: 'Commercial Bank',
                model: 'Pax A920 Pro',
                serialNumber: 'SN-GENTS-001',
                tid: 'TID-001',
                settlementBankAccountId: 'bank-1',
                settlementBankAccount: {
                  id: 'bank-1',
                  accountAlias: 'CommBank - Gents Ops',
                  bankName: 'Commercial Bank of Ceylon',
                  accountNumberMasked: '•••• •••• 5678',
                },
                isActive: true,
                notes: null,
                assignedSections: [
                  { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
                ],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            ],
            total: 1,
            page: 1,
            limit: 10,
            totalPages: 1,
          },
        });
      } else {
        await route.continue();
      }
    });

    // Mock Sections Routing GET
    await page.route('**/api/v1/payment-routing/sections', async (route) => {
      await route.fulfill({
        status: 200,
        json: [
          {
            section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            bankAccounts: [
              {
                id: 'bank-1',
                accountAlias: 'CommBank - Gents Ops',
                bankName: 'Commercial Bank of Ceylon',
                accountHolderName: 'Hair Avenue (Pvt) Ltd',
                accountNumberMasked: '•••• •••• 5678',
                branch: 'Kollupitiya Branch',
                currency: 'LKR',
                isActive: true,
                isDefault: true,
              },
            ],
            cardTerminals: [
              {
                id: 'term-1',
                terminalCode: 'TERM-GENTS-01',
                terminalName: 'Gents Main POS Terminal',
                provider: 'Commercial Bank',
                model: 'Pax A920 Pro',
                tid: 'TID-001',
                isActive: true,
                isDefault: true,
              },
            ],
            defaultBankAccount: {
              id: 'bank-1',
              accountAlias: 'CommBank - Gents Ops',
              bankName: 'Commercial Bank of Ceylon',
              accountHolderName: 'Hair Avenue (Pvt) Ltd',
              accountNumberMasked: '•••• •••• 5678',
              branch: 'Kollupitiya Branch',
              currency: 'LKR',
              isActive: true,
              isDefault: true,
            },
            defaultCardTerminal: {
              id: 'term-1',
              terminalCode: 'TERM-GENTS-01',
              terminalName: 'Gents Main POS Terminal',
              provider: 'Commercial Bank',
              model: 'Pax A920 Pro',
              tid: 'TID-001',
              isActive: true,
              isDefault: true,
            },
          },
          {
            section: { id: 'sec-ladies', code: 'LADIES', name: 'Ladies Section' },
            bankAccounts: [],
            cardTerminals: [],
            defaultBankAccount: null,
            defaultCardTerminal: null,
          },
          {
            section: { id: 'sec-retail', code: 'RETAIL', name: 'Retail & Merchandise' },
            bankAccounts: [],
            cardTerminals: [],
            defaultBankAccount: null,
            defaultCardTerminal: null,
          },
        ],
      });
    });

    // Mock Retail Routing GET
    await page.route('**/api/v1/payment-routing/retail', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          parentSection: {
            id: 'sec-gents',
            code: 'GENTS',
            name: 'Gents Section',
          },
          lastUpdatedAt: new Date().toISOString(),
          defaultBankAccount: null,
          defaultCardTerminal: null,
        },
      });
    });

    // Mock Resolve Routing GET
    await page.route('**/api/v1/payment-routing/resolve/*', async (route) => {
      await route.fulfill({
        status: 200,
        json: {
          originalSection: { id: 'sec-retail', code: 'RETAIL', name: 'Retail & Merchandise' },
          effectiveSection: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
          isRouted: true,
          bankAccounts: [
            {
              id: 'bank-1',
              accountAlias: 'CommBank - Gents Ops',
              bankName: 'Commercial Bank of Ceylon',
              accountHolderName: 'Hair Avenue (Pvt) Ltd',
              accountNumberMasked: '•••• •••• 5678',
              branch: 'Kollupitiya Branch',
              currency: 'LKR',
              isActive: true,
              isDefault: true,
            },
          ],
          cardTerminals: [
            {
              id: 'term-1',
              terminalCode: 'TERM-GENTS-01',
              terminalName: 'Gents Main POS Terminal',
              provider: 'Commercial Bank',
              model: 'Pax A920 Pro',
              tid: 'TID-001',
              isActive: true,
              isDefault: true,
            },
          ],
          defaultBankAccount: {
            id: 'bank-1',
            accountAlias: 'CommBank - Gents Ops',
            bankName: 'Commercial Bank of Ceylon',
            accountHolderName: 'Hair Avenue (Pvt) Ltd',
            accountNumberMasked: '•••• •••• 5678',
            branch: 'Kollupitiya Branch',
            currency: 'LKR',
            isActive: true,
            isDefault: true,
          },
          defaultCardTerminal: {
            id: 'term-1',
            terminalCode: 'TERM-GENTS-01',
            terminalName: 'Gents Main POS Terminal',
            provider: 'Commercial Bank',
            model: 'Pax A920 Pro',
            tid: 'TID-001',
            isActive: true,
            isDefault: true,
          },
        },
      });
    });

    // Mock Retail Routing History GET
    await page.route('**/api/v1/payment-routing/retail/history', async (route) => {
      await route.fulfill({
        status: 200,
        json: [
          {
            id: 'hist-1',
            previousParentSection: null,
            newParentSection: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
            reason: 'Initial setup of retail tender routing to Gents',
            changedById: 'admin-uuid',
            createdAt: new Date().toISOString(),
          },
        ],
      });
    });

    // 1. Visit login page and log in
    await page.goto('/login');
    await page.fill('input[type="text"], input[name="username"]', 'admin');
    await page.fill('input[type="password"]', 'StrongPass123!');
    await page.click('button[type="submit"]');

    // 2. Wait for navigation to dashboard/health page
    await expect(page).toHaveURL('/');

    // 3. Navigate to Banking & Routing via Sidebar
    const bankingNav = page.locator('aside a', { hasText: 'Banking & Routing' });
    await expect(bankingNav).toBeVisible();
    await bankingNav.click();

    // 4. Verify we are on /banking
    await expect(page).toHaveURL('/banking');
    await expect(page.locator('h1')).toContainText('Banking & Card Terminals');

    // 5. Verify Bank Accounts tab is active and shows bank data
    await expect(page.getByText('CommBank - Gents Ops')).toBeVisible();
    await expect(page.getByText('•••• •••• 5678')).toBeVisible();

    // 6. Click "Add Bank Account" and verify dialog opens
    const addBankBtn = page.getByRole('button', { name: 'Add Bank Account' });
    await addBankBtn.click();
    await expect(page.getByText('Register a business bank account')).toBeVisible();
    // Close dialog
    await page.getByRole('button', { name: 'Cancel' }).click();

    // 7. Switch to "Card Terminals" tab
    await page.getByRole('button', { name: 'Card Terminals' }).click();
    await expect(page.getByText('TERM-GENTS-01')).toBeVisible();
    await expect(page.getByText('Pax A920 Pro')).toBeVisible();

    // 8. Switch to "Section Payment Routing" tab
    await page.getByRole('button', { name: 'Section Payment Routing' }).click();
    await expect(page.getByText('Gents Section')).toBeVisible();
    await expect(page.getByText('Section Payment Architecture:')).toBeVisible();

    // 9. Switch to "Retail Routing" tab
    await page.getByRole('button', { name: 'Retail Routing', exact: true }).click();
    await expect(page.getByText('Retail Section Tender Routing Invariant')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Current Parent Section' })).toBeVisible();
    await expect(page.getByText('Effective Resolved Tender Preview')).toBeVisible();
    await expect(page.getByText('Settles via:')).toBeVisible();
  });
});
