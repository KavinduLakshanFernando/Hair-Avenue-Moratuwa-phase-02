import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Edit2, AlertCircle, Lock } from 'lucide-react';
import { updateRoleSchema, UpdateRoleFormData } from '../schemas/role-form.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type { RoleResponseDto } from '@/generated/api/model';

interface EditRoleDialogProps {
  role: RoleResponseDto | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const EditRoleDialog: React.FC<EditRoleDialogProps> = ({
  role,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateRoleFormData>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  React.useEffect(() => {
    if (role && isOpen) {
      reset({
        name: role.name,
        description: typeof role.description === 'string' ? role.description : '',
      });
      setErrorMessage(null);
    }
  }, [role, isOpen, reset]);

  if (!isOpen || !role) return null;

  const onSubmit = async (data: UpdateRoleFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const payload: { name?: string; description?: string } = {
        description: data.description?.trim() || undefined,
      };
      if (!role.isSystem && data.name && data.name !== role.name) {
        payload.name = data.name.toUpperCase().trim();
      }

      await customAxiosInstance({
        url: `/api/v1/roles/${role.id}`,
        method: 'PATCH',
        data: payload,
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to update role');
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
      aria-labelledby="edit-role-title"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="relative flex w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF3E7] text-[#C59B51] border border-[#ECDCC0]">
              <Edit2 size={20} />
            </div>
            <div>
              <h2 id="edit-role-title" className="text-lg font-semibold text-slate-900">
                Edit Role: {role.name}
              </h2>
              <p className="text-xs text-slate-500">
                {role.isSystem
                  ? 'System-defined role metadata'
                  : 'Modify custom role details'}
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
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 px-6 py-4">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label htmlFor="edit-role-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Role Code Name
            </label>
            {role.isSystem ? (
              <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500">
                <Lock size={14} className="text-slate-400 shrink-0" />
                <span className="font-mono font-bold">{role.name}</span>
                <span className="ml-auto text-[11px] text-slate-400">(System roles cannot be renamed)</span>
              </div>
            ) : (
              <>
                <input
                  id="edit-role-name"
                  type="text"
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
              </>
            )}
          </div>

          <div>
            <label htmlFor="edit-role-description" className="block text-xs font-semibold text-slate-700 mb-1">
              Description
            </label>
            <textarea
              id="edit-role-description"
              rows={3}
              placeholder="Describe operational responsibilities..."
              {...register('description')}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};