import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, Shield, Users, Key, Calendar, CheckCircle2, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useRolesControllerFindById } from '@/generated/api/roles-permissions/roles-permissions';
import type { RoleAssignedUserDto, PermissionResponseDto } from '@/generated/api/model';

interface RoleDetailsDialogProps {
  roleId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onEditPermissions?: (roleId: string) => void;
}

export const RoleDetailsDialog: React.FC<RoleDetailsDialogProps> = ({
  roleId,
  isOpen,
  onClose,
  onEditPermissions,
}) => {
  const [activeTab, setActiveTab] = React.useState<'users' | 'permissions'>('users');

  const {
    data: role,
    isLoading,
    error,
  } = useRolesControllerFindById(roleId || '', {
    query: {
      enabled: Boolean(roleId && isOpen),
    },
  });

  if (!isOpen || !roleId) return null;

  const roleDesc =
    typeof role?.description === 'string' ? role.description : 'No description provided.';

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-details-title"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Shield size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="role-details-title" className="text-lg font-semibold text-slate-900">
                  {role?.name || 'Role Details'}
                </h2>
                {role?.isSystem ? (
                  <Badge variant="secondary" className="bg-amber-100 text-amber-800 border-amber-200 text-[10px]">
                    System
                  </Badge>
                ) : (
                  <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]">
                    Custom
                  </Badge>
                )}
                {role?.isActive ? (
                  <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                    Active
                  </Badge>
                ) : (
                  <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px]">
                    Inactive
                  </Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {roleDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'users'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users size={14} />
            <span>Assigned Users ({role?.assignedUserCount || 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('permissions')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'permissions'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Key size={14} />
            <span>Mapped Permissions ({role?.permissions?.length || 0})</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <p className="text-sm text-slate-400">Loading role details...</p>
            </div>
          ) : error || !role ? (
            <div className="flex h-48 items-center justify-center">
              <p className="text-sm text-red-500">Failed to load role details.</p>
            </div>
          ) : activeTab === 'users' ? (
            <div className="space-y-4">
              {role.users && role.users.length > 0 ? (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                  {role.users.map((u: RoleAssignedUserDto) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between p-3.5 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                          {(u.username || "").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {u.fullName || u.username}
                            </span>
                            <span className="text-[11px] text-slate-400 font-mono">
                              (@{u.username})
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">{u.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {u.isActive ? (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                            <CheckCircle2 size={12} /> Active
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[11px] font-medium text-rose-500">
                            <XCircle size={12} /> Inactive
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200">
                  <p className="text-xs font-medium text-slate-600">No users assigned to this role</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Assign users to this role from the Staff & Users administration page.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {role.permissions && role.permissions.length > 0 ? (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {role.permissions.map((perm: PermissionResponseDto) => (
                    <div
                      key={perm.id}
                      className="rounded-lg border border-slate-200 bg-slate-50/40 p-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-800">{perm.name}</span>
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                          {perm.module}
                        </span>
                      </div>
                      <code className="mt-1 block text-[10px] font-mono text-indigo-600">
                        {perm.code}
                      </code>
                      {typeof perm.description === 'string' && perm.description && (
                        <p className="mt-1 text-[11px] text-slate-500 line-clamp-1">
                          {perm.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-36 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200">
                  <p className="text-xs font-medium text-slate-600">No permissions assigned to this role</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Click "Manage Permissions" to grant operational capabilities.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/50 px-6 py-4">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <Calendar size={13} />
            <span>Updated: {role?.updatedAt ? new Date(role.updatedAt).toLocaleDateString() : '-'}</span>
          </div>
          <div className="flex items-center gap-2">
            {onEditPermissions && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs"
                onClick={() => onEditPermissions(roleId)}
              >
                Manage Permissions
              </Button>
            )}
            <Button type="button" size="sm" onClick={onClose} className="text-xs">
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};