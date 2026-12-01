import * as React from 'react';
import { History } from 'lucide-react';
import type { InventoryMovementResponseDto } from '@/generated/api/model';

interface MovementsLedgerTableProps {
  movements: InventoryMovementResponseDto[];
  isLoading: boolean;
}

export const MovementsLedgerTable: React.FC<MovementsLedgerTableProps> = ({
  movements,
  isLoading,
}) => {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400">
        <History className="h-8 w-8 animate-pulse text-slate-300 mb-2" />
        <p className="text-sm">Loading inventory movement ledger...</p>
      </div>
    );
  }

  if (movements.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-slate-400">
        <History className="h-10 w-10 text-slate-300 mb-3" />
        <p className="text-sm font-medium text-slate-600">No stock movements recorded</p>
        <p className="text-xs text-slate-400 mt-1">
          Perform opening stock registration or stock adjustments to populate the ledger.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-sm">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
          <tr>
            <th className="px-4 py-3">Timestamp</th>
            <th className="px-4 py-3">Movement #</th>
            <th className="px-4 py-3">Product / SKU</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3 text-right">Delta</th>
            <th className="px-4 py-3 text-right">Balance Progression</th>
            <th className="px-4 py-3">Reason / Source Ref</th>
            <th className="px-4 py-3">Operator</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {movements.map((m) => {
            const isPositive = m.quantityDelta > 0;

            return (
              <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-slate-600">
                  {new Date(m.createdAt).toLocaleString()}
                </td>

                <td className="px-4 py-3 font-mono font-bold text-xs text-slate-900">
                  {m.movementNumber}
                </td>

                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-800 text-xs">
                    {m.product?.name}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    SKU: {m.product?.sku}
                  </div>
                </td>

                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700">
                    {m.movementType}
                  </span>
                </td>

                <td className="px-4 py-3 text-right font-mono font-bold">
                  <span
                    className={
                      isPositive ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'
                    }
                  >
                    {isPositive ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                </td>

                <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                  <span>{m.balanceBefore}</span> &rarr; <span className="font-bold text-slate-900">{m.balanceAfter}</span>
                </td>

                <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                  <div className="truncate" title={m.reason}>
                    {m.reason}
                  </div>
                  {m.sourceReference && (
                    <div className="font-mono text-[10px] text-slate-400">
                      Ref: {m.sourceReference}
                    </div>
                  )}
                </td>

                <td className="px-4 py-3 text-xs text-slate-700">
                  {m.operator?.fullName || m.operator?.username || 'System'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
