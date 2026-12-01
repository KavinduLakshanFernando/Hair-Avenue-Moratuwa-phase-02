import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PackagePlus,
  Search,
  Eye,
  CheckCircle2,
  Clock,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useGrnControllerList } from '@/generated/api/goods-received-notes-grn/goods-received-notes-grn';
import { RetailInventorySubNav } from '@/features/inventory/components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '@/features/inventory/layout/retailInventoryPageLayout';
import { GrnCreateDialog } from '../components/GrnCreateDialog';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import type { GrnResponseDto, GrnResponseDtoStatus } from '@/generated/api/model';

export const GrnListPage: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = React.useState<number>(1);
  const [limit] = React.useState<number>(20);
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [fromDate, setFromDate] = React.useState<string>('');
  const [toDate, setToDate] = React.useState<string>('');

  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState<boolean>(false);

  const canCreate = usePermission('grn.create');

  const { data, isLoading, refetch } = useGrnControllerList({
    page,
    limit,
    status: statusFilter !== 'ALL' ? (statusFilter as any) : undefined,
    search: searchQuery.trim() || undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
  });

  const grns: GrnResponseDto[] = data?.items || [];
  const total: number = data?.total || 0;
  const totalPages: number = Math.ceil(total / limit) || 1;

  // Calculate quick summary metrics
  const totalValuation = grns.reduce((sum: number, g: GrnResponseDto) => sum + (g.totalAmount || 0), 0);
  const draftCount = grns.filter((g: GrnResponseDto) => g.status === ('DRAFT' as GrnResponseDtoStatus)).length;
  const confirmedCount = grns.filter((g: GrnResponseDto) => g.status === ('CONFIRMED' as GrnResponseDtoStatus)).length;

  const handleCreatedSuccess = (newGrn?: GrnResponseDto) => {
    refetch();
    if (newGrn?.id) {
      navigate(`/inventory/grn/${newGrn.id}`);
    }
  };

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      <RetailInventorySubNav />

      {/* Header & Primary Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <PackagePlus className="h-6 w-6 text-[#70204F]" />
            Goods Received Notes (GRN)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Record multi-product supplier receipts and mint structured Code 128 barcodes for retail units
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-[#70204F] hover:bg-[#5A1A40] text-white text-xs h-9 gap-2 rounded-xl shadow-xs"
          >
            <PackagePlus className="h-4 w-4" />
            New GRN Receipt
          </Button>
        )}
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Total Receipts
          </div>
          <div className="mt-1 text-2xl font-black text-slate-900">{total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Recorded GRN deliveries</div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Received Valuation
          </div>
          <div className="mt-1 text-2xl font-black text-[#70204F]">
            LKR {totalValuation.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Current page total</div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Confirmed Deliveries
          </div>
          <div className="mt-1 text-2xl font-black text-emerald-600 flex items-center gap-1.5">
            <CheckCircle2 className="h-5 w-5" />
            {confirmedCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Stock posted & serialized</div>
        </Card>

        <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs">
          <div className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Draft Receipts
          </div>
          <div className="mt-1 text-2xl font-black text-amber-600 flex items-center gap-1.5">
            <Clock className="h-5 w-5" />
            {draftCount}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">Awaiting physical confirmation</div>
        </Card>
      </div>

      {/* Search & Filters */}
      <Card className="p-4 rounded-2xl border-slate-200/80 bg-white shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by GRN #, Supplier, or Invoice #..."
              className="w-full text-xs rounded-xl border border-slate-200 pl-9 pr-3 py-2 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#70204F]"
            />
          </div>

          {/* Status Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
            {['ALL', 'CONFIRMED', 'DRAFT', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-lg transition-all text-xs font-bold ${
                  statusFilter === st
                    ? 'bg-white text-[#70204F] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Dates */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-1 focus:ring-[#70204F]"
              title="From date"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 px-2.5 py-1.5 text-slate-600 focus:outline-none focus:ring-1 focus:ring-[#70204F]"
              title="To date"
            />
          </div>
        </div>
      </Card>

      {/* GRN Table */}
      <Card className="rounded-2xl border-slate-200/80 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3">GRN Number</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Bill / DO Ref</th>
                <th className="px-4 py-3">Received Date</th>
                <th className="px-4 py-3 text-right">Items / Qty</th>
                <th className="px-4 py-3 text-right">Total Valuation</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#70204F]" />
                    <span className="block mt-2 text-xs">Loading Goods Received Notes...</span>
                  </td>
                </tr>
              ) : grns.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    <div className="h-10 w-10 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-2 text-slate-400">
                      <PackagePlus className="h-5 w-5" />
                    </div>
                    <div className="font-semibold text-slate-800 text-xs">No Goods Received Notes found</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Create your first GRN to receive vendor stock and mint serialized barcodes.
                    </div>
                  </td>
                </tr>
              ) : (
                grns.map((g: GrnResponseDto) => {
                  const qty = (g.items || []).reduce(
                    (s: number, it: any) => s + (it.quantityReceived || 0),
                    0,
                  );
                  return (
                    <tr
                      key={g.id}
                      onClick={() => navigate(`/inventory/grn/${g.id}`)}
                      className="hover:bg-slate-50/70 cursor-pointer transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[#70204F]">
                        {g.grnNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{g.supplier?.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {g.supplier?.supplierCode}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-slate-600">
                        {g.supplierInvoiceNumber ? String(g.supplierInvoiceNumber) : '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{g.receivedDate}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-bold text-slate-900">{g.items?.length || 0}</span> lines •{' '}
                        <span className="text-slate-600">{qty} units</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-black text-slate-900">
                        LKR {Number(g.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Badge
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            g.status === 'CONFIRMED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : g.status === 'DRAFT'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {g.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/inventory/grn/${g.id}`);
                          }}
                          className="h-7 text-xs text-[#70204F] hover:bg-[#70204F]/10 gap-1 rounded-lg"
                        >
                          <Eye className="h-3 w-3" />
                          View
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <div>
              Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} entries
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-7 w-7 p-0 rounded-lg"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-2 font-bold text-slate-700">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-7 w-7 p-0 rounded-lg"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create GRN Dialog */}
      <GrnCreateDialog
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreatedSuccess}
      />
    </div>
  );
};
