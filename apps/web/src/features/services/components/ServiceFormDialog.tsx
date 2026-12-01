import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X, Tag, Edit2, AlertCircle, UploadCloud, Image as ImageIcon } from 'lucide-react';
import {
  createServiceSchema,
  updateServiceSchema,
  type CreateServiceFormData,
  type UpdateServiceFormData,
} from '../schemas/services.schema';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import type {
  ServiceResponseDto,
  SectionResponseDto,
  ServiceCategoryResponseDto,
} from '@/generated/api/model';

interface ServiceFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  service?: ServiceResponseDto | null;
  sections: SectionResponseDto[];
  categories: ServiceCategoryResponseDto[];
}

export const ServiceFormDialog: React.FC<ServiceFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  service,
  sections,
  categories,
}) => {
  const isEdit = Boolean(service);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [imagePreview, setImagePreview] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Form setup
  const form = useForm<CreateServiceFormData | UpdateServiceFormData>({
    resolver: zodResolver(isEdit ? updateServiceSchema : createServiceSchema),
    defaultValues: {
      serviceCode: '',
      name: '',
      description: '',
      price: 0,
      durationMinutes: 30,
      sectionId: '',
      categoryId: '',
      imageUrl: '',
    },
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = form;

  const selectedSectionId = watch('sectionId' as any);

  // Filter categories to salon sections (exclude RETAIL) and match chosen section
  const availableSections = React.useMemo(() => {
    return sections.filter((s) => s.code !== 'RETAIL' && s.isActive);
  }, [sections]);

  const availableCategories = React.useMemo(() => {
    const secId = isEdit ? service?.sectionId : selectedSectionId;
    if (!secId) return [];
    return categories.filter((c) => c.sectionId === secId && c.isActive);
  }, [categories, isEdit, service?.sectionId, selectedSectionId]);

  React.useEffect(() => {
    setImageFile(null);
    if (service) {
      reset({
        name: service.name,
        description: service.description || '',
        durationMinutes: service.durationMinutes || undefined,
        categoryId: service.categoryId,
        sectionId: service.sectionId,
        imageUrl: (service as any).imageUrl || '',
      });
      setImagePreview((service as any).imageUrl || null);
    } else {
      reset({
        serviceCode: '',
        name: '',
        description: '',
        price: 0,
        durationMinutes: 30,
        sectionId: availableSections[0]?.id || '',
        categoryId: '',
        imageUrl: '',
      });
      setImagePreview(null);
    }
    setErrorMessage(null);
  }, [service, reset, isOpen, availableSections]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMessage('Image size must be less than 5 MB');
        return;
      }
      setImageFile(file);
      const objectUrl = URL.createObjectURL(file);
      setImagePreview(objectUrl);
    }
  };

  if (!isOpen) return null;

  const onSubmit = async (data: CreateServiceFormData | UpdateServiceFormData) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      let savedServiceId: string;

      if (isEdit && service) {
        savedServiceId = service.id;
        const updatePayload: Record<string, unknown> = {
          name: data.name.trim(),
          description: data.description ? data.description.trim() : null,
          categoryId: data.categoryId,
        };

        if (data.durationMinutes && !Number.isNaN(data.durationMinutes)) {
          updatePayload.durationMinutes = Number(data.durationMinutes);
        } else {
          updatePayload.durationMinutes = null;
        }

        await customAxiosInstance({
          url: `/api/v1/services/${service.id}`,
          method: 'PATCH',
          data: updatePayload,
        });
      } else {
        const createData = data as CreateServiceFormData;
        const createPayload: Record<string, unknown> = {
          serviceCode: createData.serviceCode.trim().toUpperCase(),
          name: createData.name.trim(),
          description: createData.description ? createData.description.trim() : null,
          price: Number(createData.price),
          sectionId: createData.sectionId,
          categoryId: createData.categoryId,
        };

        if (createData.durationMinutes && !Number.isNaN(createData.durationMinutes)) {
          createPayload.durationMinutes = Number(createData.durationMinutes);
        }

        const res = await customAxiosInstance<{ id: string }>({
          url: `/api/v1/services`,
          method: 'POST',
          data: createPayload,
        });
        savedServiceId = (res as any)?.data?.id || (res as any)?.id;
      }

      // If user selected a new image file, upload it to DigitalOcean Spaces via dedicated endpoint
      if (imageFile && savedServiceId) {
        const formData = new FormData();
        formData.append('file', imageFile);

        await customAxiosInstance({
          url: `/api/v1/services/${savedServiceId}/image`,
          method: 'POST',
          data: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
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
          : 'Failed to save salon service');
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 animate-in fade-in-50">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              {isEdit ? <Edit2 className="h-5 w-5" /> : <Tag className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isEdit ? 'Edit Salon Service' : 'Register New Salon Service'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? `Updating details for ${service?.serviceCode}`
                  : 'Add a new catalog item with pricing and duration'}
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
        <form onSubmit={handleSubmit(onSubmit)} className="overflow-y-auto p-6 space-y-4 flex-1">
          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Section & Category Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Business Section <span className="text-rose-500">*</span>
              </label>
              {isEdit ? (
                <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-medium text-slate-700">
                  {service?.section.name}
                </div>
              ) : (
                <select
                  {...register('sectionId' as any)}
                  onChange={(e) => {
                    setValue('sectionId' as any, e.target.value);
                    setValue('categoryId', ''); // reset category when section changes
                  }}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
                >
                  <option value="">Select Section...</option>
                  {availableSections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} ({sec.code})
                    </option>
                  ))}
                </select>
              )}
              {(errors as any).sectionId && (
                <p className="mt-1 text-xs text-rose-500">{(errors as any).sectionId.message as string}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service Category <span className="text-rose-500">*</span>
              </label>
              <select
                {...register('categoryId')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="">Select Category...</option>
                {availableCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-xs text-rose-500">{errors.categoryId.message as string}</p>
              )}
            </div>
          </div>

          {/* Service Code & Name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service Code <span className="text-rose-500">*</span>
              </label>
              {isEdit ? (
                <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-mono font-medium text-slate-700">
                  {service?.serviceCode}
                </div>
              ) : (
                <input
                  type="text"
                  placeholder="e.g. SRV-GENT-001"
                  {...register('serviceCode' as any)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-emerald-500 focus:outline-hidden"
                />
              )}
              {(errors as any).serviceCode && (
                <p className="mt-1 text-xs text-rose-500">{(errors as any).serviceCode.message as string}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Service Display Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Executive Haircut & Wash"
                {...register('name')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
              />
              {errors.name && (
                <p className="mt-1 text-xs text-rose-500">{errors.name.message as string}</p>
              )}
            </div>
          </div>

          {/* Pricing & Duration */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Base Price (LKR) {!isEdit && <span className="text-rose-500">*</span>}
              </label>
              {isEdit ? (
                <div className="space-y-1">
                  <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 flex items-center justify-between">
                    <span>Rs. {Number(service?.price).toLocaleString('en-LK', { minimumFractionDigits: 2 })}</span>
                    <span className="text-xs text-amber-600 font-normal">Use 'Adjust Price' to change</span>
                  </div>
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-semibold text-slate-400">Rs.</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="2500.00"
                    {...register('price' as any)}
                    className="w-full rounded-lg border border-slate-200 pl-10 pr-3 py-2 text-sm font-semibold focus:border-emerald-500 focus:outline-hidden"
                  />
                </div>
              )}
              {(errors as any).price && (
                <p className="mt-1 text-xs text-rose-500">{(errors as any).price.message as string}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Duration (Minutes)
              </label>
              <input
                type="number"
                min="1"
                placeholder="45"
                {...register('durationMinutes' as any)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
              />
              {errors.durationMinutes && (
                <p className="mt-1 text-xs text-rose-500">{errors.durationMinutes.message as string}</p>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Service Description & Inclusions
            </label>
            <textarea
              rows={3}
              placeholder="e.g. Includes consultation, hair wash, precision cut, and blow dry styling..."
              {...register('description')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-hidden"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-rose-500">{errors.description.message as string}</p>
            )}
          </div>

          {/* Service Image (DigitalOcean Spaces) */}
          <div className="rounded-xl border border-[#EBDDE8] bg-[#FBF7FA] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <ImageIcon size={14} className="text-[#70204F]" />
                <span>Service Image (DigitalOcean Spaces)</span>
              </label>
              <span className="text-[10px] text-stone-500 font-medium">JPEG, PNG, WebP &bull; Max 5 MB</span>
            </div>

            <div className="flex items-center gap-4">
              {/* Preview Thumbnail */}
              <div className="h-16 w-16 rounded-xl border border-[#EBDDE8] bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                {imagePreview ? (
                  <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon size={24} className="text-stone-300" />
                )}
              </div>

              {/* Action */}
              <div className="flex-1 space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border-[#EBDDE8] bg-white text-xs font-semibold text-[#70204F] hover:bg-[#F6EAF2] gap-1.5 shadow-2xs"
                >
                  <UploadCloud size={14} />
                  <span>{imagePreview ? 'Change Image' : 'Upload Image to Spaces'}</span>
                </Button>
                {imageFile && (
                  <p className="text-[11px] text-stone-600 font-medium truncate">
                    Selected: {imageFile.name} ({(imageFile.size / 1024).toFixed(0)} KB)
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting} className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs">
              {isSubmitting ? 'Saving...' : isEdit ? 'Update Service' : 'Create Service'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};