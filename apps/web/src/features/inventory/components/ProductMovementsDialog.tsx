import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, History, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useInventoryControllerGetMovements } from '@/generated/api/retail-inventory/retail-inventory';
import type { ProductResponseDto, InventoryMovementResponseDto } from '@/generated/api/model';

interface ProductMovementsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  product: ProductResponseDto | null;
}

export const ProductMovementsDialog: React.FC<ProductMovementsDialogProps> = ({
  isOpen,
  onClose,
  product,
}) => {
  const { data: movementsData, isLoading, refetch } = useInventoryControllerGetMovements(
    {
      productId: product?.id,
      limit: 50,
    },
    {
      query: {
        enabled: isOpen && !!product?.id,
      },
    },
  );

  if (!isOpen || !product) return null;

  const movements: InventoryMovementResponseDto[] =
    (movementsData as any)?.items || (movementsData as any)?.data?.items || [];

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl rounded-xl bg-white shadow-xl animate-in fade-in zoom-in-95 duration-150 max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-slate-700" />
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Stock Movement Audit Trail</h2>
              <p className="text-xs text-slate-500 font-mono">
                {product.name} (SKU: {product.sku})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetch()}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
              title="Refresh ledger"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-400 text-sm">
              Loading movement ledger...
            </div>
          ) : movements.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              No stock movements recorded yet for this SKU.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">Date / Time</th>
                    <th className="px-3 py-2.5">Movement #</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">Delta</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Reason / Source</th>
                    <th className="px-3 py-2.5">Operator</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {movements.map((m) => {
                    const isPositive = m.quantityDelta > 0;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-3 py-2.5 text-slate-600 font-mono">
                          {new Date(m.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-semibold text-slate-800">
                          {m.movementNumber}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                            {m.movementType}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold">
                          <span
                            className={
                              isPositive ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {isPositive ? `+${m.quantityDelta}` : m.quantityDelta}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium text-slate-700">
                          {m.balanceBefore} &rarr; <span className="font-bold">{m.balanceAfter}</span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 max-w-[200px] truncate" title={m.reason}>
                          {m.reason}
                          {m.sourceReference && (
                            <span className="block text-[10px] text-slate-400 font-mono">
                              Ref: {m.sourceReference}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {m.operator?.fullName || m.operator?.username}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex justify-end p-4 border-t border-slate-100 bg-slate-50 rounded-b-xl">
          <Button variant="outline" onClick={onClose}>
            Close Ledger
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};