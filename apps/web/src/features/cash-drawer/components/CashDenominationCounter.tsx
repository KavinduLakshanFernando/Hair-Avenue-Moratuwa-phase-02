import * as React from 'react';
import { sumDenominationMap } from '../constants/cash-drawer-policy';

export type CashDenominationCounterSize = 'default' | 'touch';

export interface CashDenominationCounterProps {
  denominations: number[];
  currency?: string;
  value: Record<string, number>;
  onChange: (next: Record<string, number>) => void;
  manualTotal?: number | null;
  onManualTotalChange?: (value: number | null) => void;
  allowManualFallback?: boolean;
  disabled?: boolean;
  showSummaryCard?: boolean;
  /** Larger inputs and type — for cashier POS modals */
  size?: CashDenominationCounterSize;
}

export const CashDenominationCounter: React.FC<CashDenominationCounterProps> = ({
  denominations,
  currency = 'LKR',
  value,
  onChange,
  manualTotal,
  onManualTotalChange,
  allowManualFallback = true,
  disabled = false,
  showSummaryCard = false,
  size = 'default',
}) => {
  const touch = size === 'touch';
  const computedTotal = React.useMemo(
    () => sumDenominationMap(value, denominations),
    [value, denominations],
  );
  const displayTotal =
    allowManualFallback && manualTotal != null && !Number.isNaN(manualTotal)
      ? manualTotal
      : computedTotal;

  const setQty = (denomination: number, raw: string) => {
    const parsed = raw === '' ? 0 : parseInt(raw, 10);
    const qty = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    onChange({ ...value, [String(denomination)]: qty });
  };

  const otherAmount = Number(value['other'] ?? 0);
  const setOtherAmount = (raw: string) => {
    const parsed = raw === '' ? 0 : parseFloat(raw);
    const amt = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    onChange({ ...value, other: amt });
  };

  // Common high-frequency salon bill denominations to display cleanly like in Reference Image 2
  const visibleDenominations = denominations.filter((d) => d >= 20);

  const cellPad = touch ? 'px-4 py-3' : 'px-3.5 py-2';
  const qtyInputClass = touch
    ? 'w-24 sm:w-28 mx-auto rounded-xl border-2 border-slate-200 bg-white py-2.5 px-3 text-center text-base font-mono font-bold text-slate-900 shadow-2xs min-h-[44px] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/30'
    : 'w-20 mx-auto rounded-lg border border-slate-200 bg-white py-1 px-2 text-center text-xs font-mono font-bold text-slate-900 shadow-2xs focus:border-[#70204F] focus:outline-none focus:ring-1 focus:ring-[#70204F]';

  return (
    <div className={touch ? 'space-y-4 font-sans' : 'space-y-3 font-sans'}>
      <div className="overflow-x-auto overflow-y-hidden rounded-xl border border-slate-200/90 bg-white shadow-2xs">
        <table className={`w-full text-left min-w-[300px] ${touch ? 'text-sm' : 'text-xs'}`}>
          <thead
            className={`bg-[#FAF7FA] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 ${
              touch ? 'text-xs' : 'text-[10px]'
            }`}
          >
            <tr>
              <th className={touch ? 'px-4 py-3' : 'px-3.5 py-2.5'}>DENOMINATION</th>
              <th className={`${touch ? 'px-4 py-3 text-center w-32 sm:w-36' : 'px-3.5 py-2.5 text-center w-28'}`}>
                QTY
              </th>
              <th className={touch ? 'px-4 py-3 text-right' : 'px-3.5 py-2.5 text-right'}>TOTAL</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleDenominations.map((d) => {
              const qty = Number(value[String(d)] ?? 0);
              const lineTotal = d * qty;
              return (
                <tr key={d} className="hover:bg-slate-50/50 transition-colors">
                  <td className={`${cellPad} font-semibold text-slate-800 ${touch ? 'text-base' : ''}`}>
                    {currency} {d.toLocaleString()}
                  </td>
                  <td className={`${cellPad} text-center`}>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      disabled={disabled}
                      value={qty || ''}
                      placeholder="0"
                      onChange={(e) => setQty(d, e.target.value)}
                      className={qtyInputClass}
                    />
                  </td>
                  <td className={`${cellPad} text-right font-mono font-medium text-slate-800 ${touch ? 'text-sm' : ''}`}>
                    {currency}{' '}
                    {lineTotal.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                </tr>
              );
            })}

            {/* Other Row matching Reference Image 2 */}
            <tr className="hover:bg-slate-50/50 transition-colors bg-slate-50/30">
              <td className={`${cellPad} font-semibold text-slate-700 ${touch ? 'text-base' : ''}`}>Other</td>
              <td className={`${cellPad} text-center`}>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  disabled={disabled}
                  value={otherAmount || ''}
                  placeholder="0"
                  onChange={(e) => setOtherAmount(e.target.value)}
                  className={qtyInputClass}
                />
              </td>
              <td className={`${cellPad} text-right font-mono font-medium text-slate-800 ${touch ? 'text-sm' : ''}`}>
                {currency}{' '}
                {otherAmount.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Manual Count Override - Accessible & tested field */}
      {allowManualFallback && onManualTotalChange && (
        <div
          className={`flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 sm:flex-row sm:items-center sm:justify-between ${
            touch ? 'p-4 text-sm' : 'p-2.5 text-xs'
          }`}
        >
          <label
            htmlFor="manual-count-override-input"
            className={`font-medium text-slate-600 ${touch ? 'text-sm' : 'text-[11px]'}`}
          >
            Manual count override (if not counting by note denomination)
          </label>
          <input
            id="manual-count-override-input"
            type="number"
            min={0}
            step="0.01"
            inputMode="decimal"
            disabled={disabled}
            aria-label="Manual count override"
            placeholder="0.00"
            value={manualTotal ?? ''}
            onChange={(e) => {
              const n = e.target.value === '' ? null : Number(e.target.value);
              onManualTotalChange(n != null && Number.isFinite(n) ? n : null);
            }}
            className={
              touch
                ? 'w-full sm:w-36 rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 font-mono text-base text-right font-bold min-h-[44px] focus:border-[#70204F] focus:outline-none focus:ring-2 focus:ring-[#70204F]/30'
                : 'w-28 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-right font-bold focus:border-[#70204F] focus:outline-none'
            }
          />
        </div>
      )}

      {/* Optional fallback summary card */}
      {showSummaryCard && (
        <div
          className={`flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 ${
            touch ? 'px-5 py-4 border-[#EBDDE8] bg-[#FBF7FA]' : 'px-3.5 py-2'
          }`}
        >
          <div>
            <p
              className={`font-semibold uppercase tracking-wider text-slate-500 ${
                touch ? 'text-xs' : 'text-[10px]'
              }`}
            >
              Counted total
            </p>
            <p className={`font-bold font-mono text-slate-900 ${touch ? 'text-2xl sm:text-3xl text-[#70204F]' : 'text-base'}`}>
              {currency}{' '}
              {displayTotal.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
