import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentsSettlementsPage } from '@/features/payments/pages/PaymentsSettlementsPage';

vi.mock('@/features/access-control/hooks/usePermission', () => ({
  usePermission: (perm: string) => perm === 'payments.read',
}));

const mockList = vi.fn();
const mockSummary = vi.fn();

vi.mock('@/generated/api/payments-settlement/payments-settlement', () => ({
  usePaymentsControllerFindPaymentSettlements: () => mockList(),
  usePaymentsControllerGetPaymentSettlementsSummary: () => mockSummary(),
  usePaymentsControllerGetPaymentSettlementDetail: () => ({
    data: undefined,
    isLoading: false,
    error: null,
  }),
}));

vi.mock('@/features/payments/components/PaymentSettlementDetailDrawer', () => ({
  PaymentSettlementDetailDrawer: () => null,
}));

vi.mock('@/generated/api/sections/sections', () => ({
  useSectionsControllerFindAll: () => ({ data: [{ id: 's1', code: 'GENTS', name: 'Gents' }] }),
}));

vi.mock('@/generated/api/bank-accounts/bank-accounts', () => ({
  useBankAccountsControllerFindAll: () => ({ data: { data: [] } }),
}));

vi.mock('@/generated/api/card-terminals/card-terminals', () => ({
  useCardTerminalsControllerFindAll: () => ({ data: [] }),
}));

vi.mock('@/generated/api/users/users', () => ({
  useUsersControllerFindAll: () => ({ data: { items: [] } }),
}));

describe('PaymentsSettlementsPage', () => {
  beforeEach(() => {
    mockList.mockReturnValue({
      data: {
        items: [
          {
            id: 'p1',
            paymentNumber: 'PAY-00014',
            invoiceNumber: 'INV-00014',
            method: 'CASH',
            status: 'CONFIRMED',
            amount: 1000,
            createdAt: new Date().toISOString(),
            section: { code: 'GENTS', name: 'Gents' },
            createdBy: { fullName: 'Cashier' },
            isMixedInvoice: true,
          },
        ],
        total: 1,
        totalPages: 1,
      },
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    });
    mockSummary.mockReturnValue({
      data: {
        totalConfirmedCollections: '1500.00',
        cashCollections: '1000.00',
        cardCollections: '500.00',
        bankTransferCollections: '0.00',
        pendingVerification: '500.00',
        refunds: '0.00',
        netCollections: '1500.00',
        transactionCount: 3,
      },
    });
  });

  it('renders KPI totals and mixed payment row without double-counting labels', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <PaymentsSettlementsPage />
      </QueryClientProvider>,
    );

    expect(screen.getByText('Payments & Settlements')).toBeInTheDocument();
    expect(screen.getByText('PAY-00014')).toBeInTheDocument();
    expect(screen.getByText('Confirmed collections')).toBeInTheDocument();
    expect(screen.getAllByText(/1,500\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText('MIXED')).toBeInTheDocument();
  });

  it('shows empty state when no rows', () => {
    mockList.mockReturnValue({
      data: { items: [], total: 0, totalPages: 1 },
      isLoading: false,
      isFetching: false,
      refetch: vi.fn(),
    });

    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <PaymentsSettlementsPage />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/No payment transactions match the active filters/)).toBeInTheDocument();
  });
});