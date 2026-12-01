import * as React from 'react';
import { FileText, X, Printer, ArrowDownRight, ArrowUpRight, Calendar, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { suppliersApi } from '../api/suppliers.api';
import { Supplier, SupplierStatement } from '../types/supplier.types';

interface SupplierStatementDialogProps {
  isOpen: boolean;
  supplier: Supplier | null;
  onClose: () => void;
}

export const SupplierStatementDialog: React.FC<SupplierStatementDialogProps> = ({
  isOpen,
  supplier,
  onClose,
}) => {
  const [statement, setStatement] = React.useState<SupplierStatement | null>(null);
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const fetchStatement = React.useCallback(() => {
    if (!supplier) return;
    setIsLoading(true);
    setError(null);
    suppliersApi
      .getSupplierStatement(supplier.id, fromDate || undefined, toDate || undefined)
      .then((data) => {
        setStatement(data);
      })
      .catch(() => {
        setError('Failed to fetch supplier statement of account');
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [supplier, fromDate, toDate]);

  React.useEffect(() => {
    if (isOpen && supplier) {
      setFromDate('');
      setToDate('');
      fetchStatement();
    }
  }, [isOpen, supplier, fetchStatement]);

  if (!isOpen || !supplier) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-slate-200">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <div className="rounded-lg bg-pink-100 p-2 text-pink-700">
              <FileText size={20} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Statement of Account — {supplier.name}
              </h2>
              <p className="text-xs text-slate-500">
                Supplier Code: {supplier.supplierCode} | Phone: {supplier.phone} | Credit Terms: {supplier.creditPeriodDays} days
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5 text-xs">
              <Printer size={14} /> Print Statement
            </Button>
            <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Date Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg bg-slate-50 p-3 border border-slate-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <Calendar size={16} className="text-pink-600" />
              <span>Filter Statement Period:</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              />
              <Button size="sm" variant="outline" onClick={fetchStatement} className="text-xs">
                Apply Filter
              </Button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 border border-rose-200">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* KPI Summary Cards */}
          {statement && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Invoiced (Debits)</span>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  LKR {statement.totalInvoiced.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Purchases &amp; bills received</p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Total Settled (Credits)</span>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  LKR {statement.totalPaid.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Cash, bank &amp; cheque disbursements</p>
              </div>

              <div className="rounded-lg border border-pink-200 bg-pink-50/50 p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-pink-700">Current Outstanding Balance</span>
                <p className="mt-1 text-xl font-bold text-pink-700">
                  LKR {statement.currentOutstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </p>
                <p className="text-[11px] text-pink-600/70 mt-0.5">Net liability due to supplier</p>
              </div>
            </div>
          )}

          {/* Ledger Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Chronological Ledger Entries
            </h3>

            {isLoading ? (
              <div className="py-12 text-center text-xs text-slate-500">Generating statement...</div>
            ) : !statement || statement.items.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                No invoices or payment vouchers found for the selected period.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-[11px] font-semibold text-slate-600 uppercase border-b">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Reference</th>
                      <th className="px-3 py-2.5">Vendor Ref / Bill #</th>
                      <th className="px-3 py-2.5">Description</th>
                      <th className="px-3 py-2.5 text-right text-slate-700">Debit (+ Liability)</th>
                      <th className="px-3 py-2.5 text-right text-emerald-700">Credit (- Settled)</th>
                      <th className="px-3 py-2.5 text-right text-pink-700">Running Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {statement.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-700">
                          {item.date.split('T')[0]}
                        </td>
                        <td className="px-3 py-2.5">
                          {item.type === 'INVOICE' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                              <ArrowDownRight size={12} className="text-slate-500" /> Bill
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <ArrowUpRight size={12} className="text-emerald-500" /> Payment
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-medium text-slate-900">
                          {item.referenceCode}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 font-medium">
                          {item.externalReference || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-500 max-w-xs truncate">
                          {item.details || '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                          {item.debit > 0
                            ? `LKR ${item.debit.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                          {item.credit > 0
                            ? `LKR ${item.credit.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-pink-700">
                          LKR {item.runningBalance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
