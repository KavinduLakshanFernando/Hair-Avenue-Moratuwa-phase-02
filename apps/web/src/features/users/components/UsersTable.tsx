import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  Shield,
  KeyRound,
  UserX,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import type { UserResponseDto } from '@/generated/api/model';

interface UsersTableProps {
  users: UserResponseDto[];
  isLoading: boolean;
  currentUserId?: string;
  onEdit: (user: UserResponseDto) => void;
  onAssignRoles: (user: UserResponseDto) => void;
  onResetPassword: (user: UserResponseDto) => void;
  onToggleStatus: (user: UserResponseDto) => void;
}

const ROLE_COLORS: Record<string, string> = {
  ADMIN: 'bg-red-100 text-red-800 border-red-200',
  MANAGER: 'bg-purple-100 text-purple-800 border-purple-200',
  CASHIER: 'bg-blue-100 text-blue-800 border-blue-200',
  STOCK_KEEPER: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  HAIRDRESSER: 'bg-amber-100 text-amber-800 border-amber-200',
};

export const UsersTable: React.FC<UsersTableProps> = ({
  users,
  isLoading,
  currentUserId,
  onEdit,
  onAssignRoles,
  onResetPassword,
  onToggleStatus,
}) => {
  const [openActionId, setOpenActionId] = React.useState<string | null>(null);

  // Close open dropdown when clicking outside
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
        <p className="text-sm text-slate-500">Loading user accounts...</p>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm font-medium text-slate-700">No users found</p>
        <p className="text-xs text-slate-400 mt-1">
          Try adjusting your search criteria or create a new user.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            <th className="px-6 py-3.5">User</th>
            <th className="px-6 py-3.5">Email</th>
            <th className="px-6 py-3.5">Roles</th>
            <th className="px-6 py-3.5">Status</th>
            <th className="px-6 py-3.5">Created</th>
            <th className="px-6 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            return (
              <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="px-6 py-4">
                  <div>
                    <div className="font-medium text-slate-900 flex items-center gap-1.5">
                      <span>{user.fullName}</span>
                      {isSelf && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">@{user.username}</div>
                    {user.employeeId && (
                      <span className="inline-flex items-center gap-1 rounded bg-purple-50 border border-purple-200 px-1.5 py-0.2 text-[10px] font-semibold text-purple-700 mt-1">
                        Linked Employee
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-slate-600">{user.email}</td>
                <td className="px-6 py-4">
                  <div className="flex flex-wrap gap-1">
                    {user.roles && user.roles.length > 0 ? (
                      user.roles.map((role) => (
                        <span
                          key={role}
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                            ROLE_COLORS[role] || 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {role}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">No roles</span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex flex-col gap-1 items-start">
                    {user.isActive ? (
                      <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="border-slate-300 bg-slate-100 text-slate-600">
                        Inactive
                      </Badge>
                    )}
                    {user.isPasswordChangeRequired && (
                      <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.2 text-[10px] font-medium text-amber-700">
                        Password Change Required
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-xs text-slate-500">
                  {new Date(user.createdAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="relative inline-block text-left action-dropdown-container">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenActionId(openActionId === user.id ? null : user.id);
                      }}
                    >
                      <MoreHorizontal size={16} />
                      <span className="sr-only">Open menu</span>
                    </Button>

                    {openActionId === user.id && (
                      <div className="absolute right-0 z-30 mt-1 w-48 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
                        <PermissionGate permission="users:update">
                          <button
                            onClick={() => {
                              setOpenActionId(null);
                              onEdit(user);
                            }}
                            className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Edit2 size={14} />
                            <span>Edit Details</span>
                          </button>

                          <button
                            onClick={() => {
                              setOpenActionId(null);
                              onAssignRoles(user);
                            }}
                            className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Shield size={14} />
                            <span>Assign Roles</span>
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="users:reset-password">
                          <button
                            onClick={() => {
                              setOpenActionId(null);
                              onResetPassword(user);
                            }}
                            className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50"
                          >
                            <KeyRound size={14} />
                            <span>Reset Password</span>
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="users:update">
                          <div className="my-1 border-t border-slate-100" />
                          <button
                            disabled={isSelf}
                            onClick={() => {
                              setOpenActionId(null);
                              onToggleStatus(user);
                            }}
                            className={`flex w-full items-center gap-2 px-4 py-2 text-xs font-medium ${
                              isSelf
                                ? 'text-slate-300 cursor-not-allowed'
                                : user.isActive
                                  ? 'text-red-600 hover:bg-red-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {user.isActive ? (
                              <>
                                <UserX size={14} />
                                <span>Deactivate Account</span>
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} />
                                <span>Activate Account</span>
                              </>
                            )}
                          </button>
                        </PermissionGate>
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

