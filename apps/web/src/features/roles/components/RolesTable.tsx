import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  KeyRound,
  Trash2,
  Eye,
  CheckCircle2,
  XCircle,
  Lock,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import type { RoleResponseDto } from '@/generated/api/model';

interface RolesTableProps {
  roles: RoleResponseDto[];
  isLoading: boolean;
  onViewDetails: (role: RoleResponseDto) => void;
  onEdit: (role: RoleResponseDto) => void;
  onManagePermissions: (role: RoleResponseDto) => void;
  onToggleStatus: (role: RoleResponseDto) => void;
  onDelete: (role: RoleResponseDto) => void;
}

const SYSTEM_ROLE_BADGES: Record<string, string> = {
  ADMIN: 'bg-red-100 text-red-800 border-red-200',
  MANAGER: 'bg-purple-100 text-purple-800 border-purple-200',
  CASHIER: 'bg-blue-100 text-blue-800 border-blue-200',
  STOCK_KEEPER: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  HAIRDRESSER: 'bg-amber-100 text-amber-800 border-amber-200',
};

export const RolesTable: React.FC<RolesTableProps> = ({
  roles,
  isLoading,
  onViewDetails,
  onEdit,
  onManagePermissions,
  onToggleStatus,
  onDelete,
}) => {
  const [openActionId, setOpenActionId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.action-dropdown-container')) {
        setOpenActionId(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Loading operational roles...</p>
      </div>
    );
  }

  if (roles.length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm font-medium text-slate-700">No roles found</p>
        <p className="text-xs text-slate-400 mt-1">
          Try adjusting your search criteria or create a custom role.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-6 py-3.5">Role Name</th>
            <th className="px-6 py-3.5">Description</th>
            <th className="px-6 py-3.5">Type</th>
            <th className="px-6 py-3.5">Status</th>
            <th className="px-6 py-3.5 text-center">Assigned Users</th>
            <th className="px-6 py-3.5 text-center">Permissions</th>
            <th className="px-6 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {roles.map((role) => {
            const isSystem = role.isSystem;
            const badgeClass =
              SYSTEM_ROLE_BADGES[role.name] || 'bg-slate-100 text-slate-800 border-slate-200';

            return (
              <tr key={role.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 font-mono text-xs font-bold ${badgeClass}`}
                    >
                      {role.name}
                    </span>
                    {isSystem && (
                      <span title="System Role (Protected)">
                        <Lock size={12} className="text-slate-400" />
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="text-xs text-slate-600 line-clamp-1 max-w-xs">
                    {typeof role.description === 'string' ? role.description : '-'}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {isSystem ? (
                    <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200 text-[10px]">
                      System
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px]">
                      Custom
                    </Badge>
                  )}
                </td>
                <td className="px-6 py-4">
                  {role.isActive ? (
                    <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                      Active
                    </Badge>
                  ) : (
                    <Badge className="bg-rose-100 text-rose-800 border-rose-200 text-[10px]">
                      Inactive
                    </Badge>
                  )}
                </td>
                <td className="px-6 py-4 text-center">
                  <span className="inline-flex items-center justify-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {role.assignedUserCount}
                  </span>
                </td>
                <td className="px-6 py-4 text-center">
                  <span className="inline-flex items-center justify-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {role.permissions.length}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="action-dropdown-container relative inline-block text-left">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 text-slate-500 hover:text-slate-800"
                      onClick={() =>
                        setOpenActionId(openActionId === role.id ? null : role.id)
                      }
                    >
                      <MoreHorizontal size={16} />
                    </Button>

                    {openActionId === role.id && (
                      <div className="absolute right-0 z-20 mt-1 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onViewDetails(role);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100"
                        >
                          <Eye size={14} className="text-slate-500" />
                          <span>View Details</span>
                        </button>

                        <PermissionGate permission="roles.update">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenActionId(null);
                              onEdit(role);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100"
                          >
                            <Edit2 size={14} className="text-slate-500" />
                            <span>Edit Description</span>
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="roles.manage_permissions">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenActionId(null);
                              onManagePermissions(role);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-100"
                          >
                            <KeyRound size={14} className="text-indigo-600" />
                            <span>Manage Permissions</span>
                          </button>
                        </PermissionGate>

                        {!isSystem && (
                          <>
                            <PermissionGate permission="roles.update">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenActionId(null);
                                  onToggleStatus(role);
                                }}
                                className={`flex w-full items-center gap-2 px-3 py-2 text-xs ${
                                  role.isActive
                                    ? 'text-amber-700 hover:bg-amber-50'
                                    : 'text-emerald-700 hover:bg-emerald-50'
                                }`}
                              >
                                {role.isActive ? (
                                  <>
                                    <XCircle size={14} />
                                    <span>Deactivate Role</span>
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 size={14} />
                                    <span>Activate Role</span>
                                  </>
                                )}
                              </button>
                            </PermissionGate>

                            <PermissionGate permission="roles.update">
                              <button
                                type="button"
                                disabled={role.assignedUserCount > 0}
                                onClick={() => {
                                  setOpenActionId(null);
                                  onDelete(role);
                                }}
                                title={
                                  role.assignedUserCount > 0
                                    ? 'Cannot delete role with assigned users'
                                    : 'Delete custom role'
                                }
                                className={`flex w-full items-center gap-2 px-3 py-2 text-xs ${
                                  role.assignedUserCount > 0
                                    ? 'cursor-not-allowed text-slate-300'
                                    : 'text-rose-600 hover:bg-rose-50'
                                }`}
                              >
                                <Trash2 size={14} />
                                <span>Delete Role</span>
                              </button>
                            </PermissionGate>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
