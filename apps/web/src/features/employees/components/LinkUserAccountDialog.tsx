import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, Link2, Unlink, AlertCircle, ShieldCheck } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { EmployeeResponseDto, UserResponseDto } from '@/generated/api/model';

interface LinkUserAccountDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  employee: EmployeeResponseDto | null;
}

export const LinkUserAccountDialog: React.FC<LinkUserAccountDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  employee,
}) => {
  const [users, setUsers] = React.useState<UserResponseDto[]>([]);
  const [selectedUserId, setSelectedUserId] = React.useState<string>('');
  const [isLoadingUsers, setIsLoadingUsers] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isOpen && employee) {
      setErrorMessage(null);
      setIsLoadingUsers(true);
      customAxiosInstance<{ items: UserResponseDto[] }>({
        url: '/api/v1/users?limit=100',
        method: 'GET',
      })
        .then((data) => {
          setUsers(data.items || []);
          if (employee.linkedUserAccount) {
            setSelectedUserId(employee.linkedUserAccount.id);
          } else {
            setSelectedUserId('');
          }
        })
        .catch(() => {
          setErrorMessage('Failed to load user accounts');
        })
        .finally(() => {
          setIsLoadingUsers(false);
        });
    }
  }, [isOpen, employee]);

  if (!isOpen || !employee) return null;

  const handleLink = async () => {
    if (!selectedUserId) {
      setErrorMessage('Please select a user account to link');
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await customAxiosInstance({
        url: `/api/v1/employees/${employee.id}/link-account`,
        method: 'PATCH',
        data: {
          userId: selectedUserId,
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to link user account');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnlink = async () => {
    if (!window.confirm(`Unlink login credentials for ${employee.fullName}?`)) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await customAxiosInstance({
        url: `/api/v1/employees/${employee.id}/link-account`,
        method: 'PATCH',
        data: {
          userId: null,
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to unlink user account');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <Link2 size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Manage Login Account
              </h2>
              <p className="text-xs text-slate-500">
                Link an operational user account to {employee.fullName} ({employee.employeeCode})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Current status */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-xs font-medium text-slate-500 mb-1">
              Current Linked Account
            </div>
            {employee.linkedUserAccount ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-600" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {employee.linkedUserAccount.username}
                    </div>
                    <div className="text-xs text-slate-500">
                      {employee.linkedUserAccount.email}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleUnlink}
                  disabled={isSubmitting}
                  className="gap-1.5 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <Unlink size={13} />
                  Unlink Account
                </Button>
              </div>
            ) : (
              <div className="text-xs text-slate-500 italic">
                No user account linked. This employee cannot log in to the web or POS system.
              </div>
            )}
          </div>

          {/* Link new / change account */}
          <div className="space-y-3 pt-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700">
              {employee.linkedUserAccount ? 'Switch to Another User Account' : 'Select User Account to Link'}
            </label>

            {isLoadingUsers ? (
              <div className="py-4 text-center text-xs text-slate-400">
                Loading available user accounts...
              </div>
            ) : (
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-hidden"
              >
                <option value="">Choose a user account...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.username} — {u.fullName} ({u.roles.join(', ')}) {!u.isActive ? '[Inactive]' : ''}
                  </option>
                ))}
              </select>
            )}

            <p className="text-[11px] text-slate-400">
              Enforces a strict 1-to-1 relationship. Each employee can only be linked to at most one user account.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={handleLink}
            disabled={isSubmitting || !selectedUserId || selectedUserId === employee.linkedUserAccount?.id}
          >
            {isSubmitting ? 'Linking...' : 'Confirm Link'}
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};