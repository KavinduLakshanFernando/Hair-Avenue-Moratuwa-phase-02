import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Layers, Loader2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { customAxiosInstance } from '@/lib/axios';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import type { ProductResponseDto } from '@/generated/api/model';

type OpeningStockEntry = {
  id: string;
  entryNumber: string;
  productId: string;
  product?: { sku: string; name: string; sellingPrice: number };
  status: string;
  quantity: number;
  unitCost?: number | null;
  branchId: string;
  openingDate: string;
  createdAt: string;
};

export const OpeningStockPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedProductId = searchParams.get('productId') ?? '';
  const [entries, setEntries] = React.useState<OpeningStockEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [showForm, setShowForm] = React.useState(!!preselectedProductId);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmingId, setConfirmingId] = React.useState<string | null>(null);

  const [productId, setProductId] = React.useState(preselectedProductId);
  const [quantity, setQuantity] = React.useState(1);
  const [unitCost, setUnitCost] = React.useState('');
  const [batchCode, setBatchCode] = React.useState('');
  const [notes, setNotes] = React.useState('');

  const { data: productsData } = useProductsControllerFindAll({
    isActive: true,
    limit: 100,
  });
  const products = (productsData?.items ?? []).filter((p) => p.productType === 'RETAIL');

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await customAxiosInstance<{ items: OpeningStockEntry[] }>({
        url: '/api/v1/opening-stock-entries',
        method: 'GET',
        params: { page: 1, limit: 50 },
      });
      setEntries(res.items ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load entries');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  React.useEffect(() => {
    if (preselectedProductId) setProductId(preselectedProductId);
  }, [preselectedProductId]);

  const selectedProduct = products.find((p) => p.id === productId) as ProductResponseDto | undefined;

  React.useEffect(() => {
    if (selectedProduct?.costPrice != null) {
      setUnitCost(String(selectedProduct.costPrice));
    }
  }, [selectedProduct?.id, selectedProduct?.costPrice]);

  const saveDraft = async () => {
    if (!productId || quantity < 1) {
      setError('Select a RETAIL product and enter a positive quantity.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await customAxiosInstance({
        url: '/api/v1/opening-stock-entries',
        method: 'POST',
        data: {
          productId,
          quantity: Number(quantity),
          unitCost: unitCost ? Number(unitCost) : undefined,
          batchCode: batchCode.trim() || undefined,
          notes: notes.trim() || undefined,
        },
      });
      setShowForm(false);
      setBatchCode('');
      setNotes('');
      await load();
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? 'Save failed');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmEntry = async (id: string) => {
    const reason = window.prompt(
      'Confirm opening stock posting — enter authorization reason (required):',
      'Authorized opening stock confirmation',
    );
    if (!reason?.trim()) return;
    setConfirmingId(id);
    setError(null);
    try {
      await customAxiosInstance({
        url: `/api/v1/opening-stock-entries/${id}/confirm`,
        method: 'POST',
        data: { reason: reason.trim() },
      });
      await load();
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? 'Confirm failed');
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 md:p-6">
      <RetailInventorySubNav />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="icon" onClick={() => navigate('/inventory')} aria-label="Back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Opening Stock (Serialized)</h1>
            <p className="text-sm text-muted-foreground">
              One product per entry. Draft saves no units until you confirm.
            </p>
          </div>
        </div>
        <PermissionGate permission="opening_stock.create">
          <Button onClick={() => setShowForm((v) => !v)}>
            <Plus className="mr-2 h-4 w-4" />
            {showForm ? 'Hide form' : 'Add opening stock'}
          </Button>
        </PermissionGate>
      </div>

      {error && (
        <Card className="border-destructive/50 bg-destructive/5 p-3 text-sm text-destructive">{error}</Card>
      )}

      {showForm && (
        <Card className="p-4 md:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-medium">
            <Layers className="h-5 w-5" />
            New draft entry
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              Product (RETAIL)
              <select
                className="rounded-md border bg-background px-3 py-2"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                <option value="">Select product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Quantity
              <input
                type="number"
                min={1}
                className="rounded-md border bg-background px-3 py-2"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Purchase cost / unit
              <input
                type="number"
                step="0.01"
                className="rounded-md border bg-background px-3 py-2"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </label>
            {selectedProduct && (
              <div className="text-sm text-muted-foreground md:col-span-2">
                Selling price: Rs {selectedProduct.sellingPrice?.toLocaleString?.() ?? selectedProduct.sellingPrice}
              </div>
            )}
            <label className="flex flex-col gap-1 text-sm">
              Batch (optional)
              <input
                className="rounded-md border bg-background px-3 py-2"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              Notes
              <textarea
                className="min-h-[80px] rounded-md border bg-background px-3 py-2"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <Button disabled={submitting} onClick={saveDraft}>
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Save draft
            </Button>
          </div>
        </Card>
      )}

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b bg-muted/40 text-left text-xs uppercase text-muted-foreground">
              <th className="p-3">Reference</th>
              <th className="p-3">Product</th>
              <th className="p-3">Qty</th>
              <th className="p-3">Unit cost</th>
              <th className="p-3">Status</th>
              <th className="p-3">Created</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin" />
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  No opening stock entries yet.
                </td>
              </tr>
            ) : (
              entries.map((row) => (
                <tr key={row.id} className="border-b">
                  <td className="p-3 font-mono text-xs">{row.entryNumber}</td>
                  <td className="p-3">
                    <div className="font-medium">{row.product?.name ?? row.productId}</div>
                    <div className="text-xs text-muted-foreground">{row.product?.sku}</div>
                  </td>
                  <td className="p-3">{row.quantity}</td>
                  <td className="p-3">
                    {row.unitCost != null ? `Rs ${Number(row.unitCost).toLocaleString()}` : '—'}
                  </td>
                  <td className="p-3">
                    <Badge variant={row.status === 'CONFIRMED' ? 'default' : 'secondary'}>{row.status}</Badge>
                  </td>
                  <td className="p-3 text-xs">{new Date(row.createdAt).toLocaleString()}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        to={`/inventory/opening-stock/${row.id}`}
                        className="inline-flex h-8 items-center rounded-md border px-3 text-xs font-medium hover:bg-muted"
                      >
                        Details
                      </Link>
                      {row.status === 'DRAFT' && (
                        <PermissionGate permission="opening_stock.confirm">
                          <Button
                            size="sm"
                            disabled={confirmingId === row.id}
                            onClick={() => confirmEntry(row.id)}
                          >
                            {confirmingId === row.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <CheckCircle2 className="mr-1 h-4 w-4" />
                                Confirm
                              </>
                            )}
                          </Button>
                        </PermissionGate>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
};
