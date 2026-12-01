import * as React from 'react';
import {
  Package,
  MoreVertical,
  Edit2,
  DollarSign,
  Layers,
  SlidersHorizontal,
  ClipboardCheck,
  History,
  Barcode,
  Printer,
  ToggleLeft,
  ToggleRight,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShoppingBag,
  FlaskConical,
  Scissors,
  Tag,
  RotateCcw,
  PlusCircle,
  Eye,
  PackagePlus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { padBarcodeSegment } from '../utils/barcode-display.util';
import type { ProductResponseDto } from '@/generated/api/model';

interface ProductsCatalogTableProps {
  products: ProductResponseDto[];
  isLoading: boolean;
  onEditProduct?: (product: ProductResponseDto) => void;
  onUpdatePrice?: (product: ProductResponseDto) => void;
  onChangePrice?: (product: ProductResponseDto) => void;
  onOpeningStock?: (product: ProductResponseDto) => void;
  onAdjustStock?: (product: ProductResponseDto) => void;
  onStockCount?: (product: ProductResponseDto) => void;
  onViewMovements?: (product: ProductResponseDto) => void;
  onToggleStatus?: (product: ProductResponseDto) => void;
  onShowBarcode?: (product: ProductResponseDto) => void;
  onPrintBarcode?: (product: ProductResponseDto) => void;
  onViewUnits?: (product: ProductResponseDto) => void;
  onReceiveStock?: (product: ProductResponseDto) => void;
  onAddStock?: (product: ProductResponseDto) => void;
  onConvertLegacy?: (product: ProductResponseDto) => void;
}

export const ProductsCatalogTable: React.FC<ProductsCatalogTableProps> = ({
  products,
  isLoading,
  onEditProduct,
  onUpdatePrice,
  onChangePrice,
  onOpeningStock,
  onAdjustStock,
  onStockCount,
  onViewMovements,
  onToggleStatus,
  onPrintBarcode,
  onViewUnits,
  onReceiveStock,
  onAddStock,
  onConvertLegacy,
}) => {
  const handleUpdatePrice = onUpdatePrice || onChangePrice;
  const [activeMenuId, setActiveMenuId] = React.useState<string | null>(null);

  const canEdit = usePermission('products.update');
  const canManagePrice = usePermission('products.manage_prices');
  const canToggleStatus = usePermission('products.manage_status');
  const canOpeningStock = usePermission('inventory.opening_stock');
  const canAdjust = usePermission('inventory.adjust');
  const canCount = usePermission('inventory.stock_count');
  const canViewMovements = usePermission('inventory.view_movements');

  // Close open action menu on outside click
  React.useEffect(() => {
    const handleOutsideClick = () => setActiveMenuId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400">
        <Package className="h-8 w-8 animate-pulse text-slate-300 mb-2" />
        <p className="text-sm">Loading product catalog...</p>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400">
        <Package className="h-10 w-10 text-slate-300 mb-3" />
        <p className="text-sm font-medium text-slate-600">No products found</p>
        <p className="text-xs text-slate-400 mt-1">
          Adjust search criteria or create a new retail product SKU.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white shadow-xs">
      <table className="w-full text-left text-xs">
        <thead className="bg-[#FAF7F9] text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3.5">SKU</th>
            <th className="px-4 py-3.5">Product</th>
            <th className="px-4 py-3.5">Category</th>
            <th className="px-4 py-3.5">Brand</th>
            <th className="px-4 py-3.5 text-center">Inventory Type</th>
            <th className="px-4 py-3.5">Price (LKR)</th>
            <th className="px-4 py-3.5 text-center">Stock Units</th>
            <th className="px-4 py-3.5 text-center">Avail / Sold</th>
            <th className="px-4 py-3.5 text-center">Status</th>
            <th className="px-4 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {products.map((p, idx) => {
            const isMenuOpen = activeMenuId === p.id;
            const ext = p as ProductResponseDto & {
              retailBrand?: { brandCode?: number | null; name?: string } | null;
              category?: { categoryCode?: number | null; name?: string } | null;
              retailProductCode?: number | null;
              structuredBarcode?: string | null;
              serializedUnitCount?: number;
              verifiedUnitCount?: number;
              availableUnitCount?: number;
              soldUnitCount?: number;
            };

            const catCode = ext.category?.categoryCode;
            const brandCode = ext.retailBrand?.brandCode;
            const prodCode = ext.retailProductCode;
            const autoBarcode =
              ext.structuredBarcode ||
              (catCode != null && brandCode != null && prodCode != null
                ? `${padBarcodeSegment(catCode, 4)}-${padBarcodeSegment(brandCode, 4)}-${padBarcodeSegment(prodCode, 4)}`
                : null);

            // Serialization status derivation
            const serializedCount = ext.serializedUnitCount ?? 0;
            const availableCount = ext.availableUnitCount ?? 0;
            const soldCount = ext.soldUnitCount ?? 0;
            const isLegacyStock =
              p.currentStock > 0 &&
              (serializedCount === 0 || p.serializationMode === 'LEGACY_QTY');

            // Inventory type badge styles
            const isColorLab = p.productType === 'SALON_USE' && p.isColorShade;
            const isDayToDay = p.productType === 'SALON_USE' && !p.isColorShade;

            // Thumbnail tint palette for product bottles
            const tintColors = [
              'bg-emerald-100 text-emerald-700',
              'bg-blue-100 text-blue-700',
              'bg-amber-100 text-amber-700',
              'bg-purple-100 text-purple-700',
            ];
            const bottleTint = tintColors[idx % tintColors.length];

            return (
              <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                {/* 1. SKU & Barcode */}
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 font-bold ${bottleTint}`}
                    >
                      <Package className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="font-mono font-bold text-slate-900 text-xs">
                        {p.sku}
                      </div>
                      {autoBarcode ? (
                        <div
                          className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#70204F] bg-[#F6EAF2] border border-[#EBDDE8] rounded-md px-1.5 py-0.5 mt-0.5 shadow-2xs"
                          title="Structured Barcode Rule: Category-Brand-Product"
                        >
                          <Barcode className="h-3 w-3 text-[#70204F] shrink-0" />
                          <span>{autoBarcode}</span>
                        </div>
                      ) : p.barcode ? (
                        <div className="font-mono text-[11px] text-slate-600 mt-0.5">
                          {p.barcode}
                        </div>
                      ) : (
                        <div className="text-[10px] text-amber-600 italic mt-0.5">
                          Pending code
                        </div>
                      )}
                    </div>
                  </div>
                </td>

                {/* 2. Product Name & Description */}
                <td className="px-4 py-3 max-w-xs">
                  <div className="font-semibold text-slate-900 text-xs truncate">
                    {p.name}
                    {p.unitOfMeasure && (
                      <span className="text-[10px] font-normal text-slate-400 ml-1.5 uppercase">
                        ({p.unitOfMeasure})
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                    {(p as any).variantName || p.description || 'Salon professional product'}
                  </div>
                </td>

                {/* 3. Category */}
                <td className="px-4 py-3 text-slate-700 text-xs">
                  <span className="font-medium">{p.category?.name || 'Unassigned'}</span>
                  {catCode != null && (
                    <span className="text-[11px] font-mono text-slate-400 ml-1.5">
                      ({padBarcodeSegment(catCode, 4)})
                    </span>
                  )}
                </td>

                {/* 4. Brand */}
                <td className="px-4 py-3 text-slate-700 text-xs">
                  <div className="flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5 text-slate-400" />
                    <span className="font-medium">{ext.retailBrand?.name || p.brand || '—'}</span>
                    {brandCode != null && (
                      <span className="text-[11px] font-mono text-slate-400">
                        ({padBarcodeSegment(brandCode, 4)})
                      </span>
                    )}
                  </div>
                </td>

                {/* 5. Inventory Type Badge */}
                <td className="px-4 py-3 text-center">
                  {isColorLab ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      <FlaskConical className="h-3 w-3 text-blue-600" />
                      Color Lab
                    </span>
                  ) : isDayToDay ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-violet-50 text-violet-700 border border-violet-200">
                      <Scissors className="h-3 w-3 text-violet-600" />
                      Day to Day
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#F6EAF2] text-[#70204F] border border-[#EBDDE8]">
                      <ShoppingBag className="h-3 w-3 text-[#70204F]" />
                      Retail
                    </span>
                  )}
                </td>

                {/* 6. Price (Sell / Cost) */}
                <td className="px-4 py-3 font-mono">
                  <div className="font-bold text-slate-900 text-xs">
                    Sell: {p.sellingPrice > 0 ? p.sellingPrice.toFixed(2) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Cost: {p.costPrice ? p.costPrice.toFixed(2) : '—'}
                  </div>
                </td>

                {/* 7. Stock Units */}
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center gap-1.5 font-mono font-bold">
                    {p.isOutOfStock ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
                        <XCircle className="h-3 w-3 text-red-600" />
                        0 (Out)
                      </span>
                    ) : p.isLowStock ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800">
                        <AlertTriangle className="h-3 w-3 text-amber-600" />
                        {p.currentStock} (Low)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {p.currentStock}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Min: {p.minStockLevel}
                  </div>
                </td>

                {/* 8. Serialized Units Count & Status */}
                <td className="px-4 py-3 text-center">
                  {isLegacyStock ? (
                    <div
                      onClick={() => onConvertLegacy?.(p)}
                      className="cursor-pointer group flex flex-col items-center"
                      title="Legacy stock: physical units require serialization conversion"
                    >
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                        <AlertTriangle className="h-3 w-3 text-amber-600" />
                        0 / {p.currentStock}
                      </span>
                      <span className="text-[10px] text-amber-700 font-medium group-hover:underline mt-0.5">
                        Convert Legacy
                      </span>
                    </div>
                  ) : serializedCount > 0 ? (
                    <div
                      onClick={() => onViewUnits?.(p)}
                      className="cursor-pointer group flex flex-col items-center"
                      title="Click to view all serialized physical units"
                    >
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        {availableCount} avail
                      </span>
                      <span className="text-[10px] text-slate-500 font-sans mt-0.5 group-hover:text-[#70204F]">
                        Sold: {soldCount} · Units: {serializedCount}
                      </span>
                    </div>
                  ) : (
                    <div
                      onClick={() => onViewUnits?.(p)}
                      className="cursor-pointer flex flex-col items-center text-slate-400 text-[11px]"
                    >
                      <span>0 / 0</span>
                      <span className="text-[10px]">No units</span>
                    </div>
                  )}
                </td>

                {/* 9. Status */}
                <td className="px-4 py-3 text-center">
                  <Badge
                    variant={p.isActive ? 'outline' : 'secondary'}
                    className={
                      p.isActive
                        ? 'border-emerald-600 text-emerald-700 bg-emerald-50 text-[10px]'
                        : 'border-slate-300 text-slate-500 bg-slate-100 text-[10px]'
                    }
                  >
                    {p.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </td>

                {/* 10. Actions Column */}
                <td className="px-4 py-3 text-right relative">
                  <div className="inline-flex items-center justify-end gap-1.5">
                    {onAddStock && (
                      <button
                        type="button"
                        title="Add Stock & Generate Barcodes"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddStock(p);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-[#70204F] bg-[#F6EAF2] hover:bg-[#EBD0E2] border border-[#EBDDE8] transition-colors shadow-2xs"
                      >
                        <PackagePlus className="h-3.5 w-3.5 text-[#70204F]" />
                        <span>+ Stock</span>
                      </button>
                    )}
                    {onPrintBarcode && (
                      <button
                        type="button"
                        title="Print Barcode Labels"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrintBarcode(p);
                        }}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-600 hover:text-[#70204F] hover:bg-[#F6EAF2] border border-slate-200 transition-colors shadow-2xs"
                      >
                        <Printer className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(isMenuOpen ? null : p.id);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors border border-slate-200"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>
                  </div>

                  {isMenuOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute right-4 top-10 z-20 w-52 rounded-2xl bg-white p-1.5 shadow-xl border border-slate-200 text-left text-xs animate-in fade-in zoom-in-95 duration-100"
                    >
                      {onViewUnits && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onViewUnits(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors font-medium"
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          <span>View Unit Barcodes</span>
                        </button>
                      )}

                      {onPrintBarcode && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onPrintBarcode(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[#70204F] hover:bg-[#F6EAF2] transition-colors font-medium"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#70204F]" />
                          <span>Print Barcode Labels</span>
                        </button>
                      )}

                      {onAddStock && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onAddStock(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[#70204F] hover:bg-[#F6EAF2] transition-colors font-medium"
                        >
                          <PackagePlus className="h-3.5 w-3.5 text-[#70204F]" />
                          <span>Add Stock & Barcodes</span>
                        </button>
                      )}
                      {onReceiveStock && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onReceiveStock(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors font-medium"
                        >
                          <PlusCircle className="h-3.5 w-3.5 text-emerald-600" />
                          <span>Receive Stock</span>
                        </button>
                      )}

                      {isLegacyStock && onConvertLegacy && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onConvertLegacy(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-amber-800 hover:bg-amber-50 transition-colors font-medium border-t border-slate-100 mt-1 pt-1"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-amber-600" />
                          <span>Convert Legacy Stock</span>
                        </button>
                      )}

                      {canEdit && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onEditProduct?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors border-t border-slate-100 mt-1 pt-1"
                        >
                          <Edit2 className="h-3.5 w-3.5 text-slate-500" />
                          <span>Edit Product Details</span>
                        </button>
                      )}

                      {canManagePrice && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            handleUpdatePrice?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <DollarSign className="h-3.5 w-3.5 text-slate-500" />
                          <span>Change Price</span>
                        </button>
                      )}

                      {canOpeningStock && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onOpeningStock?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-indigo-700 hover:bg-indigo-50 transition-colors font-medium"
                        >
                          <Layers className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Initialize Opening Stock</span>
                        </button>
                      )}

                      {canAdjust && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onAdjustStock?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                          <span>Manual Stock Adjustment</span>
                        </button>
                      )}

                      {canCount && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onStockCount?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <ClipboardCheck className="h-3.5 w-3.5 text-slate-500" />
                          <span>Count Reconciliation</span>
                        </button>
                      )}

                      {canViewMovements && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onViewMovements?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors border-t border-slate-100 mt-1 pt-1"
                        >
                          <History className="h-3.5 w-3.5 text-slate-500" />
                          <span>Stock Movement Ledger</span>
                        </button>
                      )}

                      {canToggleStatus && (
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            onToggleStatus?.(p);
                          }}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 transition-colors border-t border-slate-100 mt-1 pt-1"
                        >
                          {p.isActive ? (
                            <>
                              <ToggleLeft className="h-3.5 w-3.5 text-amber-500" />
                              <span>Deactivate Product</span>
                            </>
                          ) : (
                            <>
                              <ToggleRight className="h-3.5 w-3.5 text-emerald-500" />
                              <span>Activate Product</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
