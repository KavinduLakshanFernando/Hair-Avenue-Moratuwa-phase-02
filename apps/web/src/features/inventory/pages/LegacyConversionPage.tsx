import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RotateCcw,
  Package,
  Layers,
  Tag,
  Boxes,
  Barcode,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  ClipboardCheck,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';

type Eligibility = {
  productId: string;
  sku: string;
  name: string;
  currentStock: number;
  movementCount: number;
  unitCount: number;
  serializationMode: string;
  suggestedCost?: number | null;
  costUncertain: boolean;
  eligible: boolean;
  warnings: string[];
};

type MigrationBatch = {
  id: string;
  batchNumber: string;
  status: string;
  resolvedQuantity: number;
};

const STEPS = [
  { id: 0, label: 'Select Product' },
  { id: 1, label: 'Review Eligibility' },
  { id: 2, label: 'Physical Count' },
  { id: 3, label: 'Batch Preview' },
  { id: 4, label: 'Completion' },
];

export const LegacyConversionPage: React.FC = () => {
  const navigate = useNavigate();
  const [step, setStep] = React.useState(0);
  const [productId, setProductId] = React.useState('');
  const [eligibility, setEligibility] = React.useState<Eligibility | null>(null);
  const [physicalCount, setPhysicalCount] = React.useState('');
  const [batch, setBatch] = React.useState<MigrationBatch | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmed, setConfirmed] = React.useState<MigrationBatch | null>(null);

  const { data: productsData } = useProductsControllerFindAll({ limit: 100 });
  const retailProducts = (productsData?.items ?? []).filter(
    (p) => p.productType === 'RETAIL' && p.currentStock > 0,
  );

  const selectedProduct = retailProducts.find((p) => p.id === productId);

  // Auto-select first retail product with stock if not yet selected
  React.useEffect(() => {
    if (!productId && retailProducts.length > 0) {
      setProductId(retailProducts[0].id);
    }
  }, [productId, retailProducts]);

  const loadEligibility = async () => {
    if (!productId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<Eligibility>({
        url: `/api/v1/retail-stock-migration/eligibility/${productId}`,
        method: 'GET',
      });
      setEligibility(res);
      setPhysicalCount(String(res.currentStock));
      setStep(1);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message);
    } finally {
      setLoading(false);
    }
  };

  const createPreview = async () => {
    if (!eligibility) return;
    const count = Number(physicalCount);
    if (!Number.isInteger(count) || count !== eligibility.currentStock) {
      setError('Physical count must match system on-hand before migration. Reconcile variances first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<MigrationBatch>({
        url: '/api/v1/retail-stock-migration/preview',
        method: 'POST',
        data: {
          productId: eligibility.productId,
          physicalCount: count,
          costSnapshot: eligibility.suggestedCost ?? undefined,
        },
      });
      setBatch(res);
      setStep(3);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message);
    } finally {
      setLoading(false);
    }
  };

  const executeMigration = async () => {
    if (!batch) return;
    const reason = window.prompt(
      'Irreversible legacy conversion — enter authorization reason (min 10 chars):',
      'Authorized legacy serialized inventory cutover per D-029',
    );
    if (!reason?.trim() || reason.trim().length < 10) {
      setError('A detailed authorization reason is required.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<MigrationBatch>({
        url: `/api/v1/retail-stock-migration/batches/${batch.id}/confirm`,
        method: 'POST',
        data: { reason: reason.trim() },
      });
      setConfirmed(res);
      setStep(4);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message);
    } finally {
      setLoading(false);
    }
  };

  // Metrics
  const totalLegacyStock = retailProducts.reduce((sum, p) => sum + (p.currentStock || 0), 0);

  // Barcode format calculation preview
  const previewStock = selectedProduct ? selectedProduct.currentStock : 100;
  const skuPrefix = selectedProduct?.sku || 'HA-OIL-100';
  const firstBarcode = `${skuPrefix.replace(/[^a-zA-Z0-9]/g, '')}-0001`;
  const lastBarcode = `${skuPrefix.replace(/[^a-zA-Z0-9]/g, '')}-${String(previewStock).padStart(4, '0')}`;

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      {/* Sub-Navigation */}
      <RetailInventorySubNav />

      {/* Header matching Reference Design */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-pink-100/70 text-[#70204F] rounded-2xl flex-shrink-0 shadow-sm mt-0.5">
            <RotateCcw className="h-6 w-6 text-[#70204F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Legacy Stock Conversion</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Convert legacy quantity-based inventory into individual serialized unit barcodes with unique tracking without double-counting on-hand stock.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={() => {
            setStep(0);
            setBatch(null);
            setConfirmed(null);
            setEligibility(null);
          }}
          className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3.5 py-2.5 h-auto shadow-sm flex items-center gap-1.5 transition-all"
        >
          <RotateCcw className="h-4 w-4 text-slate-500" />
          <span>Reset Wizard</span>
        </Button>
      </div>

      {/* 4 KPI Stat Cards matching Product Categories Page */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-pink-50 border border-pink-100 text-[#70204F] flex items-center justify-center flex-shrink-0">
            <Package className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Eligible Products</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{retailProducts.length}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-purple-50 border border-purple-100 text-purple-700 flex items-center justify-center flex-shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Legacy Stock on Hand</div>
            <div className="text-2xl font-black text-purple-800 mt-0.5">{totalLegacyStock}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Barcode className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Target Serialization</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">D-029</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Wizard Stage</div>
            <div className="text-2xl font-black text-slate-800 mt-0.5">{STEPS[step]?.label || 'Select'}</div>
          </div>
        </Card>
      </div>

      {/* Stepped Wizard Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          {STEPS.map((s, index) => {
            const isCurrent = step === s.id;
            const isPast = step > s.id;

            return (
              <React.Fragment key={s.id}>
                <div className="flex items-center gap-2.5">
                  <div
                    className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isCurrent
                        ? 'bg-[#70204F] text-white shadow-sm'
                        : isPast
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'border border-slate-200 text-slate-400 bg-slate-50'
                    }`}
                  >
                    {isPast ? '✓' : s.id + 1}
                  </div>
                  <span
                    className={`text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'text-[#70204F]'
                        : isPast
                        ? 'text-slate-800'
                        : 'text-slate-400 font-medium'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div className="flex-1 mx-3 h-0.5 bg-slate-100 max-w-[80px]" />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-red-50 p-4 text-xs font-semibold text-red-700 border border-red-200 shadow-2xs">
          <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Main 2-Column Grid matching Reference Design */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Step Form & Selected Product Preview */}
        <div className="lg:col-span-7 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#70204F]" />
                <h3 className="text-base font-bold text-slate-900">
                  {step === 0 && 'Step 1: Select Product'}
                  {step === 1 && 'Step 2: Review Eligibility'}
                  {step === 2 && 'Step 3: Confirm Physical Count'}
                  {step === 3 && 'Step 4: Batch Preview & Confirmation'}
                  {step === 4 && 'Conversion Complete'}
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Choose a retail product that still uses quantity (legacy) stock and has stock on hand to convert.
              </p>
            </div>

            {/* Product Select Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Retail Product *</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                disabled={step > 0}
                className="w-full rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#70204F] focus:outline-none shadow-2xs"
              >
                {retailProducts.length === 0 ? (
                  <option value="">No retail products with stock available</option>
                ) : (
                  retailProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Stock: {p.currentStock}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Product Preview Card */}
            {selectedProduct && (
              <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center gap-4 shadow-2xs">
                {/* Thumbnail */}
                <div className="h-20 w-20 rounded-2xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F] shadow-2xs overflow-hidden">
                  <Package className="h-9 w-9 text-[#70204F]/70" />
                </div>

                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-slate-900">{selectedProduct.name}</span>
                    <span className="inline-block bg-pink-100 text-[#70204F] border border-pink-200 font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                      RETAIL SKU: {selectedProduct.sku}
                    </span>
                  </div>

                  {/* Metadata Row */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Category:{' '}
                        <strong className="text-slate-800">
                          {(selectedProduct as any)?.category?.name ||
                            (selectedProduct as any)?.categoryName ||
                            'Retail'}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Brand:{' '}
                        <strong className="text-slate-800">
                          {(selectedProduct as any)?.retailBrand?.name ||
                            (selectedProduct as any)?.brand ||
                            'Hair Avenue'}
                        </strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Boxes className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Current Stock:{' '}
                        <strong className="text-slate-800">{selectedProduct.currentStock}</strong>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 0 Action Button */}
            {step === 0 && (
              <Button
                disabled={!productId || loading}
                onClick={loadEligibility}
                className="w-full bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-sm py-3.5 rounded-xl h-auto flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Continue to Review →
              </Button>
            )}

            {/* Step 1: Review Eligibility */}
            {step === 1 && eligibility && (
              <div className="space-y-4 pt-2">
                <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl space-y-2 text-xs">
                  <div className="font-bold text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Product Eligibility Verified
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-slate-700">
                    <div>
                      System On-Hand: <strong className="font-mono">{eligibility.currentStock}</strong>
                    </div>
                    <div>
                      Recorded Movements:{' '}
                      <strong className="font-mono">{eligibility.movementCount}</strong>
                    </div>
                    <div>
                      Existing Serialized Units:{' '}
                      <strong className="font-mono">{eligibility.unitCount}</strong>
                    </div>
                    <div>
                      Serialization Mode:{' '}
                      <strong className="font-mono">{eligibility.serializationMode}</strong>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(0)}
                    className="border-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl h-auto"
                  >
                    ← Back
                  </Button>
                  <Button
                    onClick={() => setStep(2)}
                    className="flex-1 bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-sm py-3.5 rounded-xl h-auto shadow-sm"
                  >
                    Verify Physical Count →
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Physical Count Input */}
            {step === 2 && eligibility && (
              <div className="space-y-4 pt-2">
                <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-xl space-y-2 text-xs">
                  <div className="font-bold text-amber-800 flex items-center gap-1.5">
                    <ClipboardCheck className="h-4 w-4 text-amber-600" />
                    Enter Physical Stock Count
                  </div>
                  <p className="text-slate-600">
                    Enter the counted physical bottles on shelf. Must match system on-hand (
                    {eligibility.currentStock}).
                  </p>
                  <input
                    type="number"
                    value={physicalCount}
                    onChange={(e) => setPhysicalCount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-mono font-bold text-slate-800 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="border-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl h-auto"
                  >
                    ← Back
                  </Button>
                  <PermissionGate permission="inventory.migrate_legacy.preview">
                    <Button
                      disabled={loading}
                      onClick={createPreview}
                      className="flex-1 bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-sm py-3.5 rounded-xl h-auto flex items-center justify-center gap-2 shadow-sm"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      Generate Conversion Preview →
                    </Button>
                  </PermissionGate>
                </div>
              </div>
            )}

            {/* Step 3: Confirm Conversion */}
            {step === 3 && batch && (
              <div className="space-y-4 pt-2">
                <div className="p-4 bg-purple-50/50 border border-purple-100 rounded-xl space-y-2 text-xs">
                  <div className="font-bold text-purple-900">
                    Preview Batch: {batch.batchNumber}
                  </div>
                  <p className="text-slate-600">
                    Will mint {batch.resolvedQuantity} unverified individual units. Existing inventory
                    stock quantity will be preserved without double-counting.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(2)}
                    className="border-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl h-auto"
                  >
                    ← Back
                  </Button>
                  <PermissionGate permission="inventory.migrate_legacy.execute">
                    <Button
                      disabled={loading}
                      onClick={executeMigration}
                      className="flex-1 bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-sm py-3.5 rounded-xl h-auto flex items-center justify-center gap-2 shadow-sm"
                    >
                      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      Confirm Conversion & Mint Barcodes
                    </Button>
                  </PermissionGate>
                </div>
              </div>
            )}

            {/* Step 4: Result */}
            {step === 4 && confirmed && (
              <div className="space-y-4 pt-2">
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2 text-xs">
                  <div className="font-bold text-emerald-800 text-sm flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Conversion Completed ({confirmed.batchNumber})
                  </div>
                  <p className="text-slate-700">
                    Successfully minted {confirmed.resolvedQuantity} serialized units. Current on-hand
                    stock remains exactly {confirmed.resolvedQuantity} (no double counting).
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    onClick={() => navigate('/inventory/units')}
                    className="flex-1 bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-xs py-3 rounded-xl h-auto"
                  >
                    View & Print Unit Barcodes
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStep(0);
                      setBatch(null);
                      setConfirmed(null);
                      setEligibility(null);
                    }}
                    className="border-slate-200 text-slate-700 font-semibold text-xs py-3 rounded-xl h-auto"
                  >
                    Convert Another Product
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (5 cols): Important Rules & Reminders */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <Info className="h-5 w-5 text-[#70204F]" />
              <h3 className="text-base font-bold text-slate-900">Important Rules & Reminders</h3>
            </div>

            {/* 3 Bullet Rule Items */}
            <div className="space-y-3.5 text-xs">
              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F]">
                  <Barcode className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">No Duplicate Stock</div>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    Conversion will not add extra stock. It only transforms the existing quantity into serialized units.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F]">
                  <ClipboardCheck className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Physical Count Required</div>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    You must perform and confirm a physical count to ensure the conversion matches the actual on-hand stock.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="h-8 w-8 rounded-xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F]">
                  <RefreshCw className="h-4 w-4" />
                </div>
                <div>
                  <div className="font-bold text-slate-900">Serialized Units Will Be Created</div>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    The system will generate unique unit barcodes for each unit based on your product's barcode sequence.
                  </p>
                </div>
              </div>
            </div>

            {/* Amber Alert Box */}
            <div className="p-4 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-1 shadow-2xs">
              <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>This Action Is Irreversible</span>
              </div>
              <p className="text-[11px] text-amber-900/80 leading-relaxed pl-6">
                Once converted, the stock will be managed as serialized units (individual units) and cannot be reverted to quantity stock.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Card: Conversion Preview */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#70204F]" />
            <h3 className="text-base font-bold text-slate-900">Conversion Preview</h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Here's what will happen after conversion based on the current stock and barcode sequence.
          </p>
        </div>

        {/* 3 Stat Tiles + 2 Barcode Preview inputs */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-1">
          {/* Tile 1: Current Stock */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-600 shadow-2xs">
              <Package className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-slate-400 uppercase">Current Stock (Quantity)</div>
              <div className="text-2xl font-black text-slate-900 mt-0.5">{previewStock}</div>
            </div>
          </div>

          {/* Tile 2: Serialized Units to Create */}
          <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white border border-emerald-200 flex items-center justify-center text-emerald-600 shadow-2xs">
              <Barcode className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-emerald-600 uppercase">Serialized Units to Create</div>
              <div className="text-2xl font-black text-emerald-700 mt-0.5">{previewStock}</div>
            </div>
          </div>

          {/* Tile 3: Final On-Hand */}
          <div className="p-4 bg-purple-50/50 rounded-2xl border border-purple-100 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white border border-purple-200 flex items-center justify-center text-purple-600 shadow-2xs">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-purple-600 uppercase">Final On-Hand (Serialized)</div>
              <div className="text-2xl font-black text-purple-700 mt-0.5">{previewStock}</div>
            </div>
          </div>

          {/* Expected First Barcode */}
          <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-center">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
              <span>Expected First Barcode</span>
              <Info className="h-3 w-3 text-slate-300" />
            </div>
            <div className="flex items-center gap-2 mt-1.5 p-2 bg-slate-50 rounded-xl border border-slate-100">
              <Barcode className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span className="font-mono font-bold text-xs text-slate-800 truncate">{firstBarcode}</span>
            </div>
          </div>

          {/* Expected Last Barcode */}
          <div className="p-3 bg-white rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col justify-center">
            <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
              <span>Expected Last Barcode</span>
              <Info className="h-3 w-3 text-slate-300" />
            </div>
            <div className="flex items-center gap-2 mt-1.5 p-2 bg-slate-50 rounded-xl border border-slate-100">
              <Barcode className="h-4 w-4 text-slate-400 flex-shrink-0" />
              <span className="font-mono font-bold text-xs text-slate-800 truncate">{lastBarcode}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
