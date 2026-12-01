import { test, expect } from '@playwright/test';

test.describe('Hair Avenue Cash Drawer & Cashier Sessions Smoke Flow', () => {
  test('navigates to cash drawer, opens session, records movements, closes with live variance reconciliation, and views history', async ({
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
          accessToken: 'mock-cashier-jwt-token',
          expiresIn: 900,
          user: {
            id: 'mock-cashier-id-1',
            username: 'kasun.p',
            email: 'kasun@hairavenue.local',
            fullName: 'Kasun Perera',
            isActive: true,
            roles: ['CASHIER', 'ADMIN'],
            permissions: [
              'cash_drawer.read',
              'cash_drawer.open',
              'cash_drawer.close',
              'cash_drawer.record_cash_in',
              'cash_drawer.record_cash_out',
              'cash_drawer.cash_drop',
              'cash_drawer.view_history',
              'cash_drawer.view_reconciliation',
              'cash_drawer.manager_override',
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

    // State container for active session mock
    let activeSessionState: any = null;
    let movementsState: any[] = [];

    // 4. Mock Cash Drawer Current
    await page.route('**/api/v1/cash-drawer/current', async (route) => {
      if (activeSessionState) {
        await route.fulfill({
          status: 200,
          json: {
            hasActiveSession: true,
            session: activeSessionState,
          },
        });
      } else {
        await route.fulfill({
          status: 200,
          json: {
            hasActiveSession: false,
            session: null,
          },
        });
      }
    });

    // 5. Mock Cash Drawer Open
    await page.route('**/api/v1/cash-drawer/open', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      activeSessionState = {
        id: 'mock-session-uuid-1',
        sessionNumber: 'CDS-00001',
        drawerCode: 'MAIN',
        status: 'OPEN',
        openingCash: body.openingCash || 5000,
        openedAt: new Date().toISOString(),
        openedBy: {
          id: 'mock-cashier-id-1',
          fullName: 'Kasun Perera',
          username: 'kasun.p',
        },
        closedAt: null,
        closedBy: null,
        expectedClosingCash: null,
        actualCountedCash: null,
        cashVariance: null,
        closingNotes: body.notes || null,
        isManagerOverride: false,
        overrideManager: null,
        overrideReason: null,
        balance: {
          sessionId: 'mock-session-uuid-1',
          sessionNumber: 'CDS-00001',
          openingCash: body.openingCash || 5000,
          totalCashIn: 0,
          totalCashOut: 0,
          totalCashDrop: 0,
          expectedCash: body.openingCash || 5000,
          movementCount: 0,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await route.fulfill({
        status: 201,
        json: activeSessionState,
      });
    });

    // 6. Mock Cash Drawer Movements
    await page.route('**/api/v1/cash-drawer/movements', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      const seq = movementsState.length + 1;
      const signedAmount =
        body.type === 'CASH_IN' ? Number(body.amount) : -Number(body.amount);

      const newMov = {
        id: `mock-mov-${seq}`,
        movementNumber: `CDM-0000${seq}`,
        sessionId: 'mock-session-uuid-1',
        type: body.type,
        amount: Number(body.amount),
        signedAmount,
        operator: {
          id: 'mock-cashier-id-1',
          fullName: 'Kasun Perera',
          username: 'kasun.p',
        },
        reason: body.reason,
        reference: body.reference || null,
        createdAt: new Date().toISOString(),
      };
      movementsState.push(newMov);

      // Update session balance state
      if (activeSessionState && activeSessionState.balance) {
        if (body.type === 'CASH_IN') {
          activeSessionState.balance.totalCashIn += Number(body.amount);
        } else if (body.type === 'CASH_OUT') {
          activeSessionState.balance.totalCashOut += Number(body.amount);
        } else if (body.type === 'CASH_DROP') {
          activeSessionState.balance.totalCashDrop += Number(body.amount);
        }
        activeSessionState.balance.expectedCash += signedAmount;
        activeSessionState.balance.movementCount += 1;
      }

      await route.fulfill({
        status: 201,
        json: newMov,
      });
    });

    // 7. Mock Session Movements GET
    await page.route('**/api/v1/cash-drawer/sessions/*/movements', async (route) => {
      await route.fulfill({
        status: 200,
        json: movementsState,
      });
    });

    // 8. Mock Cash Drawer Close
    await page.route('**/api/v1/cash-drawer/close', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      const expected = activeSessionState?.balance?.expectedCash ?? 5000;
      const counted = Number(body.actualCountedCash);
      const variance = counted - expected;
      let varianceStatus = 'BALANCED';
      if (variance < 0) varianceStatus = 'SHORTAGE';
      else if (variance > 0) varianceStatus = 'OVERAGE';

      const closedRecon = {
        sessionId: 'mock-session-uuid-1',
        sessionNumber: 'CDS-00001',
        status: 'CLOSED',
        openingCash: activeSessionState?.openingCash || 5000,
        openedAt: activeSessionState?.openedAt || new Date().toISOString(),
        openedBy: activeSessionState?.openedBy,
        closedAt: new Date().toISOString(),
        closedBy: {
          id: 'mock-cashier-id-1',
          fullName: 'Kasun Perera',
          username: 'kasun.p',
        },
        totalCashIn: activeSessionState?.balance?.totalCashIn || 0,
        totalCashOut: activeSessionState?.balance?.totalCashOut || 0,
        totalCashDrop: activeSessionState?.balance?.totalCashDrop || 0,
        netMovementEffect: (activeSessionState?.balance?.totalCashIn || 0) - (activeSessionState?.balance?.totalCashOut || 0) - (activeSessionState?.balance?.totalCashDrop || 0),
        expectedCash: expected,
        actualCountedCash: counted,
        cashVariance: variance,
        varianceStatus,
        closingNotes: body.closingNotes || null,
        isManagerOverride: false,
        overrideManager: null,
        overrideReason: null,
        movements: movementsState,
      };

      activeSessionState = null;

      await route.fulfill({
        status: 200,
        json: closedRecon,
      });
    });

    // 9. Mock Sessions List
    await page.route('**/api/v1/cash-drawer/sessions*', async (route) => {
      if (route.request().url().includes('/movements') || route.request().url().includes('/reconciliation')) {
        await route.fallback();
        return;
      }
      await route.fulfill({
        status: 200,
        json: {
          data: [
            {
              id: 'mock-session-uuid-1',
              sessionNumber: 'CDS-00001',
              drawerCode: 'MAIN',
              status: 'CLOSED',
              openingCash: 5000,
              openedAt: new Date(Date.now() - 3600000).toISOString(),
              openedBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
              closedAt: new Date().toISOString(),
              closedBy: { id: 'mock-cashier-id-1', fullName: 'Kasun Perera', username: 'kasun.p' },
              expectedClosingCash: 4500,
              actualCountedCash: 4450,
              cashVariance: -50,
              closingNotes: 'Shortage noted',
              isManagerOverride: false,
              overrideManager: null,
              overrideReason: null,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            },
          ],
          total: 1,
          page: 1,
          limit: 15,
          totalPages: 1,
        },
      });
    });

    // --- STEP 1: Login ---
    await page.goto('/login');
    await page.fill('input[type="text"], input[name="username"]', 'kasun.p');
    await page.fill('input[type="password"]', 'Password123!');
    await page.click('button[type="submit"]');

    // Wait for main layout
    await expect(page.locator('text=System Health')).toBeVisible();

    // --- STEP 2: Navigate to Cash Drawer via Sidebar ---
    await page.click('text=Cash Drawer');
    await expect(
      page.locator('h1:has-text("Cash Drawer & Cashier Sessions")'),
    ).toBeVisible();

    // Verify initial closed state
    await expect(
      page.locator('text=Main Salon Cash Drawer is Currently Closed'),
    ).toBeVisible();

    // --- STEP 3: Open Daily Drawer Session ---
    await page.click('button:has-text("Open Daily Cash Drawer Session")');
    await expect(page.locator('#open-drawer-title')).toHaveText(
      'Open Daily Cash Drawer',
    );
    await expect(page.locator('text=Opening Cashier: Kasun Perera')).toBeVisible();

    // Enter opening float
    await page.fill('input[placeholder="0.00"]', '5000');
    await page.click('button:has-text("Open Cash Drawer")');

    // Verify session opened dashboard
    await expect(
      page.locator('text=Active Cash Drawer Session: CDS-00001'),
    ).toBeVisible();
    await expect(page.getByText('OPEN', { exact: true })).toBeVisible();
    await expect(page.locator('text=Opening Cash Float')).toBeVisible();
    await expect(page.locator('text=Expected Cash In Drawer')).toBeVisible();

    // --- STEP 4: Record Cash In Movement ---
    await page.locator('button', { hasText: 'Record Cash In (+)' }).first().click();
    await expect(page.locator('#movement-dialog-title')).toHaveText(
      'Record Cash Drawer Movement',
    );

    await page.fill('div[role="dialog"] input[type="number"]', '2500');
    await page.fill(
      'div[role="dialog"] input[placeholder*="Additional coin roll"]',
      'Additional change float from main safe',
    );
    await page.locator('div[role="dialog"] button[type="submit"]').click();

    // Verify ledger row appeared
    await expect(page.locator('text=CDM-00001')).toBeVisible();
    await expect(
      page.locator('text=Additional change float from main safe'),
    ).toBeVisible();

    // --- STEP 5: Safe Cash Drop Movement ---
    await page.locator('button', { hasText: 'Safe Cash Drop (-)' }).first().click();
    await expect(page.locator('#movement-dialog-title')).toBeVisible();

    await page.fill('div[role="dialog"] input[type="number"]', '3000');
    await page.fill(
      'div[role="dialog"] input[placeholder*="Mid-day safe drop"]',
      'Mid-day safe deposit transfer',
    );
    await page.locator('div[role="dialog"] button[type="submit"]').click();

    await expect(page.locator('text=CDM-00002')).toBeVisible();
    await expect(page.locator('text=Mid-day safe deposit transfer')).toBeVisible();

    // --- STEP 6: Close Drawer & Reconcile ---
    await page.locator('button', { hasText: 'Close & Reconcile Drawer' }).click();
    await expect(page.locator('#close-drawer-title')).toHaveText(
      'Close Cash Drawer & Reconcile',
    );

    // Enter counted cash with a shortage
    const countedInput = page.locator('div[role="dialog"] input[type="number"]');
    await countedInput.fill('4450');

    // Verify live variance status badge
    await expect(
      page.locator('text=Reconciliation Status: SHORTAGE'),
    ).toBeVisible();

    // Submit closing
    await page.locator('div[role="dialog"] button[type="submit"]').click();

    // Verify Reconciliation Statement modal appeared
    await expect(
      page.locator('text=Cash Drawer Reconciliation Statement'),
    ).toBeVisible();
    await expect(page.locator('text=HAIR AVENUE')).toBeVisible();
    await expect(
      page.locator('text=Final Reconciliation Variance (SHORTAGE)'),
    ).toBeVisible();

    // Close reconciliation modal
    await page.locator('div[role="dialog"] button:has-text("Close")').click();

    // --- STEP 7: View Session History Tab ---
    await page.click('button:has-text("Historical Sessions & Reconciliation")');
    await expect(page.locator('text=CDS-00001')).toBeVisible();
    await expect(page.getByText('CLOSED', { exact: true })).toBeVisible();
    await expect(page.locator('button:has-text("Movements")')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reconciliation', exact: true })).toBeVisible();
  });
});
