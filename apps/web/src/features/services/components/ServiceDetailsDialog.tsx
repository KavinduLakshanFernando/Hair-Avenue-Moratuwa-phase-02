import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  X,
  Tag,
  Clock,
  DollarSign,
  UploadCloud,
  ImageIcon,
  Loader2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import {
  SECTION_BADGE_CLASSES,
  formatCurrency,
} from './ServicesCatalogTable';
import type { ServiceResponseDto } from '@/generated/api/model';

interface ServiceDetailsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  service: ServiceResponseDto | null;
  onEdit: (service: ServiceResponseDto) => void;
  onAdjustPrice: (service: ServiceResponseDto) => void;
  onToggleStatus: (service: ServiceResponseDto) => void;
  onDeleteService?: (service: ServiceResponseDto) => void;
  onImageUpdated?: () => void;
}

export const ServiceDetailsDialog: React.FC<ServiceDetailsDialogProps> = ({
  isOpen,
  onClose,
  service,
  onEdit,
  onAdjustPrice,
  onToggleStatus,
  onDeleteService,
  onImageUpdated,
}) => {
  const [isUploading, setIsUploading] = React.useState(false);
  const [uploadError, setUploadError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  if (!isOpen || !service) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image size exceeds 5 MB limit');
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      await customAxiosInstance({
        url: `/api/v1/services/${service.id}/image`,
        method: 'POST',
        data: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (onImageUpdated) {
        onImageUpdated();
      }
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to upload service image';
      setUploadError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 animate-in fade-in-50">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{service.name}</h2>
                {service.isActive ? (
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 text-[10px] py-0">
                    Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-500 text-[10px] py-0">
                    Inactive
                  </Badge>
                )}
              </div>
              <p className="font-mono text-xs text-slate-500">{service.serviceCode}</p>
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

        {/* Details Content */}
        <div className="p-6 space-y-4">
          {/* Service Image Banner / Display */}
          <div className="rounded-xl border border-[#EBDDE8] bg-[#FBF7FA] p-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-16 w-16 rounded-xl border border-[#EBDDE8] bg-white overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                {(service as any).imageUrl ? (
                  <img
                    src={(service as any).imageUrl}
                    alt={service.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon size={24} className="text-stone-300" />
                )}
              </div>
              <div>
                <p className="text-xs font-bold text-stone-900">Service Image</p>
                <p className="text-[11px] text-stone-500">
                  {(service as any).imageUrl
                    ? 'Stored on DigitalOcean Spaces'
                    : 'No custom image assigned'}
                </p>
                {uploadError && <p className="text-[11px] text-rose-500 mt-1">{uploadError}</p>}
              </div>
            </div>

            <PermissionGate permission="services.update">
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border-[#EBDDE8] bg-white text-xs font-semibold text-[#70204F] hover:bg-[#F6EAF2] gap-1.5 shadow-2xs"
                >
                  {isUploading ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <UploadCloud size={13} />
                  )}
                  <span>{isUploading ? 'Uploading...' : (service as any).imageUrl ? 'Replace' : 'Upload'}</span>
                </Button>
              </div>
            </PermissionGate>
          </div>

          {/* Key Metrics Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
                <span>Base Price</span>
              </div>
              <p className="text-lg font-bold text-slate-900">{formatCurrency(service.price)}</p>
            </div>

            <div className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
                <Clock className="h-3.5 w-3.5 text-blue-500" />
                <span>Estimated Duration</span>
              </div>
              <p className="text-lg font-bold text-slate-900">
                {service.durationMinutes ? `${service.durationMinutes} mins` : 'Flexible'}
              </p>
            </div>
          </div>

          {/* Section & Category info */}
          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-xs text-slate-500">Business Section</span>
              <Badge
                variant="outline"
                className={SECTION_BADGE_CLASSES[service.section.code] || 'bg-slate-50 text-slate-700'}
              >
                {service.section.name} ({service.section.code})
              </Badge>
            </div>

            <div className="flex items-center justify-between text-sm">
              <span className="text-xs text-slate-500">Service Category</span>
              <span className="font-medium text-slate-800">{service.category.name}</span>
            </div>
          </div>

          {/* Description */}
          {service.description && (
            <div className="rounded-lg border border-slate-200 p-4">
              <span className="block text-xs font-medium text-slate-500 mb-1">Description & Inclusions</span>
              <p className="text-xs text-slate-700 leading-relaxed">{service.description}</p>
            </div>
          )}

          {/* Metadata */}
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 border-t border-slate-100 pt-3">
            <div>
              <span>Created: </span>
              <span className="text-slate-600">{new Date(service.createdAt).toLocaleString()}</span>
            </div>
            <div className="text-right">
              <span>Last Updated: </span>
              <span className="text-slate-600">{new Date(service.updatedAt).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <PermissionGate permission="services.manage_status">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onToggleStatus(service);
                }}
                className={service.isActive ? 'text-stone-600 hover:bg-stone-50' : 'text-emerald-600 hover:bg-emerald-50'}
              >
                {service.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            </PermissionGate>

            {onDeleteService && (
              <PermissionGate permission="services.delete">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onDeleteService(service);
                  }}
                  className="text-rose-600 hover:bg-rose-50 border-rose-200"
                >
                  Delete
                </Button>
              </PermissionGate>
            )}
          </div>

          <div className="flex items-center gap-2">
            <PermissionGate permission="services.manage_prices">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  onClose();
                  onAdjustPrice(service);
                }}
                className="text-amber-700 hover:bg-amber-50"
              >
                Adjust Price
              </Button>
            </PermissionGate>

            <PermissionGate permission="services.update">
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  onClose();
                  onEdit(service);
                }}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
              >
                Edit
              </Button>
            </PermissionGate>
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};