import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EmployeesTable } from '@/features/employees/components/EmployeesTable';
import { EmployeeFormDialog } from '@/features/employees/components/EmployeeFormDialog';
import { EmployeeDetailsDialog } from '@/features/employees/components/EmployeeDetailsDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type { EmployeeResponseDto, DesignationResponseDto } from '@/generated/api/model';

const mockDesignations: DesignationResponseDto[] = [
  {
    id: 'desig-1',
    name: 'Hairdresser',
    description: 'Stylist',
    canPerformServices: true,
    isActive: true,
    employeeCount: 3,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'desig-2',
    name: 'Cashier',
    description: 'Checkout staff',
    canPerformServices: false,
    isActive: true,
    employeeCount: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockEmployees: EmployeeResponseDto[] = [
  {
    id: 'emp-1',
    employeeCode: 'EMP-001',
    memberNo: 101,
    fullName: 'Kamal Perera',
    nameWithInitials: 'K. Kamal Perera',
    nic: '199012345678',
    phone: '+94771234567',
    email: 'kamal@hairavenue.local',
    address: '123 Colombo Rd',
    joinDate: '2026-01-15T00:00:00.000Z',
    exitDate: null,
    designationId: 'desig-1',
    isActive: true,
    isIncomplete: false,
    assignedSections: ['GENTS', 'LADIES'],
    notes: 'Senior stylist',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    designation: {
      id: 'desig-1',
      name: 'Hairdresser',
      description: 'Stylist',
      canPerformServices: true,
      isActive: true,
    },
    linkedUserAccount: null,
  },
  {
    id: 'emp-2',
    employeeCode: 'EMP-002',
    memberNo: 102,
    fullName: 'Sunil Silva',
    nameWithInitials: 'S. Silva',
    nic: '199212345678',
    phone: '+94779876543',
    email: null,
    address: null,
    joinDate: '2026-02-01T00:00:00.000Z',
    exitDate: null,
    designationId: 'desig-2',
    isActive: true,
    isIncomplete: false,
    assignedSections: ['RETAIL'],
    notes: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    designation: {
      id: 'desig-2',
      name: 'Cashier',
      description: 'Checkout staff',
      canPerformServices: false,
      isActive: true,
    },
    linkedUserAccount: {
      id: 'user-2',
      username: 'sunil_cashier',
      email: 'sunil@hairavenue.local',
      isActive: true,
    },
  },
];

describe('Employees Frontend Components', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const renderWithProviders = (ui: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    );
  };

  describe('EmployeesTable', () => {
    it('renders employee codes, names, contacts, and designations', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      renderWithProviders(
        <EmployeesTable
          employees={mockEmployees}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
          onLinkUserAccount={vi.fn()}
          onViewHistory={vi.fn()}
        />,
      );

      expect(screen.getByText('EMP-001')).toBeInTheDocument();
      expect(screen.getByText('Kamal Perera')).toBeInTheDocument();
      expect(screen.getByText('+94771234567')).toBeInTheDocument();
      expect(screen.getByText('Hairdresser')).toBeInTheDocument();
      expect(screen.getByText('GENTS')).toBeInTheDocument();
      expect(screen.getByText('LADIES')).toBeInTheDocument();
      expect(screen.getByText('No Login')).toBeInTheDocument();

      expect(screen.getByText('EMP-002')).toBeInTheDocument();
      expect(screen.getByText('Sunil Silva')).toBeInTheDocument();
      expect(screen.getByText('Cashier')).toBeInTheDocument();
      expect(screen.getByText('RETAIL')).toBeInTheDocument();
      expect(screen.getByText('sunil_cashier')).toBeInTheDocument();
    });

    it('renders empty state when employee list is empty', () => {
      renderWithProviders(
        <EmployeesTable
          employees={[]}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
          onLinkUserAccount={vi.fn()}
          onViewHistory={vi.fn()}
        />,
      );

      expect(screen.getByText('No employees found')).toBeInTheDocument();
    });
  });

  describe('EmployeeFormDialog', () => {
    it('shows informative notice that registering employee does not provision a user account', () => {
      renderWithProviders(
        <EmployeeFormDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          employee={null}
          designations={mockDesignations}
        />,
      );

      expect(screen.getByText(/Register New Employee/i)).toBeInTheDocument();
      expect(
        screen.getByText(/creates their staff profile in the central Employee Master/i),
      ).toBeInTheDocument();
    });

    it('renders in edit mode with read-only employee code', () => {
      renderWithProviders(
        <EmployeeFormDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          employee={mockEmployees[0]}
          designations={mockDesignations}
        />,
      );

      expect(screen.getByText(/Edit Employee \(EMP-001\)/i)).toBeInTheDocument();
      const codeInput = screen.getByDisplayValue('EMP-001');
      expect(codeInput).toBeDisabled();
    });
  });

  describe('EmployeeDetailsDialog', () => {
    it('renders employee personal information and sections', () => {
      renderWithProviders(
        <EmployeeDetailsDialog
          isOpen={true}
          onClose={vi.fn()}
          employee={mockEmployees[0]}
        />,
      );

      expect(screen.getByText('Staff Profile & Career Record')).toBeInTheDocument();
      expect(screen.getByText('123 Colombo Rd')).toBeInTheDocument();
      expect(screen.getByText('Senior stylist')).toBeInTheDocument();
    });
  });
});
