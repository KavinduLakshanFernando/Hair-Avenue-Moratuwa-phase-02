import * as React from 'react';
import {
  FolderTree,
  Pencil,
  Trash2,
  Eye,
  AlertCircle,
  Search,
  SlidersHorizontal,
  X,
  Layers,
} from 'lucide-react';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { customAxiosInstance } from '@/lib/axios';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { Button } from '@/components/ui/button';
import { AppConfirmDialog } from '@/components/shared/AppConfirmDialog';
import type { ProductCategoryResponseDto } from '@/generated/api/model';

interface ProductCategoriesTableProps {
  categories: ProductCategoryResponseDto[];
  isLoading: boolean;
  onEditCategory: (category: ProductCategoryResponseDto) => void;
  onRefresh: () => void;
}

export const ProductCategoriesTable: React.FC<ProductCategoriesTableProps> = ({
  categories,
  isLoading,
  onEditCategory,
  onRefresh,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [, setDeletingId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [viewingCategory, setViewingCategory] = React.useState<ProductCategoryResponseDto | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProductCategoryResponseDto | null>(null);
  const [deleteLoading, setDeleteLoading] = React.useState(false);

  const canManage = usePermission('product_categories.manage');

  const filteredCategories = React.useMemo(() => {
    return categories.filter((c) => {
      const matchesSearch =
        !search.trim() ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        (c.description && c.description.toLowerCase().includes(search.toLowerCase())) ||
        ((c as any).categoryCode != null && String((c as any).categoryCode).includes(search.trim()));
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && c.isActive) ||
        (statusFilter === 'INACTIVE' && !c.isActive);
      return matchesSearch && matchesStatus;
    });
  }, [categories, search, statusFilter]);

  const handleDelete = (category: ProductCategoryResponseDto) => {
    if (category.productCount && category.productCount > 0) {
      setErrorMessage(
        `Cannot delete category "${category.name}" because it is assigned to ${category.productCount} product(s). Deactivate it instead.`,
      );
      return;
    }
    setDeleteTarget(category);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeletingId(deleteTarget.id);
      setDeleteLoading(true);
      setErrorMessage(null);
      await customAxiosInstance({
        url: `/api/v1/product-categories/${deleteTarget.id}`,
        method: 'DELETE',
      });
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      const msg =
        err.response?.data?.message ||
        err.message ||
        `Cannot delete category "${deleteTarget.name}".`;
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
      setDeleteTarget(null);
    } finally {
      setDeleteLoading(false);
      setDeletingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border border-slate-200">
        <FolderTree className="h-9 w-9 animate-pulse text-[#70204F]/40 mb-3" />
        <p className="text-sm font-medium">Loading categories...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div className="flex items-start gap-3 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 border border-red-200">
          <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Filter and Search Bar matching Reference Image */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-2.5 flex-1 max-w-xl">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by category name, description, or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200/90 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] focus:outline-none transition-all"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="appearance-none rounded-xl border border-slate-200/90 bg-white px-4 py-2 pr-9 text-sm font-medium text-slate-700 focus:border-[#70204F] focus:outline-none cursor-pointer shadow-sm hover:border-slate-300 transition-colors"
            >
              <option value="ALL">All Statuses ({categories.length})</option>
              <option value="ACTIVE">Active ({categories.filter((c) => c.isActive).length})</option>
              <option value="INACTIVE">Inactive ({categories.filter((c) => !c.isActive).length})</option>
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▼</div>
          </div>

          <button
            type="button"
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/90 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <SlidersHorizontal className="h-4 w-4 text-slate-500" />
            <span>More Filters</span>
          </button>
        </div>
      </div>

      {/* Table matching Reference Image */}
      <div className="overflow-hidden border border-slate-200/80 rounded-2xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF7F9]/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-4">CODE</th>
                <th className="px-5 py-4">CATEGORY NAME</th>
                <th className="px-5 py-4">DESCRIPTION</th>
                <th className="px-5 py-4 text-center">ASSIGNED SKUS</th>
                <th className="px-5 py-4 text-center">STATUS</th>
                <th className="px-5 py-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCategories.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    No product categories match the filter.
                  </td>
                </tr>
              ) : (
                filteredCategories.map((c) => {
                  const code = (c as ProductCategoryResponseDto & { categoryCode?: number }).categoryCode != null
                    ? String((c as ProductCategoryResponseDto & { categoryCode?: number }).categoryCode).padStart(4, '0')
                    : '—';

                  return (
                    <tr key={c.id} className="hover:bg-pink-50/20 transition-colors">
                      {/* Code pill */}
                      <td className="px-5 py-4 font-mono text-xs">
                        <span className="inline-block bg-pink-50 text-[#70204F] border border-pink-200/80 font-mono font-bold px-3 py-1 rounded-full text-xs tracking-wider">
                          {code}
                        </span>
                      </td>

                      {/* Category Name */}
                      <td className="px-5 py-4 font-bold text-slate-900 text-sm">
                        {c.name}
                      </td>

                      {/* Description */}
                      <td className="px-5 py-4 text-slate-500 text-xs max-w-sm truncate">
                        {c.description || '—'}
                      </td>

                      {/* Assigned SKUs */}
                      <td className="px-5 py-4 text-center font-bold text-slate-800 text-sm">
                        {c.productCount ?? 0}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex justify-center">
                          {c.isActive ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
                              Inactive
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {canManage && (
                            <button
                              onClick={() => onEditCategory(c)}
                              title="Edit Category"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => setViewingCategory(c)}
                            title="View Category Details"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canManage && (
                            <button
                              onClick={() => handleDelete(c)}
                              title="Delete Category"
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Category Detail Modal */}
      {viewingCategory && (
        <AppModalPortal isOpen={!!viewingCategory}>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden">
              <div className="flex items-center justify-between p-5 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-pink-100 text-[#70204F] rounded-xl">
                    <FolderTree className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{viewingCategory.name}</h2>
                    <p className="text-xs text-slate-500 font-mono">
                      Category Code:{' '}
                      {(viewingCategory as any).categoryCode != null
                        ? String((viewingCategory as any).categoryCode).padStart(4, '0')
                        : '—'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setViewingCategory(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Status</div>
                    <div className="mt-1">
                      {viewingCategory.isActive ? (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Active
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase">Assigned Products</div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5">{viewingCategory.productCount ?? 0} SKUs</div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-semibold text-slate-500 uppercase">Description</div>
                  <p className="text-sm text-slate-700 mt-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {viewingCategory.description || 'No description provided.'}
                  </p>
                </div>

                <div className="p-3.5 bg-pink-50/60 rounded-xl border border-pink-100 text-xs text-[#70204F] flex items-start gap-2">
                  <Layers className="h-4 w-4 flex-shrink-0 mt-0.5" />
                  <span>
                    This category code prefix is immutable and forms the first 4 digits of any physical barcode generated for its products.
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 p-4 bg-slate-50/80 border-t border-slate-100">
                <Button
                  variant="outline"
                  onClick={() => setViewingCategory(null)}
                  className="rounded-xl text-xs h-9"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </AppModalPortal>
      )}

      <AppConfirmDialog
        isOpen={!!deleteTarget}
        title="Delete product category?"
        description={
          deleteTarget
            ? `This permanently removes "${deleteTarget.name}". Category codes on existing products stay unchanged.`
            : undefined
        }
        variant="danger"
        confirmLabel="Delete Category"
        isLoading={deleteLoading}
        onCancel={() => {
          if (!deleteLoading) setDeleteTarget(null);
        }}
        onConfirm={confirmDelete}
      />
    </div>
  );
};
