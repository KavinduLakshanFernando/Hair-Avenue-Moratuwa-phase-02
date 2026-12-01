import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, FolderPlus, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  productCategorySchema,
  type ProductCategoryFormData,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import type { ProductCategoryResponseDto } from '@/generated/api/model';

interface ProductCategoryFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  category?: ProductCategoryResponseDto | null;
}

export const ProductCategoryFormDialog: React.FC<ProductCategoryFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  category,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const isEditMode = !!category;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProductCategoryFormData>({
    resolver: zodResolver(productCategorySchema) as any,
    defaultValues: {
      name: category?.name || '',
      description: category?.description || '',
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
        name: '',
        description: '',
      });
    }
    setErrorMessage(null);
  }, [category, reset, isOpen]);

  if (!isOpen) return null;

  const onSubmit = async (data: ProductCategoryFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isEditMode && category) {
        await customAxiosInstance({
          url: `/api/v1/product-categories/${category.id}`,
          method: 'PATCH',
          data: {
            name: data.name.trim(),
            description:
              data.description == null || data.description === ''
                ? null
                : data.description.trim() || null,
          },
        });
      } else {
        await customAxiosInstance({
          url: '/api/v1/product-categories',
          method: 'POST',
          data: {
            name: data.name.trim(),
            description:
              data.description == null || data.description === ''
                ? null
                : data.description.trim() || null,
          },
        });
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        'Failed to save product category. Please verify unique name.';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5 text-slate-700" />
            <h2 className="text-lg font-semibold text-slate-800">
              {isEditMode ? 'Edit Product Category' : 'Create Product Category'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          {errorMessage && (
            <div className="flex items-start gap-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 border border-red-200">
              <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Category Name <span className="text-red-500">*</span>
            </label>
            <input
              {...register('name')}
              type="text"
              placeholder="e.g. Hair Shampoos & Conditioners"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Description (Optional)
            </label>
            <textarea
              {...register('description')}
              rows={3}
              placeholder="e.g. Professional hair care cleansers and daily treatments"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800 resize-none"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : isEditMode ? 'Update Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};