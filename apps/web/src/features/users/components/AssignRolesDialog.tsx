import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, ShieldCheck, AlertCircle, AlertTriangle } from 'lucide-react';
import { assignRolesSchema, AssignRolesFormData } from '../schemas/user-form.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { useRolesControllerFindAllRoles } from '@/generated/api/roles-permissions/roles-permissions';
import type { UserResponseDto } from '@/generated/api/model';

interface AssignRolesDialogProps {
  user: UserResponseDto | null;
  currentUserId?: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const DEFAULT_ROLE_LABELS: Record<string, { label: string; desc: string }> = {
  ADMIN: { label: 'Administrator', desc: 'Full system and security access' },
  MANAGER: { label: 'Manager', desc: 'Operational supervisor, POS approval' },
  CASHIER: { label: 'Cashier', desc: 'POS checkout, bill settlement' },
  STOCK_KEEPER: { label: 'Stock Keeper', desc: 'Inventory receiving & catalog' },
  HAIRDRESSER: { label: 'Hairdresser', desc: 'Salon stylist / performer' },
};

export const AssignRolesDialog: React.FC<AssignRolesDialogProps> = ({
  user,
  currentUserId,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const isSelf = user?.id === currentUserId;

  const { data: rolesData, isLoading: isLoadingRoles } = useRolesControllerFindAllRoles(
    { isActive: true },
    { query: { enabled: isOpen } },
  );

  const displayRoles = React.useMemo(() => {
    const fetched = rolesData || [];
    const activeNames = new Set(fetched.map((r) => r.name));
    const extra = (user?.roles || [])
      .filter((r) => !activeNames.has(r))
      .map((name) => ({
        id: name,
        name,
        description: 'Assigned role (currently inactive)',
        isSystem: ['ADMIN', 'MANAGER', 'CASHIER', 'STOCK_KEEPER', 'HAIRDRESSER'].includes(name),
        isActive: false,
      }));

    return [...fetched, ...extra].map((r) => ({
      code: r.name,
      label: DEFAULT_ROLE_LABELS[r.name]?.label || r.name,
      desc:
        (typeof r.description === 'string' ? r.description : null) ||
        DEFAULT_ROLE_LABELS[r.name]?.desc ||
        'Custom operational role',
      isActive: r.isActive,
    }));
  }, [rolesData, user?.roles]);

  const {
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AssignRolesFormData>({
    resolver: zodResolver(assignRolesSchema),
    defaultValues: {
      roleCodes: [],
    },
  });

  const selectedRoleCodes = watch('roleCodes') || [];

  React.useEffect(() => {
    if (user) {
      reset({
        roleCodes: user.roles || [],
      });
    }
  }, [user, reset]);

  const handleRoleToggle = (roleCode: string) => {
    if (isSelf) return;
    if (selectedRoleCodes.includes(roleCode)) {
      setValue(
        'roleCodes',
        selectedRoleCodes.filter((r) => r !== roleCode),
        { shouldValidate: true },
      );
    } else {
      setValue('roleCodes', [...selectedRoleCodes, roleCode], {
        shouldValidate: true,
      });
    }
  };

  const handleClose = () => {
    setErrorMessage(null);
    onClose();
  };

  const onSubmit = async (data: AssignRolesFormData) => {
    if (!user) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await customAxiosInstance({
        url: `/api/v1/users/${user.id}/roles`,
        method: 'POST',
        data: {
          roles: data.roleCodes,
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to update roles');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !user) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF3E7] text-[#C59B51] border border-[#ECDCC0]">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Manage Roles
              </h2>
              <p className="text-xs text-slate-500">
                Configure role permissions for @{user.username}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {isSelf && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <AlertTriangle size={16} className="shrink-0" />
            <span>
              You cannot modify your own assigned roles to prevent administrative self-lockout.
            </span>
          </div>
        )}

        {errorMessage && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-slate-700">
              Assigned Roles
            </label>
            <div className="grid grid-cols-1 gap-2 border border-slate-200 rounded-lg p-3 max-h-60 overflow-y-auto">
              {isLoadingRoles ? (
                <p className="text-xs text-slate-400 p-2">Loading active roles...</p>
              ) : (
                displayRoles.map((role) => (
                  <label
                    key={role.code}
                    className={`flex items-center gap-3 p-2 rounded-md transition-colors ${
                      isSelf
                        ? 'opacity-60 cursor-not-allowed bg-slate-50'
                        : 'hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoleCodes.includes(role.code)}
                      disabled={isSelf}
                      onChange={() => handleRoleToggle(role.code)}
                      className="h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {role.label} ({role.code})
                        </span>
                        {!role.isActive && (
                          <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            Inactive
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{role.desc}</p>
                    </div>
                  </label>
                ))
              )}
            </div>
            {errors.roleCodes && (
              <p className="text-xs text-red-600">{errors.roleCodes.message}</p>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
              disabled={isSubmitting || isSelf}
            >
              {isSubmitting ? 'Updating...' : 'Update Roles'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};