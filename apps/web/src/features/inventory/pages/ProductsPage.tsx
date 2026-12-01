import * as React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Upload,
  Layers,
  FolderTree,
  Award,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { ExcelImportDialog } from '@/components/ExcelImportDialog';
import { ProductsCatalogTable } from '../components/ProductsCatalogTable';
import { ProductFormDialog } from '../components/ProductFormDialog';
import { ProductPriceDialog } from '../components/ProductPriceDialog';
import { AddStockDialog } from '../components/AddStockDialog';
import { BarcodePrintModal, PrintableBarcodeItem } from '../components/BarcodePrintModal';
import { ProductUnitsDrawer } from '../components/ProductUnitsDrawer';
import { padBarcodeSegment } from '../utils/barcode-display.util';
import { customAxiosInstance } from '@/lib/axios';

import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import { useProductCategoriesControllerFindAll } from '@/generated/api/retail-product-categories/retail-product-categories';
import type {
  ProductResponseDto,
  ProductCategoryResponseDto,
} from '@/generated/api/model';

export const ProductsPage: React.FC = () => {
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedInventoryType, setSelectedInventoryType] = React.useState<
    'ALL' | 'RETAIL' | 'COLOR_LAB' | 'DAY_TO_DAY'
  >('ALL');
  const [selectedCategory, setSelectedCategory] = React.useState('');
  const [selectedBrand, setSelectedBrand] = React.useState('');
  const [selectedStatus] = React.useState<'all' | 'true' | 'false'>('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 15;

  const [brands, setBrands] = React.useState<Array<{ id: string; name: string; brandCode: number }>>([]);

  // Dialog & Drawer states
  const [isImportModalOpen, setIsImportModalOpen] = React.useState(false);
  const [isProductFormOpen, setIsProductFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductResponseDto | null>(null);

  const [isAddStockOpen, setIsAddStockOpen] = React.useState(false);
  const [addStockProduct, setAddStockProduct] = React.useState<ProductResponseDto | null>(null);

  const [isPriceDialogOpen, setIsPriceDialogOpen] = React.useState(false);
  const [pricingProduct, setPricingProduct] = React.useState<ProductResponseDto | null>(null);

  const [viewingUnitsProduct, setViewingUnitsProduct] = React.useState<ProductResponseDto | null>(null);

  // Barcode Printing modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  // Post-product created prompt banner
  const [recentlyCreatedProduct, setRecentlyCreatedProduct] = React.useState<ProductResponseDto | null>(null);

  const handlePrintProduct = async (product: ProductResponseDto) => {
    try {
      const ext = product as any;
      const catCode = padBarcodeSegment(ext.category?.categoryCode ?? 1, 4);
      const brCode = padBarcodeSegment(ext.retailBrand?.brandCode ?? 1, 4);
      const prodCode = padBarcodeSegment(ext.retailProductCode ?? 1, 4);
      const defaultUnitBarcode = `${catCode}-${brCode}-${prodCode}-000001`;

      const brandName = ext.retailBrand?.name || ext.brand || 'Hair Avenue';
      const categoryName = ext.category?.name || 'Retail';
      const subtitle = `${categoryName} / ${brandName} / ${product.name}`;

      const unitsRes = await customAxiosInstance<{ items: Array<{ unitBarcode: string; unitCode: string }> }>({
        url: `/api/v1/retail-units?productId=${product.id}&limit=100`,
        method: 'GET',
      }).catch(() => null);

      if (unitsRes?.items && unitsRes.items.length > 0) {
        setPrintItems(
          unitsRes.items.map((u) => ({
            barcode: u.unitBarcode,
            title: 'HAIR AVENUE',
            subtitle,
            price: product.sellingPrice,
            unitCode: u.unitCode,
            sku: product.sku,
            productName: product.name,
          })),
        );
      } else {
        setPrintItems([
          {
            barcode: defaultUnitBarcode,
            title: 'HAIR AVENUE',
            subtitle,
            price: product.sellingPrice,
            sku: product.sku,
            productName: product.name,
            unitCode: 'UNIT-000001',
          },
        ]);
      }

      setIsPrintModalOpen(true);
    } catch (err) {
      console.error('Error preparing print labels:', err);
    }
  };

  React.useEffect(() => {
    customAxiosInstance<Array<{ id: string; name: string; brandCode: number }>>({
      url: '/api/v1/retail-brands',
      method: 'GET',
    })
      .then(setBrands)
      .catch(() => setBrands([]));
  }, []);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Products Query
  const {
    data: productsData,
    isLoading: isProductsLoading,
    refetch: refetchProducts,
  } = useProductsControllerFindAll({
    search: debouncedSearch || undefined,
    categoryId: selectedCategory || undefined,
    isActive:
      selectedStatus === 'true'
        ? true
        : selectedStatus === 'false'
          ? false
          : undefined,
    page: currentPage,
    limit: pageSize,
  });

  const products: ProductResponseDto[] =
    (productsData as any)?.items || (productsData as any)?.data?.items || [];
  const totalPages: number =
    (productsData as any)?.totalPages || (productsData as any)?.data?.totalPages || 1;
  const totalCount: number =
    (productsData as any)?.total || (productsData as any)?.data?.total || 0;

  // Categories Query
  const { data: categoriesData } = useProductCategoriesControllerFindAll({});
  const categories: ProductCategoryResponseDto[] = Array.isArray(categoriesData)
    ? (categoriesData as any)
    : (categoriesData as any)?.data || [];

  // Filter products by selected Inventory Type & Brand
  const filteredProducts = React.useMemo(() => {
    return products.filter((p) => {
      if (selectedInventoryType === 'RETAIL' && (p as any).productType !== 'RETAIL') return false;
      if (
        selectedInventoryType === 'COLOR_LAB' &&
        !(p as any).isColorShade &&
        (p as any).productType !== 'SALON_USE'
      )
        return false;
      if (selectedInventoryType === 'DAY_TO_DAY' && (p as any).productType !== 'SALON_USE')
        return false;
      if (selectedBrand && (p as any).brandId !== selectedBrand && p.brand !== selectedBrand)
        return false;
      return true;
    });
  }, [products, selectedInventoryType, selectedBrand]);

  const handleProductCreated = (created?: ProductResponseDto) => {
    refetchProducts();
    if (created && (!created.currentStock || created.currentStock === 0)) {
      setRecentlyCreatedProduct(created);
    }
  };

  return (
    <div className="flex-1 space-y-5 p-4 md:p-6 bg-[#FAF7F9]/40 min-h-screen">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#70204F]/10 rounded-xl text-[#70204F]">
              <Package className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                Products Master
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                Step 1: Register products and define category/brand codes. Step 2: Add physical stock to mint unit barcodes.
              </p>
            </div>
          </div>
        </div>

        {/* Top Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/inventory/categories">
            <Button variant="outline" className="text-xs h-9 gap-1.5 border-slate-200">
              <FolderTree className="h-3.5 w-3.5" />
              Categories
            </Button>
          </Link>
          <Link to="/inventory/brands">
            <Button variant="outline" className="text-xs h-9 gap-1.5 border-slate-200">
              <Award className="h-3.5 w-3.5" />
              Brands
            </Button>
          </Link>
          <Button
            variant="outline"
            onClick={() => setIsImportModalOpen(true)}
            className="text-xs h-9 gap-1.5 border-slate-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Import Excel
          </Button>
          <PermissionGate permission="products.create">
            <Button
              onClick={() => {
                setEditingProduct(null);
                setIsProductFormOpen(true);
              }}
              className="bg-[#70204F] hover:bg-[#5C1A41] text-white text-xs h-9 gap-1.5 shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Sub-Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EBDDE8] pb-1 overflow-x-auto text-xs">
        <span className="px-3 py-1.5 rounded-lg bg-[#70204F] text-white font-semibold flex items-center gap-1.5 shadow-2xs">
          <Package className="h-3.5 w-3.5" />
          All Products ({totalCount})
        </span>
        <Link
          to="/inventory/categories"
          className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-[#70204F] hover:bg-[#F6EAF2] font-medium flex items-center gap-1.5 transition-colors"
        >
          <FolderTree className="h-3.5 w-3.5" />
          Categories
        </Link>
        <Link
          to="/inventory/brands"
          className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-[#70204F] hover:bg-[#F6EAF2] font-medium flex items-center gap-1.5 transition-colors"
        >
          <Award className="h-3.5 w-3.5" />
          Brands
        </Link>
        <Link
          to="/inventory"
          className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-[#70204F] hover:bg-[#F6EAF2] font-medium flex items-center gap-1.5 transition-colors ml-auto"
        >
          <Layers className="h-3.5 w-3.5" />
          Switch to Inventory & Stock →
        </Link>
      </div>

      {/* Post-Creation Helper Prompt */}
      {recentlyCreatedProduct && (
        <Card className="p-4 bg-gradient-to-r from-[#FAF0F6] to-purple-50 border border-purple-200 rounded-2xl flex flex-wrap items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#70204F] text-white rounded-xl">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-slate-900">
                Product "{recentlyCreatedProduct.name}" registered successfully!
              </div>
              <div className="text-xs text-slate-600 mt-0.5">
                Structured prefix assigned: <strong className="font-mono text-[#70204F]">{(recentlyCreatedProduct as any).structuredBarcode || '0001-0001-0001'}</strong>.
                Add physical stock now to generate unit barcodes (e.g. 0001-0001-0001-000001).
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                setAddStockProduct(recentlyCreatedProduct);
                setIsAddStockOpen(true);
                setRecentlyCreatedProduct(null);
              }}
              className="bg-[#70204F] hover:bg-[#5C1A41] text-white text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Stock & Generate Barcodes Now
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setRecentlyCreatedProduct(null)}
              className="text-xs"
            >
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      {/* Filter and Search Bar */}
      <Card className="p-3 rounded-2xl border-slate-200 shadow-2xs">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by SKU, Product Name, Brand, or Barcode..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
            />
          </div>

          {/* 4 Filter Dropdowns */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Inventory Type */}
            <select
              value={selectedInventoryType}
              onChange={(e) => setSelectedInventoryType(e.target.value as any)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
            >
              <option value="ALL">All Inventory Types</option>
              <option value="RETAIL">Retail (For Sale)</option>
              <option value="COLOR_LAB">Color Lab (In-Salon)</option>
              <option value="DAY_TO_DAY">Day to Day (Salon Use)</option>
            </select>

            {/* Category */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({padBarcodeSegment((c as any).categoryCode ?? 1, 4)})
                </option>
              ))}
            </select>

            {/* Brand */}
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
            >
              <option value="">All Brands</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({padBarcodeSegment(b.brandCode, 4)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* Catalog Table */}
      <Card className="rounded-2xl border-slate-200 shadow-2xs overflow-hidden bg-white">
        <ProductsCatalogTable
          products={filteredProducts}
          isLoading={isProductsLoading}
          onEditProduct={(p) => {
            setEditingProduct(p);
            setIsProductFormOpen(true);
          }}
          onChangePrice={(p) => {
            setPricingProduct(p);
            setIsPriceDialogOpen(true);
          }}
          onPrintBarcode={handlePrintProduct}
          onViewUnits={(p) => setViewingUnitsProduct(p)}
          onAddStock={(p) => {
            setAddStockProduct(p);
            setIsAddStockOpen(true);
          }}
          onConvertLegacy={() => navigate('/inventory/legacy-conversion')}
        />

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500">
            <span>
              Showing {filteredProducts.length} of {totalCount} products
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-3 font-semibold text-slate-800">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Modals & Drawers */}
      <ProductFormDialog
        isOpen={isProductFormOpen}
        onClose={() => setIsProductFormOpen(false)}
        product={editingProduct}
        onSuccess={handleProductCreated}
        onAddNewBrand={() => navigate('/inventory/brands')}
      />

      <AddStockDialog
        isOpen={isAddStockOpen}
        onClose={() => {
          setIsAddStockOpen(false);
          setAddStockProduct(null);
        }}
        product={addStockProduct}
        onSuccess={() => {
          refetchProducts();
        }}
      />

      <ProductPriceDialog
        isOpen={isPriceDialogOpen}
        onClose={() => setIsPriceDialogOpen(false)}
        product={pricingProduct}
        onSuccess={() => refetchProducts()}
      />

      {viewingUnitsProduct && (
        <ProductUnitsDrawer
          isOpen={!!viewingUnitsProduct}
          onClose={() => setViewingUnitsProduct(null)}
          product={viewingUnitsProduct}
        />
      )}

      <ExcelImportDialog
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        defaultType="retail"
        allowedTypes={['retail', 'salon-stock']}
        onSuccess={() => refetchProducts()}
      />

      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
      />
    </div>
  );
};
