import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Layers, AlertCircle, Lock } from 'lucide-react';
import {
  updateSectionSchema,
  type UpdateSectionFormData,
} from '../schemas/services.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SECTION_BADGE_CLASSES } from './ServicesCatalogTable';
import type { SectionResponseDto } from '@/generated/api/model';

interface SectionFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  section: SectionResponseDto | null;
}

export const SectionFormDialog: React.FC<SectionFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  section,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateSectionFormData>({
    resolver: zodResolver(updateSectionSchema),
    defaultValues: {
      name: section?.name || '',
      description: section?.description || '',
    },
  });

  React.useEffect(() => {
    if (section) {
      reset({
        name: section.name,
        description: section.description || '',
      });
    }
    setErrorMessage(null);
  }, [section, reset, isOpen]);

  if (!isOpen || !section) return null;

  const onSubmit = async (data: UpdateSectionFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/sections/${section.id}`,
        method: 'PATCH',
        data: {
          name: data.name.trim(),
          description: data.description ? data.description.trim() : null,
        },
      });

      onSuccess();
      onClose();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        (Array.isArray(err.response?.data?.message)
          ? err.response.data.message.join(', ')
          : 'Failed to update section');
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
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">Configure Section</h2>
                <Badge
                  variant="outline"
                  className={`text-[10px] font-mono py-0 ${
                    SECTION_BADGE_CLASSES[section.code] || 'bg-slate-50 text-slate-700'
                  }`}
                >
                  {section.code}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">Update display name and descriptive information</p>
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

          {/* Locked Section Code Indicator */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-slate-600">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              <span>Section Code: <strong className="font-mono text-slate-800">{section.code}</strong></span>
            </div>
            <span className="text-[11px] text-slate-400 italic">Immutable system key</span>
          </div>

          {/* Section Display Name */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Section Display Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Gents Salon"
              {...register('name')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-hidden"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-rose-500">{errors.name.message}</p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Detailed description of the services and target clientele..."
              {...register('description')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-blue-500 focus:outline-hidden"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-500">{errors.description.message}</p>
            )}
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs">
              {isSubmitting ? 'Saving...' : 'Save Configuration'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};