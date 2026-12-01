import * as React from 'react';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  X,
  Package,
  Layers,
  Tag,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  createProductSchema,
  updateProductSchema,
} from '../schemas/inventory.schema';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { useProductCategoriesControllerFindAll } from '@/generated/api/retail-product-categories/retail-product-categories';
import { Code128Label } from './Code128Label';
import { padBarcodeSegment } from '../utils/barcode-display.util';
import type { ProductResponseDto, ProductCategoryResponseDto } from '@/generated/api/model';

type RetailBrandOption = { id: string; brandCode: number; name: string; isActive?: boolean };

interface ProductFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (saved?: ProductResponseDto) => void;
  product?: ProductResponseDto | null;
  onAddNewBrand?: () => void;
}

export const ProductFormDialog: React.FC<ProductFormDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  product,
  onAddNewBrand,
}) => {
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [brands, setBrands] = React.useState<RetailBrandOption[]>([]);

  const isEditMode = !!product;

  // Categories list
  const { data: categoriesData } = useProductCategoriesControllerFindAll({ isActive: true });
  const categories: ProductCategoryResponseDto[] = Array.isArray(categoriesData)
    ? (categoriesData as any)
    : (categoriesData as any)?.data || [];

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<any>({
    resolver: zodResolver(isEditMode ? updateProductSchema : createProductSchema),
    defaultValues: {
      sku: product?.sku || '',
      barcode: product?.barcode || '',
      name: product?.name || '',
      categoryId: product?.category?.id || '',
      brandId: (product as any)?.brandId || '',
      brand: product?.brand || '',
      variantName: (product as any)?.variantName || '',
      description: product?.description || '',
      unitOfMeasure: product?.unitOfMeasure || 'BOTTLE',
      sellingPrice: product?.sellingPrice || 0,
      costPrice: product?.costPrice || 0,
      minStockLevel: product?.minStockLevel ?? 5,
      productType: 'RETAIL',
      colorCode: (product as any)?.colorCode ?? '',
      isColorShade: (product as any)?.isColorShade ?? false,
    },
  });

  // Watch form fields for live preview
  const watchedName = watch('name');
  const watchedCategoryId = watch('categoryId');
  const watchedBrandId = watch('brandId');
  const watchedPrice = watch('sellingPrice');

  // Load brands on mount
  React.useEffect(() => {
    if (!isOpen) return;
    customAxiosInstance<RetailBrandOption[]>({ url: '/api/v1/retail-brands', method: 'GET' })
      .then(setBrands)
      .catch(() => setBrands([]));
  }, [isOpen]);

  const selectableBrands = React.useMemo(() => {
    const active = brands.filter((b) => b.isActive !== false);
    const currentId = (product as any)?.brandId as string | undefined;
    if (currentId && !active.some((b) => b.id === currentId)) {
      const current = brands.find((b) => b.id === currentId);
      if (current) return [...active, current];
    }
    return active;
  }, [brands, product]);

  React.useEffect(() => {
    if (product) {
      reset({
        sku: product.sku,
        barcode: product.barcode || '',
        name: product.name,
        categoryId: product.category?.id || '',
        brandId: (product as any).brandId || '',
        brand: product.brand || '',
        variantName: (product as any).variantName || '',
        description: product.description || '',
        unitOfMeasure: product.unitOfMeasure || 'BOTTLE',
        sellingPrice: product.sellingPrice,
        costPrice: product.costPrice || 0,
        minStockLevel: product.minStockLevel,
        productType: 'RETAIL',
        colorCode: (product as any).colorCode ?? '',
        isColorShade: (product as any).isColorShade ?? false,
      });
    } else {
      const defaultCat = categories[0]?.id || '';
      const defaultBrand = brands[0]?.id || '';
      reset({
        sku: '',
        barcode: '',
        name: '',
        categoryId: defaultCat,
        brandId: defaultBrand,
        brand: brands[0]?.name || '',
        variantName: '',
        description: '',
        unitOfMeasure: 'BOTTLE',
        sellingPrice: 0,
        costPrice: 0,
        minStockLevel: 5,
        productType: 'RETAIL',
        colorCode: '',
        isColorShade: false,
      });
    }
    setErrorMessage(null);
  }, [product, reset, isOpen, categories, brands]);

  if (!isOpen) return null;

  // Selected Category & Brand for dynamic preview
  const selectedCat = categories.find((c) => c.id === watchedCategoryId) || categories[0];
  const selectedBr = brands.find((b) => b.id === watchedBrandId) || selectableBrands[0];

  const catCode = (selectedCat as any)?.categoryCode ?? 1;
  const brandCode = selectedBr?.brandCode ?? 1;
  const productCode = (product as any)?.retailProductCode ?? 1;

  // Live Auto-Generated Barcode rule preview: CATEGORY-BRAND-PRODUCT-000001
  const autoBarcodeUnit1 = `${padBarcodeSegment(catCode, 4)}-${padBarcodeSegment(
    brandCode,
    4,
  )}-${padBarcodeSegment(productCode, 4)}-000001`;

  const onSubmit = async (data: any) => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isEditMode && product) {
        const updated = await customAxiosInstance<ProductResponseDto>({
          url: `/api/v1/products/${product.id}`,
          method: 'PATCH',
          data: {
            sku: data.sku ? data.sku.trim().toUpperCase() : undefined,
            name: data.name?.trim(),
            categoryId: data.categoryId,
            brandId: data.brandId || undefined,
            brand: selectedBr?.name || data.brand,
            variantName: data.variantName ? data.variantName.trim() : null,
            description: data.description ? data.description.trim() : null,
            unitOfMeasure: data.unitOfMeasure ? data.unitOfMeasure.trim().toUpperCase() : 'BOTTLE',
            costPrice: !isNaN(Number(data.costPrice)) && Number(data.costPrice) > 0 ? Number(data.costPrice) : null,
            minStockLevel: Number(data.minStockLevel) || 5,
            colorCode: data.colorCode ? data.colorCode.trim() : null,
            isColorShade: Boolean(data.isColorShade),
          },
        });
        invalidateQueriesByDomain({ products: true, inventory: true });
        onSuccess(updated);
        onClose();
        return;
      }

      // Create Product Master: Common to all three inventory types
      const created = await customAxiosInstance<ProductResponseDto>({
        url: '/api/v1/products',
        method: 'POST',
        data: {
          sku: data.sku.trim().toUpperCase(),
          name: data.name.trim(),
          categoryId: data.categoryId,
          brandId: data.brandId || undefined,
          brand: selectedBr?.name || data.brand || 'Adidas',
          variantName: data.variantName ? data.variantName.trim() : null,
          description: data.description ? data.description.trim() : null,
          unitOfMeasure: data.unitOfMeasure ? data.unitOfMeasure.trim().toUpperCase() : 'BOTTLE',
          sellingPrice: Number(data.sellingPrice) || 0,
          costPrice: !isNaN(Number(data.costPrice)) && Number(data.costPrice) > 0 ? Number(data.costPrice) : null,
          minStockLevel: Number(data.minStockLevel) || 5,
          productType: 'RETAIL',
          colorCode: data.colorCode ? data.colorCode.trim() : null,
          isColorShade: Boolean(data.isColorShade),
        },
      });

      invalidateQueriesByDomain({ products: true, inventory: true });
      onSuccess(created);
      onClose();
    } catch (err: any) {
      console.error('Failed to save product:', err);
      setErrorMessage(
        err.response?.data?.message || err.message || 'Failed to save product master record.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
        <div className="relative w-full max-w-4xl max-h-[92vh] bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-[#FAF7F9]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#F6EAF2] rounded-2xl text-[#70204F]">
                <Package className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {isEditMode ? 'Edit Product Master' : 'Add New Product (Common Master)'}
                </h2>
                <p className="text-xs text-slate-500">
                  Common Product Master across Retail, Day to Day, and Color Lab. Stock allocations are assigned during stock registration.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form Content */}
          <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
            {errorMessage && (
              <div className="mx-6 mt-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                {errorMessage}
              </div>
            )}

            <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Form Fields (7 cols) */}
              <div className="lg:col-span-7 space-y-4">
                {/* Row 1: SKU & Auto Product Code */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      SKU (Stock Keeping Unit) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. SHAM-001"
                      {...register('sku')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono font-semibold text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    />
                    {errors.sku && (
                      <p className="text-[11px] text-red-600 mt-1">{String(errors.sku.message)}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Auto Barcode Pattern Preview
                    </label>
                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700">
                      <span className="truncate">{autoBarcodeUnit1}</span>
                      <span className="ml-1.5 text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-1.5 py-0.5 rounded">
                        Auto
                      </span>
                    </div>
                  </div>
                </div>

                {/* Row 2: Product Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Product Display Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Addidas Green Shampoo"
                    {...register('name')}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                  />
                  {errors.name && (
                    <p className="text-[11px] text-red-600 mt-1">{String(errors.name.message)}</p>
                  )}
                </div>

                {/* Row 3: Category & Brand */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Category */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Category <span className="text-red-500">*</span>
                    </label>
                    <select
                      {...register('categoryId')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({padBarcodeSegment((c as any).categoryCode ?? 1, 4)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Brand */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700">
                        Brand <span className="text-red-500">*</span>
                      </label>
                      {onAddNewBrand && (
                        <button
                          type="button"
                          onClick={onAddNewBrand}
                          className="text-[10px] text-[#70204F] font-bold hover:underline"
                        >
                          + Add Brand
                        </button>
                      )}
                    </div>
                    <select
                      {...register('brandId')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    >
                      {selectableBrands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({padBarcodeSegment(b.brandCode, 4)})
                          {b.isActive === false ? ' — Inactive' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Row 4: Variant / Shade & Unit of Measure */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Variant / Shade / Volume (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 500ml or Shade 6.1"
                      {...register('variantName')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Unit of Measure <span className="text-red-500">*</span>
                    </label>
                    <select
                      {...register('unitOfMeasure')}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    >
                      <option value="BOTTLE">Bottle (BOTTLE)</option>
                      <option value="TUBE">Tube (TUBE)</option>
                      <option value="JAR">Jar (JAR)</option>
                      <option value="PACK">Pack (PACK)</option>
                      <option value="PIECE">Piece (PIECE)</option>
                      <option value="ML">Millilitre (ML)</option>
                    </select>
                  </div>
                </div>

                {/* Row 5: Selling Price & Cost Price & Reorder */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Selling Price (LKR) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="2500.00"
                      {...register('sellingPrice')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    />
                    {errors.sellingPrice && (
                      <p className="text-[11px] text-red-600 mt-1">{String(errors.sellingPrice.message)}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Default Cost (LKR)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="1800.00"
                      {...register('costPrice')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reorder Threshold (Min)
                    </label>
                    <input
                      type="number"
                      placeholder="5"
                      {...register('minStockLevel')}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                    />
                  </div>
                </div>

                {/* Row 6: Description */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Description / Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Optional product description, application instructions..."
                    {...register('description')}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                  />
                </div>
              </div>

              {/* Right Column: Live Barcode & Allocation Card (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                <div className="bg-[#FAF7F9] p-4 rounded-2xl border border-slate-200/80 space-y-3">
                  <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Tag className="h-4 w-4 text-[#70204F]" />
                    <span>Barcode Label Preview</span>
                  </div>

                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-sm flex flex-col items-center">
                    <Code128Label
                      barcode={autoBarcodeUnit1}
                      title="HAIR AVENUE"
                      subtitle={`${selectedBr?.name || ''} ${watchedName || 'Product Name'}`.trim()}
                      price={Number(watchedPrice) || 0}
                    />
                  </div>

                  {/* Multi-Allocation Info Banner */}
                  <div className="p-3 bg-purple-50/70 border border-purple-100 rounded-xl space-y-1.5 text-xs">
                    <div className="font-bold text-purple-900 flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-purple-700" />
                      <span>One Common Product Master</span>
                    </div>
                    <p className="text-purple-800/80 text-[11px] leading-relaxed">
                      This product can be allocated across <strong>Retail</strong>, <strong>Day to Day</strong>, and <strong>Color Lab</strong> inventory. Initial stock and unit barcodes are minted in the <em>Add Opening Stock</em> dialog.
                    </p>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1 text-[#70204F] font-bold">
                      <Info className="h-3.5 w-3.5" />
                      <span>Barcode Generation Rule:</span>
                    </div>
                    <p className="font-mono text-[10px] text-slate-700">
                      CATEGORY ({padBarcodeSegment(catCode, 4)}) - BRAND ({padBarcodeSegment(brandCode, 4)}) - PRODUCT ({padBarcodeSegment(productCode, 4)}) - UNIT (000001)
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4 bg-[#FAF7F9]">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="rounded-xl px-5 text-xs font-semibold h-10 border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#70204F] hover:bg-[#5a1a3f] text-white rounded-xl px-6 text-xs font-bold h-10 shadow-sm transition-all"
              >
                {isSubmitting ? 'Saving...' : isEditMode ? 'Update Product Master' : 'Save Product Master'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </AppModalPortal>
  );
};
