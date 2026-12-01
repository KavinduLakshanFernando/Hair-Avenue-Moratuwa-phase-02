import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Receipt,
  Printer,
  History,
  AlertTriangle,
  FileEdit,
  CheckCircle2,
  Plus,
  RefreshCw,
  CreditCard,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import {
  useInvoicesControllerFindAll,
  useInvoicesControllerIssueInvoice,
} from '@/generated/api/invoices-pos/invoices-pos';
import { InvoicePrintDialog } from '../components/InvoicePrintDialog';
import { VoidInvoiceDialog } from '../components/VoidInvoiceDialog';
import { InvoiceHistoryDialog } from '../components/InvoiceHistoryDialog';
import { PaymentModal } from '@/features/payments';
import type { InvoiceResponseDto } from '@/generated/api/model';

export const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();

  // Permissions
  const canCreate = usePermission('invoices.create');
  const canUpdateDraft = usePermission('invoices.update_draft');
  const canIssue = usePermission('invoices.issue');
  const canVoid = usePermission('invoices.void');
  const canPrint = usePermission('invoices.print') || usePermission('invoices.read');
  const canCollectPayments = usePermission('payments.collect_cash') || usePermission('payments.initiate_card') || usePermission('payments.read');

  // Filter state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const [page, setPage] = React.useState(1);
  const limit = 15;

  // Modals state
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = React.useState<InvoiceResponseDto | null>(null);
  const [selectedInvoiceForVoid, setSelectedInvoiceForVoid] = React.useState<InvoiceResponseDto | null>(null);
  const [selectedInvoiceForHistory, setSelectedInvoiceForHistory] = React.useState<InvoiceResponseDto | null>(null);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = React.useState<InvoiceResponseDto | null>(null);

  // Success / error banner
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);

  // Debounced search query
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Query Invoices
  const { data: invoicesData, isLoading, refetch } = useInvoicesControllerFindAll(
    {
      page,
      limit,
      search: debouncedSearch || undefined,
      status: statusFilter === 'ALL' ? undefined : (statusFilter as any),
    },
    {
      query: {
        staleTime: 10000,
      },
    },
  );

  const issueMutation = useInvoicesControllerIssueInvoice();

  const invoices = invoicesData?.items || (invoicesData as any)?.data?.items || [];
  const total = invoicesData?.total || (invoicesData as any)?.data?.total || 0;
  const totalPages = invoicesData?.totalPages || (invoicesData as any)?.data?.totalPages || 1;

  const handleIssueDraft = async (invoice: InvoiceResponseDto) => {
    try {
      await issueMutation.mutateAsync({
        id: invoice.id,
        data: { idempotencyKey: `issue-${invoice.id}-${Date.now()}` },
      });
      setActionNotice(`Draft invoice ${invoice.invoiceNumber} has been issued successfully`);
      refetch();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to issue invoice';
      setActionNotice(`Error: ${Array.isArray(msg) ? msg.join(' ') : msg}`);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
            DRAFT
          </span>
        );
      case 'ISSUED':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            ISSUED
          </span>
        );
      case 'VOID':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
            VOID
          </span>
        );
      default:
        return <span className="text-xs">{status}</span>;
    }
  };

  const getPaymentBadge = (paymentStatus: string) => {
    switch (paymentStatus) {
      case 'PAID':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
            PAID
          </span>
        );
      case 'PARTIALLY_PAID':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
            PARTIAL
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            UNPAID
          </span>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <PageHeader
          title="Invoices & Billing History"
          description="Inspect salon billing records, manage draft sessions, view printable invoice slips, and track settlement states"
        />

        {canCreate && (
          <Button
            size="sm"
            onClick={() => navigate('/pos')}
            className="text-xs font-semibold gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
          >
            <Plus size={14} />
            <span>Open POS Checkout</span>
          </Button>
        )}
      </div>

      {actionNotice && (
        <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs flex items-center justify-between">
          <span>{actionNotice}</span>
          <button onClick={() => setActionNotice(null)} className="p-1 hover:text-slate-900">
            &times;
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search invoice number, client name, or phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-slate-900 focus:bg-white"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {['ALL', 'DRAFT', 'ISSUED', 'VOID'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-[#70204F] text-white shadow-xs'
                  : 'bg-[#F6EAF2]/60 text-[#281B2A] hover:bg-[#F6EAF2]'
              }`}
            >
              {st}
            </button>
          ))}

          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-8 px-2.5 text-xs ml-1 border-[#EBDDE8]"
            title="Refresh list"
          >
            <RefreshCw size={13} className={isLoading ? 'animate-spin' : ''} />
          </Button>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Service Lines</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Payment</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-900 border-r-transparent mb-2" />
                    <p className="text-xs">Loading salon invoices...</p>
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Receipt size={24} className="mx-auto mb-2 opacity-50" />
                    <p className="font-semibold text-slate-700">No invoices match your criteria</p>
                    <p className="text-[11px] mt-0.5">Try clearing search filters or create a new POS bill</p>
                  </td>
                </tr>
              ) : (
                invoices.map((inv: any) => {
                  const uniqueSections = Array.from(
                    new Set((inv.lines || []).map((l: any) => l.sectionName)),
                  );

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Invoice Number */}
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900">
                          {inv.invoiceNumber}
                        </span>
                        {inv.appointmentNumber && (
                          <div className="text-[10px] text-indigo-700 font-mono mt-0.5">
                            Apt: {inv.appointmentNumber}
                          </div>
                        )}
                      </td>

                      {/* Date & Time */}
                      <td className="py-3 px-4 text-slate-600">
                        <div>
                          {new Date(inv.issuedAt || inv.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(inv.issuedAt || inv.createdAt).toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="py-3 px-4">
                        {inv.customerName ? (
                          <div>
                            <span className="font-semibold text-slate-900">{inv.customerName}</span>
                            {inv.customerMobile && (
                              <div className="text-[10px] text-slate-400 font-mono">
                                {inv.customerMobile}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 italic">
                            Walk-in Client
                          </span>
                        )}
                      </td>

                      {/* Service Lines */}
                      <td className="py-3 px-4">
                        <div className="text-slate-800 font-medium">
                          {inv.lines.length} service line(s)
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-xs">
                          {uniqueSections.join(', ')}
                        </div>
                      </td>

                      {/* Total Amount */}
                      <td className="py-3 px-4 text-right">
                        <span className="font-mono font-bold text-slate-900 text-xs">
                          LKR {Number(inv.totalAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center">{getStatusBadge(inv.status)}</td>

                      {/* Payment Status */}
                      <td className="py-3 px-4 text-center">{getPaymentBadge(inv.paymentStatus)}</td>

                      {/* Action Buttons */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* Collect Payment / Pay */}
                          {inv.status === 'ISSUED' && inv.paymentStatus !== 'PAID' && canCollectPayments && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForPayment(inv)}
                              className="px-2.5 py-1 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-lg text-[11px] font-semibold flex items-center gap-1 shadow-xs transition-colors"
                              title="Collect Payment"
                            >
                              <CreditCard size={12} />
                              <span>Pay</span>
                            </button>
                          )}

                          {/* View Payment Receipts if Paid */}
                          {inv.status === 'ISSUED' && inv.paymentStatus === 'PAID' && canCollectPayments && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForPayment(inv)}
                              className="p-1.5 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg"
                              title="View Payment Receipts"
                            >
                              <Receipt size={14} />
                            </button>
                          )}

                          {/* Print / View layout */}
                          {canPrint && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForPrint(inv)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                              title="View / Print Invoice Slip"
                            >
                              <Printer size={14} />
                            </button>
                          )}

                          {/* Edit Draft */}
                          {inv.status === 'DRAFT' && canUpdateDraft && (
                            <button
                              type="button"
                              onClick={() => navigate(`/pos?draftId=${inv.id}`)}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg"
                              title="Edit Draft in POS"
                            >
                              <FileEdit size={14} />
                            </button>
                          )}

                          {/* Issue Draft */}
                          {inv.status === 'DRAFT' && canIssue && (
                            <button
                              type="button"
                              onClick={() => handleIssueDraft(inv)}
                              disabled={issueMutation.isPending}
                              className="p-1.5 text-emerald-600 hover:text-emerald-800 hover:bg-emerald-50 rounded-lg"
                              title="Issue this Invoice"
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}

                          {/* History */}
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceForHistory(inv)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                            title="Audit History"
                          >
                            <History size={14} />
                          </button>

                          {/* Void Invoice */}
                          {inv.status !== 'VOID' && canVoid && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForVoid(inv)}
                              className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                              title="Void Invoice"
                            >
                              <AlertTriangle size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div>
            Showing {invoices.length > 0 ? (page - 1) * limit + 1 : 0} to{' '}
            {Math.min(page * limit, total)} of {total} invoice(s)
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isLoading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 text-xs px-2.5"
            >
              Previous
            </Button>
            <span className="px-2 text-xs font-semibold text-slate-700">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isLoading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 text-xs px-2.5"
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      {/* Modals */}
      {selectedInvoiceForPrint && (
        <InvoicePrintDialog
          isOpen={Boolean(selectedInvoiceForPrint)}
          onClose={() => setSelectedInvoiceForPrint(null)}
          invoiceId={selectedInvoiceForPrint.id}
        />
      )}

      {selectedInvoiceForVoid && (
        <VoidInvoiceDialog
          isOpen={Boolean(selectedInvoiceForVoid)}
          onClose={() => setSelectedInvoiceForVoid(null)}
          invoiceId={selectedInvoiceForVoid.id}
          invoiceNumber={selectedInvoiceForVoid.invoiceNumber}
          onSuccess={() => {
            setActionNotice(`Invoice ${selectedInvoiceForVoid.invoiceNumber} has been voided`);
            refetch();
          }}
        />
      )}

      {selectedInvoiceForHistory && (
        <InvoiceHistoryDialog
          isOpen={Boolean(selectedInvoiceForHistory)}
          onClose={() => setSelectedInvoiceForHistory(null)}
          invoiceId={selectedInvoiceForHistory.id}
          invoiceNumber={selectedInvoiceForHistory.invoiceNumber}
        />
      )}

      {selectedInvoiceForPayment && (
        <PaymentModal
          isOpen={Boolean(selectedInvoiceForPayment)}
          onClose={() => setSelectedInvoiceForPayment(null)}
          invoiceId={selectedInvoiceForPayment.id}
          onSettlementComplete={() => refetch()}
        />
      )}
    </div>
  );
};
