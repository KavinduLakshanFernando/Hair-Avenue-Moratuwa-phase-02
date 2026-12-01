import * as React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Package,
  PackagePlus,
  FolderTree,
  History,
  AlertTriangle,
  Plus,
  Search,
  ChevronLeft,
  ChevronRight,
  Info,
  Upload,
  ChevronDown,
  Barcode,
  RotateCcw,
  Layers,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { ExcelImportDialog } from '@/components/ExcelImportDialog';
import { BarcodeScannerBar } from '../components/BarcodeScannerBar';
import { ProductsCatalogTable } from '../components/ProductsCatalogTable';
import { ProductCategoriesTable } from '../components/ProductCategoriesTable';
import { MovementsLedgerTable } from '../components/MovementsLedgerTable';
import { ProductFormDialog } from '../components/ProductFormDialog';
import { ProductPriceDialog } from '../components/ProductPriceDialog';
import { ProductCategoryFormDialog } from '../components/ProductCategoryFormDialog';
import { OpeningStockDialog } from '../components/OpeningStockDialog';
import { StockAdjustmentDialog } from '../components/StockAdjustmentDialog';
import { StockCountDialog } from '../components/StockCountDialog';
import { ProductMovementsDialog } from '../components/ProductMovementsDialog';
import { ProductBarcodeSheetDialog } from '../components/ProductBarcodeSheetDialog';
import { BarcodePrintModal, PrintableBarcodeItem } from '../components/BarcodePrintModal';
import { ProductUnitsDrawer } from '../components/ProductUnitsDrawer';
import { AddStockDialog } from '../components/AddStockDialog';
import { padBarcodeSegment } from '../utils/barcode-display.util';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';

import {
  useProductsControllerFindAll,
} from '@/generated/api/retail-products/retail-products';
import {
  useProductCategoriesControllerFindAll,
} from '@/generated/api/retail-product-categories/retail-product-categories';
import {
  useInventoryControllerGetDashboardSummary,
  useInventoryControllerGetMovements,
} from '@/generated/api/retail-inventory/retail-inventory';
import { customAxiosInstance } from '@/lib/axios';

import type {
  ProductResponseDto,
  ProductCategoryResponseDto,
  InventoryMovementResponseDto,
  StockDashboardSummaryDto,
  ProductsControllerFindAllStockStatus,
} from '@/generated/api/model';

export const InventoryPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = React.useState<
    'products' | 'categories' | 'movements' | 'alerts'
  >('products');

  // Search & Filters for Products
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedInventoryType, setSelectedInventoryType] = React.useState<'ALL' | 'RETAIL' | 'COLOR_LAB' | 'DAY_TO_DAY'>('ALL');
  const [selectedCategory, setSelectedCategory] = React.useState('');
  const [selectedBrand, setSelectedBrand] = React.useState('');
  const [selectedStockStatus, setSelectedStockStatus] = React.useState<
    ProductsControllerFindAllStockStatus | 'ALL'
  >('ALL');
  const [selectedStatus] = React.useState<
    'all' | 'true' | 'false'
  >('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 15;

  const [brands, setBrands] = React.useState<Array<{ id: string; name: string; brandCode: number }>>([]);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);

  // Dialog & Drawer states
  const [viewingUnitsProduct, setViewingUnitsProduct] = React.useState<ProductResponseDto | null>(null);
  const [isProductFormOpen, setIsProductFormOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductResponseDto | null>(null);

  const [isPriceDialogOpen, setIsPriceDialogOpen] = React.useState(false);
  const [pricingProduct, setPricingProduct] = React.useState<ProductResponseDto | null>(null);

  const [isCategoryFormOpen, setIsCategoryFormOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<ProductCategoryResponseDto | null>(null);

  const [isOpeningStockOpen, setIsOpeningStockOpen] = React.useState(false);
  const [openingStockProduct, setOpeningStockProduct] = React.useState<ProductResponseDto | null>(null);

  const [isAddStockOpen, setIsAddStockOpen] = React.useState(false);
  const [addStockProduct, setAddStockProduct] = React.useState<ProductResponseDto | null>(null);

  const [isAdjustmentOpen, setIsAdjustmentOpen] = React.useState(false);
  const [adjustingProduct, setAdjustingProduct] = React.useState<ProductResponseDto | null>(null);

  const [isStockCountOpen, setIsStockCountOpen] = React.useState(false);
  const [countingProduct, setCountingProduct] = React.useState<ProductResponseDto | null>(null);

  const [isMovementsModalOpen, setIsMovementsModalOpen] = React.useState(false);
  const [movementsProduct, setMovementsProduct] = React.useState<ProductResponseDto | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = React.useState(false);
  const [barcodeProduct, setBarcodeProduct] = React.useState<ProductResponseDto | null>(null);
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  const handlePrintBarcode = async (product: ProductResponseDto) => {
    try {
      const ext = product as ProductResponseDto & {
        retailBrand?: { brandCode?: number | null; name?: string } | null;
        category?: { categoryCode?: number | null; name?: string } | null;
        retailProductCode?: number | null;
        structuredBarcode?: string | null;
      };

      const catCode = padBarcodeSegment(ext.category?.categoryCode ?? 1, 4);
      const brCode = padBarcodeSegment(ext.retailBrand?.brandCode ?? 1, 4);
      const prodCode = padBarcodeSegment(ext.retailProductCode ?? 1, 4);
      const defaultUnitBarcode = `${catCode}-${brCode}-${prodCode}-000001`;

      const brandName = ext.retailBrand?.name || ext.brand;
      const subtitle =
        brandName && brandName !== product.name
          ? `${brandName} · ${product.name}`
          : product.name;

      // Fetch minted serialized units if available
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
          }))
        );
      } else {
        // Default structured barcode adhering to rule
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

  React.useEffect(() => {
    const st = location.state as { tab?: string; openProductForm?: boolean } | null;
    if (st?.tab === 'categories') setActiveTab('categories');
    if (st?.openProductForm) {
      setEditingProduct(null);
      setIsProductFormOpen(true);
    }
  }, [location.state]);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Dashboard summary query
  const {
    data: dashboardData,
    refetch: refetchDashboard,
  } = useInventoryControllerGetDashboardSummary();

  const summary: StockDashboardSummaryDto | undefined =
    (dashboardData as any)?.data || (dashboardData as any);

  // Products Query
  const effectiveStockStatus: ProductsControllerFindAllStockStatus | undefined =
    activeTab === 'alerts'
      ? 'LOW_STOCK'
      : selectedStockStatus !== 'ALL'
        ? selectedStockStatus
        : undefined;

  const {
    data: productsData,
    isLoading: isProductsLoading,
    refetch: refetchProducts,
  } = useProductsControllerFindAll({
    search: debouncedSearch || undefined,
    categoryId: selectedCategory || undefined,
    stockStatus: effectiveStockStatus,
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

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    const drawerId = params.get('drawer');
    if (drawerId && products.length > 0) {
      const match = products.find((p) => p.id === drawerId);
      if (match) {
        setViewingUnitsProduct(match);
      }
    }
  }, [location.search, products]);
  const totalPages: number =
    (productsData as any)?.totalPages || (productsData as any)?.data?.totalPages || 1;
  const totalCount: number =
    (productsData as any)?.total || (productsData as any)?.data?.total || 0;

  // Categories Query
  const {
    data: categoriesData,
    isLoading: isCategoriesLoading,
    refetch: refetchCategories,
  } = useProductCategoriesControllerFindAll({});

  const categories: ProductCategoryResponseDto[] = Array.isArray(categoriesData)
    ? (categoriesData as any)
    : (categoriesData as any)?.data || [];

  // Movements Query
  const {
    data: movementsData,
    isLoading: isMovementsLoading,
    refetch: refetchMovements,
  } = useInventoryControllerGetMovements({
    limit: 50,
  });

  const movements: InventoryMovementResponseDto[] =
    (movementsData as any)?.items || (movementsData as any)?.data?.items || [];

  const handleRefreshAll = () => {
    refetchDashboard();
    refetchProducts();
    refetchCategories();
    refetchMovements();
  };

  const handleToggleProductStatus = async (product: ProductResponseDto) => {
    try {
      await customAxiosInstance({
        url: `/api/v1/products/${product.id}/status`,
        method: 'PATCH',
        data: { isActive: !product.isActive },
      });
      refetchProducts();
      refetchDashboard();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle product status');
    }
  };

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      <RetailInventorySubNav />

      {/* Page Header matching Image 2 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-1">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-[#F6EAF2] rounded-2xl text-[#70204F] shadow-xs">
            <Package className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Inventory Management
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage products, stock and barcodes for Day to Day, Color Lab and Retail.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={() => {
              setAddStockProduct(null);
              setIsAddStockOpen(true);
            }}
            className="bg-[#70204F] hover:bg-[#5C1A41] text-white font-semibold rounded-xl gap-1.5 shadow-xs h-9 px-3.5 text-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Add Opening Stock</span>
          </Button>


          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/units')}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-xl gap-1.5 shadow-2xs h-9 px-3 text-xs"
          >
            <Barcode className="h-4 w-4 text-slate-500" />
            <span>Print Barcodes</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsImportModalOpen(true)}
            className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-xl gap-1.5 shadow-2xs h-9 px-3 text-xs"
          >
            <Upload className="h-4 w-4 text-slate-500" />
            <span>Import Excel</span>
          </Button>

          {/* ... More dropdown */}
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsMoreMenuOpen((v) => !v)}
              className="border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold rounded-xl gap-1 shadow-2xs h-9 px-3 text-xs"
            >
              <span>... More</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </Button>
            {isMoreMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-11 z-30 w-52 rounded-2xl bg-white p-1.5 shadow-xl border border-slate-200 text-left text-xs animate-in fade-in zoom-in-95 duration-100"
              >
                <Link
                  to="/inventory/grn"
                  onClick={() => setIsMoreMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors font-medium"
                >
                  <PackagePlus className="h-4 w-4 text-[#70204F]" />
                  <span>Goods Received (GRN)</span>
                </Link>
                <Link
                  to="/inventory/legacy-conversion"
                  onClick={() => setIsMoreMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors font-medium"
                >
                  <RotateCcw className="h-4 w-4 text-amber-600" />
                  <span>Legacy Conversion</span>
                </Link>
                <Link
                  to="/inventory/opening-stock"
                  onClick={() => setIsMoreMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-slate-700 hover:bg-slate-100 transition-colors font-medium"
                >
                  <Layers className="h-4 w-4 text-indigo-600" />
                  <span>Serialized Opening Stock</span>
                </Link>
              </div>
            )}
          </div>

          <PermissionGate permission="products.create">
            <Button
              size="sm"
              onClick={() => {
                setEditingProduct(null);
                setIsProductFormOpen(true);
              }}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold rounded-xl shadow-xs h-9 px-4 text-xs gap-1.5"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Summary KPI Cards matching Image 2 (5 Cards) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        {/* Card 1: Registered SKUs */}
        <Card className="p-4 border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Registered SKUs
            </span>
            <div className="p-1.5 bg-purple-50 text-purple-600 rounded-lg">
              <Layers className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {summary?.totalSkus ?? 0}
          </p>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Active product variants
          </span>
        </Card>

        {/* Card 2: Physical Units in Stock */}
        <Card className="p-4 border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Physical Units In Stock
            </span>
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {(summary?.totalUnitsInStock ?? 0).toLocaleString()}
          </p>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Total units (all inventory types)
          </span>
        </Card>

        {/* Card 3: Serialized Units */}
        <Card className="p-4 border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Serialized Units
            </span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <Barcode className="h-4 w-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold text-slate-900 font-mono">
              {((summary as any)?.totalSerializedUnits ?? 0).toLocaleString()}
            </span>
            <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] px-1.5 py-0 font-bold">
              {summary?.totalUnitsInStock && summary?.totalUnitsInStock > 0
                ? `${Math.round((((summary as any)?.totalSerializedUnits ?? 0) / summary.totalUnitsInStock) * 100)}%`
                : '100%'}
            </Badge>
          </div>
          <span className="text-[11px] text-slate-400 mt-0.5 block">
            Units with unique barcodes
          </span>
        </Card>

        {/* Card 4: Low Stock Alerts */}
        <Card
          className={`p-4 rounded-2xl shadow-2xs cursor-pointer transition-colors ${
            (summary?.lowStockSkus ?? 0) > 0
              ? 'border-amber-200 bg-amber-50/30 hover:bg-amber-50/60'
              : 'border-slate-200'
          }`}
          onClick={() => {
            setActiveTab('alerts');
            setSelectedStockStatus('LOW_STOCK');
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800">
              Low Stock Alerts
            </span>
            <div className="p-1.5 bg-amber-100/70 text-amber-700 rounded-lg">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-900 mt-2 font-mono">
            {summary?.lowStockSkus ?? 0}
          </p>
          <span className="text-[11px] text-amber-700/80 mt-0.5 block">
            At or below reorder threshold
          </span>
        </Card>

        {/* Card 5: Out of Stock SKUs */}
        <Card
          className={`p-4 rounded-2xl shadow-2xs cursor-pointer transition-colors ${
            (summary?.outOfStockSkus ?? 0) > 0
              ? 'border-red-200 bg-red-50/30 hover:bg-red-50/60'
              : 'border-slate-200'
          }`}
          onClick={() => {
            setActiveTab('alerts');
            setSelectedStockStatus('OUT_OF_STOCK');
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-800">
              Out of Stock SKUs
            </span>
            <div className="p-1.5 bg-red-100/70 text-red-700 rounded-lg">
              <XCircle className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-red-900 mt-2 font-mono">
            {summary?.outOfStockSkus ?? 0}
          </p>
          <span className="text-[11px] text-red-700/80 mt-0.5 block">
            Zero shelf inventory
          </span>
        </Card>
      </div>

      {/* Barcode Scanner Quick Lookup */}
      <BarcodeScannerBar
        onSelectProduct={(p) => {
          setAdjustingProduct(p);
          setIsAdjustmentOpen(true);
        }}
      />

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#EFE8DD] gap-6 text-sm font-medium">
        <button
          onClick={() => {
            setActiveTab('products');
            setSelectedStockStatus('ALL');
          }}
          className={`pb-3 flex items-center gap-2 transition-colors relative ${
            activeTab === 'products'
              ? 'text-stone-900 font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#70204F]'
              : 'text-stone-500 hover:text-stone-700'
          }`}
        >
          <Package className="h-4 w-4" />
          <span>Products Catalog</span>
          <span className="text-xs text-stone-400 font-mono">({summary?.totalSkus ?? 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`pb-3 flex items-center gap-2 transition-colors relative ${
            activeTab === 'categories'
              ? 'text-stone-900 font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#70204F]'
              : 'text-stone-500 hover:text-stone-700'
          }`}
        >
          <FolderTree className="h-4 w-4" />
          <span>Product Categories</span>
          <span className="text-xs text-stone-400 font-mono">({categories.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('movements')}
          className={`pb-3 flex items-center gap-2 transition-colors relative ${
            activeTab === 'movements'
              ? 'text-stone-900 font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#70204F]'
              : 'text-stone-500 hover:text-stone-700'
          }`}
        >
          <History className="h-4 w-4" />
          <span>Movement Ledger</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('alerts');
            setSelectedStockStatus('LOW_STOCK');
          }}
          className={`pb-3 flex items-center gap-2 transition-colors relative ${
            activeTab === 'alerts'
              ? 'text-[#70204F] font-bold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-[#70204F]'
              : 'text-stone-500 hover:text-stone-700'
          }`}
        >
          <AlertTriangle className="h-4 w-4 text-[#70204F]" />
          <span>Stock Alerts</span>
          {((summary?.lowStockSkus ?? 0) + (summary?.outOfStockSkus ?? 0)) > 0 && (
            <Badge variant="outline" className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0 border-amber-300">
              {(summary?.lowStockSkus ?? 0) + (summary?.outOfStockSkus ?? 0)}
            </Badge>
          )}
        </button>
      </div>

      {/* Tab 1: Products Catalog & Tab 4: Stock Alerts */}
      {(activeTab === 'products' || activeTab === 'alerts') && (
        <div className="space-y-4">
          {/* Filters Bar matching Image 2 */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by SKU, Barcode, Product Name, or Brand..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 shadow-2xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 1. All Inventory Types */}
              <select
                value={selectedInventoryType}
                onChange={(e) => {
                  setSelectedInventoryType(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 shadow-2xs"
              >
                <option value="ALL">All Inventory Types</option>
                <option value="RETAIL">Retail</option>
                <option value="COLOR_LAB">Color Lab</option>
                <option value="DAY_TO_DAY">Day to Day</option>
              </select>

              {/* 2. All Categories */}
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 shadow-2xs"
              >
                <option value="">All Categories</option>
                {categories.map((c: ProductCategoryResponseDto) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* 3. All Brands */}
              <select
                value={selectedBrand}
                onChange={(e) => {
                  setSelectedBrand(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 shadow-2xs"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>

              {/* 4. All Stock Status */}
              <select
                value={selectedStockStatus}
                onChange={(e) => {
                  setSelectedStockStatus(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 shadow-2xs"
              >
                <option value="ALL">All Stock Status</option>
                <option value="IN_STOCK">In Stock (&gt; 0)</option>
                <option value="LOW_STOCK">Low Stock (&le; Min)</option>
                <option value="OUT_OF_STOCK">Out of Stock (= 0)</option>
              </select>
            </div>
          </div>

          {/* Catalog Table */}
          <ProductsCatalogTable
            products={
              products.filter((p) => {
                if (selectedInventoryType === 'RETAIL' && p.productType !== 'RETAIL') return false;
                if (selectedInventoryType === 'COLOR_LAB' && (p.productType !== 'SALON_USE' || !p.isColorShade)) return false;
                if (selectedInventoryType === 'DAY_TO_DAY' && (p.productType !== 'SALON_USE' || p.isColorShade)) return false;
                if (selectedBrand && (p as any).brandId !== selectedBrand && p.brand !== selectedBrand) return false;
                return true;
              })
            }
            isLoading={isProductsLoading}
            onEditProduct={(p) => {
              setEditingProduct(p);
              setIsProductFormOpen(true);
            }}
            onUpdatePrice={(p) => {
              setPricingProduct(p);
              setIsPriceDialogOpen(true);
            }}
            onOpeningStock={(p) => {
              navigate(`/inventory/opening-stock?productId=${p.id}`);
            }}
            onAdjustStock={(p) => {
              setAdjustingProduct(p);
              setIsAdjustmentOpen(true);
            }}
            onStockCount={(p) => {
              setCountingProduct(p);
              setIsStockCountOpen(true);
            }}
            onViewMovements={(p) => {
              setMovementsProduct(p);
              setIsMovementsModalOpen(true);
            }}
            onToggleStatus={handleToggleProductStatus}
            onShowBarcode={(p) => setBarcodeProduct(p)}
            onPrintBarcode={handlePrintBarcode}
            onViewUnits={(p) => setViewingUnitsProduct(p)}
            onAddStock={(p) => {
              setAddStockProduct(p);
              setIsAddStockOpen(true);
            }}
            onReceiveStock={(p) => {
              setAddStockProduct(p);
              setIsAddStockOpen(true);
            }}
            onConvertLegacy={(p) => navigate(`/inventory/legacy-conversion?productId=${p.id}`)}
          />

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
              <span>
                Showing {products.length} of {totalCount} items
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage <= 1}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="px-2 font-mono">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Categories */}
      {activeTab === 'categories' && (
        <ProductCategoriesTable
          categories={categories}
          isLoading={isCategoriesLoading}
          onEditCategory={(c) => {
            setEditingCategory(c);
            setIsCategoryFormOpen(true);
          }}
          onRefresh={refetchCategories}
        />
      )}

      {/* Tab 3: Movement Ledger */}
      {activeTab === 'movements' && (
        <div className="space-y-4">
          <div className="rounded-lg bg-slate-50 p-3 border border-slate-200 flex items-start gap-2">
            <Info className="h-4 w-4 text-slate-500 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-600 leading-relaxed">
              <strong>Append-only audit trail:</strong> Every inventory change (Opening Stock, Adjustments, Count Reconciliations, GRN receipts, and POS Sales) creates an indelible ledger entry with signed delta, balance before/after, operator ID, and timestamp.
            </p>
          </div>
          <MovementsLedgerTable movements={movements} isLoading={isMovementsLoading} />
        </div>
      )}

      {/* Dialog Modals */}
      <ProductFormDialog
        isOpen={isProductFormOpen}
        onClose={() => {
          setIsProductFormOpen(false);
          setEditingProduct(null);
        }}
        onAddNewBrand={() => navigate('/inventory/brands')}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
        }}
        product={editingProduct}
      />

      <ProductUnitsDrawer
        isOpen={!!viewingUnitsProduct}
        onClose={() => setViewingUnitsProduct(null)}
        product={viewingUnitsProduct}
        onReceiveStock={(p) => {
          setViewingUnitsProduct(null);
          setAddStockProduct(p);
          setIsAddStockOpen(true);
        }}
      />

      <ProductBarcodeSheetDialog
        isOpen={!!barcodeProduct}
        product={barcodeProduct}
        onClose={() => setBarcodeProduct(null)}
      />

      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
        defaultSize="50x30"
      />

      <ProductPriceDialog
        isOpen={isPriceDialogOpen}
        onClose={() => {
          setIsPriceDialogOpen(false);
          setPricingProduct(null);
        }}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
        }}
        product={pricingProduct}
      />

      <ProductCategoryFormDialog
        isOpen={isCategoryFormOpen}
        onClose={() => {
          setIsCategoryFormOpen(false);
          setEditingCategory(null);
        }}
        onSuccess={() => {
          refetchCategories();
          refetchProducts();
        }}
        category={editingCategory}
      />

      <OpeningStockDialog
        isOpen={isOpeningStockOpen}
        onClose={() => {
          setIsOpeningStockOpen(false);
          setOpeningStockProduct(null);
        }}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
          refetchMovements();
        }}
        product={openingStockProduct}
      />

      <StockAdjustmentDialog
        isOpen={isAdjustmentOpen}
        onClose={() => {
          setIsAdjustmentOpen(false);
          setAdjustingProduct(null);
        }}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
          refetchMovements();
        }}
        product={adjustingProduct}
      />

      <StockCountDialog
        isOpen={isStockCountOpen}
        onClose={() => {
          setIsStockCountOpen(false);
          setCountingProduct(null);
        }}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
          refetchMovements();
        }}
        product={countingProduct}
      />

      <ProductMovementsDialog
        isOpen={isMovementsModalOpen}
        onClose={() => {
          setIsMovementsModalOpen(false);
          setMovementsProduct(null);
        }}
        product={movementsProduct}
      />

      <AddStockDialog
        isOpen={isAddStockOpen}
        onClose={() => {
          setIsAddStockOpen(false);
          setAddStockProduct(null);
        }}
        product={addStockProduct}
        title={addStockProduct ? 'Receive Stock & Mint Barcodes' : undefined}
        onSuccess={() => {
          refetchProducts();
          refetchDashboard();
        }}
      />

      <ExcelImportDialog
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={handleRefreshAll}
        defaultType="retail"
        allowedTypes={['retail', 'salon-stock']}
        title="Import Products & Inventory Stock"
        description="Upload RETAIL STOCK LIST.xlsx or COLOR STOCK LIST.xlsx to populate products and current stock quantities."
      />
    </div>
  );
};
