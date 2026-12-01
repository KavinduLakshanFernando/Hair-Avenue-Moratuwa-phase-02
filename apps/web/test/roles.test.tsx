import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RolesTable } from '@/features/roles/components/RolesTable';
import { EditRoleDialog } from '@/features/roles/components/EditRoleDialog';
import { RequirePasswordChangeView } from '@/features/auth/components/RequirePasswordChangeView';
import * as AuthContextModule from '@/features/auth/context/AuthContext';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type { RoleResponseDto } from '@/generated/api/model';

const mockRoles = [
  {
    id: 'r-admin',
    name: 'ADMIN',
    description: 'System Administrator',
    isSystem: true,
    isActive: true,
    assignedUserCount: 1,
    permissions: [
      {
        id: 'p-1',
        code: 'users.read',
        name: 'View Users',
        description: 'View staff accounts',
        module: 'Users',
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'r-custom',
    name: 'SENIOR_STYLIST',
    description: 'Lead stylist with custom privileges',
    isSystem: false,
    isActive: true,
    assignedUserCount: 0,
    permissions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
] as unknown as RoleResponseDto[];

describe('Roles & Permissions Frontend Components', () => {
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

  describe('RolesTable', () => {
    it('renders role names, badges, and statuses correctly', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      renderWithProviders(
        <RolesTable
          roles={mockRoles}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onManagePermissions={vi.fn()}
          onToggleStatus={vi.fn()}
          onDelete={vi.fn()}
        />,
      );

      expect(screen.getByText('ADMIN')).toBeInTheDocument();
      expect(screen.getByText('SENIOR_STYLIST')).toBeInTheDocument();
      expect(screen.getByText('System')).toBeInTheDocument();
      expect(screen.getByText('Custom')).toBeInTheDocument();
      expect(screen.getAllByText('Active')).toHaveLength(2);
    });

    it('renders empty state when no roles provided', () => {
      renderWithProviders(
        <RolesTable
          roles={[]}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onManagePermissions={vi.fn()}
          onToggleStatus={vi.fn()}
          onDelete={vi.fn()}
        />,
      );

      expect(screen.getByText('No roles found')).toBeInTheDocument();
    });
  });

  describe('EditRoleDialog', () => {
    it('locks role code editing for system roles and displays invariant notice', () => {
      const adminRole = mockRoles[0];

      renderWithProviders(
        <EditRoleDialog
          role={adminRole}
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />,
      );

      expect(screen.getByText(/System roles cannot be renamed/i)).toBeInTheDocument();
      expect(screen.queryByLabelText(/Role Code Name \*/i)).not.toBeInTheDocument();
      expect(screen.getByDisplayValue('System Administrator')).toBeInTheDocument();
    });

    it('allows editing custom role name and description', () => {
      const customRole = mockRoles[1];

      renderWithProviders(
        <EditRoleDialog
          role={customRole}
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />,
      );

      const nameInput = screen.getByDisplayValue('SENIOR_STYLIST');
      expect(nameInput).not.toBeDisabled();
      expect(screen.queryByText(/System roles cannot be renamed/i)).not.toBeInTheDocument();
    });
  });

  describe('RequirePasswordChangeView', () => {
    it('renders blocking password change requirement view', () => {
      vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
        user: {
          id: 'u-1',
          username: 'first_login_user',
          email: 'user@test.com',
          fullName: 'First Login User',
          isActive: true,
          roles: ['CASHIER'],
          permissions: [],
          isPasswordChangeRequired: true,
        },
        accessToken: 'fake-token',
        isAuthenticated: true,
        isLoading: false,
        login: vi.fn(),
        logout: vi.fn(),
        refreshProfile: vi.fn(),
      });

      renderWithProviders(<RequirePasswordChangeView />);

      expect(screen.getByText('Password Change Required')).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/temporary password/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/min 8 chars/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /save & continue/i })).toBeInTheDocument();
    });
  });
});
