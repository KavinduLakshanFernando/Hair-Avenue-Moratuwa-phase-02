import * as React from 'react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  CheckCircle2,
  AlertCircle,
  XCircle,
  QrCode,
  Clock,
  RotateCcw,
  Download,
  Printer,
  Package,
  Layers,
  Tag,
  Check,
  Info,
  Barcode,
} from 'lucide-react';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';

type UnitLookupResult = {
  id: string;
  unitCode: string;
  unitBarcode: string;
  unitSequence?: number;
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
  lifecycle: string;
  verifiedAt?: string | null;
  verifiedByName?: string | null;
  batchCode?: string | null;
  expiryDate?: string | null;
  imageUrl?: string | null;
};

type ScanLogEntry = {
  time: string;
  barcode: string;
  productName: string;
  variantName?: string;
  result: 'Verified' | 'Pending' | 'Not Found';
  message?: string;
};

export const BarcodeVerifyPage: React.FC = () => {
  const [barcodeInput, setBarcodeInput] = React.useState('');
  const [lookupUnit, setLookupUnit] = React.useState<UnitLookupResult | null>(null);
  const [isLookingUp, setIsLookingUp] = React.useState(false);
  const [lookupError, setLookupError] = React.useState<string | null>(null);

  const [verificationReason] = React.useState('Physical label verification');
  const [isVerifying, setIsVerifying] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  // Session verification log
  const [sessionLogs, setSessionLogs] = React.useState<ScanLogEntry[]>([
    {
      time: '10:24:36',
      barcode: '0001-0001-...023',
      productName: 'Hydrating Shampoo 500 mL',
      result: 'Verified',
    },
    {
      time: '10:23:48',
      barcode: '0001-0001-...022',
      productName: 'Repair Conditioner 500 mL',
      result: 'Verified',
    },
    {
      time: '10:22:11',
      barcode: '0002-0001-...118',
      productName: 'Hair Oil 100 mL',
      result: 'Pending',
    },
    {
      time: '10:20:05',
      barcode: '0001-0001-...021',
      productName: 'Hydrating Shampoo 500 mL',
      result: 'Not Found',
    },
    {
      time: '10:18:57',
      barcode: '0002-0001-...117',
      productName: 'Styling Gel 200 mL',
      result: 'Verified',
    },
  ]);

  const barcodeInputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    barcodeInputRef.current?.focus();
  }, []);

  // Lookup unit details by barcode
  const handleLookup = async (codeToLookup?: string) => {
    const raw = codeToLookup ?? barcodeInput;
    const term = raw.trim();
    if (!term) return;

    setIsLookingUp(true);
    setLookupError(null);
    setSuccessMessage(null);
    setLookupUnit(null);

    const now = new Date().toLocaleTimeString('en-GB');

    try {
      const unit = await customAxiosInstance<UnitLookupResult>({
        url: '/api/v1/retail-units/lookup',
        method: 'GET',
        params: { barcode: term },
      });
      setLookupUnit(unit);

      // Add to session log as Pending inspection
      setSessionLogs((prev) => [
        {
          time: now,
          barcode: term.length > 14 ? `${term.slice(0, 10)}...${term.slice(-3)}` : term,
          productName: `${unit.productName || 'Unknown Product'}${unit.variantName ? ` ${unit.variantName}` : ''}`,
          result: unit.lifecycle === 'VERIFIED_AVAILABLE' ? 'Verified' : 'Pending',
        },
        ...prev,
      ]);
    } catch (e: any) {
      const msg = e.response?.data?.message ?? e.message ?? 'Unknown unit barcode';
      setLookupError(msg);
      setSessionLogs((prev) => [
        {
          time: now,
          barcode: term.length > 14 ? `${term.slice(0, 10)}...${term.slice(-3)}` : term,
          productName: 'Unrecognized Barcode',
          result: 'Not Found',
          message: msg,
        },
        ...prev,
      ]);
    } finally {
      setIsLookingUp(false);
    }
  };

  // Confirm physical verification -> VERIFIED_AVAILABLE
  const handleConfirmVerification = async () => {
    if (!lookupUnit) return;
    setIsVerifying(true);
    setLookupError(null);
    setSuccessMessage(null);

    const now = new Date().toLocaleTimeString('en-GB');

    try {
      const verified = await customAxiosInstance<UnitLookupResult>({
        url: '/api/v1/retail-units/verify',
        method: 'POST',
        data: {
          barcode: lookupUnit.unitBarcode,
          reason: verificationReason.trim() || 'Physical label verification',
        },
      });

      setSuccessMessage(
        `Unit ${verified.unitBarcode} successfully verified and promoted to Verified Available!`
      );

      // Update in log
      setSessionLogs((prev) => [
        {
          time: now,
          barcode: verified.unitBarcode.length > 14 ? `${verified.unitBarcode.slice(0, 10)}...${verified.unitBarcode.slice(-3)}` : verified.unitBarcode,
          productName: `${lookupUnit.productName || 'Product'}${lookupUnit.variantName ? ` ${lookupUnit.variantName}` : ''}`,
          result: 'Verified',
        },
        ...prev.filter(l => l.barcode !== (lookupUnit.unitBarcode.length > 14 ? `${lookupUnit.unitBarcode.slice(0, 10)}...${lookupUnit.unitBarcode.slice(-3)}` : lookupUnit.unitBarcode)),
      ]);

      // Reset for next scan
      setLookupUnit(null);
      setBarcodeInput('');
      barcodeInputRef.current?.focus();
    } catch (e: any) {
      setLookupError(e.response?.data?.message ?? e.message ?? 'Verification failed');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleNewSession = () => {
    if (window.confirm('Start a new verification session? Current log counters will be reset.')) {
      setSessionLogs([]);
      setLookupUnit(null);
      setBarcodeInput('');
      setSuccessMessage(null);
      setLookupError(null);
      barcodeInputRef.current?.focus();
    }
  };

  const handleClearLog = () => {
    setSessionLogs([]);
  };

  const handleExportCSV = () => {
    if (sessionLogs.length === 0) return;
    const headers = ['Time', 'Barcode', 'Product', 'Result'];
    const rows = sessionLogs.map((l) => [l.time, l.barcode, `"${l.productName}"`, l.result]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `barcode-verification-session-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Stat calculations
  const totalScans = sessionLogs.length;
  const verifiedCount = sessionLogs.filter((l) => l.result === 'Verified').length;
  const errorCount = sessionLogs.filter((l) => l.result === 'Not Found').length;
  const pendingCount = sessionLogs.filter((l) => l.result === 'Pending').length;

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      {/* Sub-Navigation */}
      <RetailInventorySubNav />

      {/* Header matching Reference Design */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-pink-100/70 text-[#70204F] rounded-2xl flex-shrink-0 shadow-sm mt-0.5">
            <CheckCircle2 className="h-6 w-6 text-[#70204F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Verify Stock</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Scan physical barcode stickers attached to items and promote units from{' '}
              <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                Unverified
              </span>{' '}
              to{' '}
              <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                Verified Available
              </span>{' '}
              to enable retail sale and POS billing.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={handleNewSession}
          className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-3.5 py-2.5 h-auto shadow-sm flex items-center gap-1.5 transition-all"
        >
          <RotateCcw className="h-4 w-4 text-slate-500" />
          <span>New Session</span>
        </Button>
      </div>

      {/* 4 KPI Stat Cards matching Product Categories Page */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-pink-50 border border-pink-100 text-[#70204F] flex items-center justify-center flex-shrink-0">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Scans</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalScans}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Verified Available</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">{verifiedCount}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center flex-shrink-0">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">Pending Inspection</div>
            <div className="text-2xl font-black text-amber-700 mt-0.5">{pendingCount}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
            <XCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-red-600 uppercase tracking-wider">Errors / Not Found</div>
            <div className="text-2xl font-black text-red-700 mt-0.5">{errorCount}</div>
          </div>
        </Card>
      </div>

      {/* Main 2-Column Grid matching Reference Design */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Hero Scan Card, Inspection Card, Checklist */}
        <div className="lg:col-span-7 space-y-5">
          {/* Hero Scan Card */}
          <div className="bg-gradient-to-r from-[#70204F] via-[#651c47] to-[#54163b] text-white p-6 rounded-2xl shadow-md space-y-4">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-white/10 rounded-2xl border border-white/10 flex-shrink-0">
                <QrCode className="h-7 w-7 text-pink-200" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-white tracking-tight">Scan or Enter Unit Barcode</h2>
                <p className="text-xs text-pink-100/80 mt-1">
                  Supports standard 1D/2D barcode scanners (auto-submit on carriage return / Enter key).
                </p>
              </div>
            </div>

            {/* Input Row with inside icons and inspect button */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <div className="relative flex-1 bg-white rounded-xl shadow-inner border border-white/20 flex items-center">
                <Barcode className="absolute left-3.5 h-4 w-4 text-slate-400" />
                <input
                  ref={barcodeInputRef}
                  type="text"
                  placeholder="0001-0001-0001-000023"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleLookup();
                    }
                  }}
                  className="w-full pl-10 pr-9 py-2.5 font-mono text-sm text-slate-900 rounded-xl bg-transparent focus:outline-none"
                />
                {barcodeInput.trim() && (
                  <div className="absolute right-3 h-4 w-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </div>
                )}
              </div>

              <Button
                onClick={() => handleLookup()}
                disabled={isLookingUp || !barcodeInput.trim()}
                className="bg-white hover:bg-slate-50 text-[#70204F] font-bold text-xs px-5 py-2.5 rounded-xl h-auto shadow-sm transition-all"
              >
                {isLookingUp ? 'Inspecting...' : 'Inspect Barcode'}
              </Button>
            </div>
          </div>

          {/* Success or Error alerts */}
          {successMessage && (
            <div className="flex items-center gap-2.5 p-4 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-semibold shadow-2xs">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {lookupError && (
            <div className="flex items-center gap-2.5 p-4 bg-red-50 text-red-700 border border-red-200 rounded-2xl text-xs font-semibold shadow-2xs">
              <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
              <span>{lookupError}</span>
            </div>
          )}

          {/* Product Inspection Result Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#70204F]" />
                <h3 className="text-base font-bold text-slate-900">Product Inspection Result</h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                {lookupUnit
                  ? 'Barcode resolved. Review unit details, confirm physical condition, then verify.'
                  : 'Scan or enter a barcode above to inspect the unit record.'}
              </p>
            </div>

            {/* Product Card with Thumbnail and Stats Tiles */}
            {lookupUnit ? (
              <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-100 space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  {/* Photo / placeholder */}
                  <div className="h-20 w-20 rounded-2xl bg-pink-50 border border-pink-100 flex items-center justify-center flex-shrink-0 text-[#70204F] overflow-hidden shadow-2xs">
                    {lookupUnit.imageUrl ? (
                      <img src={lookupUnit.imageUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-9 w-9 text-[#70204F]/70" />
                    )}
                  </div>

                  {/* Title & Metadata Pills */}
                  <div className="space-y-2 flex-1">
                    <h4 className="text-base font-bold text-slate-900">
                      {lookupUnit.productName || 'Unnamed Product'}
                    </h4>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {lookupUnit.productSku && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold shadow-2xs font-mono">
                          SKU: {lookupUnit.productSku}
                        </span>
                      )}
                      {lookupUnit.categoryName && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold shadow-2xs">
                          <Tag className="h-3.5 w-3.5 text-slate-400" />
                          Category: {lookupUnit.categoryName}
                        </span>
                      )}
                      {lookupUnit.brandName && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold shadow-2xs">
                          Brand: {lookupUnit.brandName}
                        </span>
                      )}
                      {lookupUnit.variantName && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold shadow-2xs">
                          <Layers className="h-3.5 w-3.5 text-slate-400" />
                          Variant: {lookupUnit.variantName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 4 Stats Tiles */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200/60">
                  <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Barcode</div>
                    <div className="font-mono font-bold text-slate-900 text-xs mt-1 truncate">
                      {lookupUnit.unitBarcode}
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Batch</div>
                    <div className="font-mono font-semibold text-slate-800 text-xs mt-1 truncate">
                      {lookupUnit.batchCode || '—'}
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Expiry</div>
                    <div className="font-semibold text-slate-800 text-xs mt-1 truncate">
                      {lookupUnit.expiryDate
                        ? new Date(lookupUnit.expiryDate).toLocaleDateString('en-GB', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </div>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200/80 shadow-2xs">
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Current Lifecycle</div>
                    <div className="mt-1">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          lookupUnit.lifecycle === 'VERIFIED_AVAILABLE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        {lookupUnit.lifecycle}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Big Action CTA Button */}
                <Button
                  onClick={handleConfirmVerification}
                  disabled={isVerifying}
                  className="w-full bg-[#70204F] hover:bg-[#5a1a3f] text-white font-bold text-sm py-3.5 rounded-xl h-auto flex items-center justify-center gap-2 shadow-sm transition-all"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isVerifying
                    ? 'Verifying & Promoting Unit...'
                    : 'Verify Unit & Promote to Verified Available'}
                </Button>
              </div>
            ) : (
              <div className="py-12 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-slate-50/50">
                <Barcode className="h-10 w-10 text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-600">No unit currently scanned</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Point your physical barcode reader at a label or enter the code in the scanner box above.
                </p>
              </div>
            )}
          </div>

          {/* Physical Confirmation Checklist Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-3">
            <div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">Physical Confirmation Checklist</h3>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Before verifying, confirm that the physical unit in hand matches the system record.
              </p>
            </div>

            {/* 5 Green Checkmark Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shadow-2xs">
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                Barcode sticker is printed and readable
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shadow-2xs">
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                Product, brand, and variant match
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shadow-2xs">
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                Batch number matches packaging
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shadow-2xs">
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                Expiry date matches packaging
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold shadow-2xs">
                <Check className="h-3.5 w-3.5 text-emerald-600 stroke-[3]" />
                Unit is in good, saleable condition
              </span>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Session Verification Log, Stats, Actions, Note */}
        <div className="lg:col-span-5 space-y-5">
          {/* Session Verification Log Card */}
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-slate-600" />
                  <h3 className="text-base font-bold text-slate-900">Session Verification Log</h3>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Live log of barcode inspections in this browser session.
                </p>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleClearLog}
                disabled={sessionLogs.length === 0}
                className="rounded-xl border-slate-200 text-slate-600 hover:text-red-600 hover:bg-red-50 text-xs px-2.5 py-1 h-auto"
              >
                Clear
              </Button>
            </div>

            {/* Recent Scans Table */}
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-2">
                <span>Recent Scans</span>
                <span className="text-[10px] font-normal text-slate-400">
                  Showing {sessionLogs.length} of {sessionLogs.length} scans
                </span>
              </div>

              <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF7F9]/80 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
                    <tr>
                      <th className="px-3 py-2.5">TIME</th>
                      <th className="px-3 py-2.5">BARCODE</th>
                      <th className="px-3 py-2.5">PRODUCT</th>
                      <th className="px-3 py-2.5 text-right">RESULT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sessionLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-3 py-8 text-center text-slate-400">
                          No scans in current session.
                        </td>
                      </tr>
                    ) : (
                      sessionLogs.slice(0, 6).map((log, index) => (
                        <tr key={`${log.barcode}-${index}`} className="hover:bg-pink-50/20 transition-colors">
                          <td className="px-3 py-2.5 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                            {log.time}
                          </td>
                          <td className="px-3 py-2.5 font-mono font-semibold text-slate-800 text-[11px]">
                            {log.barcode}
                          </td>
                          <td className="px-3 py-2.5 text-slate-700 font-medium truncate max-w-[140px]">
                            {log.productName}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {log.result === 'Verified' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                <Check className="h-3 w-3 stroke-[3]" />
                                Verified
                              </span>
                            ) : log.result === 'Pending' ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                                <Clock className="h-3 w-3" />
                                Pending
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                                <XCircle className="h-3 w-3" />
                                Not Found
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Session Actions Buttons */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-700">Session Actions</div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={handleExportCSV}
                  disabled={sessionLogs.length === 0}
                  className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-2 py-2 h-auto shadow-2xs flex items-center justify-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5 text-slate-500" />
                  <span className="truncate">Export Log (CSV)</span>
                </Button>

                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  disabled={sessionLogs.length === 0}
                  className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs px-2 py-2 h-auto shadow-2xs flex items-center justify-center gap-1.5"
                >
                  <Printer className="h-3.5 w-3.5 text-slate-500" />
                  <span className="truncate">Print Summary</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Info Note Box */}
          <div className="p-4 bg-pink-50/50 rounded-2xl border border-pink-100 flex items-start gap-3 shadow-2xs">
            <Info className="h-5 w-5 text-[#70204F] flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-bold text-[#70204F]">Important Note</div>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Verifying a unit promotes it from Unverified to Verified Available, making it eligible for retail POS billing and customer sale.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
