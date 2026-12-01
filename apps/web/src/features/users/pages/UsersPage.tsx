import * as React from 'react';
import { Search, UserPlus, Filter, AlertCircle, RefreshCw } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useUsersControllerFindAll } from '@/generated/api/users/users';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { StaffManagementNav } from '@/components/layout/StaffManagementNav';
import { UsersTable } from '../components/UsersTable';
import { CreateUserDialog } from '../components/CreateUserDialog';
import { EditUserDialog } from '../components/EditUserDialog';
import { AssignRolesDialog } from '../components/AssignRolesDialog';
import { AdminResetPasswordDialog } from '../components/AdminResetPasswordDialog';
import type { UserResponseDto } from '@/generated/api/model';

export const UsersPage: React.FC = () => {
  const { user: currentUser } = useAuth();

  // Search & Filter state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [page, setPage] = React.useState(1);
  const limit = 10;

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<UserResponseDto | null>(null);
  const [assigningRolesUser, setAssigningRolesUser] = React.useState<UserResponseDto | null>(null);
  const [resettingPasswordUser, setResettingPasswordUser] = React.useState<UserResponseDto | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Query params
  const queryParams = React.useMemo(() => {
    const p: {
      page: number;
      limit: number;
      search?: string;
      role?: string;
      isActive?: boolean;
    } = { page, limit };
    if (debouncedSearch) p.search = debouncedSearch;
    if (roleFilter) p.role = roleFilter;
    if (statusFilter === 'active') p.isActive = true;
    if (statusFilter === 'inactive') p.isActive = false;
    return p;
  }, [page, limit, debouncedSearch, roleFilter, statusFilter]);

  const { data, isLoading, error, refetch, isFetching } = useUsersControllerFindAll(queryParams);

  const users: UserResponseDto[] =
    (data as any)?.items || (data as any)?.data?.items || [];
  const total: number =
    (data as any)?.total ?? (data as any)?.data?.total ?? 0;
  const totalPages: number =
    (data as any)?.totalPages ?? (data as any)?.data?.totalPages ?? 1;

  const handleToggleStatus = async (targetUser: UserResponseDto) => {
    setActionError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/users/${targetUser.id}/status`,
        method: 'PATCH',
        data: {
          isActive: !targetUser.isActive,
        },
      });
      refetch();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to update user status');
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  return (
    <div className="space-y-4">
      <StaffManagementNav />
      <PageHeader
        title="Staff & User Accounts"
        description="Manage system access credentials, role authorizations and operational user status."
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </Button>
          <PermissionGate permission="users:create">
            <Button
              onClick={() => setIsCreateOpen(true)}
              className="gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              <UserPlus size={16} />
              <span>Add User</span>
            </Button>
          </PermissionGate>
        </div>
      </PageHeader>

      {actionError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {Boolean(error) && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="shrink-0" />
          <span>
            Failed to load users:{' '}
            {error instanceof Error ? error.message : String(error ?? 'Server error')}
          </span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-lg border border-slate-200 shadow-xs">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <Search size={16} />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by username, full name or email..."
            className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-4 text-sm placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium shrink-0">
            <Filter size={14} />
            <span>Filter:</span>
          </div>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">Administrator</option>
            <option value="MANAGER">Manager</option>
            <option value="CASHIER">Cashier</option>
            <option value="STOCK_KEEPER">Stock Keeper</option>
            <option value="HAIRDRESSER">Hairdresser</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
          >
            <option value="">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <UsersTable
        users={users}
        isLoading={isLoading}
        currentUserId={currentUser?.id}
        onEdit={(target) => setEditingUser(target)}
        onAssignRoles={(target) => setAssigningRolesUser(target)}
        onResetPassword={(target) => setResettingPasswordUser(target)}
        onToggleStatus={handleToggleStatus}
      />

      {/* Pagination */}
      {!isLoading && total > 0 && (
        <div className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-3 rounded-lg border shadow-xs">
          <div className="text-xs text-slate-500">
            Showing <span className="font-medium text-slate-900">{(page - 1) * limit + 1}</span> to{' '}
            <span className="font-medium text-slate-900">{Math.min(page * limit, total)}</span> of{' '}
            <span className="font-medium text-slate-900">{total}</span> accounts
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <span className="text-xs text-slate-600 px-2">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Modals */}
      <CreateUserDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => refetch()}
      />

      <EditUserDialog
        user={editingUser}
        isOpen={!!editingUser}
        onClose={() => setEditingUser(null)}
        onSuccess={() => refetch()}
      />

      <AssignRolesDialog
        user={assigningRolesUser}
        currentUserId={currentUser?.id}
        isOpen={!!assigningRolesUser}
        onClose={() => setAssigningRolesUser(null)}
        onSuccess={() => refetch()}
      />

      <AdminResetPasswordDialog
        user={resettingPasswordUser}
        isOpen={!!resettingPasswordUser}
        onClose={() => setResettingPasswordUser(null)}
        onSuccess={() => refetch()}
      />
    </div>
  );
};
