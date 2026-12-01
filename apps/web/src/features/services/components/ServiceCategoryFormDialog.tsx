import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, FolderTree, Edit2, AlertCircle } from 'lucide-react';
import {
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryFormData,
  type UpdateCategoryFormData,
} from '../schemas/services.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type {
  ServiceCategoryResponseDto,
  SectionResponseDto,
} from '@/generated/api/model';

interface ServiceCategoryFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  category?: ServiceCategoryResponseDto | null;
  sections: SectionResponseDto[];
}

export const ServiceCategoryFormDialog: React.FC<ServiceCategoryFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  category,
  sections,
}) => {
  const isEdit = Boolean(category);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Filter sections to salon sections (exclude RETAIL)
  const salonSections = React.useMemo(() => {
    return sections.filter((s) => s.code !== 'RETAIL' && s.isActive);
  }, [sections]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateCategoryFormData | UpdateCategoryFormData>({
    resolver: zodResolver(isEdit ? updateCategorySchema : createCategorySchema),
    defaultValues: {
      sectionId: '',
      name: '',
      description: '',
    },
  });

  React.useEffect(() => {
    if (category) {
      reset({
        name: category.name,
        description: category.description || '',
      });
    } else {
      reset({
        sectionId: salonSections[0]?.id || '',
        name: '',
        description: '',
      });
    }
    setErrorMessage(null);
  }, [category, reset, isOpen, salonSections]);

  if (!isOpen) return null;

  const onSubmit = async (data: CreateCategoryFormData | UpdateCategoryFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isEdit && category) {
        await customAxiosInstance({
          url: `/api/v1/service-categories/${category.id}`,
          method: 'PATCH',
          data: {
            name: data.name.trim(),
            description: data.description ? data.description.trim() : null,
          },
        });
      } else {
        const createData = data as CreateCategoryFormData;
        await customAxiosInstance({
          url: `/api/v1/service-categories`,
          method: 'POST',
          data: {
            sectionId: createData.sectionId,
            name: createData.name.trim(),
            description: createData.description ? createData.description.trim() : null,
          },
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message)
          ? err.response.data.message.join(', ')
          : 'Failed to save service category');
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 animate-in fade-in-50">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              {isEdit ? <Edit2 className="h-5 w-5" /> : <FolderTree className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isEdit ? 'Edit Service Category' : 'Create Service Category'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit ? `Modifying ${category?.name}` : 'Organize salon services under a business section'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Section Select */}
          {!isEdit && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Section <span className="text-rose-500">*</span>
              </label>
              <select
                {...register('sectionId' as any)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="">Select Business Section...</option>
                {salonSections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name} ({sec.code})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                Categories are section-specific. The same category name can be reused in another section.
              </p>
              {(errors as any).sectionId && (
                <p className="mt-1 text-xs text-rose-500">{(errors as any).sectionId.message as string}</p>
              )}
            </div>
          )}

          {/* Category Name */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Category Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Hair, Facials, Waxing, Treatments"
              {...register('name')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-500">{errors.name.message as string}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={3}
              placeholder="Brief description of treatments and services in this category..."
              {...register('description')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-500">{errors.description.message as string}</p>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs">
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};