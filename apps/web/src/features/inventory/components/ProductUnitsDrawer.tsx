import * as React from 'react';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { customAxiosInstance } from '@/lib/axios';
import {
  X,
  Printer,
  Search,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Package,
  Barcode,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BarcodePrintModal, PrintableBarcodeItem } from './BarcodePrintModal';
import { useNavigate } from 'react-router-dom';
import type { ProductResponseDto } from '@/generated/api/model';
import { usePermission } from '@/features/access-control/hooks/usePermission';

type UnitLifecycle =
  | 'UNVERIFIED'
  | 'VERIFIED_AVAILABLE'
  | 'AVAILABLE'
  | 'RESERVED'
  | 'QUARANTINED'
  | 'DAMAGED'
  | 'EXPIRED'
  | 'SOLD'
  | 'LOST'
  | 'CONSUMED'
  | 'WRITTEN_OFF'
  | 'TRANSFERRED_OUT';

type RetailUnitItem = {
  id: string;
  unitCode: string;
  unitBarcode: string;
  unitSequence?: number;
  productId: string;
  lifecycle: UnitLifecycle;
  batchCode?: string | null;
  expiryDate?: string | null;
  sourceType?: string;
  sourceReference?: string | null;
  verifiedAt?: string | null;
  verifiedByName?: string | null;
  createdAt: string;
};

interface ProductUnitsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductResponseDto | null;
  onReceiveStock?: (product: ProductResponseDto) => void;
}

export const ProductUnitsDrawer: React.FC<ProductUnitsDrawerProps> = ({
  isOpen,
  onClose,
  onReceiveStock,
  product,
}) => {
  const navigate = useNavigate();
  const [units, setUnits] = React.useState<RetailUnitItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const limit = 20;
  const [loading, setLoading] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [stockFilter, setStockFilter] = React.useState<
    'ALL' | 'AVAILABLE' | 'SOLD' | 'NEEDS_VERIFY'
  >('ALL');
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [verifyingUnitId, setVerifyingUnitId] = React.useState<string | null>(null);
  const [verifyError, setVerifyError] = React.useState<string | null>(null);
  const canVerify = usePermission('retail_units.verify');

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  const fetchUnits = React.useCallback(async () => {
    if (!product?.id) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({
        productId: product.id,
        page: String(page),
        limit: String(limit),
      });
      if (search.trim()) params.append('search', search.trim());
      if (stockFilter === 'AVAILABLE') params.append('lifecycle', 'VERIFIED_AVAILABLE');
      if (stockFilter === 'SOLD') params.append('lifecycle', 'SOLD');
      if (stockFilter === 'NEEDS_VERIFY') params.append('verification', 'unverified');

      const res = await customAxiosInstance<{
        items: RetailUnitItem[];
        total: number;
        page: number;
        limit: number;
      }>({
        url: `/api/v1/retail-units?${params.toString()}`,
        method: 'GET',
      });

      setUnits(res.items || []);
      setTotal(res.total || 0);
    } catch (err) {
      console.error('Failed to load product units', err);
      setUnits([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [product?.id, page, search, stockFilter]);

  const isUnitVerified = (u: RetailUnitItem) => u.lifecycle !== 'UNVERIFIED';

  const handleVerifyUnit = async (u: RetailUnitItem) => {
    if (!canVerify || isUnitVerified(u)) return;
    setVerifyingUnitId(u.id);
    setVerifyError(null);
    try {
      await customAxiosInstance({
        url: '/api/v1/retail-units/verify',
        method: 'POST',
        data: {
          barcode: u.unitBarcode,
          reason: 'Physical label verification from product unit barcodes',
        },
      });
      await fetchUnits();
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } }; message?: string };
      setVerifyError(e.response?.data?.message || e.message || 'Verification failed');
    } finally {
      setVerifyingUnitId(null);
    }
  };

  React.useEffect(() => {
    if (isOpen && product) {
      setPage(1);
      setSelectedIds(new Set());
      fetchUnits();
    }
  }, [isOpen, product, fetchUnits]);

  if (!isOpen || !product) return null;

  const totalPages = Math.ceil(total / limit) || 1;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(units.map((u) => u.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getSubtitle = () => {
    const br = product.retailBrand?.name || product.brand;
    if (br && br !== product.name) {
      return `${br} · ${product.name}`;
    }
    return product.name;
  };

  const handlePrintSingle = (u: RetailUnitItem) => {
    setPrintItems([
      {
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: getSubtitle(),
        price: product.sellingPrice,
        unitCode: u.unitCode,
        sku: product.sku,
        productName: product.name,
      },
    ]);
    setIsPrintModalOpen(true);
  };

  const handlePrintSelected = () => {
    const selectedUnits = units.filter((u) => selectedIds.has(u.id));
    if (selectedUnits.length === 0) return;
    setPrintItems(
      selectedUnits.map((u) => ({
        barcode: u.unitBarcode,
        title: 'HAIR AVENUE',
        subtitle: getSubtitle(),
        price: product.sellingPrice,
        unitCode: u.unitCode,
        sku: product.sku,
        productName: product.name,
      }))
    );
    setIsPrintModalOpen(true);
  };

  const handlePrintAll = async () => {
    try {
      setLoading(true);
      const res = await customAxiosInstance<{ items: RetailUnitItem[] }>({
        url: `/api/v1/retail-units?productId=${product.id}&limit=500`,
        method: 'GET',
      });
      if (res.items?.length > 0) {
        setPrintItems(
          res.items.map((u) => ({
            barcode: u.unitBarcode,
            title: 'HAIR AVENUE',
            subtitle: getSubtitle(),
            price: product.sellingPrice,
            unitCode: u.unitCode,
            sku: product.sku,
            productName: product.name,
          }))
        );
        setIsPrintModalOpen(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const isLegacyUnconverted =
    product.currentStock > 0 &&
    ((product as any).serializedUnitCount === 0 || (product as any).serializationMode === 'LEGACY_QTY');

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-[220] flex justify-end bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200">
        <div className="w-full max-w-4xl h-full bg-white shadow-2xl flex flex-col border-l border-slate-200">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-slate-50/70">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#F6EAF2] rounded-xl text-[#70204F]">
                <Barcode className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Unit Barcodes — {product.name}
                  </h2>
                  <Badge variant="outline" className="font-mono text-xs border-slate-300">
                    {product.sku}
                  </Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Category: {product.category?.name || '—'} · Brand: {product.brand || '—'} · Selling Price: LKR {product.sellingPrice.toFixed(2)}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Legacy Warning Banner */}
          {isLegacyUnconverted && (
            <div className="bg-amber-50 border-b border-amber-200 px-6 py-3.5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                    Serialization Required (Legacy Stock Detected)
                  </h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    This SKU has <strong>{product.currentStock} units</strong> recorded in legacy stock authority, but individual physical barcodes have not yet been minted.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  onClose();
                  navigate(`/inventory/legacy-conversion?productId=${product.id}`);
                }}
                className="bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs rounded-xl shadow-xs shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                Convert {product.currentStock} Legacy Units
              </Button>
            </div>
          )}

          {/* Toolbar: Search, Filters & Bulk Print */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-100 bg-white">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search barcode or sequence..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                />
              </div>
              <select
                value={stockFilter}
                onChange={(e) => {
                  setStockFilter(e.target.value as 'ALL' | 'AVAILABLE' | 'SOLD' | 'NEEDS_VERIFY');
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none"
              >
                <option value="ALL">All units</option>
                <option value="AVAILABLE">Available</option>
                <option value="SOLD">Sold</option>
                <option value="NEEDS_VERIFY">Needs verify</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              {selectedIds.size > 0 && (
                <Button
                  size="sm"
                  onClick={handlePrintSelected}
                  className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-semibold text-xs rounded-xl gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Selected ({selectedIds.size})</span>
                </Button>
              )}
              {total > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handlePrintAll}
                  className="border-[#EBDDE8] text-[#70204F] hover:bg-[#F6EAF2] font-semibold text-xs rounded-xl gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print All ({total})</span>
                </Button>
              )}
            </div>
          </div>

          {verifyError && (
            <div className="mx-6 mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {verifyError}
            </div>
          )}

          {/* Table Container */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-slate-400">
                <Barcode className="h-8 w-8 animate-pulse text-slate-300 mb-2" />
                <p className="text-xs">Loading physical serialized units...</p>
              </div>
            ) : units.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <Package className="h-10 w-10 text-slate-300 mb-3" />
                <h4 className="text-sm font-bold text-slate-700">No Physical Units Found</h4>
                <p className="text-xs text-slate-400 max-w-sm mt-1">
                  {isLegacyUnconverted
                    ? 'Units have not been serialized yet. Click "Convert Legacy Units" above to mint structured unit barcodes.'
                    : 'Receive new stock or initialize Opening Stock to mint unique physical unit barcodes.'}
                </p>
                <div className="flex items-center gap-2 mt-4">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      navigate(`/inventory/opening-stock?productId=${product.id}`);
                    }}
                    className="text-xs rounded-xl"
                  >
                    Opening Stock
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      onClose();
                      if (onReceiveStock && product) {
                        onReceiveStock(product);
                      }
                    }}
                    className="bg-[#70204F] hover:bg-[#5C1B42] text-white text-xs rounded-xl"
                  >
                    Receive Stock
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2.5 w-8 text-center">
                        <input
                          type="checkbox"
                          checked={units.length > 0 && selectedIds.size === units.length}
                          onChange={(e) => handleSelectAll(e.target.checked)}
                          className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                        />
                      </th>
                      <th className="px-3 py-2.5">Unit Barcode</th>
                      <th className="px-3 py-2.5">Sequence</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Batch / Expiry</th>
                      <th className="px-3 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {units.map((u) => {
                      const isSelected = selectedIds.has(u.id);
                      const verified = isUnitVerified(u);
                      const isSold = u.lifecycle === 'SOLD';
                      const isAvailable = u.lifecycle === 'VERIFIED_AVAILABLE';

                      return (
                        <tr
                          key={u.id}
                          className={`hover:bg-slate-50/70 transition-colors ${
                            isSelected ? 'bg-[#F6EAF2]/30' : ''
                          }`}
                        >
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelect(u.id)}
                              className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                            />
                          </td>
                          <td className="px-3 py-2.5 font-bold text-slate-900">
                            <div className="flex items-center gap-1.5">
                              <Barcode className="h-3.5 w-3.5 text-[#70204F]" />
                              <span>{u.unitBarcode}</span>
                            </div>
                            <span className="text-[10px] text-slate-400 font-normal font-sans">
                              {u.unitCode}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-700">
                            #{String(u.unitSequence || 1).padStart(6, '0')}
                          </td>
                          <td className="px-3 py-2.5 font-sans">
                            {isSold ? (
                              <div className="flex items-center gap-1 text-slate-700 text-xs font-semibold">
                                <CheckCircle2 className="h-3.5 w-3.5 text-slate-500" />
                                <span>Sold</span>
                              </div>
                            ) : isAvailable ? (
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-1 text-emerald-700 text-xs font-semibold">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  <span>Available</span>
                                </div>
                                {u.verifiedByName && (
                                  <span className="text-[10px] text-slate-400">
                                    by {u.verifiedByName}
                                  </span>
                                )}
                              </div>
                            ) : verified ? (
                              <span className="text-xs font-semibold text-slate-700">
                                {u.lifecycle.replace(/_/g, ' ')}
                              </span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2">
                                <div className="flex items-center gap-1 text-amber-800 text-xs font-medium">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  <span>Needs verify</span>
                                </div>
                                {canVerify && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={verifyingUnitId === u.id}
                                    onClick={() => void handleVerifyUnit(u)}
                                    className="h-7 px-2 text-[10px] font-bold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white"
                                  >
                                    {verifyingUnitId === u.id ? 'Verifying…' : 'Verify'}
                                  </Button>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600 font-sans text-xs">
                            {u.batchCode ? <span>Batch: {u.batchCode}</span> : <span className="text-slate-400">—</span>}
                            {u.expiryDate && (
                              <span className="block text-[10px] text-slate-400">
                                Exp: {new Date(u.expiryDate).toLocaleDateString()}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-sans">
                            <button
                              type="button"
                              onClick={() => handlePrintSingle(u)}
                              title="Print this label"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-[#70204F] bg-[#F6EAF2]/80 hover:bg-[#F6EAF2] border border-[#EBDDE8] transition-colors"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Print</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Footer Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3 bg-slate-50/50 text-xs text-slate-500">
              <span>
                Showing {units.length} of {total} units
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="rounded-lg h-7 px-2"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <span className="font-mono px-2">
                  Page {page} of {totalPages}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="rounded-lg h-7 px-2"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
        defaultSize="50x30"
      />
    </AppModalPortal>
  );
};
