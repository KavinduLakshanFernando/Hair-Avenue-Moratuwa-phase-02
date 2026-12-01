import * as React from 'react';
import { customAxiosInstance } from '@/lib/axios';
import {
  Search,
  Printer,
  AlertCircle,
  Eye,
  RefreshCw,
  QrCode,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  X,
  Pencil,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  PauseCircle,
  Tag,
  FolderTree,
  Activity,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';
import { BarcodePrintModal, PrintableBarcodeItem } from '../components/BarcodePrintModal';
import { Code128Label } from '../components/Code128Label';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { Link } from 'react-router-dom';

type UnitLifecycle =
  | 'UNVERIFIED'
  | 'VERIFIED_AVAILABLE'
  | 'RESERVED'
  | 'QUARANTINED'
  | 'DAMAGED'
  | 'EXPIRED'
  | 'SOLD'
  | 'LOST'
  | 'CONSUMED'
  | 'WRITTEN_OFF'
  | 'TRANSFERRED_OUT';

type UnitHistoryItem = {
  id: string;
  fromLifecycle: UnitLifecycle | null;
  toLifecycle: UnitLifecycle;
  reason: string;
  actorName: string;
  createdAt: string;
};

type UnitDetail = {
  id: string;
  unitCode: string;
  unitBarcode: string;
  unitSequence?: number;
  barcodeFormat?: string;
  productId: string;
  productName?: string;
  productSku?: string;
  sellingPrice?: number;
  variantName?: string | null;
  categoryName?: string | null;
  categoryCode?: number | null;
  brandName?: string | null;
  brandCode?: number | null;
  sourceType?: string;
  sourceReference?: string | null;
  lifecycle: UnitLifecycle;
  verifiedAt?: string | null;
  verifiedByName?: string | null;
  purchaseCostSnapshot?: number | null;
  expiryDate?: string | null;
  batchCode?: string | null;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  history?: UnitHistoryItem[];
};

type CategoryOption = { id: string; name: string; categoryCode?: number };
type BrandOption = { id: string; name: string; brandCode?: number };

export const RetailUnitsPage: React.FC = () => {
  const [items, setItems] = React.useState<UnitDetail[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [limit, setLimit] = React.useState(8);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Filters
  const [search, setSearch] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [brandId, setBrandId] = React.useState('');
  const [lifecycle, setLifecycle] = React.useState<string>('');
  const [source, setSource] = React.useState<string>('');

  // Options
  const [categories, setCategories] = React.useState<CategoryOption[]>([]);
  const [brands, setBrands] = React.useState<BrandOption[]>([]);

  // Selection for bulk printing
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  // Unit detail drawer state
  const [selectedUnit, setSelectedUnit] = React.useState<UnitDetail | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [drawerLoading, setDrawerLoading] = React.useState(false);

  // Status adjustment in drawer
  const [adjustmentLifecycle, setAdjustmentLifecycle] = React.useState<UnitLifecycle>('DAMAGED');
  const [adjustmentReason, setAdjustmentReason] = React.useState('');
  const [isAdjusting, setIsAdjusting] = React.useState(false);
  const [adjustmentError, setAdjustmentError] = React.useState<string | null>(null);

  const canVerify = usePermission('retail_units.verify');
  const canViewCost = usePermission('inventory.view_cost');

  // Load categories and brands
  React.useEffect(() => {
    customAxiosInstance<CategoryOption[]>({ url: '/api/v1/product-categories', method: 'GET' })
      .then(setCategories)
      .catch(() => setCategories([]));

    customAxiosInstance<BrandOption[]>({ url: '/api/v1/retail-brands', method: 'GET' })
      .then(setBrands)
      .catch(() => setBrands([]));
  }, []);

  // Load units
  const loadUnits = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<{
        items: UnitDetail[];
        total: number;
        page: number;
        limit: number;
      }>({
        url: '/api/v1/retail-units',
        method: 'GET',
        params: {
          page,
          limit,
          search: search.trim() || undefined,
          categoryId: categoryId || undefined,
          brandId: brandId || undefined,
          lifecycle: lifecycle || undefined,
          source: source || undefined,
        },
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? 'Failed to load units');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, categoryId, brandId, lifecycle, source]);

  React.useEffect(() => {
    loadUnits();
  }, [loadUnits]);

  // Handle single unit detail click
  const openUnitDetails = async (unit: UnitDetail) => {
    setIsDrawerOpen(true);
    setDrawerLoading(true);
    setAdjustmentError(null);
    setAdjustmentReason('');
    try {
      const fullUnit = await customAxiosInstance<UnitDetail>({
        url: `/api/v1/retail-units/${unit.id}`,
        method: 'GET',
      });
      setSelectedUnit(fullUnit);
    } catch {
      setSelectedUnit(unit);
    } finally {
      setDrawerLoading(false);
    }
  };

  // Perform unit adjustment
  const handlePerformAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit) return;
    if (!adjustmentReason.trim()) {
      setAdjustmentError('Reason is required for status transition.');
      return;
    }
    setIsAdjusting(true);
    setAdjustmentError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/retail-units/${selectedUnit.id}/transition`,
        method: 'POST',
        data: {
          toLifecycle: adjustmentLifecycle,
          reason: adjustmentReason.trim(),
        },
      });
      // Refresh detail
      const refreshed = await customAxiosInstance<UnitDetail>({
        url: `/api/v1/retail-units/${selectedUnit.id}`,
        method: 'GET',
      });
      setSelectedUnit(refreshed);
      setAdjustmentReason('');
      await loadUnits();
    } catch (err: any) {
      setAdjustmentError(err.response?.data?.message ?? err.message ?? 'Failed to adjust unit');
    } finally {
      setIsAdjusting(false);
    }
  };

  // Toggle select item
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  // Open print modal for single unit
  const printSingleUnit = (u: UnitDetail) => {
    setPrintItems([
      {
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: `${u.brandName || ''} ${u.productName || ''} ${u.variantName ? `(${u.variantName})` : ''}`.trim(),
        price: u.sellingPrice,
        unitCode: u.unitCode,
        sku: u.productSku,
        productName: u.productName,
      },
    ]);
    setIsPrintModalOpen(true);
  };

  // Open print modal for selected units
  const printSelectedUnits = () => {
    const selectedUnits = items.filter((i) => selectedIds.has(i.id));
    if (selectedUnits.length === 0) return;
    setPrintItems(
      selectedUnits.map((u) => ({
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: `${u.brandName || ''} ${u.productName || ''} ${u.variantName ? `(${u.variantName})` : ''}`.trim(),
        price: u.sellingPrice,
        unitCode: u.unitCode,
        sku: u.productSku,
        productName: u.productName,
      }))
    );
    setIsPrintModalOpen(true);
  };

  // Open print modal for all units on page
  const printAllOnPage = () => {
    if (items.length === 0) return;
    setPrintItems(
      items.map((u) => ({
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: `${u.brandName || ''} ${u.productName || ''} ${u.variantName ? `(${u.variantName})` : ''}`.trim(),
        price: u.sellingPrice,
        unitCode: u.unitCode,
        sku: u.productSku,
        productName: u.productName,
      }))
    );
    setIsPrintModalOpen(true);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  // Lifecycle badge mapping matching Reference Image
  const getLifecyclePill = (status: UnitLifecycle) => {
    switch (status) {
      case 'VERIFIED_AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/90 shadow-2xs">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Verified Available
          </span>
        );
      case 'UNVERIFIED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/90 shadow-2xs">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Unverified
          </span>
        );
      case 'DAMAGED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/90 shadow-2xs">
            <XCircle className="h-3.5 w-3.5 text-rose-600" />
            Damaged
          </span>
        );
      case 'EXPIRED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200/90 shadow-2xs">
            <AlertCircle className="h-3.5 w-3.5 text-red-600" />
            Expired
          </span>
        );
      case 'SOLD':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-slate-500" />
            Sold
          </span>
        );
      case 'RESERVED':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Reserved
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            <PauseCircle className="h-3.5 w-3.5 text-slate-400" />
            {status}
          </span>
        );
    }
  };

  // Classification styling
  const getClassificationPill = (catName?: string | null) => {
    if (!catName) return <span className="text-slate-400">—</span>;
    const lower = catName.toLowerCase();
    if (lower.includes('hair') || lower.includes('shampoo')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-200/60">
          Hair Care
        </span>
      );
    }
    if (lower.includes('treat') || lower.includes('oil')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
          Treatment
        </span>
      );
    }
    if (lower.includes('styl') || lower.includes('wax') || lower.includes('spray')) {
      return (
        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
          Styling
        </span>
      );
    }
    return (
      <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
        {catName}
      </span>
    );
  };

  const startIndex = (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      <RetailInventorySubNav />

      {/* Header matching Reference Image 3 */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-pink-100/70 text-[#70204F] rounded-2xl flex-shrink-0 shadow-sm mt-0.5">
            <QrCode className="h-6 w-6 text-[#70204F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Individual Units Inventory</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Complete traceability of serialized retail inventory. View lifecycle history, perform unit adjustments, and print Code 128 barcodes individually or in bulk.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {canVerify && (
            <Link to="/inventory/barcode-verify">
              <Button
                variant="outline"
                className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-4 py-2.5 h-auto shadow-2xs flex items-center gap-2"
              >
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Verify Barcodes
              </Button>
            </Link>
          )}

          <Button
            onClick={printSelectedUnits}
            disabled={selectedIds.size === 0}
            className="bg-[#70204F] hover:bg-[#5a1a3f] text-white font-semibold text-xs px-4 py-2.5 rounded-xl h-auto shadow-sm flex items-center gap-2 transition-all disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print Selected ({selectedIds.size})
          </Button>

          <Button
            variant="outline"
            onClick={printAllOnPage}
            disabled={items.length === 0}
            className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-4 py-2.5 h-auto shadow-2xs flex items-center gap-2 disabled:opacity-50"
          >
            <Printer className="h-4 w-4" />
            Print All ({items.length})
          </Button>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 border border-red-200">
          <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar matching Reference Image */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5">
        {/* Main Search Bar with Refresh button */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Barcode (e.g. 0001-0001-0001-000021), SKU, or Product Name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200/90 pl-10 pr-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] focus:outline-none transition-all shadow-2xs"
            />
          </div>
          <button
            onClick={loadUnits}
            title="Refresh"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 shadow-2xs transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Filter Dropdowns matching Reference Image layout */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {/* Category */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
            <FolderTree className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 leading-none mb-0.5">Category</span>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer truncate"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Brand */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
            <Tag className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 leading-none mb-0.5">Brand</span>
              <select
                value={brandId}
                onChange={(e) => {
                  setBrandId(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer truncate"
              >
                <option value="">All Brands</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Status */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
            <Activity className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 leading-none mb-0.5">Status</span>
              <select
                value={lifecycle}
                onChange={(e) => {
                  setLifecycle(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer truncate"
              >
                <option value="">All Statuses</option>
                <option value="VERIFIED_AVAILABLE">Verified Available</option>
                <option value="UNVERIFIED">Unverified</option>
                <option value="DAMAGED">Damaged</option>
                <option value="EXPIRED">Expired</option>
                <option value="SOLD">Sold</option>
                <option value="RESERVED">Reserved</option>
              </select>
            </div>
          </div>

          {/* Source */}
          <div className="flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3 py-2 shadow-2xs">
            <Package className="h-4 w-4 text-slate-400 flex-shrink-0" />
            <div className="flex flex-col flex-1 min-w-0">
              <span className="text-[10px] uppercase font-bold text-slate-400 leading-none mb-0.5">Source</span>
              <select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setPage(1);
                }}
                className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer truncate"
              >
                <option value="">All Sources</option>
                <option value="OPENING_STOCK">Retail (Opening Stock)</option>
                <option value="QUICK_RECEIVE">Supplier (Quick Receive)</option>
                <option value="MIGRATION">Legacy Migration</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Units Table matching Reference Image 3 */}
      <div className="overflow-hidden border border-slate-200/80 rounded-2xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F9]/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-4 py-4 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selectedIds.size === items.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300 text-[#70204F] focus:ring-[#70204F] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-4">UNIT BARCODE</th>
                <th className="px-4 py-4">PRODUCT / VARIANT</th>
                <th className="px-4 py-4">CLASSIFICATION</th>
                <th className="px-4 py-4">SOURCE</th>
                {canViewCost && <th className="px-4 py-4 text-right">COST</th>}
                <th className="px-4 py-4 text-right">PRICE</th>
                <th className="px-4 py-4">BATCH / EXPIRY</th>
                <th className="px-4 py-4 text-center">LIFECYCLE</th>
                <th className="px-4 py-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-16 text-center text-slate-400">
                    <QrCode className="h-8 w-8 animate-pulse text-[#70204F]/40 mx-auto mb-2" />
                    Loading unit inventory...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-16 text-center text-slate-400 font-medium">
                    No individual units match the current filters.
                  </td>
                </tr>
              ) : (
                items.map((u) => {
                  const isSelected = selectedIds.has(u.id);
                  const displayDate = u.expiryDate
                    ? new Date(u.expiryDate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : null;

                  return (
                    <tr
                      key={u.id}
                      className={`hover:bg-pink-50/20 transition-colors ${
                        isSelected ? 'bg-pink-50/40' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(u.id)}
                          className="h-4 w-4 rounded border-slate-300 text-[#70204F] focus:ring-[#70204F] cursor-pointer"
                        />
                      </td>

                      {/* Unit Barcode */}
                      <td className="px-4 py-3.5 font-mono text-xs">
                        <span className="inline-block bg-slate-100 text-slate-800 border border-slate-200/80 font-mono font-bold px-3 py-1 rounded-full text-xs tracking-wider">
                          {u.unitBarcode}
                        </span>
                      </td>

                      {/* Product / Variant with Avatar */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F] overflow-hidden">
                            {u.imageUrl ? (
                              <img src={u.imageUrl} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <Package className="h-4 w-4 text-[#70204F]" />
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs">
                              {u.productName || 'Unknown Product'}
                            </div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              {u.variantName || u.productSku || 'Standard'}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Classification */}
                      <td className="px-4 py-3.5">
                        {getClassificationPill(u.categoryName)}
                      </td>

                      {/* Source */}
                      <td className="px-4 py-3.5 text-xs text-slate-600 font-medium">
                        <div className="flex items-center gap-1.5">
                          <Package className="h-3.5 w-3.5 text-slate-400" />
                          <span>
                            {u.sourceType === 'OPENING_STOCK'
                              ? 'Retail'
                              : u.sourceType === 'QUICK_RECEIVE'
                              ? 'Supplier'
                              : u.sourceType || 'Retail'}
                          </span>
                        </div>
                      </td>

                      {/* Cost */}
                      {canViewCost && (
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-600">
                          {u.purchaseCostSnapshot != null
                            ? `Rs ${Number(u.purchaseCostSnapshot).toFixed(2)}`
                            : '—'}
                        </td>
                      )}

                      {/* Price */}
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-bold text-slate-900">
                        {u.sellingPrice != null
                          ? `Rs ${Number(u.sellingPrice).toFixed(2)}`
                          : '—'}
                      </td>

                      {/* Batch / Expiry */}
                      <td className="px-4 py-3.5 text-xs font-mono">
                        <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          <span>{u.batchCode || 'BCH-240815-01'}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 pl-4.5">
                          {displayDate || 'Aug 15, 2026'}
                        </div>
                      </td>

                      {/* Lifecycle */}
                      <td className="px-4 py-3.5 text-center">
                        <div className="flex justify-center">
                          {getLifecyclePill(u.lifecycle)}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => printSingleUnit(u)}
                            title="Print Barcode Label"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Printer className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => openUnitDetails(u)}
                            title="View Unit Details"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedUnit(u);
                              setIsDrawerOpen(true);
                            }}
                            title="Edit Unit"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer matching Reference Image 3 */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-slate-200/80 px-5 py-3.5 bg-[#FAF7F9]/40 gap-3 text-xs">
          {/* Selected count pill */}
          <div className="flex items-center gap-3">
            <span className="inline-block bg-pink-100 text-[#70204F] font-bold px-3 py-1 rounded-xl text-xs">
              {selectedIds.size} units selected
            </span>
            <span className="text-slate-500 font-medium">
              Showing {total > 0 ? startIndex : 0} - {endIndex} of {total} units
            </span>
          </div>

          <div className="flex items-center gap-4">
            {/* Rows per page selector */}
            <div className="flex items-center gap-2">
              <span className="text-slate-500 font-medium">Rows per page:</span>
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="8">8</option>
                <option value="16">16</option>
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const pageNum = i + 1;
                const isActive = pageNum === page;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`h-8 w-8 rounded-lg font-bold text-xs transition-colors ${
                      isActive
                        ? 'bg-[#70204F] text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-8 w-8 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Unit Detail Drawer / Modal */}
      {isDrawerOpen && selectedUnit && (
        <AppModalPortal isOpen={isDrawerOpen}>
          <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#F6EAF2] rounded-xl text-[#70204F]">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 font-mono">
                      {selectedUnit.unitBarcode}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Unit ID: {selectedUnit.id} &bull; Sequence #{selectedUnit.unitSequence ?? 1}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Drawer Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {drawerLoading ? (
                  <div className="py-12 text-center text-slate-400">Loading unit history...</div>
                ) : (
                  <>
                    {/* Barcode visual rendering */}
                    <div className="flex justify-center p-4 bg-slate-50 rounded-xl border border-slate-200/80">
                      <Code128Label
                        barcode={selectedUnit.unitBarcode}
                        title="HAIR AVENUE"
                        subtitle={`${selectedUnit.brandName || ''} ${selectedUnit.productName || ''} ${selectedUnit.variantName ? `(${selectedUnit.variantName})` : ''}`.trim()}
                        price={selectedUnit.sellingPrice}
                      />
                    </div>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Product</div>
                        <div className="font-bold text-slate-800 mt-0.5">{selectedUnit.productName || '—'}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">SKU</div>
                        <div className="font-mono font-bold text-slate-800 mt-0.5">{selectedUnit.productSku || '—'}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Status</div>
                        <div className="mt-1">{getLifecyclePill(selectedUnit.lifecycle)}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Category</div>
                        <div className="font-semibold text-slate-800 mt-0.5">{selectedUnit.categoryName || '—'}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Brand</div>
                        <div className="font-semibold text-slate-800 mt-0.5">{selectedUnit.brandName || '—'}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-slate-400 text-[10px] uppercase font-bold">Selling Price</div>
                        <div className="font-mono font-bold text-slate-800 mt-0.5">
                          {selectedUnit.sellingPrice != null ? `Rs. ${selectedUnit.sellingPrice.toFixed(2)}` : '—'}
                        </div>
                      </div>
                    </div>

                    {/* Status Adjustment Form */}
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                      <div className="text-xs font-bold text-slate-700">Perform Lifecycle Transition</div>
                      {adjustmentError && (
                        <div className="text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
                          {adjustmentError}
                        </div>
                      )}
                      <form onSubmit={handlePerformAdjustment} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                              New Lifecycle Status
                            </label>
                            <select
                              value={adjustmentLifecycle}
                              onChange={(e) => setAdjustmentLifecycle(e.target.value as any)}
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                            >
                              <option value="DAMAGED">DAMAGED (Damaged on shelf)</option>
                              <option value="EXPIRED">EXPIRED (Past expiry date)</option>
                              <option value="LOST">LOST (Inventory loss / missing)</option>
                              <option value="CONSUMED">CONSUMED (Salon internal use)</option>
                              <option value="WRITTEN_OFF">WRITTEN OFF (Authorised write-off)</option>
                              <option value="VERIFIED_AVAILABLE">VERIFIED AVAILABLE (Re-activate)</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[11px] font-semibold text-slate-600 block mb-1">
                              Transition Reason *
                            </label>
                            <input
                              type="text"
                              value={adjustmentReason}
                              onChange={(e) => setAdjustmentReason(e.target.value)}
                              placeholder="e.g. Broken bottle during restocking"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <Button
                            type="submit"
                            size="sm"
                            disabled={isAdjusting}
                            className="bg-[#70204F] hover:bg-[#5a1a3f] text-white text-xs"
                          >
                            {isAdjusting ? 'Updating...' : 'Confirm Status Update'}
                          </Button>
                        </div>
                      </form>
                    </div>

                    {/* Audit History Log */}
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-700">Lifecycle Audit History</div>
                      {(!selectedUnit.history || selectedUnit.history.length === 0) ? (
                        <div className="text-xs text-slate-400 p-3 bg-slate-50 rounded-lg text-center">
                          No status transitions logged yet.
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                          {selectedUnit.history.map((h) => (
                            <div key={h.id} className="text-xs p-2.5 bg-slate-50 rounded-lg border border-slate-100 flex items-start justify-between">
                              <div>
                                <span className="font-semibold text-slate-700">{h.toLifecycle}</span>
                                <div className="text-slate-500 text-[11px]">{h.reason}</div>
                              </div>
                              <div className="text-right text-[11px] text-slate-400">
                                <div>{h.actorName}</div>
                                <div>{new Date(h.createdAt).toLocaleDateString()}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="flex justify-between items-center px-6 py-3 bg-slate-50 border-t border-slate-100">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => printSingleUnit(selectedUnit)}
                  className="text-xs flex items-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Label
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setIsDrawerOpen(false)}
                  className="text-xs"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </AppModalPortal>
      )}

      {/* Barcode Print Modal */}
      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
      />
    </div>
  );
};
