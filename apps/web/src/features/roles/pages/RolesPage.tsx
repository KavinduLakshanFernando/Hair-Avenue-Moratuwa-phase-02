import * as React from 'react';
import { Search, ShieldPlus, Filter, AlertCircle, RefreshCw } from 'lucide-react';
import { useRolesControllerFindAllRoles } from '@/generated/api/roles-permissions/roles-permissions';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/PageHeader';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { StaffManagementNav } from '@/components/layout/StaffManagementNav';
import { RolesTable } from '../components/RolesTable';
import { CreateRoleDialog } from '../components/CreateRoleDialog';
import { EditRoleDialog } from '../components/EditRoleDialog';
import { RolePermissionsDialog } from '../components/RolePermissionsDialog';
import { RoleDetailsDialog } from '../components/RoleDetailsDialog';
import type { RoleResponseDto } from '@/generated/api/model';

export const RolesPage: React.FC = () => {
  // Search & Filter state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [typeFilter, setTypeFilter] = React.useState<string>('all'); // all, system, custom

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingRole, setEditingRole] = React.useState<RoleResponseDto | null>(null);
  const [managingPermissionsRole, setManagingPermissionsRole] =
    React.useState<RoleResponseDto | null>(null);
  const [viewingDetailsRoleId, setViewingDetailsRoleId] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);

  // Query params
  const queryParams = React.useMemo(() => {
    const p: {
      search?: string;
      isActive?: boolean;
    } = {};
    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter === 'active') p.isActive = true;
    if (statusFilter === 'inactive') p.isActive = false;
    return p;
  }, [debouncedSearch, statusFilter]);

  const {
    data: allRolesData,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useRolesControllerFindAllRoles(queryParams);

  const allRoles: RoleResponseDto[] = Array.isArray(allRolesData)
    ? allRolesData
    : Array.isArray((allRolesData as any)?.data)
    ? (allRolesData as any).data
    : [];

  // Client-side filter by type (System vs Custom)
  const filteredRoles = React.useMemo(() => {
    if (typeFilter === 'system') return allRoles.filter((r) => r.isSystem);
    if (typeFilter === 'custom') return allRoles.filter((r) => !r.isSystem);
    return allRoles;
  }, [allRoles, typeFilter]);

  const handleToggleStatus = async (targetRole: RoleResponseDto) => {
    setActionError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/roles/${targetRole.id}/status`,
        method: 'PATCH',
        data: {
          isActive: !targetRole.isActive,
        },
      });
      refetch();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to update role status');
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  const handleDeleteRole = async (targetRole: RoleResponseDto) => {
    if (!window.confirm(`Are you sure you want to delete role "${targetRole.name}"?`)) {
      return;
    }
    setActionError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/roles/${targetRole.id}`,
        method: 'DELETE',
      });
      refetch();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to delete role');
      setActionError(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  return (
    <div className="space-y-4">
      <StaffManagementNav />
      <PageHeader
        title="Roles & Permissions"
        description="Configure operational staff roles, granular access permissions, and dynamic authorization policies."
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

          <PermissionGate permission="roles.create">
            <Button
              size="sm"
              onClick={() => setIsCreateOpen(true)}
              className="gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              <ShieldPlus size={16} />
              <span>Create Custom Role</span>
            </Button>
          </PermissionGate>
        </div>
      </PageHeader>

      {/* Action / Error Banner */}
      {actionError && (
        <div className="flex items-start justify-between rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <div className="flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
            <div>
              <p className="font-semibold">Action Failed</p>
              <p className="mt-0.5">{actionError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-400 hover:text-red-600"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Query error */}
      {Boolean(error) && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <AlertCircle size={16} className="text-red-500 shrink-0" />
          <span>Failed to load roles. Please check network connectivity or permissions.</span>
        </div>
      )}

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder="Search by role name or description..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mr-1">
            <Filter size={14} />
            <span>Filters:</span>
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
          >
            <option value="all">All Types</option>
            <option value="system">System Roles</option>
            <option value="custom">Custom Roles</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Roles Table */}
      <RolesTable
        roles={filteredRoles}
        isLoading={isLoading}
        onViewDetails={(role) => setViewingDetailsRoleId(role.id)}
        onEdit={(role) => setEditingRole(role)}
        onManagePermissions={(role) => setManagingPermissionsRole(role)}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDeleteRole}
      />

      {/* Dialogs */}
      <CreateRoleDialog
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => refetch()}
      />

      <EditRoleDialog
        role={editingRole}
        isOpen={Boolean(editingRole)}
        onClose={() => setEditingRole(null)}
        onSuccess={() => refetch()}
      />

      <RolePermissionsDialog
        role={managingPermissionsRole}
        isOpen={Boolean(managingPermissionsRole)}
        onClose={() => setManagingPermissionsRole(null)}
        onSuccess={() => refetch()}
      />

      <RoleDetailsDialog
        roleId={viewingDetailsRoleId}
        isOpen={Boolean(viewingDetailsRoleId)}
        onClose={() => setViewingDetailsRoleId(null)}
        onEditPermissions={(id) => {
          setViewingDetailsRoleId(null);
          const found = allRoles.find((r) => r.id === id);
          if (found) setManagingPermissionsRole(found);
        }}
      />
    </div>
  );
};
