import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import {
  X,
  PackagePlus,
  Plus,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Building2,
  Calendar,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suppliersApi } from '@/features/suppliers/api/suppliers.api';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import {
  useGrnControllerCreate,
  useGrnControllerConfirm,
} from '@/generated/api/goods-received-notes-grn/goods-received-notes-grn';
import { GrnItemRow, GrnLineItemDraft } from './GrnItemRow';
import type { GrnResponseDto, ProductResponseDto } from '@/generated/api/model';

interface GrnCreateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (confirmedGrn?: GrnResponseDto) => void;
}

export const GrnCreateDialog: React.FC<GrnCreateDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [supplierId, setSupplierId] = React.useState<string>('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = React.useState<string>('');
  const [receivedDate, setReceivedDate] = React.useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [branchId] = React.useState<string>('MAIN');
  const [notes, setNotes] = React.useState<string>('');

  // AP Integration option
  const [createSupplierInvoice, setCreateSupplierInvoice] = React.useState<boolean>(false);
  const [supplierInvoiceDueDate, setSupplierInvoiceDueDate] = React.useState<string>('');

  // Line Items
  const [items, setItems] = React.useState<GrnLineItemDraft[]>([
    {
      tempId: 'line-1',
      productId: '',
      inventoryType: 'RETAIL',
      quantityReceived: 10,
      unitCost: 0,
      batchCode: '',
      expiryDate: '',
    },
  ]);

  const [isSubmitting, setIsSubmitting] = React.useState<boolean>(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Queries
  const { data: allSuppliers = [], isLoading: isLoadingSuppliers } = useQuery({
    queryKey: ['suppliers', 'active'],
    queryFn: () => suppliersApi.getSuppliers({ status: 'ACTIVE' }),
    enabled: isOpen,
  });

  const { data: productsData, isLoading: isLoadingProducts } = useProductsControllerFindAll({
    limit: 100,
    isActive: true,
  });

  const allProducts: ProductResponseDto[] =
    productsData?.items || (productsData as any)?.data?.items || [];

  // Mutations
  const createGrnMutation = useGrnControllerCreate();
  const confirmGrnMutation = useGrnControllerConfirm();

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        tempId: `line-${Date.now()}-${Math.random()}`,
        productId: '',
        inventoryType: 'RETAIL',
        quantityReceived: 10,
        unitCost: 0,
        batchCode: '',
        expiryDate: '',
      },
    ]);
  };

  const handleItemChange = (index: number, updated: GrnLineItemDraft) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = updated;
      return copy;
    });
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const totalQuantity = items.reduce((sum, item) => sum + (item.quantityReceived || 0), 0);
  const totalValuation = items.reduce(
    (sum, item) => sum + (item.quantityReceived || 0) * (item.unitCost || 0),
    0,
  );
  const serializedItemsCount = items
    .filter((i) => i.inventoryType === 'RETAIL')
    .reduce((sum, item) => sum + (item.quantityReceived || 0), 0);

  const handleSubmit = async (confirmImmediately: boolean) => {
    setErrorMessage(null);

    if (!supplierId) {
      setErrorMessage('Please select a supplier');
      return;
    }

    if (items.length === 0) {
      setErrorMessage('At least one item is required');
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.productId) {
        setErrorMessage(`Item #${i + 1} has no product selected`);
        return;
      }
      if (!it.quantityReceived || it.quantityReceived <= 0) {
        setErrorMessage(`Item #${i + 1} quantity must be greater than zero`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      // 1. Create Draft
      const draftResult = await createGrnMutation.mutateAsync({
        data: {
          supplierId,
          supplierInvoiceNumber: supplierInvoiceNumber.trim() || undefined,
          receivedDate,
          branchId,
          notes: notes.trim() || undefined,
          items: items.map((it) => ({
            productId: it.productId,
            inventoryType: it.inventoryType,
            quantityReceived: it.quantityReceived,
            unitCost: it.unitCost,
            batchCode: it.batchCode?.trim() || undefined,
            expiryDate: it.expiryDate || undefined,
            notes: it.notes?.trim() || undefined,
          })),
        },
      });

      invalidateQueriesByDomain({
        grns: true,
        products: true,
        suppliers: true,
        supplierInvoices: true,
      });

      if (confirmImmediately && draftResult.id) {
        const confirmedResult = await confirmGrnMutation.mutateAsync({
          id: draftResult.id,
          data: {
            idempotencyKey: `grn-confirm-${draftResult.id}-${Date.now()}`,
            createSupplierInvoice,
            supplierInvoiceDueDate: createSupplierInvoice ? supplierInvoiceDueDate || undefined : undefined,
          },
        });
        onSuccess(confirmedResult);
      } else {
        onSuccess(draftResult);
      }
      onClose();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save GRN';
      setErrorMessage(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AppModalPortal isOpen={isOpen}>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
        <div className="relative w-full max-w-5xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in-0 zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-[#70204F]/5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#70204F] text-white flex items-center justify-center shadow-xs">
                <PackagePlus className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  New Goods Received Note (GRN)
                </h2>
                <p className="text-xs text-slate-500">
                  Receive multi-product supplier shipments and generate serialized unit barcodes
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Form Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {errorMessage && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Header Form: Supplier, Invoice Ref, Dates */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-slate-50 border border-slate-200/80 rounded-xl">
              {/* Supplier Picker */}
              <div className="md:col-span-2 space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-[#70204F]" />
                  Supplier <span className="text-rose-500">*</span>
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  disabled={isSubmitting || isLoadingSuppliers}
                  className="w-full text-xs rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                >
                  <option value="">-- Choose Supplier --</option>
                  {allSuppliers.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.supplierCode}) {s.phone ? `• ${s.phone}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Supplier Invoice / Delivery Note Number */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-slate-500" />
                  Vendor Bill / DO #
                </label>
                <input
                  type="text"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="e.g. INV-2026-001"
                  className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>

              {/* Receiving Date */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  Received Date
                </label>
                <input
                  type="date"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>

              {/* Remarks / Delivery Note */}
              <div className="md:col-span-4 space-y-1">
                <label className="text-xs font-semibold text-slate-700">Remarks / Receiving Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="Optional delivery details, carrier, or storage bay..."
                  className="w-full text-xs rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>

            {/* Line Items Grid Header */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Received Items ({items.length})
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    • RETAIL items will generate unique serialized Code 128 barcodes
                  </span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleAddItem}
                  disabled={isSubmitting || isLoadingProducts}
                  className="text-xs h-8 border-dashed border-[#70204F]/40 text-[#70204F] hover:bg-[#70204F]/5 gap-1.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Line Item
                </Button>
              </div>

              {/* Column labels for desktop */}
              <div className="hidden sm:grid grid-cols-12 gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-2">
                <div className="col-span-4">Product / SKU</div>
                <div className="col-span-2">Allocation</div>
                <div className="col-span-1 text-right">Qty</div>
                <div className="col-span-2 text-right">Unit Cost (LKR)</div>
                <div className="col-span-2">Batch & Expiry</div>
                <div className="col-span-1 text-right">Subtotal</div>
              </div>

              {/* Item Rows */}
              <div className="space-y-2">
                {items.map((item, idx) => (
                  <GrnItemRow
                    key={item.tempId}
                    item={item}
                    index={idx}
                    allProducts={allProducts}
                    onChange={(updated) => handleItemChange(idx, updated)}
                    onRemove={() => handleRemoveItem(idx)}
                    canRemove={items.length > 1}
                    disabled={isSubmitting}
                  />
                ))}
              </div>
            </div>

            {/* Accounts Payable Integration Checkbox */}
            <div className="p-4 bg-purple-50/60 border border-purple-200/60 rounded-xl space-y-3">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createSupplierInvoice}
                  onChange={(e) => setCreateSupplierInvoice(e.target.checked)}
                  disabled={isSubmitting}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                />
                <div>
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#70204F]" />
                    Optionally create matching Accounts Payable Supplier Invoice
                  </div>
                  <div className="text-[11px] text-slate-500">
                    If checked, an authoritative bill record will be automatically created in Supplier Accounts Payable under the supplier's credit terms.
                  </div>
                </div>
              </label>

              {createSupplierInvoice && (
                <div className="pt-2 pl-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                      Invoice Due Date
                    </label>
                    <input
                      type="date"
                      value={supplierInvoiceDueDate}
                      onChange={(e) => setSupplierInvoiceDueDate(e.target.value)}
                      disabled={isSubmitting}
                      className="w-full text-xs rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer Summary & Action Buttons */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500">Total Items / Qty</div>
                <div className="text-xs font-bold text-slate-800">
                  {items.length} lines • {totalQuantity} units ({serializedItemsCount} serialized)
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500">Total Valuation</div>
                <div className="text-sm font-black text-[#70204F]">
                  LKR {totalValuation.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={isSubmitting}
                className="text-xs h-9"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSubmit(false)}
                disabled={isSubmitting}
                className="text-xs h-9 border-slate-300 text-slate-700"
              >
                {isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
                Save as Draft
              </Button>
              <Button
                type="button"
                onClick={() => handleSubmit(true)}
                disabled={isSubmitting}
                className="text-xs h-9 bg-[#70204F] hover:bg-[#5A1A40] text-white gap-1.5"
              >
                {isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                Confirm & Receive Stock
              </Button>
            </div>
          </div>
        </div>
      </div>
    </AppModalPortal>
  );
};
