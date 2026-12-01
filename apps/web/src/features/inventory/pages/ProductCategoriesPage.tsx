import * as React from 'react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  FolderTree,
  Plus,
  Layers,
  CheckCircle2,
  PauseCircle,
  Package,
  AlertCircle,
} from 'lucide-react';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';
import { ProductCategoriesTable } from '../components/ProductCategoriesTable';
import { ProductCategoryFormDialog } from '../components/ProductCategoryFormDialog';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import type { ProductCategoryResponseDto } from '@/generated/api/model';

export const ProductCategoriesPage: React.FC = () => {
  const [categories, setCategories] = React.useState<ProductCategoryResponseDto[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<ProductCategoryResponseDto | null>(null);

  const canManage = usePermission('product_categories.manage');

  const loadCategories = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<ProductCategoryResponseDto[]>({
        url: '/api/v1/product-categories',
        method: 'GET',
      });
      setCategories(res);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const openCreateDialog = () => {
    setEditingCategory(null);
    setIsDialogOpen(true);
  };

  const openEditDialog = (c: ProductCategoryResponseDto) => {
    setEditingCategory(c);
    setIsDialogOpen(true);
  };

  const activeCount = categories.filter((c) => c.isActive).length;
  const inactiveCount = categories.length - activeCount;
  const totalProducts = categories.reduce((sum, c) => sum + (c.productCount || 0), 0);

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      <RetailInventorySubNav />

      {/* Header matching Reference Image */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-pink-100/70 text-[#70204F] rounded-2xl flex-shrink-0 shadow-sm mt-0.5">
            <FolderTree className="h-6 w-6 text-[#70204F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Product Categories</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Organize retail inventory into classifications. Each category is assigned a 4-digit numeric code (e.g.{' '}
              <span className="font-mono font-semibold text-slate-700">0001</span>,{' '}
              <span className="font-mono font-semibold text-slate-700">0002</span>) used as the first segment in structured barcodes.
            </p>
          </div>
        </div>

        {canManage && (
          <Button
            onClick={openCreateDialog}
            className="bg-[#70204F] hover:bg-[#5a1a3f] text-white flex items-center gap-1.5 shadow-sm text-sm font-semibold px-4 py-2.5 rounded-xl h-auto transition-all"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Add Category
          </Button>
        )}
      </div>

      {/* 4 KPI Stat Cards matching Reference Image */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-pink-50 border border-pink-100 text-[#70204F] flex items-center justify-center flex-shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Categories</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{categories.length}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active Categories</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">{activeCount}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
            <PauseCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Inactive Categories</div>
            <div className="text-2xl font-black text-slate-700 mt-0.5">{inactiveCount}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-purple-50 border border-purple-100 text-purple-600 flex items-center justify-center flex-shrink-0">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-purple-600 uppercase tracking-wider">Assigned Products</div>
            <div className="text-2xl font-black text-purple-700 mt-0.5">{totalProducts}</div>
          </div>
        </Card>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 border border-red-200">
          <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Categories Table Component with Search, Status Filter and Actions matching Reference Image */}
      <ProductCategoriesTable
        categories={categories}
        isLoading={loading}
        onEditCategory={openEditDialog}
        onRefresh={loadCategories}
      />

      {/* Category Add/Edit Modal Dialog */}
      <ProductCategoryFormDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSuccess={loadCategories}
        category={editingCategory}
      />
    </div>
  );
};
