import * as React from 'react';
import {
  MoreHorizontal,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  FolderTree,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { SECTION_BADGE_CLASSES } from './ServicesCatalogTable';
import type { ServiceCategoryResponseDto } from '@/generated/api/model';

interface ServiceCategoriesTableProps {
  categories: ServiceCategoryResponseDto[];
  isLoading: boolean;
  onEdit: (category: ServiceCategoryResponseDto) => void;
  onToggleStatus: (category: ServiceCategoryResponseDto) => void;
  onDelete: (category: ServiceCategoryResponseDto) => void;
}

export const ServiceCategoriesTable: React.FC<ServiceCategoriesTableProps> = ({
  categories,
  isLoading,
  onEdit,
  onToggleStatus,
  onDelete,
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
        <p className="text-sm text-slate-500">Loading service categories...</p>
      </div>
    );
  }

  if (categories.length === 0) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center rounded-lg border border-slate-200 bg-white p-6 text-center">
        <FolderTree className="mb-2 h-8 w-8 text-slate-300" />
        <p className="text-sm font-medium text-slate-700">No service categories found</p>
        <p className="mt-1 text-xs text-slate-400">
          Create a category under a salon section to organize services.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs min-h-[320px] pb-24">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold text-slate-600 uppercase tracking-wider">
          <tr>
            <th scope="col" className="px-4 py-3">Category Name</th>
            <th scope="col" className="px-4 py-3">Business Section</th>
            <th scope="col" className="px-4 py-3">Description</th>
            <th scope="col" className="px-4 py-3 text-center">Services</th>
            <th scope="col" className="px-4 py-3 text-center">Status</th>
            <th scope="col" className="px-4 py-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {categories.map((category) => (
            <tr key={category.id} className="hover:bg-slate-50/60 transition-colors">
              <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                {category.name}
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                <Badge
                  variant="outline"
                  className={SECTION_BADGE_CLASSES[category.section.code] || 'bg-slate-50 text-slate-700'}
                >
                  {category.section.name}
                </Badge>
              </td>
              <td className="px-4 py-3 text-xs text-slate-500">
                {category.description || <span className="text-slate-400">—</span>}
              </td>
              <td className="px-4 py-3 text-center whitespace-nowrap">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                  {category.serviceCount} {category.serviceCount === 1 ? 'service' : 'services'}
                </span>
              </td>
              <td className="px-4 py-3 text-center whitespace-nowrap">
                {category.isActive ? (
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
                      setOpenActionId(openActionId === category.id ? null : category.id)
                    }
                  >
                    <MoreHorizontal className="h-4 w-4" />
                    <span className="sr-only">Actions</span>
                  </Button>

                  {openActionId === category.id && (
                    <div className="absolute right-0 z-30 mt-1 w-44 rounded-md border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5 animate-in fade-in-50 zoom-in-95">
                      <PermissionGate permission="service_categories.update">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onEdit(category);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 transition-colors"
                        >
                          <Edit2 className="h-3.5 w-3.5 text-slate-400" />
                          Edit Category
                        </button>
                      </PermissionGate>

                      <PermissionGate permission="service_categories.manage_status">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onToggleStatus(category);
                          }}
                          className={`flex w-full items-center gap-2 px-3 py-1.5 text-xs transition-colors ${
                            category.isActive
                              ? 'text-rose-600 hover:bg-rose-50'
                              : 'text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {category.isActive ? (
                            <>
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                              Activate
                            </>
                          )}
                        </button>
                      </PermissionGate>

                      <PermissionGate permission="service_categories.manage_status">
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={() => {
                            setOpenActionId(null);
                            onDelete(category);
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                          Delete Category
                        </button>
                      </PermissionGate>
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

