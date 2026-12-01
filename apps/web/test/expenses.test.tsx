import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import * as React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { customAxiosInstance } from '@/lib/axios';
import { ExpensesPage } from '@/features/expenses/pages/ExpensesPage';
import { RecordExpenseDialog } from '@/features/expenses/components/RecordExpenseDialog';
import { ExpenseCategoryDialog } from '@/features/expenses/components/ExpenseCategoryDialog';

vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
  API_BASE_URL: 'http://localhost:4000',
}));

vi.mock('@/features/access-control/hooks/usePermission', () => ({
  usePermission: vi.fn().mockReturnValue(true),
}));

vi.mock('@/generated/api/sections/sections', () => ({
  useSectionsControllerFindAll: vi.fn().mockReturnValue({
    data: [
      { id: 'sec-1', code: 'LADIES', name: 'Ladies Section' },
      { id: 'sec-2', code: 'GENTS', name: 'Gents Section' },
    ],
  }),
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
};

describe('Expenses Feature Frontend Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. ExpensesPage renders header, KPI metrics, and tab controls', async () => {
    vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
      if (config.url === '/api/v1/expenses/categories') {
        return [
          { id: 'cat-1', code: 'SALON_SUPPLIES', name: 'Salon Supplies', isActive: true, totalExpenses: 25000 },
        ] as any;
      }
      if (config.url === '/api/v1/expenses') {
        return {
          items: [
            {
              id: 'exp-1',
              expenseNumber: 'EXP-00001',
              categoryId: 'cat-1',
              category: { id: 'cat-1', code: 'SALON_SUPPLIES', name: 'Salon Supplies' },
              description: 'Cleaning liquids & sanitizers',
              amount: 5500,
              paymentMethod: 'CASH',
              status: 'PAID',
              expenseDate: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
          ],
          meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
        } as any;
      }
      return [] as any;
    });

    renderWithProviders(<ExpensesPage />);

    expect(screen.getByText(/Expenses & Operational Costs/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Page Expenses/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Cash Drawer Payouts/i)[0]).toBeInTheDocument();
    expect(screen.getAllByText(/Record Expense/i)[0]).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('EXP-00001')).toBeInTheDocument();
      expect(screen.getByText('Cleaning liquids & sanitizers')).toBeInTheDocument();
    });
  });

  it('2. RecordExpenseDialog renders form fields and defaults to cash register payout without payment or section selector', async () => {
    vi.mocked(customAxiosInstance).mockResolvedValueOnce([
      { id: 'cat-1', code: 'SALON_SUPPLIES', name: 'Salon Supplies', isActive: true },
    ] as any);

    renderWithProviders(
      <RecordExpenseDialog
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    expect(screen.getByText(/Record Salon Expense/i)).toBeInTheDocument();
    expect(screen.getByText(/Expense Category/i)).toBeInTheDocument();
    expect(screen.getByText(/Amount \(LKR\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Description \/ Purpose/i)).toBeInTheDocument();

    // Verify removed areas are NOT rendered
    expect(screen.queryByText(/Paid Via \/ Payment Method/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Cost Center \/ Section/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Receipt \/ Bill Ref/i)).not.toBeInTheDocument();
  });

  it('3. ExpenseCategoryDialog allows entering code and name', async () => {
    renderWithProviders(
      <ExpenseCategoryDialog
        open={true}
        onOpenChange={vi.fn()}
        onSuccess={vi.fn()}
      />,
    );

    expect(screen.getByText(/New Expense Category/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. CLEANING_SUPPLIES/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. Salon Cleaning & Sanitization/i)).toBeInTheDocument();
  });
});
