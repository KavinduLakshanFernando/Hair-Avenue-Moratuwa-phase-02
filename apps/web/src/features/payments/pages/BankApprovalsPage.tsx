import * as React from 'react';
import {
  Building2,
  Search,
  CheckCircle2,
  Clock,
  Ban,
  ShieldCheck,
  KeyRound,
  RefreshCw,
  FileText,
  ChevronLeft,
  ChevronRight,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { usePaymentsControllerGetPendingBankTransfers } from '@/generated/api/payments-settlement/payments-settlement';
import { useBankAccountsControllerFindAll } from '@/generated/api/bank-accounts/bank-accounts';
import { useManagerPinControllerGetStatus } from '@/generated/api/manager-approval-pin/manager-approval-pin';
import { BankTransferReviewDialog } from '../components/BankTransferReviewDialog';
import { ManagerPinManagementDialog } from '../components/ManagerPinManagementDialog';
import { PaymentReceiptDialog } from '../components/PaymentReceiptDialog';
import type { PaymentReceiptResponseDto } from '@/generated/api/model';
import { API_BASE_URL } from '@/lib/axios';

export const BankApprovalsPage: React.FC = () => {
  // Permissions
  const canReadTransfers = usePermission('payments.read_bank_transfers');
  const canReview = usePermission('payments.review_bank_transfers');
  const canApprove = usePermission('payments.approve_bank_transfer');
  const canManagePin = usePermission('payments.manage_own_approval_pin');
  const canViewEvidence = usePermission('payments.view_bank_evidence');

  // Filter State
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'PENDING' | 'CONFIRMED' | 'REJECTED'>('PENDING');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedBankAccountId, setSelectedBankAccountId] = React.useState<string>('ALL');
  const [fromDate, setFromDate] = React.useState<string>('');
  const [toDate, setToDate] = React.useState<string>('');
  const [page, setPage] = React.useState(1);
  const limit = 10;

  // Dialog State
  const [reviewPaymentId, setReviewPaymentId] = React.useState<string | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = React.useState(false);
  const [selectedReceipt, setSelectedReceipt] = React.useState<PaymentReceiptResponseDto | null>(null);

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Query: Manager PIN Status
  const { data: pinStatusData, refetch: refetchPinStatus } = useManagerPinControllerGetStatus({
    query: {
      enabled: canManagePin,
      staleTime: 10000,
    },
  });
  const pinStatus = (pinStatusData as any)?.data || pinStatusData;

  // Query: Bank Accounts for Filter
  const { data: bankAccountsData } = useBankAccountsControllerFindAll();
  const bankAccounts = Array.isArray((bankAccountsData as any)?.data)
    ? (bankAccountsData as any).data
    : Array.isArray(bankAccountsData)
    ? bankAccountsData
    : [];

  // Query: Transfers
  const queryParams = React.useMemo(() => {
    return {
      status: statusFilter === 'ALL' ? undefined : (statusFilter as any),
      search: debouncedSearch.trim() || undefined,
      bankAccountId: selectedBankAccountId === 'ALL' ? undefined : selectedBankAccountId,
      fromDate: fromDate ? new Date(fromDate).toISOString() : undefined,
      toDate: toDate ? new Date(toDate).toISOString() : undefined,
      page,
      limit,
    };
  }, [statusFilter, debouncedSearch, selectedBankAccountId, fromDate, toDate, page, limit]);

  const {
    data: transfersResponse,
    isLoading,
    isFetching,
    refetch: refetchTransfers,
  } = usePaymentsControllerGetPendingBankTransfers(queryParams, {
    query: {
      enabled: canReadTransfers,
      staleTime: 5000,
    },
  });

  const responsePayload = (transfersResponse as any)?.data || transfersResponse;
  const transfers: any[] = Array.isArray(responsePayload?.data)
    ? responsePayload.data
    : Array.isArray(responsePayload)
    ? responsePayload
    : [];
  const meta = responsePayload?.meta || { total: transfers.length, page: 1, limit, totalPages: 1 };

  // Calculate quick summary metrics from current records
  const pendingCount = transfers.filter((t) => t.status === 'PENDING').length;
  const pendingTotal = transfers
    .filter((t) => t.status === 'PENDING')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Bank Transfer Approvals"
        description="Independent portal verification for salon bank transfer receipts, supporting slips & maker-checker settlement."
      >
        <div className="flex items-center gap-2">
          {canManagePin && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsPinModalOpen(true)}
              className="gap-2 text-xs font-semibold"
            >
              <KeyRound size={14} className="text-amber-600" />
              <span>Approval PIN</span>
              {pinStatus?.isEnrolled ? (
                <span className="h-2 w-2 rounded-full bg-emerald-500" title="PIN Configured" />
              ) : pinStatus?.isLocked ? (
                <span className="h-2 w-2 rounded-full bg-rose-500" title="PIN Locked" />
              ) : (
                <span className="h-2 w-2 rounded-full bg-amber-400" title="No PIN Enrolled" />
              )}
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchTransfers();
              refetchPinStatus();
            }}
            disabled={isFetching}
            className="gap-1.5 text-xs font-semibold"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </Button>
        </div>
      </PageHeader>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Pending Card */}
        <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-semibold uppercase tracking-wider">Pending Verification</span>
            <Clock size={16} />
          </div>
          <div className="font-mono text-2xl font-bold text-amber-950">
            LKR {pendingTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-amber-700">{pendingCount} transfer(s) awaiting manager verification</p>
        </div>

        {/* PIN Security Status Card */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-slate-700">
            <span className="text-xs font-semibold uppercase tracking-wider">Manager Authorization</span>
            <ShieldCheck size={16} className="text-emerald-600" />
          </div>
          <div className="text-base font-bold text-slate-900 mt-1">
            {pinStatus?.isLocked ? (
              <span className="text-rose-600 flex items-center gap-1.5">
                <ShieldAlert size={16} /> PIN Locked
              </span>
            ) : pinStatus?.isEnrolled ? (
              <span className="text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 size={16} /> PIN Active & Ready
              </span>
            ) : (
              <span className="text-amber-600 flex items-center gap-1.5">
                <KeyRound size={16} /> PIN Not Configured
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            {pinStatus?.isEnrolled
              ? `Last updated: ${pinStatus.lastChangedAt ? new Date(pinStatus.lastChangedAt).toLocaleDateString() : 'N/A'}`
              : 'Enroll your approval PIN to authorize transfers'}
          </p>
        </div>

        {/* Verification Policy Notice */}
        <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-blue-800">
            <span className="text-xs font-semibold uppercase tracking-wider">Audit Rule</span>
            <Building2 size={16} />
          </div>
          <p className="text-xs font-semibold text-blue-950">Strict Maker-Checker Separation</p>
          <p className="text-[11px] text-blue-800/90 leading-relaxed">
            The cashier who recorded the payment cannot approve or reject it. Funds must be verified in the destination bank portal.
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            {(['PENDING', 'CONFIRMED', 'REJECTED', 'ALL'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md transition-all ${
                  statusFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'PENDING'
                  ? 'Pending'
                  : tab === 'CONFIRMED'
                  ? 'Confirmed'
                  : tab === 'REJECTED'
                  ? 'Rejected'
                  : 'All Transfers'}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative flex-1 max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search ref, payment #, invoice #, client..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>
        </div>

        {/* Secondary filters row */}
        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Bank Account:</span>
            <select
              value={selectedBankAccountId}
              onChange={(e) => {
                setSelectedBankAccountId(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
            >
              <option value="ALL">All Bank Accounts</option>
              {bankAccounts.map((acc: any) => (
                <option key={acc.id} value={acc.id}>
                  {acc.bankName} - {acc.accountAlias} ({acc.accountNumberMasked || '****'})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                setPage(1);
              }}
              className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                setPage(1);
              }}
              className="px-2 py-1 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          {(searchTerm || selectedBankAccountId !== 'ALL' || fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setSelectedBankAccountId('ALL');
                setFromDate('');
                setToDate('');
                setPage(1);
              }}
              className="text-xs text-rose-600 hover:text-rose-800 font-semibold underline ml-auto"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-slate-900 border-r-transparent mb-2" />
            <p>Loading verification queue...</p>
          </div>
        ) : transfers.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs space-y-1">
            <Building2 size={24} className="mx-auto text-slate-300 mb-2" />
            <p className="font-semibold text-slate-600">No bank transfers found matching your filters.</p>
            <p className="text-[11px]">When cashiers initiate bank transfers at the POS, they will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[10px] uppercase">
                <tr>
                  <th className="py-3 px-4">Payment #</th>
                  <th className="py-3 px-4">Invoice / Client</th>
                  <th className="py-3 px-4">Destination Bank</th>
                  <th className="py-3 px-4">Bank Ref & Date</th>
                  <th className="py-3 px-4 text-right">Amount (LKR)</th>
                  <th className="py-3 px-4">Recorded By</th>
                  <th className="py-3 px-4 text-center">Slip Evidence</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                {transfers.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Payment # */}
                    <td className="py-3 px-4 font-bold text-slate-900">
                      <div>{p.paymentNumber}</div>
                      <span className="text-[10px] text-slate-400 font-sans">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </span>
                    </td>

                    {/* Invoice & Client */}
                    <td className="py-3 px-4 font-sans">
                      <div className="font-semibold text-slate-800">
                        {p.invoice?.invoiceNumber || p.invoiceNumber || 'N/A'}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate max-w-[140px]">
                        {p.invoice?.customer?.fullName || p.customer?.fullName || 'Walk-in'}
                      </div>
                    </td>

                    {/* Destination Bank Account */}
                    <td className="py-3 px-4 font-sans">
                      <div className="font-semibold text-slate-800 truncate max-w-[150px]">
                        {p.bankAccount?.bankName || '—'}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {p.bankAccount?.accountNumberMasked || '****'} {p.bankAccount?.accountAlias ? `(${p.bankAccount.accountAlias})` : ''}
                      </div>
                    </td>

                    {/* Bank Ref */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 font-mono">{p.bankTransferRef}</div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        {p.bankTransferDate
                          ? new Date(p.bankTransferDate).toLocaleDateString()
                          : 'N/A'}
                      </div>
                    </td>

                    {/* Amount */}
                    <td className="py-3 px-4 text-right font-bold text-slate-900">
                      LKR {Number(p.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>

                    {/* Recorded By */}
                    <td className="py-3 px-4 font-sans text-slate-600">
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 font-medium">
                        {p.createdBy?.username || '—'}
                      </span>
                    </td>

                    {/* Evidence Slip */}
                    <td className="py-3 px-4 text-center font-sans">
                      {p.evidence ? (
                        canViewEvidence ? (
                          <a
                            href={`${API_BASE_URL}/api/v1/payments/bank-transfers/${p.id}/evidence`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold"
                            title="View Slip Evidence"
                          >
                            <FileText size={13} />
                            <span>Slip</span>
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400">Attached</span>
                        )
                      ) : (
                        <span className="text-[10px] text-slate-300">—</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4 text-center font-sans">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'CONFIRMED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {p.status === 'CONFIRMED' ? (
                          <CheckCircle2 size={11} />
                        ) : p.status === 'REJECTED' ? (
                          <Ban size={11} />
                        ) : (
                          <Clock size={11} />
                        )}
                        <span>{p.status}</span>
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right font-sans">
                      <div className="flex items-center justify-end gap-1.5">
                        {p.status === 'PENDING' ? (
                          <Button
                            size="sm"
                            onClick={() => setReviewPaymentId(p.id)}
                            disabled={!canReview && !canApprove}
                            className="h-7 text-xs px-2.5 font-semibold bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-lg shadow-xs"
                          >
                            Review & Verify
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReviewPaymentId(p.id)}
                              className="h-7 text-xs px-2 font-medium"
                            >
                              Details
                            </Button>
                            {p.receipt && (
                              <button
                                type="button"
                                onClick={() => setSelectedReceipt(p.receipt)}
                                title="View Receipt"
                                className="p-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded"
                              >
                                <Printer size={14} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs">
            <span className="text-slate-500">
              Showing page {meta.page} of {meta.totalPages} ({meta.total} total transfers)
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page <= 1}
                className="h-7 px-2"
              >
                <ChevronLeft size={14} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((prev) => Math.min(meta.totalPages, prev + 1))}
                disabled={page >= meta.totalPages}
                className="h-7 px-2"
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Review Dialog */}
      {reviewPaymentId && (
        <BankTransferReviewDialog
          paymentId={reviewPaymentId}
          isOpen={Boolean(reviewPaymentId)}
          onClose={() => setReviewPaymentId(null)}
          onSuccess={() => {
            refetchTransfers();
          }}
        />
      )}

      {/* Manager Approval PIN Dialog */}
      <ManagerPinManagementDialog
        isOpen={isPinModalOpen}
        onClose={() => setIsPinModalOpen(false)}
        onSuccess={() => {
          refetchPinStatus();
        }}
      />

      {/* Payment Receipt Dialog */}
      {selectedReceipt && (
        <PaymentReceiptDialog
          receipt={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}
    </div>
  );
};
