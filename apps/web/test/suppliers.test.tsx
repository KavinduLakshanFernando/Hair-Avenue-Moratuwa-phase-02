import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SuppliersPage } from '@/features/suppliers/pages/SuppliersPage';
import { SuppliersListTab } from '@/features/suppliers/components/SuppliersListTab';
import { SupplierAgingTab } from '@/features/suppliers/components/SupplierAgingTab';
import { SupplierFormDialog } from '@/features/suppliers/components/SupplierFormDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import { customAxiosInstance } from '@/lib/axios';
import { Supplier, SupplierApAgingReport } from '@/features/suppliers/types/supplier.types';

vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
}));

const mockSuppliers: Supplier[] = [
  {
    id: 'sup-1',
    supplierCode: 'SUP-00001',
    name: 'L’Oréal Professional',
    contactPerson: 'Saman Kumara',
    phone: '0771234567',
    email: 'orders@loreal.lk',
    address: 'Colombo 03',
    taxNumber: 'VAT-12345',
    creditPeriodDays: 30,
    creditLimit: 500000,
    bankName: 'Commercial Bank',
    bankBranch: 'Kollupitiya',
    accountNumber: '1000123456',
    accountName: 'L’Oreal Lanka',
    status: 'ACTIVE',
    notes: 'Key hair color supplier',
    totalInvoicedAmount: 150000,
    totalPaidAmount: 50000,
    totalOutstandingAmount: 100000,
    invoiceCount: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sup-2',
    supplierCode: 'SUP-00002',
    name: 'Wella Professionals',
    contactPerson: 'Kamal Perera',
    phone: '0719876543',
    email: 'kamal@wella.lk',
    address: 'Nugegoda',
    taxNumber: 'VAT-67890',
    creditPeriodDays: 15,
    creditLimit: 200000,
    bankName: 'Sampath Bank',
    bankBranch: 'Bambalapitiya',
    accountNumber: '2000987654',
    accountName: 'Wella Lanka',
    status: 'ACTIVE',
    notes: 'Shampoo and treatment',
    totalInvoicedAmount: 80000,
    totalPaidAmount: 80000,
    totalOutstandingAmount: 0,
    invoiceCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockAgingReport: SupplierApAgingReport = {
  grandTotal: {
    currentAmount: 40000,
    days1To30Amount: 30000,
    days31To60Amount: 20000,
    days60PlusAmount: 10000,
    totalOverdueAmount: 60000,
    totalOutstandingAmount: 100000,
  },
  suppliers: [
    {
      supplierId: 'sup-1',
      supplierCode: 'SUP-00001',
      supplierName: 'L’Oréal Professional',
      creditPeriodDays: 30,
      aging: {
        currentAmount: 40000,
        days1To30Amount: 30000,
        days31To60Amount: 20000,
        days60PlusAmount: 10000,
        totalOverdueAmount: 60000,
        totalOutstandingAmount: 100000,
      },
    },
  ],
};

describe('Suppliers & Accounts Payable Frontend', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

    (customAxiosInstance as any).mockImplementation((config: any) => {
      if (config.url === '/api/v1/suppliers') {
        return Promise.resolve(mockSuppliers);
      }
      if (config.url === '/api/v1/supplier-invoices/aging-report') {
        return Promise.resolve(mockAgingReport);
      }
      if (config.url === '/api/v1/supplier-invoices') {
        return Promise.resolve([]);
      }
      if (config.url === '/api/v1/supplier-payments') {
        return Promise.resolve([]);
      }
      return Promise.resolve([]);
    });
  });

  it('renders SuppliersPage with header, tabs, and high-level metric cards', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SuppliersPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Suppliers & Accounts Payable')).toBeInTheDocument();
    expect(screen.getByText('Verified Financials')).toBeInTheDocument();
    expect(screen.getByText('Suppliers Directory')).toBeInTheDocument();
    expect(screen.getByText('Bills & Invoices')).toBeInTheDocument();
    expect(screen.getAllByText('Payment Vouchers').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Accounts Payable Aging')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('L’Oréal Professional')).toBeInTheDocument();
      expect(screen.getByText('Wella Professionals')).toBeInTheDocument();
    });
  });

  it('renders SuppliersListTab with correct supplier rows and formatted currency', () => {
    render(
      <SuppliersListTab
        suppliers={mockSuppliers}
        isLoading={false}
        searchQuery=""
        onSearchChange={vi.fn()}
        statusFilter="ALL"
        onStatusFilterChange={vi.fn()}
        onAddSupplier={vi.fn()}
        onEditSupplier={vi.fn()}
        onToggleStatus={vi.fn()}
        onDeleteSupplier={vi.fn()}
        onRecordBill={vi.fn()}
        onDisbursePayment={vi.fn()}
        onViewStatement={vi.fn()}
      />,
    );

    expect(screen.getByText('SUP-00001')).toBeInTheDocument();
    expect(screen.getByText('L’Oréal Professional')).toBeInTheDocument();
    expect(screen.getByText('100,000.00')).toBeInTheDocument();
    expect(screen.getByText('SUP-00002')).toBeInTheDocument();
  });

  it('renders SupplierAgingTab with 5 aging bucket cards and breakdown table', () => {
    render(
      <SupplierAgingTab
        report={mockAgingReport}
        isLoading={false}
        onPaySupplier={vi.fn()}
      />,
    );

    expect(screen.getAllByText('Total Outstanding').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Current (Not Due)')).toBeInTheDocument();
    expect(screen.getByText('1–30 Days Overdue')).toBeInTheDocument();
    expect(screen.getByText('31–60 Days Overdue')).toBeInTheDocument();
    expect(screen.getByText('60+ Days Overdue')).toBeInTheDocument();
    expect(screen.getByText('Total Overdue')).toBeInTheDocument();
    expect(screen.getByText('Supplier Aging Breakdown (1)')).toBeInTheDocument();
  });

  it('does not duplicate action buttons between page header and section tabs', async () => {
    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <SuppliersPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });

    // In Suppliers Directory tab: Only the top header button should exist
    expect(screen.getAllByRole('button', { name: /new supplier/i })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /add supplier/i })).not.toBeInTheDocument();

    // Switch to Bills & Invoices tab: Only top header button should exist
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /bills & invoices/i }));
    });
    expect(screen.getAllByRole('button', { name: /^record bill$/i })).toHaveLength(1);

    // Switch to Payment Vouchers tab: Only top header button should exist
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /payment vouchers/i }));
    });
    expect(screen.getAllByRole('button', { name: /^disburse payment$/i })).toHaveLength(1);
  });

  it('opens disburse payment dialog without runtime error even if getInvoices resolves undefined or non-array', async () => {
    (customAxiosInstance as any).mockImplementation((config: any) => {
      if (config.url === '/api/v1/suppliers') {
        return Promise.resolve(mockSuppliers);
      }
      if (config.url === '/api/v1/supplier-invoices/aging-report') {
        return Promise.resolve(mockAgingReport);
      }
      if (config.url === '/api/v1/supplier-invoices') {
        return Promise.resolve(undefined); // Simulate endpoint returning undefined
      }
      if (config.url === '/api/v1/bank-accounts') {
        return Promise.resolve({
          data: [
            { id: 'bank-1', accountAlias: 'Main Account', bankName: 'BOC', accountNumberMasked: '****5678' },
          ],
          total: 1,
        });
      }
      return Promise.resolve([]);
    });

    await act(async () => {
      render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter>
            <SuppliersPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });

    const disburseBtn = screen.getByRole('button', { name: /^disburse payment$/i });
    await act(async () => {
      fireEvent.click(disburseBtn);
    });

    expect(screen.getByText('Disburse Supplier Settlement')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/Main Account/)).toBeInTheDocument();
    });
  });

  it('validates primary phone for numerical values in SupplierFormDialog', async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <SupplierFormDialog
        isOpen={true}
        supplier={null}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/L’Oréal Professional Sri Lanka/i), {
      target: { value: 'New Test Supplier' },
    });
    fireEvent.change(screen.getByPlaceholderText(/0771234567/i), {
      target: { value: 'non-numerical-phone' },
    });

    fireEvent.click(screen.getByRole('button', { name: /register supplier/i }));

    expect(screen.getByText(/Phone number must contain only numerical digits/i)).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('immediately detects duplicate phone number against existingSuppliers on the client', async () => {
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <SupplierFormDialog
        isOpen={true}
        supplier={null}
        existingSuppliers={mockSuppliers}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/L’Oréal Professional Sri Lanka/i), {
      target: { value: 'Duplicate Phone Supplier' },
    });
    fireEvent.change(screen.getByPlaceholderText(/0771234567/i), {
      target: { value: '0771234567' }, // mockSuppliers[0].phone
    });

    // Client-side validation should detect duplicate on submit
    fireEvent.click(screen.getByRole('button', { name: /register supplier/i }));

    expect(
      screen.getByText('Supplier with phone number "0771234567" already exists'),
    ).toBeInTheDocument();
    expect(customAxiosInstance).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('displays error message when creating supplier with duplicated phone number from server', async () => {
    (customAxiosInstance as any).mockRejectedValueOnce({
      response: {
        data: {
          message: 'Supplier with phone number "0771234567" already exists',
        },
      },
    });

    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <SupplierFormDialog
        isOpen={true}
        supplier={null}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText(/L’Oréal Professional Sri Lanka/i), {
      target: { value: 'Duplicate Phone Supplier' },
    });
    fireEvent.change(screen.getByPlaceholderText(/0771234567/i), {
      target: { value: '0771234567' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /register supplier/i }));
    });

    expect(
      screen.getByText('Supplier with phone number "0771234567" already exists'),
    ).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
