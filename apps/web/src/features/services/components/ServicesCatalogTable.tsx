import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  Eye,
  CheckCircle2,
  XCircle,
  Tag,
  DollarSign,
  Clock,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import type { ServiceResponseDto } from '@/generated/api/model';

interface ServicesCatalogTableProps {
  services: ServiceResponseDto[];
  isLoading: boolean;
  onViewDetails: (service: ServiceResponseDto) => void;
  onEdit: (service: ServiceResponseDto) => void;
  onAdjustPrice: (service: ServiceResponseDto) => void;
  onToggleStatus: (service: ServiceResponseDto) => void;
  onDeleteService?: (service: ServiceResponseDto) => void;
}

export const SECTION_BADGE_CLASSES: Record<string, string> = {
  GENTS: 'bg-blue-50 text-blue-700 border-blue-200',
  LADIES: 'bg-rose-50 text-rose-700 border-rose-200',
  WEDDINGS: 'bg-purple-50 text-purple-700 border-purple-200',
  RETAIL: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const formatCurrency = (amount: number): string => {
  return `Rs. ${amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const ServicesCatalogTable: React.FC<ServicesCatalogTableProps> = ({
  services,
  isLoading,
  onViewDetails,
  onEdit,
  onAdjustPrice,
  onToggleStatus,
  onDeleteService,
}) => {
  const [openActionId, setOpenActionId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('.action-dropdown-container')) {
        setOpenActionId(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  if (isLoading) {
    return (
      <div className="flex h-48 w-full items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Loading salon services...</p>
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
        <Tag className="mb-2 h-8 w-8 text-slate-300" />
        <p className="text-sm font-medium text-slate-700">No services found</p>
        <p className="mt-1 text-xs text-slate-400">
          Try adjusting your search criteria or register a new service.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
          <tr>
            <th scope="col" className="px-4 py-3">Service</th>
            <th scope="col" className="px-4 py-3">Section</th>
            <th scope="col" className="px-4 py-3">Category</th>
            <th scope="col" className="px-4 py-3 text-right">Price (LKR)</th>
            <th scope="col" className="px-4 py-3 text-center">Duration</th>
            <th scope="col" className="px-4 py-3 text-center">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {services.map((service) => (
            <tr
              key={service.id}
              className="hover:bg-slate-50/60 transition-colors"
            >
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-xl border border-[#EBDDE8] bg-[#F6EAF2]/60 overflow-hidden flex items-center justify-center shrink-0 shadow-2xs">
                    {(service as any).imageUrl ? (
                      <img
                        src={(service as any).imageUrl}
                        alt={service.name}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          // Fallback to placeholder if image fails to load
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-[#70204F]/60" />
                    )}
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 leading-snug">{service.name}</div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="font-mono text-[11px] font-semibold text-[#70204F] bg-[#F6EAF2] border border-[#EBDDE8] px-1.5 py-0.2 rounded">
                        {service.serviceCode}
                      </span>
                      {service.description && (
                        <span className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {service.description}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <Badge
                  variant="outline"
                  className={SECTION_BADGE_CLASSES[service.section.code] || 'bg-slate-50 text-slate-700'}
                >
                  {service.section.name}
                </Badge>
              </td>
              <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 text-xs font-medium text-slate-700">
                  {service.category.name}
                </span>
              </td>
              <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                {formatCurrency(service.price)}
              </td>
              <td className="px-4 py-3 text-center whitespace-nowrap text-xs text-slate-600">
                {service.durationMinutes ? (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3 text-slate-400" />
                    {service.durationMinutes} mins
                  </span>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
              </td>
              <td className="px-4 py-3 text-center whitespace-nowrap">
                {service.isActive ? (
                  <Badge variant="outline" className="border-emerald-200 bg-emerald-50 text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-500 inline-flex items-center gap-1">
                    <XCircle className="h-3 w-3" />
                    Inactive
                  </Badge>
                )}
              </td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <div className="relative inline-block text-left action-dropdown-container">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() =>
                      setOpenActionId(openActionId === service.id ? null : service.id)
                    }
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">Actions</span>
                  </Button>

                  {openActionId === service.id && (
                    <div className="absolute right-0 z-30 mt-1 w-48 rounded-md border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5 animate-in fade-in-50 zoom-in-95">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenActionId(null);
                          onViewDetails(service);
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5 text-slate-400" />
                        View Details
                      </button>

                      <PermissionGate permission="services.update">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onEdit(service);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <Edit2 className="h-3.5 w-3.5 text-slate-400" />
                          Edit Details
                        </button>
                      </PermissionGate>

                      <PermissionGate permission="services.manage_prices">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onAdjustPrice(service);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 transition-colors"
                        >
                          <DollarSign className="h-3.5 w-3.5 text-amber-500" />
                          Adjust Price
                        </button>
                      </PermissionGate>

                      <PermissionGate permission="services.manage_status">
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onToggleStatus(service);
                          }}
                          className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors ${
                            service.isActive
                              ? 'text-rose-600 hover:bg-rose-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {service.isActive ? (
                            <>
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                              Deactivate Service
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              Activate Service
                            </>
                          )}
                        </button>
                      </PermissionGate>

                      {onDeleteService && (
                        <PermissionGate permission="services.delete">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenActionId(null);
                              onDeleteService(service);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            Delete Service
                          </button>
                        </PermissionGate>
                      )}
                    </div>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

