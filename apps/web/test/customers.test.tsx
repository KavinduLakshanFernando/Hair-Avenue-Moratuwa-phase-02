import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CustomersTable } from '@/features/customers/components/CustomersTable';
import { CustomerFormDialog } from '@/features/customers/components/CustomerFormDialog';
import { CustomerDetailsDialog } from '@/features/customers/components/CustomerDetailsDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type { CustomerResponseDto } from '@/generated/api/model';

const mockCustomers: CustomerResponseDto[] = [
  {
    id: 'cust-1',
    customerCode: 'CUST-00001',
    fullName: 'Sunil Wickramasinghe',
    mobileNumber: '0771234567',
    normalizedMobileNumber: '+94771234567',
    email: 'sunil@hairavenue.local',
    address: '45 Galle Road, Colombo 03',
    gender: 'MALE',
    birthDate: '1990-05-15T00:00:00.000Z',
    notes: 'Regular Friday client',
    isActive: true,
    createdById: 'admin-uuid',
    updatedById: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cust-2',
    customerCode: 'CUST-00002',
    fullName: 'Anoma Wickramasinghe',
    mobileNumber: '0771234567',
    normalizedMobileNumber: '+94771234567',
    email: null,
    address: null,
    gender: 'FEMALE',
    birthDate: null,
    notes: null,
    isActive: false,
    createdById: 'admin-uuid',
    updatedById: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const renderWithProviders = (ui: React.ReactElement) => {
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
};

describe('Customers Feature Frontend Unit Tests', () => {
  beforeEach(() => {
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  describe('CustomersTable', () => {
    it('renders customer records with code, name, phone, and active status', () => {
      renderWithProviders(
        <CustomersTable
          customers={mockCustomers}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('CUST-00001')).toBeInTheDocument();
      expect(screen.getByText('Sunil Wickramasinghe')).toBeInTheDocument();
      expect(screen.getAllByText('0771234567').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('CUST-00002')).toBeInTheDocument();
      expect(screen.getByText('Anoma Wickramasinghe')).toBeInTheDocument();
      expect(screen.getByText('Active')).toBeInTheDocument();
      expect(screen.getByText('Inactive')).toBeInTheDocument();
    });

    it('renders empty state when no customer records exist', () => {
      renderWithProviders(
        <CustomersTable
          customers={[]}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('No customers found')).toBeInTheDocument();
    });
  });

  describe('CustomerFormDialog', () => {
    it('renders customer registration modal when open', () => {
      renderWithProviders(
        <CustomerFormDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          customer={null}
        />,
      );

      expect(screen.getByText('Register New Customer')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Sunil Wickramasinghe')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('0771234567 or +94771234567')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /register customer/i })).toBeInTheDocument();
    });

    it('populates fields when editing an existing customer', () => {
      renderWithProviders(
        <CustomerFormDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          customer={mockCustomers[0]}
        />,
      );

      expect(screen.getByText(/edit customer \(cust-00001\)/i)).toBeInTheDocument();
      const nameInput = screen.getByPlaceholderText('Sunil Wickramasinghe') as HTMLInputElement;
      expect(nameInput.value).toBe('Sunil Wickramasinghe');
    });
  });

  describe('CustomerDetailsDialog', () => {
    it('renders customer profile information and tabs', () => {
      renderWithProviders(
        <CustomerDetailsDialog
          isOpen={true}
          onClose={vi.fn()}
          customer={mockCustomers[0]}
          onEdit={vi.fn()}
        />,
      );

      expect(screen.getByRole('heading', { name: 'Sunil Wickramasinghe' })).toBeInTheDocument();
      expect(screen.getByText('Profile Details')).toBeInTheDocument();
      expect(screen.getByText(/Profile Audit History/i)).toBeInTheDocument();
      expect(screen.getByText(/Visits & Invoices/i)).toBeInTheDocument();
    });
  });
});

