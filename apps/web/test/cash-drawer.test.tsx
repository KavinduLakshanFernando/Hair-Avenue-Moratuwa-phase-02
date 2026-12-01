import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CashDrawerDashboard } from '@/features/cash-drawer/components/CashDrawerDashboard';
import { OpenDrawerDialog } from '@/features/cash-drawer/components/OpenDrawerDialog';
import { CashMovementDialog } from '@/features/cash-drawer/components/CashMovementDialog';
import { CloseDrawerDialog } from '@/features/cash-drawer/components/CloseDrawerDialog';
import { SessionReconciliationDialog } from '@/features/cash-drawer/components/SessionReconciliationDialog';
import { SessionsHistoryTab } from '@/features/cash-drawer/components/SessionsHistoryTab';
import { CashDrawerPage } from '@/features/cash-drawer/pages/CashDrawerPage';
import * as AuthContextModule from '@/features/auth/context/AuthContext';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import { customAxiosInstance } from '@/lib/axios';
import type {
  CashDrawerCurrentResponseDto,
  CashDrawerSessionResponseDto,
} from '@/generated/api/model';

// Mock customAxiosInstance
vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
}));

const mockCashierUser = {
  id: 'user-cashier-1',
  fullName: 'Kasun Perera',
  username: 'kasun.p',
  email: 'kasun@hairavenue.local',
  isActive: true,
  roles: ['CASHIER'],
  permissions: ['cash_drawer.read', 'cash_drawer.open', 'cash_drawer.close', 'cash_drawer.record_cash_in', 'cash_drawer.record_cash_out', 'cash_drawer.cash_drop', 'cash_drawer.view_history'],
  isPasswordChangeRequired: false,
};

const mockManagerUser = {
  id: 'user-manager-1',
  fullName: 'Nimal Jayawardena',
  username: 'nimal.j',
  email: 'nimal@hairavenue.local',
  isActive: true,
  roles: ['MANAGER'],
  permissions: ['cash_drawer.read', 'cash_drawer.manager_override', 'cash_drawer.view_history'],
  isPasswordChangeRequired: false,
};

const mockActiveSession: CashDrawerSessionResponseDto = {
  id: 'session-1',
  sessionNumber: 'CDS-00001',
  drawerCode: 'MAIN',
  status: 'OPEN' as any,
  openingCash: 10000,
  openedAt: new Date().toISOString(),
  openedBy: {
    id: 'user-cashier-1',
    fullName: 'Kasun Perera',
    username: 'kasun.p',
  },
  closedAt: null,
  closedBy: null,
  expectedClosingCash: null,
  actualCountedCash: null,
  cashVariance: null,
  closingNotes: null,
  isManagerOverride: false,
  overrideManager: null,
  overrideReason: null,
  balance: {
    sessionId: 'session-1',
    sessionNumber: 'CDS-00001',
    openingCash: 10000,
    totalCashIn: 5000,
    totalCashOut: 1500,
    totalCashDrop: 2000,
    expectedCash: 11500,
    movementCount: 3,
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockSessionSummary = {
  sessionId: 'session-1',
  totalSalesRevenue: 0,
  sectionRevenue: { gents: 0, ladies: 0, weddings: 0, retail: 0, other: 0 },
  collections: { cash: 0, card: 12500, bankTransfer: 0, total: 12500 },
  cardCollectionsByTerminal: [
    {
      terminalId: 'term-gents',
      terminalCode: 'GENTS-01',
      terminalName: 'Gents Card Machine',
      bankAccountAlias: 'Gents Settlement',
      transactionCount: 3,
      grossAmount: 7000,
      refundAmount: 0,
      netAmount: 7000,
      requiresReview: false,
    },
    {
      terminalId: 'term-ladies',
      terminalCode: 'LADIES-01',
      terminalName: 'Ladies Card Machine',
      bankAccountAlias: 'Ladies Settlement',
      transactionCount: 2,
      grossAmount: 5500,
      refundAmount: 0,
      netAmount: 5500,
      requiresReview: false,
    },
  ],
  cashMovements: {
    posCashCollections: 0,
    manualCashIn: 0,
    cashExpensesOut: 0,
    staffAdvanceOut: 0,
    refundOut: 0,
    safeDrops: 0,
    otherCashOut: 0,
  },
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Cash Drawer Feature Unit & Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockCashierUser,
      accessToken: 'token-123',
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshProfile: vi.fn(),
    });
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  describe('1. Cash Drawer Dashboard - Closed State', () => {
    it('should display Closed Register hero when no active session is open', async () => {
      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        success: true,
        data: {
          hasActiveSession: false,
          session: null,
        } as CashDrawerCurrentResponseDto,
      });

      renderWithProviders(<CashDrawerDashboard />);

      await waitFor(() => {
        expect(
          screen.getByText('Main Salon Cash Drawer is Currently Closed'),
        ).toBeInTheDocument();
      });

      expect(
        screen.getByText('Open Daily Cash Drawer Session'),
      ).toBeInTheDocument();
    });
  });

  describe('2. Open Drawer Dialog', () => {
    it('should display opening cashier name and allow submitting float', async () => {
      const onSuccessMock = vi.fn();
      const onCloseMock = vi.fn();

      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        defaultOpeningAmount: 50000,
        currency: 'LKR',
        denominations: [5000, 1000],
        timezone: 'Asia/Colombo',
      });

      renderWithProviders(
        <OpenDrawerDialog
          isOpen={true}
          onClose={onCloseMock}
          onSuccess={onSuccessMock}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/Open Cash Drawer/i)).toBeInTheDocument();
      });
      expect(screen.getByText(/Kasun Perera/i)).toBeInTheDocument();

      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        success: true,
        data: mockActiveSession,
      });

      const submitBtn = screen.getByRole('button', { name: /Confirm & Open Drawer/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/cash-drawer/open',
            method: 'POST',
            data: expect.objectContaining({ openingCash: expect.any(Number) }),
          }),
        );
      });
    });

    it('should omit mismatched denomination breakdown when manual count override is entered', async () => {
      const onSuccessMock = vi.fn();
      const onCloseMock = vi.fn();

      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        defaultOpeningAmount: 50000,
        currency: 'LKR',
        denominations: [5000, 1000],
        timezone: 'Asia/Colombo',
      });

      renderWithProviders(
        <OpenDrawerDialog
          isOpen={true}
          onClose={onCloseMock}
          onSuccess={onSuccessMock}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/Open Cash Drawer/i)).toBeInTheDocument();
      });

      // User enters manual count override
      const manualInput = screen.getByLabelText(/Manual count override/i);
      fireEvent.change(manualInput, { target: { value: '45000' } });

      // Reason for difference
      await waitFor(() => {
        expect(screen.getByPlaceholderText(/Safe held only/i)).toBeInTheDocument();
      });
      const reasonInput = screen.getByPlaceholderText(/Safe held only/i);
      fireEvent.change(reasonInput, { target: { value: 'Safe held only 45k this morning' } });

      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        success: true,
        data: mockActiveSession,
      });

      const submitBtn = screen.getByRole('button', { name: /Confirm & Open Drawer/i });
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/cash-drawer/open',
            method: 'POST',
            data: expect.objectContaining({
              openingCash: 45000,
              openingVarianceReason: 'Safe held only 45k this morning',
              denominationBreakdown: undefined,
            }),
          }),
        );
      });
    });
  });

  describe('3. Cash Drawer Dashboard - Active Session', () => {
    it('should render active session details, KPI cards, and movement timeline', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/sessions/') && url.includes('/summary')) {
          return {
            ...mockSessionSummary,
            cashMovements: {
              ...mockSessionSummary.cashMovements,
              posCashCollections: 5000,
            },
          };
        }
        if (url.includes('card-reconciliations')) {
          return [];
        }
        if (url.includes('/movements/ledger')) {
          return {
            data: [
              {
                id: 'mov-1',
                movementNumber: 'CDM-00001',
                type: 'CASH_IN',
                category: 'CASH_IN',
                amount: 5000,
                signedAmount: 5000,
                reason: 'Added float change',
                reference: 'ENV-1',
                operator: mockCashierUser,
                createdAt: new Date().toISOString(),
                runningBalance: 15000,
              },
            ],
            totalPages: 1,
          };
        }
        return {};
      });

      renderWithProviders(<CashDrawerDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/Active Cash Drawer Session: CDS-00001/i)).toBeInTheDocument();
      });

      expect(screen.getByText('Opening Cash Float')).toBeInTheDocument();
      expect(screen.getByText('Expected Cash In Drawer')).toBeInTheDocument();
      expect(screen.getByText('Kasun Perera')).toBeInTheDocument();
      expect(screen.getByText('Opened by')).toBeInTheDocument();
      expect(screen.getByText('Started at')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Close & Reconcile Drawer/i })).toBeInTheDocument();
      expect(screen.queryByText('MAIN')).not.toBeInTheDocument();
      await waitFor(() => {
        expect(screen.getByText('Cash Movement Timeline')).toBeInTheDocument();
      });
    });

    it('should not contain Count Cash button in quick actions section (Bug 07)', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/sessions/') && url.includes('/summary')) {
          return mockSessionSummary;
        }
        if (url.includes('card-reconciliations')) {
          return [];
        }
        return {};
      });

      renderWithProviders(<CashDrawerDashboard />);

      await waitFor(() => {
        expect(screen.getByText(/Active Cash Drawer Session: CDS-00001/i)).toBeInTheDocument();
      });

      expect(screen.getByText('Cash Register Quick Actions')).toBeInTheDocument();
      expect(screen.getByText('Record Cash In (+)')).toBeInTheDocument();
      expect(screen.getByText('Record Cash Out (-)')).toBeInTheDocument();
      expect(screen.getByText('Safe Drop')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /count cash/i })).not.toBeInTheDocument();
    });

    it('should display cash in and cash out in separate columns on live ledger with cash out in red font (QA 09)', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/sessions/') && url.includes('/summary')) {
          return mockSessionSummary;
        }
        if (url.includes('card-reconciliations')) {
          return [];
        }
        if (url.includes('/movements/ledger')) {
          return {
            data: [
              {
                id: 'mov-in-1',
                movementNumber: 'CDM-00001',
                type: 'CASH_IN',
                category: 'CASH_IN',
                amount: 3000,
                signedAmount: 3000,
                reason: 'Float deposit',
                reference: 'REF-1',
                operator: mockCashierUser,
                createdAt: new Date().toISOString(),
                runningBalance: 13000,
              },
              {
                id: 'mov-out-1',
                movementNumber: 'CDM-00002',
                type: 'CASH_OUT',
                category: 'CASH_OUT',
                amount: 1200,
                signedAmount: -1200,
                reason: 'Petty cash purchase',
                reference: 'REF-2',
                operator: mockCashierUser,
                createdAt: new Date().toISOString(),
                runningBalance: 11800,
              },
            ],
            totalPages: 1,
          };
        }
        return {};
      });

      renderWithProviders(<CashDrawerDashboard />);

      await waitFor(() => {
        expect(screen.getByText('CASH IN (LKR)')).toBeInTheDocument();
        expect(screen.getByText('CASH OUT (LKR)')).toBeInTheDocument();
      });

      const cashInSpan = screen.getByText('+3,000.00');
      expect(cashInSpan).toBeInTheDocument();
      expect(cashInSpan.className).toContain('text-[#027A48]');

      const cashOutSpan = screen.getByText('-1,200.00');
      expect(cashOutSpan).toBeInTheDocument();
      expect(cashOutSpan.className).toContain('text-red-600');
    });

    it('should not render search movements input on live ledger table (QA 10)', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/sessions/') && url.includes('/summary')) {
          return mockSessionSummary;
        }
        if (url.includes('card-reconciliations')) {
          return [];
        }
        if (url.includes('/movements/ledger')) {
          return {
            data: [],
            totalPages: 1,
          };
        }
        return {};
      });

      renderWithProviders(<CashDrawerDashboard />);

      await waitFor(() => {
        expect(screen.getByText('Session Movements (Live Ledger)')).toBeInTheDocument();
      });

      expect(screen.queryByPlaceholderText(/search movements/i)).not.toBeInTheDocument();
    });
  });

  describe('4. Cash Movement Dialog & Overdraw Validation', () => {
    it('should alert user when withdrawal exceeds available cash', async () => {
      renderWithProviders(
        <CashMovementDialog
          isOpen={true}
          initialType="CASH_OUT"
          availableCash={3000}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />,
      );

      expect(screen.getByText(/Record Cash Drawer Movement/i)).toBeInTheDocument();
      expect(screen.getByText(/LKR 3,000.00/i)).toBeInTheDocument();

      const amountInput = screen.getByPlaceholderText('0.00');
      // Enter 5000 (exceeds available 3000)
      fireEvent.change(amountInput, { target: { value: '5000' } });

      await waitFor(() => {
        expect(screen.getByText(/Overdraw Protection Alert/i)).toBeInTheDocument();
      });
    });
  });

  describe('5. Close Drawer Dialog & Live Reconciliation Variance', () => {
    it('should compute live variance and identify BALANCED, SHORTAGE, and OVERAGE', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/config')) {
          return { defaultOpeningAmount: 50000, currency: 'LKR', denominations: [5000, 1000], timezone: 'Asia/Colombo' };
        }
        if (url.includes('/summary')) {
          return {
            sessionId: 'session-1',
            totalSalesRevenue: 0,
            sectionRevenue: { gents: 0, ladies: 0, weddings: 0, retail: 0, other: 0 },
            collections: { cash: 0, card: 0, bankTransfer: 0, total: 0 },
            cashMovements: {
              posCashCollections: 0,
              manualCashIn: 1500,
              cashExpensesOut: 0,
              staffAdvanceOut: 0,
              refundOut: 0,
              safeDrops: 0,
              otherCashOut: 0,
            },
          };
        }
        return {};
      });

      renderWithProviders(
        <CloseDrawerDialog
          isOpen={true}
          session={mockActiveSession}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />,
      );

      expect(screen.getByText(/Close Cash Drawer & Reconcile/i)).toBeInTheDocument();
      expect(screen.getAllByText(/LKR 11,500.00/i)[0]).toBeInTheDocument();

      const countedInput = await screen.findByLabelText(/Manual count override/i);

      fireEvent.change(countedInput, { target: { value: '11500' } });
      await waitFor(() => {
        expect(screen.getByText(/Reconciliation Status: BALANCED/i)).toBeInTheDocument();
      });

      // 2. Less than expected -> SHORTAGE
      fireEvent.change(countedInput, { target: { value: '11200' } });
      await waitFor(() => {
        expect(screen.getByText(/Reconciliation Status: SHORTAGE/i)).toBeInTheDocument();
        expect(screen.getByText(/-300.00/)).toBeInTheDocument();
      });

      // 3. More than expected -> OVERAGE
      fireEvent.change(countedInput, { target: { value: '11800' } });
      await waitFor(() => {
        expect(screen.getByText(/Reconciliation Status: OVERAGE/i)).toBeInTheDocument();
        expect(screen.getByText(/\+300.00/)).toBeInTheDocument();
      });
    });

    it('should show manager override reason field when closing another cashier session', async () => {
      // User is Manager (not opening cashier Kasun)
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: mockManagerUser,
        accessToken: 'token-mgr',
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshProfile: vi.fn(),
      });

      renderWithProviders(
        <CloseDrawerDialog
          isOpen={true}
          session={mockActiveSession}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />,
      );

      expect(screen.getByText(/Manager override reason/i)).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText(/Required for closing another cashier's session/i),
      ).toBeInTheDocument();
    });

    it('allows confirm close with shortage when variance explanation is provided', async () => {
      const onSuccess = vi.fn();
      vi.mocked(customAxiosInstance).mockImplementation(async (cfg: { url?: string; method?: string }) => {
        const url = cfg.url ?? '';
        if (url.includes('/config')) {
          return { denominations: [5000, 1000, 500, 100] };
        }
        if (url.includes('/summary')) {
          return {
            sessionId: 'session-1',
            totalSalesRevenue: 0,
            sectionRevenue: { gents: 0, ladies: 0, weddings: 0, retail: 0, other: 0 },
            collections: { cash: 0, card: 0, bankTransfer: 0, total: 0 },
            cashMovements: {
              posCashCollections: 0,
              manualCashIn: 1500,
              cashExpensesOut: 0,
              staffAdvanceOut: 0,
              refundOut: 0,
              safeDrops: 0,
              otherCashOut: 0,
            },
          };
        }
        if (url.includes('/close')) {
          return { data: { sessionId: 'session-1', varianceStatus: 'SHORTAGE' } };
        }
        return {};
      });

      renderWithProviders(
        <CloseDrawerDialog
          isOpen={true}
          session={mockActiveSession}
          onClose={vi.fn()}
          onSuccess={onSuccess}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText(/Close Cash Drawer & Reconcile/i)).toBeInTheDocument();
      });

      const confirmBtn = screen.getByRole('button', { name: /Confirm & Close Drawer/i });
      expect(confirmBtn).not.toBeDisabled();

      const countedInput = await screen.findByLabelText(/Manual count override/i);
      fireEvent.change(countedInput, { target: { value: '11200' } });

      await waitFor(() => {
        expect(screen.getByText(/Reconciliation Status: SHORTAGE/i)).toBeInTheDocument();
      });

      const varianceInput = screen.getByPlaceholderText(/Describe reason for shortage/i);
      fireEvent.change(varianceInput, { target: { value: 'Two notes missing from float' } });

      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/cash-drawer/close',
            method: 'POST',
            data: expect.objectContaining({
              actualCountedCash: 11200,
              varianceExplanation: 'Two notes missing from float',
            }),
          }),
        );
      });
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  describe('6. Sessions History Tab', () => {
    it('should render historical sessions with variance tags', async () => {
      vi.mocked(customAxiosInstance).mockResolvedValueOnce({
        success: true,
        data: {
          data: [
            {
              id: 'sess-past-1',
              sessionNumber: 'CDS-00001',
              drawerCode: 'MAIN',
              status: 'CLOSED' as any,
              openingCash: 5000,
              openedAt: new Date().toISOString(),
              openedBy: { id: 'u-1', fullName: 'Kasun Perera', username: 'kasun.p' },
              closedAt: new Date().toISOString(),
              closedBy: { id: 'u-1', fullName: 'Kasun Perera', username: 'kasun.p' },
              expectedClosingCash: 12000,
              actualCountedCash: 11950,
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

      renderWithProviders(<SessionsHistoryTab />);

      await waitFor(() => {
        expect(screen.getByText('CDS-00001')).toBeInTheDocument();
      });

      expect(screen.getByText('CLOSED')).toBeInTheDocument();
      expect(screen.getByText('-50.00')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Reconciliation/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Movements/i })).toBeInTheDocument();
    });
  });

  describe('7. Session Reconciliation Statement Print Dialog', () => {
    const mockReconciliationData: any = {
      sessionId: 'sess-123',
      sessionNumber: 'CDS-00042',
      status: 'CLOSED',
      openingCash: 10000,
      openedAt: new Date('2026-11-26T08:00:00Z').toISOString(),
      openedBy: { id: 'u-1', fullName: 'Kasun Perera', username: 'kasun.p' },
      closedAt: new Date('2026-11-26T17:00:00Z').toISOString(),
      closedBy: { id: 'u-1', fullName: 'Kasun Perera', username: 'kasun.p' },
      totalCashIn: 5000,
      totalCashOut: 1000,
      totalCashDrop: 2000,
      netMovementEffect: 2000,
      expectedCash: 12000,
      actualCountedCash: 12000,
      cashVariance: 0,
      varianceStatus: 'BALANCED',
      closingNotes: 'Closing count verified.',
      isManagerOverride: false,
      overrideManager: null,
      overrideReason: null,
      movements: [],
    };

    it('should render the full reconciliation statement with printable classes and allow printing', () => {
      const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

      renderWithProviders(
        <SessionReconciliationDialog
          isOpen={true}
          sessionId="sess-123"
          initialData={mockReconciliationData}
          onClose={vi.fn()}
        />,
      );

      // Verify statement contents
      expect(screen.getByText(/Cash Drawer Reconciliation Statement/i)).toBeInTheDocument();
      expect(screen.getAllByText(/CDS-00042/i).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText(/HAIR AVENUE/i)).toBeInTheDocument();
      expect(screen.getByText(/Shared Counter Cash Drawer Daily Reconciliation/i)).toBeInTheDocument();
      expect(screen.getByText(/Calculated Expected Cash/i)).toBeInTheDocument();
      expect(screen.getByText(/Actual Physically Counted Cash/i)).toBeInTheDocument();
      expect(screen.getByText(/Final Reconciliation Variance \(BALANCED\)/i)).toBeInTheDocument();
      expect(screen.getByText(/Cashier Signature & Date:/i)).toBeInTheDocument();
      expect(screen.getByText(/Manager Signature & Stamp:/i)).toBeInTheDocument();

      // Verify printable classes exist in the DOM
      const overlay = document.querySelector('.reconciliation-print-overlay');
      const dialog = document.querySelector('.reconciliation-print-dialog');
      const printableArea = document.querySelector('.reconciliation-printable-statement');

      expect(overlay).toBeInTheDocument();
      expect(dialog).toBeInTheDocument();
      expect(printableArea).toBeInTheDocument();
      expect(printableArea).toHaveClass('printable-area');

      // Test Print button click
      const printBtn = screen.getByRole('button', { name: /Print Report/i });
      expect(printBtn).not.toBeDisabled();
      fireEvent.click(printBtn);
      expect(printSpy).toHaveBeenCalledTimes(1);

      printSpy.mockRestore();
    });

    it('should disable Print Report button when statement data is not loaded', () => {
      renderWithProviders(
        <SessionReconciliationDialog
          isOpen={true}
          sessionId={null}
          initialData={null}
          onClose={vi.fn()}
        />,
      );

      const printBtn = screen.getByRole('button', { name: /Print Report/i });
      expect(printBtn).toBeDisabled();
    });
  });

  describe('7. Cash Drawer Page Date Range Filtering (Bug 08)', () => {
    it('should render interactive date range filter component and allow preset selection', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/movements/ledger')) {
          return { data: [], totalPages: 1 };
        }
        if (url.includes('/sessions')) {
          return { data: [mockActiveSession], total: 1, totalPages: 1 };
        }
        return {};
      });

      renderWithProviders(<CashDrawerPage />);

      await waitFor(() => {
        expect(screen.getByText(/Active Cash Drawer Session: CDS-00001/i)).toBeInTheDocument();
      });

      // Find date filter trigger button
      const dateFilterButton = screen.getByRole('button', { name: /filter cash drawer date range/i });
      expect(dateFilterButton).toBeInTheDocument();
      expect(dateFilterButton).toHaveTextContent(/Business date: Today/i);

      // Open dropdown
      fireEvent.click(dateFilterButton);
      expect(screen.getByText('Select Date Range')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Yesterday$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^This Week$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^This Month$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^All Dates$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Custom$/i })).toBeInTheDocument();

      // Click "Yesterday"
      fireEvent.click(screen.getByRole('button', { name: /^Yesterday$/i }));

      // Should update label, display Historical Sessions tab, and KEEP top dashboard cards visible
      expect(screen.getByRole('button', { name: /filter cash drawer date range/i })).toHaveTextContent(/Business date: Yesterday/i);
      expect(screen.getByRole('button', { name: /Historical Sessions & Reconciliation Audit/i })).toBeInTheDocument();
      expect(screen.getByText(/Active Cash Drawer Session: CDS-00001/i)).toBeInTheDocument();
      expect(screen.getByText('Expected Cash In Drawer')).toBeInTheDocument();
      expect(screen.getByText('Opening Cash Float')).toBeInTheDocument();
    });

    it('should allow custom date range selection and resetting to today', async () => {
      vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
        const url = config?.url || '';
        if (url.includes('/cash-drawer/current')) {
          return {
            hasActiveSession: true,
            session: mockActiveSession,
          } as CashDrawerCurrentResponseDto;
        }
        if (url.includes('/movements/ledger')) {
          return { data: [], totalPages: 1 };
        }
        if (url.includes('/sessions')) {
          return { data: [mockActiveSession], total: 1, totalPages: 1 };
        }
        return {};
      });

      renderWithProviders(<CashDrawerPage />);

      await waitFor(() => {
        expect(screen.getByText(/Active Cash Drawer Session: CDS-00001/i)).toBeInTheDocument();
      });

      const dateFilterButton = screen.getByRole('button', { name: /filter cash drawer date range/i });
      fireEvent.click(dateFilterButton);

      // Select Custom
      fireEvent.click(screen.getByRole('button', { name: /^Custom$/i }));
      expect(screen.getByText('Custom Date Range:')).toBeInTheDocument();

      // Reset to today
      const resetBtn = screen.getByRole('button', { name: /reset to today/i });
      fireEvent.click(resetBtn);

      expect(screen.getByRole('button', { name: /filter cash drawer date range/i })).toHaveTextContent(/Business date: Today/i);
    });
  });
});
