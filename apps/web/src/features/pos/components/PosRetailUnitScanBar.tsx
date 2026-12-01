import * as React from 'react';
import { Barcode, ScanLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { retailUnitsControllerLookup } from '@/generated/api/retail-inventory-units/retail-inventory-units';
import type { RetailUnitResponseDto } from '@/generated/api/model';

interface PosRetailUnitScanBarProps {
  onUnitScanned: (unit: {
    unitId: string;
    unitBarcode: string;
    productId: string;
    productName: string;
    productSku: string;
    unitPrice: number;
  }) => void;
  onError: (message: string) => void;
  disabled?: boolean;
}

export const PosRetailUnitScanBar: React.FC<PosRetailUnitScanBarProps> = ({
  onUnitScanned,
  onError,
  disabled,
}) => {
  const [barcode, setBarcode] = React.useState('');
  const [isLookingUp, setIsLookingUp] = React.useState(false);

  const handleScan = async () => {
    const code = barcode.trim();
    if (!code) return;
    setIsLookingUp(true);
    try {
      const res = await retailUnitsControllerLookup({ barcode: code });
      const unit = ((res as { data?: RetailUnitResponseDto }).data ?? res) as RetailUnitResponseDto;
      if (!unit?.id || !unit.productId) {
        onError('Unit lookup did not return a valid product.');
        return;
      }
      if (unit.lifecycle !== 'VERIFIED_AVAILABLE') {
        onError(`Unit is not sellable (status: ${unit.lifecycle}). Only VERIFIED_AVAILABLE units can be sold.`);
        return;
      }
      onUnitScanned({
        unitId: unit.id,
        unitBarcode: unit.unitBarcode || code,
        productId: unit.productId,
        productName: unit.productName || 'Retail product',
        productSku: unit.productSku || '',
        unitPrice: Number(unit.sellingPrice ?? 0),
      });
      setBarcode('');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string | string[] } }; message?: string };
      const raw = e?.response?.data?.message || e?.message || 'Barcode lookup failed';
      onError(Array.isArray(raw) ? raw.join(' ') : String(raw));
    } finally {
      setIsLookingUp(false);
    }
  };

  return (
    <div className="mb-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-2.5 py-2">
      <ScanLine size={16} className="shrink-0 text-emerald-800" />
      <input
        type="text"
        value={barcode}
        onChange={(e) => setBarcode(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            void handleScan();
          }
        }}
        placeholder="Scan retail unit barcode…"
        disabled={disabled || isLookingUp}
        className="h-8 min-w-0 flex-1 rounded-lg border border-emerald-200 bg-white px-2 text-xs font-semibold text-[#281B2A] placeholder:text-[#85778A] focus:outline-none focus:border-emerald-500"
        autoComplete="off"
      />
      <Button
        type="button"
        size="sm"
        disabled={disabled || !barcode.trim() || isLookingUp}
        onClick={() => void handleScan()}
        className="h-8 gap-1 bg-emerald-800 text-xs font-bold hover:bg-emerald-900"
      >
        <Barcode size={14} />
        Add unit
      </Button>
    </div>
  );
}