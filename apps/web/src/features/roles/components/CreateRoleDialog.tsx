import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, ShieldPlus, AlertCircle } from 'lucide-react';
import { createRoleSchema, CreateRoleFormData } from '../schemas/role-form.schema';
import { customAxiosInstance } from '@/lib/axios';
import { useRolesControllerFindAllPermissions } from '@/generated/api/roles-permissions/roles-permissions';
import { Button } from '@/components/ui/button';

interface CreateRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const CreateRoleDialog: React.FC<CreateRoleDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const { data: allPermissions = [] } = useRolesControllerFindAllPermissions();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CreateRoleFormData>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: {
      name: '',
      description: '',
      permissions: [],
    },
  });

  const selectedPerms = watch('permissions') || [];

  React.useEffect(() => {
    if (isOpen) {
      reset({
        name: '',
        description: '',
        permissions: [],
      });
      setErrorMessage(null);
    }
  }, [isOpen, reset]);

  if (!isOpen) return null;

  const handleTogglePermission = (code: string) => {
    if (selectedPerms.includes(code)) {
      setValue(
        'permissions',
        selectedPerms.filter((c) => c !== code),
      );
    } else {
      setValue('permissions', [...selectedPerms, code]);
    }
  };

  const onSubmit = async (data: CreateRoleFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: '/api/v1/roles',
        method: 'POST',
        data: {
          name: data.name.toUpperCase().trim(),
          description: data.description?.trim() || undefined,
          permissions: data.permissions,
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to create role');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-role-title"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF3E7] text-[#C59B51] border border-[#ECDCC0]">
              <ShieldPlus size={20} />
            </div>
            <div>
              <h2 id="create-role-title" className="text-lg font-semibold text-slate-900">
                Create Custom Role
              </h2>
              <p className="text-xs text-slate-500">
                Define a new operational role and configure its initial permission boundaries.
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

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
            {errorMessage && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label htmlFor="role-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Role Code Name *
              </label>
              <input
                id="role-name"
                type="text"
                placeholder="e.g. SENIOR_STYLIST or FLOOR_SUPERVISOR"
                {...register('name', {
                  onChange: (e) => {
                    e.target.value = e.target.value.toUpperCase();
                  },
                })}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
              )}
              <p className="mt-1 text-[11px] text-slate-400">
                Use uppercase letters and underscores. Unique identifier across all roles.
              </p>
            </div>

            <div>
              <label htmlFor="role-description" className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                id="role-description"
                rows={2}
                placeholder="Briefly describe the operational responsibility of this role..."
                {...register('description')}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Initial Permissions ({selectedPerms.length} selected)
                </label>
                <span className="text-[11px] text-slate-400">
                  Can also be configured after creation
                </span>
              </div>
              <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50/50 p-2 space-y-1">
                {allPermissions.map((perm) => {
                  const isChecked = selectedPerms.includes(perm.code);
                  return (
                    <label
                      key={perm.id}
                      className="flex cursor-pointer items-center justify-between rounded px-2.5 py-1.5 hover:bg-slate-100"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleTogglePermission(perm.code)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-xs font-medium text-slate-800">{perm.name}</span>
                        <code className="text-[10px] text-slate-400">({perm.code})</code>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-slate-400">
                        {perm.module}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/50 px-6 py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Creating Role...' : 'Create Role'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};