import * as React from 'react';
import { ScanBarcode, Search, AlertCircle, Package, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import type { ProductResponseDto } from '@/generated/api/model';

interface BarcodeScannerBarProps {
  onSelectProduct: (product: ProductResponseDto) => void;
}

export const BarcodeScannerBar: React.FC<BarcodeScannerBarProps> = ({ onSelectProduct }) => {
  const [scanCode, setScanCode] = React.useState('');
  const [isScanning, setIsScanning] = React.useState(false);
  const [lookupResult, setLookupResult] = React.useState<ProductResponseDto | null>(null);
  const [errorText, setErrorText] = React.useState<string | null>(null);

  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleLookup = async (codeToLookup?: string) => {
    const code = (codeToLookup || scanCode).trim();
    if (!code) return;

    setIsScanning(true);
    setErrorText(null);
    setLookupResult(null);

    try {
      const res: any = await customAxiosInstance({
        url: `/api/v1/products/lookup?code=${encodeURIComponent(code)}`,
        method: 'GET',
      });

      const product = res?.data || res;
      if (product && product.id) {
        setLookupResult(product);
      }
    } catch (err: any) {
      setErrorText(`No SKU or product found matching barcode/code "${code}".`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleLookup();
    }
  };

  const handleClear = () => {
    setScanCode('');
    setLookupResult(null);
    setErrorText(null);
    inputRef.current?.focus();
  };

  return (
    <div className="rounded-2xl border border-[#EBDDE8] bg-white p-4 shadow-[0_2px_12px_rgba(112,32,79,0.03)] mb-6">
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
            <ScanBarcode className="h-5 w-5 text-[#70204F]" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Scan barcode or enter SKU code (Press Enter)..."
            className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#EBDDE8] bg-[#FAF7F2]/50 text-sm font-mono text-stone-900 focus:border-[#70204F] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#70204F] transition-all"
          />
          {scanCode && (
            <button
              onClick={handleClear}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <Button
          onClick={() => handleLookup()}
          disabled={isScanning || !scanCode.trim()}
          className="bg-[#70204F] hover:bg-[#5C1B42] text-white shrink-0 rounded-xl font-bold shadow-xs"
        >
          <Search className="h-4 w-4 mr-1.5" />
          {isScanning ? 'Scanning...' : 'Scan / Lookup'}
        </Button>
      </div>

      {errorText && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-rose-50 p-2.5 text-xs text-rose-700 border border-rose-200">
          <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{errorText}</span>
        </div>
      )}

      {lookupResult && (
        <div className="mt-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#EBDDE8] flex flex-col md:flex-row items-start md:items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#F6EAF2] text-[#70204F] flex items-center justify-center border border-[#EBDDE8] shrink-0">
              <Package className="h-5 w-5 text-[#70204F]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-stone-900">{lookupResult.name}</span>
                <span className="font-mono text-xs px-2 py-0.5 rounded-full bg-[#F6EAF2] text-[#70204F] border border-[#EBDDE8] font-semibold">
                  {lookupResult.sku}
                </span>
                {lookupResult.barcode && (
                  <span className="font-mono text-xs text-stone-500">
                    [{lookupResult.barcode}]
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-500 mt-0.5 flex items-center gap-3">
                <span>Category: <strong className="text-stone-700">{lookupResult.category?.name}</strong></span>
                <span>Price: <strong className="font-mono text-stone-900">LKR {lookupResult.sellingPrice.toFixed(2)}</strong></span>
                <span>Stock: <strong className="font-mono text-stone-900">{lookupResult.currentStock} units</strong></span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end md:self-center">
            <Button
              size="sm"
              variant="outline"
              onClick={() => onSelectProduct(lookupResult)}
              className="rounded-xl border-[#E5DAC8] hover:bg-white text-stone-800 font-semibold"
            >
              Manage Stock
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
