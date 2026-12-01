import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Barcode,
  Building2,
  CheckCircle2,
  Loader2,
  Package,
  Printer,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  useGrnControllerGetById,
  useGrnControllerConfirm,
  useGrnControllerCancel,
} from '@/generated/api/goods-received-notes-grn/goods-received-notes-grn';
import {
  BarcodePrintModal,
  PrintableBarcodeItem,
} from '@/features/inventory/components/BarcodePrintModal';
import { RetailInventorySubNav } from '@/features/inventory/components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '@/features/inventory/layout/retailInventoryPageLayout';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import type { GrnItemResponseDto, GrnUnitBriefDto } from '@/generated/api/model';

export const GrnDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState<boolean>(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);
  const [barcodeFilter, setBarcodeFilter] = React.useState<string>('');
  const [isConfirming, setIsConfirming] = React.useState<boolean>(false);
  const [isCancelling, setIsCancelling] = React.useState<boolean>(false);
  const [cancelReason, setCancelReason] = React.useState<string>('');
  const [showCancelPrompt, setShowCancelPrompt] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const canConfirm = usePermission('grn.confirm');
  const canCancel = usePermission('grn.cancel');

  const {
    data: grn,
    isLoading,
    refetch,
    error,
  } = useGrnControllerGetById(id || '', {
    query: {
      enabled: !!id,
    },
  });

  const confirmMutation = useGrnControllerConfirm();
  const cancelMutation = useGrnControllerCancel();

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#70204F]" />
      </div>
    );
  }

  if (error || !grn) {
    return (
      <div className="p-8 text-center space-y-4">
        <div className="text-rose-600 font-semibold text-sm">Goods Received Note not found</div>
        <Button variant="outline" size="sm" onClick={() => navigate('/inventory/grn')}>
          Back to GRN List
        </Button>
      </div>
    );
  }

  const allUnits: GrnUnitBriefDto[] = grn.units || [];
  const retailUnitsCount = allUnits.length;
  const totalQuantity = (grn.items || []).reduce(
    (sum: number, item: GrnItemResponseDto) => sum + (item.quantityReceived || 0),
    0,
  );

  const handlePrintAll = () => {
    const itemsToPrint: PrintableBarcodeItem[] = allUnits.map((u: GrnUnitBriefDto) => ({
      barcode: u.unitBarcode,
      title: u.productName || 'Hair Avenue Retail',
      subtitle: u.sku || '',
      price: u.sellingPrice != null ? Number(u.sellingPrice) : null,
      unitCode: u.unitCode,
      sku: u.sku,
      productName: u.productName,
    }));
    setPrintItems(itemsToPrint);
    setIsPrintModalOpen(true);
  };

  const handlePrintSingle = (u: GrnUnitBriefDto) => {
    setPrintItems([
      {
        barcode: u.unitBarcode,
        title: u.productName || 'Hair Avenue Retail',
        subtitle: u.sku || '',
        price: u.sellingPrice != null ? Number(u.sellingPrice) : null,
        unitCode: u.unitCode,
        sku: u.sku,
        productName: u.productName,
      },
    ]);
    setIsPrintModalOpen(true);
  };

  const handlePrintLineItems = (itemId: string) => {
    const lineItem = grn.items?.find((i: GrnItemResponseDto) => i.id === itemId);
    const lineUnits = allUnits.filter((u: GrnUnitBriefDto) => (lineItem?.units || []).some((lu: GrnUnitBriefDto) => lu.id === u.id));
    const itemsToPrint: PrintableBarcodeItem[] = lineUnits.map((u: GrnUnitBriefDto) => ({
      barcode: u.unitBarcode,
      title: u.productName || lineItem?.product?.name || 'Hair Avenue Retail',
      subtitle: u.sku || lineItem?.product?.sku || '',
      price: u.sellingPrice != null ? Number(u.sellingPrice) : lineItem?.product?.sellingPrice != null ? Number(lineItem.product.sellingPrice) : null,
      unitCode: u.unitCode,
      sku: u.sku || lineItem?.product?.sku,
      productName: u.productName || lineItem?.product?.name,
    }));
    setPrintItems(itemsToPrint);
    setIsPrintModalOpen(true);
  };

  const handleConfirm = async () => {
    setErrorMessage(null);
    setIsConfirming(true);
    try {
      await confirmMutation.mutateAsync({
        id: grn.id,
        data: {
          idempotencyKey: `confirm-grn-${grn.id}-${Date.now()}`,
          createSupplierInvoice: false,
        },
      });
      await refetch();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to confirm GRN';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelReason.trim()) {
      setErrorMessage('Please specify a cancellation reason');
      return;
    }
    setErrorMessage(null);
    setIsCancelling(true);
    try {
      await cancelMutation.mutateAsync({
        id: grn.id,
        data: { reason: cancelReason },
      });
      setShowCancelPrompt(false);
      await refetch();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to cancel GRN';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsCancelling(false);
    }
  };

  const filteredUnits = allUnits.filter((u: GrnUnitBriefDto) => {
    if (!barcodeFilter.trim()) return true;
    const q = barcodeFilter.toLowerCase();
    return (
      u.unitBarcode.toLowerCase().includes(q) ||
      (u.productName && u.productName.toLowerCase().includes(q)) ||
      (u.sku && u.sku.toLowerCase().includes(q))
    );
  });

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      <RetailInventorySubNav />

      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/inventory/grn')}
            className="h-8 gap-1.5 text-xs rounded-xl"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to GRNs
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                {grn.grnNumber}
              </h1>
              <Badge
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                  grn.status === 'CONFIRMED'
                    ? 'bg-emerald-100 text-emerald-800'
                    : grn.status === 'DRAFT'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {grn.status}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Goods Received Note • Received on {grn.receivedDate}
            </p>
          </div>
        </div>

        {/* Action Controls for DRAFT status */}
        {grn.status === 'DRAFT' && (
          <div className="flex items-center gap-2">
            {canCancel && !showCancelPrompt && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCancelPrompt(true)}
                className="h-8 text-xs text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl"
              >
                Cancel Draft
              </Button>
            )}
            {canConfirm && (
              <Button
                size="sm"
                onClick={handleConfirm}
                disabled={isConfirming}
                className="h-8 text-xs bg-[#70204F] hover:bg-[#5A1A40] text-white gap-1.5 rounded-xl shadow-xs"
              >
                {isConfirming ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Confirm & Receive Stock
              </Button>
            )}
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2 text-rose-700 text-xs">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Cancellation Prompt Modal */}
      {showCancelPrompt && (
        <Card className="p-4 bg-rose-50/70 border-rose-200 rounded-2xl space-y-3 animate-in fade-in-0 duration-150">
          <div className="flex items-center gap-2 text-rose-900 font-bold text-xs">
            <XCircle className="h-4 w-4 text-rose-600" />
            Cancel Draft GRN
          </div>
          <p className="text-xs text-rose-700">
            Please enter a justification for cancelling this draft receipt:
          </p>
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Supplier delivered wrong shipment / duplicate entry"
            className="w-full text-xs rounded-xl border border-rose-200 bg-white px-3 py-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-rose-500"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCancelPrompt(false)}
              className="text-xs h-7"
            >
              Back
            </Button>
            <Button
              size="sm"
              onClick={handleCancel}
              disabled={isCancelling}
              className="text-xs h-7 bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isCancelling ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
              Confirm Cancellation
            </Button>
          </div>
        </Card>
      )}

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Supplier
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900 truncate">
            {grn.supplier?.name || 'N/A'}
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
            <Building2 className="h-3 w-3" />
            Code: {grn.supplier?.supplierCode}
          </div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Total Valuation
          </div>
          <div className="mt-1 text-base font-black text-[#70204F]">
            LKR {Number(grn.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Bill #: {grn.supplierInvoiceNumber ? String(grn.supplierInvoiceNumber) : 'None'}
          </div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Total Quantity
          </div>
          <div className="mt-1 text-base font-black text-slate-900">
            {totalQuantity} units
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Across {grn.items?.length || 0} line items
          </div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Serialized Retail Units
          </div>
          <div className="mt-1 text-base font-black text-purple-700 flex items-center gap-1.5">
            <Barcode className="h-4 w-4" />
            {retailUnitsCount} Barcodes
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Structured Code 128
          </div>
        </Card>
      </div>

      {/* Received Items Table */}
      <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Package className="h-4 w-4 text-[#70204F]" />
            Received Line Items ({grn.items?.length || 0})
          </h2>
          <span className="text-xs text-slate-500 font-medium">Branch: {grn.branchId}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">Product / SKU</th>
                <th className="px-4 py-2.5">Allocation</th>
                <th className="px-4 py-2.5 text-right">Qty</th>
                <th className="px-4 py-2.5 text-right">Unit Cost</th>
                <th className="px-4 py-2.5 text-right">Total Cost</th>
                <th className="px-4 py-2.5">Batch & Expiry</th>
                <th className="px-4 py-2.5 text-center">Barcodes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(grn.items || []).map((item: GrnItemResponseDto, idx: number) => (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3 text-slate-400 font-mono text-[11px]">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <div className="font-bold text-slate-900">{item.product?.name}</div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2">
                      <span>SKU: {item.product?.sku}</span>
                      {item.product?.brandName && <span>• {String(item.product.brandName)}</span>}
                      {item.product?.sellingPrice != null && (
                        <span>• Sell: LKR {Number(item.product.sellingPrice).toLocaleString()}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        item.inventoryType === 'RETAIL'
                          ? 'bg-purple-100 text-purple-800'
                          : item.inventoryType === 'DAY_TO_DAY'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.inventoryType}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-black text-slate-900">
                    {item.quantityReceived}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700">
                    LKR {item.unitCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                    LKR {item.totalCost.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-[11px]">
                    <div>{item.batchCode ? `Lot: ${item.batchCode}` : '—'}</div>
                    <div className="text-slate-400 text-[10px]">
                      {item.expiryDate ? `Exp: ${item.expiryDate}` : 'No Expiry'}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {item.inventoryType === 'RETAIL' && grn.status === 'CONFIRMED' ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handlePrintLineItems(item.id)}
                        className="h-7 text-[11px] text-[#70204F] hover:bg-[#70204F]/10 gap-1 rounded-lg"
                      >
                        <Printer className="h-3 w-3" />
                        Print ({item.unitCount || item.quantityReceived})
                      </Button>
                    ) : item.inventoryType === 'RETAIL' ? (
                      <span className="text-[10px] text-slate-400">Mint on Confirm</span>
                    ) : (
                      <span className="text-[10px] text-slate-400">Quantity Stock</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* CONFIRMED: Serialized Unit Barcode Center */}
      {grn.status === 'CONFIRMED' && retailUnitsCount > 0 && (
        <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <Barcode className="h-4 w-4 text-[#70204F]" />
                  Serialized Unit Barcodes ({retailUnitsCount})
                </h2>
                <Badge className="bg-purple-100 text-purple-800 text-[10px] font-bold">
                  Code 128 D-029 Structured
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Physical unit identities generated atomically for thermal roll (50×30mm / 40×25mm) and sheet printing
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                onClick={handlePrintAll}
                className="bg-[#70204F] hover:bg-[#5A1A40] text-white text-xs h-9 gap-2 rounded-xl shadow-xs"
              >
                <Printer className="h-4 w-4" />
                Print All ({retailUnitsCount}) Barcodes
              </Button>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={barcodeFilter}
              onChange={(e) => setBarcodeFilter(e.target.value)}
              placeholder="Search by barcode, product name, or SKU..."
              className="text-xs rounded-xl border border-slate-200 px-3 py-2 w-full max-w-sm focus:outline-none focus:ring-1 focus:ring-[#70204F]"
            />
            <span className="text-xs text-slate-400">
              Showing {filteredUnits.length} of {retailUnitsCount} units
            </span>
          </div>

          {/* Barcode Grid / List */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredUnits.slice(0, 60).map((u: GrnUnitBriefDto) => (
              <div
                key={u.id}
                className="p-3 bg-slate-50/70 border border-slate-200 rounded-xl flex items-center justify-between hover:border-slate-300 transition-colors"
              >
                <div className="space-y-1">
                  <div className="font-mono text-xs font-bold text-[#70204F]">
                    {u.unitBarcode}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-800 truncate max-w-[200px]">
                    {u.productName}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span>{u.sku}</span>
                    {u.sellingPrice != null && (
                      <span className="font-bold text-slate-700">
                        LKR {Number(u.sellingPrice).toLocaleString()}
                      </span>
                    )}
                    <span className="text-amber-700 font-bold bg-amber-50 px-1.5 py-0.2 rounded">
                      {u.lifecycle}
                    </span>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handlePrintSingle(u)}
                  className="h-8 w-8 p-0 rounded-lg text-slate-600 hover:text-[#70204F]"
                  title="Print Single Barcode"
                >
                  <Printer className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>

          {filteredUnits.length > 60 && (
            <div className="text-center text-xs text-slate-500 pt-2">
              Showing first 60 of {filteredUnits.length} units. Click "Print All" to print complete batch.
            </div>
          )}
        </Card>
      )}

      {/* Barcode Print Modal Integration */}
      <BarcodePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        items={printItems}
        defaultSize="50x30"
      />
    </div>
  );
};
