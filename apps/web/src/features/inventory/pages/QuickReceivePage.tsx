import * as React from 'react';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  PackagePlus,
  Plus,
  Printer,
  CheckCircle2,
  AlertCircle,
  FileCheck2,
  X,
} from 'lucide-react';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { BarcodePrintModal, PrintableBarcodeItem } from '../components/BarcodePrintModal';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import type { ProductResponseDto } from '@/generated/api/model';

type ReceiveRow = {
  id: string;
  receiveNumber: string;
  productId: string;
  product?: {
    id: string;
    sku: string;
    name: string;
    sellingPrice: number;
    categoryName?: string | null;
    brandName?: string | null;
    variantName?: string | null;
  };
  status: 'DRAFT' | 'POSTED';
  quantity: number;
  unitCost?: number | null;
  batchCode?: string | null;
  expiryDate?: string | null;
  branchId: string;
  receivedDate: string;
  notes?: string | null;
  movementId?: string | null;
  unitCount?: number;
  units?: Array<{
    id: string;
    unitCode: string;
    unitBarcode: string;
    unitSequence?: number;
    lifecycle: string;
    sellingPrice?: number;
    productName?: string;
  }>;
  postedAt?: string | null;
  createdAt: string;
};

export const QuickReceivePage: React.FC = () => {
  const [rows, setRows] = React.useState<ReceiveRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [message, setMessage] = React.useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Form states
  const [showForm, setShowForm] = React.useState(false);
  const [productId, setProductId] = React.useState('');
  const [quantity, setQuantity] = React.useState(1);
  const [unitCost, setUnitCost] = React.useState('');
  const [batchCode, setBatchCode] = React.useState('');
  const [expiryDate, setExpiryDate] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Post confirmation modal
  const [postConfirmEntry, setPostConfirmEntry] = React.useState<ReceiveRow | null>(null);
  const [postReason, setPostReason] = React.useState('Authorized quick retail stock receipt');
  const [isPosting, setIsPosting] = React.useState(false);

  // Print modal state
  const [isPrintModalOpen, setIsPrintModalOpen] = React.useState(false);
  const [printItems, setPrintItems] = React.useState<PrintableBarcodeItem[]>([]);

  const canCreate = usePermission('quick_stock_receive.create');
  const canPost = usePermission('quick_stock_receive.post');

  // Load retail products
  const { data: productsData } = useProductsControllerFindAll({ limit: 100, isActive: true });
  const rawProductItems: ProductResponseDto[] =
    productsData?.items ?? (productsData as any)?.data?.items ?? [];
  const products = rawProductItems.filter((p) => p.productType === 'RETAIL');

  const selectedProduct = products.find((p) => p.id === productId) as ProductResponseDto | undefined;

  React.useEffect(() => {
    if (selectedProduct?.costPrice != null) {
      setUnitCost(String(selectedProduct.costPrice));
    }
  }, [selectedProduct]);

  const loadRows = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await customAxiosInstance<{ items: ReceiveRow[]; total: number }>({
        url: '/api/v1/quick-stock-receive',
        method: 'GET',
        params: { page: 1, limit: 50 },
      });
      setRows(res.items ?? []);
    } catch (e: any) {
      setMessage({ text: e.response?.data?.message ?? e.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadRows();
  }, [loadRows]);

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || quantity < 1) {
      setMessage({ text: 'Please select a product and enter a positive quantity.', type: 'error' });
      return;
    }
    setIsSubmitting(true);
    setMessage(null);
    try {
      const row = await customAxiosInstance<{ id: string; receiveNumber: string }>({
        url: '/api/v1/quick-stock-receive',
        method: 'POST',
        data: {
          productId,
          quantity: Number(quantity),
          unitCost: unitCost ? Number(unitCost) : undefined,
          batchCode: batchCode.trim() || undefined,
          expiryDate: expiryDate ? new Date(expiryDate).toISOString() : undefined,
          notes: notes.trim() || undefined,
        },
      });
      setMessage({ text: `Draft ${row.receiveNumber} created successfully.`, type: 'success' });
      setShowForm(false);
      setProductId('');
      setQuantity(1);
      setUnitCost('');
      setBatchCode('');
      setExpiryDate('');
      setNotes('');
      invalidateQueriesByDomain({ inventory: true, products: true });
      await loadRows();
    } catch (e: any) {
      setMessage({ text: e.response?.data?.message ?? e.message, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postConfirmEntry) return;
    if (!postReason.trim()) {
      setMessage({ text: 'Reason is required to post quick receive.', type: 'error' });
      return;
    }
    setIsPosting(true);
    setMessage(null);
    try {
      const posted = await customAxiosInstance<ReceiveRow>({
        url: `/api/v1/quick-stock-receive/${postConfirmEntry.id}/post`,
        method: 'POST',
        data: { reason: postReason.trim() },
      });
      setMessage({
        text: `Posted ${posted.receiveNumber} successfully! Serialized unit barcodes minted.`,
        type: 'success',
      });
      setPostConfirmEntry(null);
      invalidateQueriesByDomain({ inventory: true, products: true });
      await loadRows();

      // Open print modal immediately for convenience!
      if (posted.units && posted.units.length > 0) {
        setPrintItems(
          posted.units.map((u) => ({
            barcode: u.unitBarcode || u.unitCode,
            title: 'HAIR AVENUE',
            subtitle: posted.product?.name,
            price: posted.product?.sellingPrice,
            unitCode: u.unitCode,
            sku: posted.product?.sku,
            productName: posted.product?.name,
          }))
        );
        setIsPrintModalOpen(true);
      }
    } catch (e: any) {
      setMessage({ text: e.response?.data?.message ?? e.message, type: 'error' });
    } finally {
      setIsPosting(false);
    }
  };

  const handlePrintEntryUnits = async (entry: ReceiveRow) => {
    try {
      const full = await customAxiosInstance<ReceiveRow>({
        url: `/api/v1/quick-stock-receive/${entry.id}`,
        method: 'GET',
      });
      if (full.units && full.units.length > 0) {
        setPrintItems(
          full.units.map((u) => ({
            barcode: u.unitBarcode || u.unitCode,
            title: 'HAIR AVENUE',
            subtitle: full.product?.name,
            price: full.product?.sellingPrice,
            unitCode: u.unitCode,
            sku: full.product?.sku,
            productName: full.product?.name,
          }))
        );
        setIsPrintModalOpen(true);
      } else {
        setMessage({ text: 'No serialized units available for this entry.', type: 'error' });
      }
    } catch (e: any) {
      setMessage({ text: e.response?.data?.message ?? e.message, type: 'error' });
    }
  };

  return (
    <div className="flex flex-col gap-5 p-4 md:p-6 max-w-7xl mx-auto">
      <RetailInventorySubNav />

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PackagePlus className="h-6 w-6 text-[#70204F]" />
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Quick Stock Receive</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Receive additional retail stock without requiring Supplier or GRN overhead. Automatically mints continuous unit sequences and barcodes.
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => setShowForm((prev) => !prev)}
            className="bg-[#70204F] hover:bg-[#5a1a3f] text-white flex items-center gap-1.5 text-sm shadow-sm"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'Close Form' : 'New Quick Receive'}
          </Button>
        )}
      </div>

      {/* Notification Message */}
      {message && (
        <div
          className={`flex items-center gap-2 rounded-lg p-3 text-sm border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-red-50 text-red-700 border-red-200'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* New Quick Receive Form Card */}
      {showForm && (
        <Card className="p-5 border-[#EBDDE8] bg-white shadow-sm rounded-xl animate-in fade-in duration-150">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-800">
              <PackagePlus className="h-4 w-4 text-[#70204F]" />
              <span>Create Quick Stock Receive Draft</span>
            </div>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600 p-1">
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveDraft} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Product */}
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Product <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-slate-800 focus:outline-none"
                >
                  <option value="">Select a RETAIL Product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      [{p.sku}] {p.name} {p.brand ? `• ${p.brand}` : ''} (Rs. {Number(p.sellingPrice).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Quantity <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={5000}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none font-bold text-center"
                />
              </div>

              {/* Unit Cost */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Unit Purchase Cost (Rs.)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="e.g. 2500.00"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none"
                />
              </div>

              {/* Batch Code */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Batch Code <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. BATCH-2026-01"
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none font-mono"
                />
              </div>

              {/* Expiry Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Expiry Date <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none"
                />
              </div>

              {/* Notes */}
              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Notes / Reference <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Notes on receiving condition, courier, or stock batch..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !productId}
                className="bg-[#70204F] hover:bg-[#5a1a3f] text-white"
              >
                {isSubmitting ? 'Saving Draft...' : 'Save Receive Draft'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Quick Receive List Table */}
      <Card className="overflow-x-auto border-slate-200 shadow-sm rounded-xl">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Product</th>
              <th className="p-3 text-center">Qty</th>
              <th className="p-3 text-right">Unit Cost</th>
              <th className="p-3">Batch / Expiry</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3">Received Date</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  Loading receiving entries...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-400">
                  No quick stock receive entries recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="p-3 font-mono font-bold text-slate-800">
                    <span className="bg-slate-100 border border-slate-200 px-2 py-0.5 rounded text-[11px]">
                      {r.receiveNumber}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-slate-800">{r.product?.name || 'Retail Product'}</div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      SKU: {r.product?.sku || '—'} {r.product?.brandName ? `• ${r.product.brandName}` : ''}
                    </div>
                  </td>
                  <td className="p-3 text-center font-bold text-slate-800 font-mono text-sm">
                    {r.quantity}
                  </td>
                  <td className="p-3 text-right font-mono text-slate-700">
                    {r.unitCost != null
                      ? `Rs. ${Number(r.unitCost).toLocaleString('en-LK', { minimumFractionDigits: 2 })}`
                      : '—'}
                  </td>
                  <td className="p-3 text-slate-600 font-mono text-[11px]">
                    <div>{r.batchCode ? `B: ${r.batchCode}` : '—'}</div>
                    {r.expiryDate && (
                      <div className="text-[10px] text-slate-500">Exp: {r.expiryDate}</div>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <Badge
                      className={
                        r.status === 'POSTED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold text-[10px]'
                          : 'bg-amber-50 text-amber-700 border-amber-300 font-semibold text-[10px]'
                      }
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-slate-600">{r.receivedDate}</td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {r.status === 'DRAFT' && canPost && (
                        <Button
                          size="sm"
                          onClick={() => {
                            setPostConfirmEntry(r);
                            setPostReason('Authorized quick retail stock receipt');
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white h-7 px-2.5 text-xs font-semibold shadow-xs"
                        >
                          Post & Mint
                        </Button>
                      )}

                      {r.status === 'POSTED' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handlePrintEntryUnits(r)}
                          className="h-7 px-2.5 text-xs text-slate-700 flex items-center gap-1.5"
                          title="Print Unit Barcodes"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Print Barcodes
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      {/* Post Confirmation Modal */}
      {postConfirmEntry && (
        <AppModalPortal isOpen={!!postConfirmEntry}>
          <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-emerald-50/50">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="h-5 w-5 text-emerald-700" />
                  <h3 className="text-base font-bold text-slate-800">Confirm & Post Receive</h3>
                </div>
                <button
                  onClick={() => setPostConfirmEntry(null)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmPost} className="p-6 space-y-4">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Posting <strong>{postConfirmEntry.receiveNumber}</strong> will atomically mint{' '}
                  <span className="font-bold text-slate-900">{postConfirmEntry.quantity}</span> physical units with unique Code 128 barcodes, generate stock ledger movement, and update physical on-hand quantity.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Authorization Reason <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={postReason}
                    onChange={(e) => setPostReason(e.target.value)}
                    placeholder="e.g. Authorized stock delivery from Moratuwa supplier"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPostConfirmEntry(null)}
                    disabled={isPosting}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isPosting || !postReason.trim()}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                  >
                    {isPosting ? 'Posting & Minting...' : 'Confirm Post'}
                  </Button>
                </div>
              </form>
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
