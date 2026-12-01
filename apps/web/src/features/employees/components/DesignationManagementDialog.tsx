import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  X,
  Plus,
  Briefcase,
  AlertCircle,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Users,
} from 'lucide-react';
import {
  designationSchema,
  type DesignationFormData,
} from '../schemas/employee.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { DesignationResponseDto } from '@/generated/api/model';

interface DesignationManagementDialogProps {
  isOpen: boolean;
  onClose: () => void;
  designations: DesignationResponseDto[];
  onRefresh: () => void;
}

export const DesignationManagementDialog: React.FC<DesignationManagementDialogProps> = ({
  isOpen,
  onClose,
  designations,
  onRefresh,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [editingDesignation, setEditingDesignation] =
    React.useState<DesignationResponseDto | null>(null);
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<DesignationFormData>({
    resolver: zodResolver(designationSchema),
    defaultValues: {
      name: '',
      description: '',
    },
  });

  React.useEffect(() => {
    if (editingDesignation) {
      setValue('name', editingDesignation.name);
      setValue('description', (editingDesignation.description as string) || '');
      setIsFormOpen(true);
    }
  }, [editingDesignation, setValue]);

  const handleStartCreate = () => {
    setEditingDesignation(null);
    reset({ name: '', description: '' });
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsFormOpen(true);
  };

  const handleCancelForm = () => {
    setEditingDesignation(null);
    reset({ name: '', description: '' });
    setIsFormOpen(false);
  };

  const onSubmit = async (data: DesignationFormData) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      if (editingDesignation) {
        await customAxiosInstance({
          url: `/api/v1/designations/${editingDesignation.id}`,
          method: 'PATCH',
          data: {
            name: data.name.trim(),
            description: data.description?.trim() || null,
          },
        });
        setSuccessMessage(`Designation "${data.name}" updated successfully.`);
      } else {
        await customAxiosInstance({
          url: '/api/v1/designations',
          method: 'POST',
          data: {
            name: data.name.trim(),
            description: data.description?.trim() || null,
          },
        });
        setSuccessMessage(`Designation "${data.name}" created successfully.`);
      }

      handleCancelForm();
      onRefresh();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Operation failed');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: DesignationResponseDto) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/designations/${item.id}/status`,
        method: 'PATCH',
        data: {
          isActive: !item.isActive,
        },
      });
      onRefresh();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to toggle status');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  const handleDelete = async (item: DesignationResponseDto) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!window.confirm(`Are you sure you want to delete designation "${item.name}"?`)) {
      return;
    }

    try {
      await customAxiosInstance({
        url: `/api/v1/designations/${item.id}`,
        method: 'DELETE',
      });
      setSuccessMessage(`Designation "${item.name}" deleted.`);
      onRefresh();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        (err instanceof Error ? err.message : 'Failed to delete designation');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Briefcase size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Manage Employee Designations
              </h2>
              <p className="text-xs text-slate-500">
                Dynamic roles such as Hairdresser, Cashier, Manager, and Stock Keeper.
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
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 size={15} className="shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Form to Add / Edit */}
          {isFormOpen ? (
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                {editingDesignation ? `Edit Designation: ${editingDesignation.name}` : 'New Designation'}
              </h3>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Designation Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  {...register('name')}
                  placeholder="e.g. Master Stylist"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-hidden"
                />
                {errors.name && (
                  <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  {...register('description')}
                  placeholder="Role responsibilities and expectations"
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-hidden"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCancelForm}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting
                    ? 'Saving...'
                    : editingDesignation
                      ? 'Update Designation'
                      : 'Create Designation'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                onClick={handleStartCreate}
                className="gap-1.5 text-xs"
              >
                <Plus size={14} />
                Add Designation
              </Button>
            </div>
          )}

          {/* Designation List Table */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Assigned Staff</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Array.isArray(designations) ? designations : []).map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{d.name}</div>
                      {d.description && (
                        <div className="text-xs text-slate-500">{String(d.description)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Users size={13} className="text-slate-400" />
                        <span>{d.employeeCount} staff</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={d.isActive ? 'default' : 'secondary'}
                        className={
                          d.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-500'
                        }
                      >
                        {d.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-slate-500 hover:text-slate-700"
                          onClick={() => setEditingDesignation(d)}
                          title="Edit"
                        >
                          <Edit2 size={13} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className={`h-7 w-7 p-0 ${
                            d.isActive
                              ? 'text-amber-600 hover:text-amber-800'
                              : 'text-emerald-600 hover:text-emerald-800'
                          }`}
                          onClick={() => handleToggleStatus(d)}
                          title={d.isActive ? 'Deactivate' : 'Activate'}
                        >
                          {d.isActive ? <XCircle size={13} /> : <CheckCircle2 size={13} />}
                        </Button>
                        {d.employeeCount === 0 && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-red-500 hover:text-red-700"
                            onClick={() => handleDelete(d)}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-100 px-6 py-4">
          <Button variant="outline" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};