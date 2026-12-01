import * as React from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ProductResponseDto } from '@/generated/api/model';

export type InventoryType = 'RETAIL' | 'DAY_TO_DAY' | 'COLOR_LAB';

export interface GrnLineItemDraft {
  tempId: string;
  productId: string;
  product?: ProductResponseDto;
  inventoryType: InventoryType;
  quantityReceived: number;
  unitCost: number;
  batchCode?: string;
  expiryDate?: string;
  notes?: string;
}

interface GrnItemRowProps {
  item: GrnLineItemDraft;
  index: number;
  allProducts: ProductResponseDto[];
  onChange: (updated: GrnLineItemDraft) => void;
  onRemove: () => void;
  canRemove: boolean;
  disabled?: boolean;
}

export const GrnItemRow: React.FC<GrnItemRowProps> = ({
  item,
  index,
  allProducts,
  onChange,
  onRemove,
  canRemove,
  disabled = false,
}) => {
  const lineSubtotal = (item.quantityReceived || 0) * (item.unitCost || 0);

  const handleProductSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    const selectedProduct = allProducts.find((p) => p.id === selectedId);
    onChange({
      ...item,
      productId: selectedId,
      product: selectedProduct,
      unitCost: selectedProduct?.costPrice != null ? Number(selectedProduct.costPrice) : item.unitCost,
    });
  };

  return (
    <div className="grid grid-cols-12 gap-2 p-3 bg-white border border-slate-200 rounded-xl items-center hover:border-slate-300 transition-colors">
      {/* Product Selection */}
      <div className="col-span-12 sm:col-span-4">
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 sm:hidden">
          Product #{index + 1}
        </label>
        <select
          value={item.productId}
          onChange={handleProductSelect}
          disabled={disabled}
          className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50"
        >
          <option value="">-- Select Product --</option>
          {allProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku}) {p.currentStock != null ? `[Stock: ${p.currentStock}]` : ''}
            </option>
          ))}
        </select>
        {item.product && (
          <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-500">
            <span>SKU: {item.product.sku}</span>
            {item.product.sellingPrice != null && (
              <span>Sell: LKR {Number(item.product.sellingPrice).toLocaleString()}</span>
            )}
          </div>
        )}
      </div>

      {/* Allocation / Inventory Type */}
      <div className="col-span-6 sm:col-span-2">
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 sm:hidden">
          Allocation
        </label>
        <select
          value={item.inventoryType}
          onChange={(e) => onChange({ ...item, inventoryType: e.target.value as InventoryType })}
          disabled={disabled}
          className="w-full text-xs rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50"
        >
          <option value="RETAIL">RETAIL (Serialized)</option>
          <option value="DAY_TO_DAY">DAY_TO_DAY (Salon)</option>
          <option value="COLOR_LAB">COLOR_LAB (Salon)</option>
        </select>
      </div>

      {/* Quantity */}
      <div className="col-span-6 sm:col-span-1">
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 sm:hidden">
          Qty
        </label>
        <input
          type="number"
          min="1"
          step="1"
          value={item.quantityReceived || ''}
          onChange={(e) =>
            onChange({
              ...item,
              quantityReceived: Math.max(1, parseInt(e.target.value, 10) || 1),
            })
          }
          disabled={disabled}
          placeholder="Qty"
          className="w-full text-xs rounded-lg border border-slate-200 px-2 py-1.5 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50 text-right"
        />
      </div>

      {/* Unit Cost */}
      <div className="col-span-6 sm:col-span-2">
        <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1 sm:hidden">
          Unit Cost (LKR)
        </label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={item.unitCost === 0 ? '' : item.unitCost}
          onChange={(e) =>
            onChange({
              ...item,
              unitCost: Math.max(0, parseFloat(e.target.value) || 0),
            })
          }
          disabled={disabled}
          placeholder="0.00"
          className="w-full text-xs rounded-lg border border-slate-200 px-2 py-1.5 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50 text-right"
        />
      </div>

      {/* Batch / Expiry */}
      <div className="col-span-6 sm:col-span-2 flex flex-col gap-1">
        <input
          type="text"
          value={item.batchCode || ''}
          onChange={(e) => onChange({ ...item, batchCode: e.target.value })}
          disabled={disabled}
          placeholder="Batch / Lot #"
          className="w-full text-[11px] rounded-lg border border-slate-200 px-2 py-1 font-medium text-slate-800 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50"
        />
        <input
          type="date"
          value={item.expiryDate || ''}
          onChange={(e) => onChange({ ...item, expiryDate: e.target.value })}
          disabled={disabled}
          className="w-full text-[10px] rounded-lg border border-slate-200 px-2 py-0.5 font-medium text-slate-600 focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F] disabled:bg-slate-50"
        />
      </div>

      {/* Subtotal & Delete Action */}
      <div className="col-span-12 sm:col-span-1 flex items-center justify-between sm:justify-end gap-2">
        <div className="text-right">
          <div className="text-xs font-bold text-slate-900">
            LKR {lineSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        {canRemove && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onRemove}
            disabled={disabled}
            className="h-7 w-7 p-0 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
    </div>
  );
};
