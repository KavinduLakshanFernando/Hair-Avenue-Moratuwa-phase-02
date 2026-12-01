import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  ShoppingCart,
  Search,
  CheckCircle2,
  Ban,
  ShieldAlert,
  Printer,
  Sparkles,
  RefreshCw,
  Eye,
  Settings,
  X,
  Ticket,
  MoreHorizontal,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { cn } from '@/lib/utils';
import { ThemeToggle } from '@/features/theme';
import {
  useVouchersControllerFindAll,
  useVouchersControllerGetSummaryKpis,
  useVouchersControllerCancelVoucher,
  useVouchersControllerBlockVoucher,
  useVouchersControllerUnblockVoucher,
  useVouchersControllerFindById,
  useVouchersControllerGetPolicy,
  useVouchersControllerUpdatePolicy,
} from '@/generated/api/vouchers-gift-cards/vouchers-gift-cards';
import { IssueFreeVoucherDialog } from '../components/IssueFreeVoucherDialog';
import { SellPaidVoucherDialog } from '../components/SellPaidVoucherDialog';
import { VoucherPrintDialog } from '../components/VoucherPrintDialog';
import type { VoucherResponseDto } from '@/generated/api/model';
import {
  activationModeLabel,
  formatVoucherDate,
  formatVoucherDateTime,
  voucherTypeLabel,
} from '../utils/voucherDisplay';

function VoucherDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-bold uppercase text-stone-400">{label}</dt>
      <dd className="text-stone-800 font-medium mt-0.5">{value}</dd>
    </div>
  );
}

export const VouchersPage: React.FC = () => {
  const navigate = useNavigate();
  const isCashierTerminal = useCashierTerminalLayout();
  const canRead = usePermission('voucher.read');
  const canIssuePaid = usePermission('voucher.issue_paid');
  const canIssueFree = usePermission('voucher.issue_free');
  const canPrint = usePermission('voucher.print');
  const canReprint = usePermission('voucher.reprint');
  const canCancel = usePermission('voucher.cancel');
  const canBlock = usePermission('voucher.block');
  const canManageSettings = usePermission('voucher.manage_settings');

  // Filters state
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedType, setSelectedType] = React.useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = React.useState<string>('ALL');
  const [page, setPage] = React.useState(1);

  // Debounce search input to avoid query churn and race conditions
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Modal dialog states
  const [isSellOpen, setIsSellOpen] = React.useState(false);
  const [isFreeOpen, setIsFreeOpen] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [detailVoucherId, setDetailVoucherId] = React.useState<string | null>(null);
  const [printVoucherId, setPrintVoucherId] = React.useState<string | null>(null);
  const [isReprintMode, setIsReprintMode] = React.useState(false);
  const [openActionMenuId, setOpenActionMenuId] = React.useState<string | null>(null);

  // Close more menu when clicking outside
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.voucher-action-dropdown')) {
        setOpenActionMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Policy Settings Query & Mutation
  const { data: policyData, refetch: refetchPolicy } = useVouchersControllerGetPolicy({
    query: { enabled: canManageSettings && isSettingsOpen },
  });
  const updatePolicyMutation = useVouchersControllerUpdatePolicy();

  // Detail Voucher Query
  const { data: detailVoucherData, isLoading: isDetailLoading } = useVouchersControllerFindById(
    detailVoucherId || '',
    { query: { enabled: Boolean(detailVoucherId) } }
  );
  const detailVoucher = detailVoucherData as VoucherResponseDto | undefined;

  const [policyValidityDays, setPolicyValidityDays] = React.useState<number>(90);
  const [policyExpiringSoonDays, setPolicyExpiringSoonDays] = React.useState<number>(7);
  const [policyExpiryPolicy, setPolicyExpiryPolicy] = React.useState<'EXACT_DURATION' | 'END_OF_DAY'>('EXACT_DURATION');
  const [policyMessage, setPolicyMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (policyData) {
      const p = policyData as any;
      if (p.defaultValidityDays) setPolicyValidityDays(p.defaultValidityDays);
      if (p.expiringSoonDays) setPolicyExpiringSoonDays(p.expiringSoonDays);
      if (p.expiryPolicy) setPolicyExpiryPolicy(p.expiryPolicy);
    }
  }, [policyData]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updatePolicyMutation.mutateAsync({
        data: {
          defaultValidityDays: policyValidityDays,
          expiringSoonDays: policyExpiringSoonDays,
          expiryPolicy: policyExpiryPolicy,
        },
      });
      setPolicyMessage('Settings updated successfully!');
      setTimeout(() => setPolicyMessage(null), 3000);
      void refetchPolicy();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Failed to update settings');
    }
  };

  // Action confirmations
  const [selectedVoucherForAction, setSelectedVoucherForAction] = React.useState<VoucherResponseDto | null>(null);
  const [actionType, setActionType] = React.useState<'CANCEL' | 'BLOCK' | 'UNBLOCK' | null>(null);
  const [actionReason, setActionReason] = React.useState('');
  const [actionError, setActionError] = React.useState('');

  const cancelMutation = useVouchersControllerCancelVoucher();
  const blockMutation = useVouchersControllerBlockVoucher();
  const unblockMutation = useVouchersControllerUnblockVoucher();

  // Queries
  const { data: kpiData, refetch: refetchKpis } = useVouchersControllerGetSummaryKpis({
    query: { enabled: canRead },
  });

  const {
    data: vouchersRaw,
    isLoading,
    refetch: refetchVouchers,
  } = useVouchersControllerFindAll(
    {
      search: debouncedSearch.trim() || undefined,
      type: selectedType !== 'ALL' ? (selectedType as any) : undefined,
      status: selectedStatus !== 'ALL' ? (selectedStatus as any) : undefined,
      page,
      limit: 15,
    },
    { query: { enabled: canRead } },
  );

  const vouchersData = (vouchersRaw as any)?.data || vouchersRaw;
  const vouchers: VoucherResponseDto[] = Array.isArray(vouchersData)
    ? vouchersData
    : vouchersData?.items ||
      (vouchersRaw as any)?.items ||
      (Array.isArray((vouchersRaw as any)?.data?.items) ? (vouchersRaw as any).data.items : []);
  const totalItems: number =
    vouchersData?.total ??
    (vouchersRaw as any)?.total ??
    (vouchersRaw as any)?.data?.total ??
    vouchers.length;
  const totalPages: number =
    vouchersData?.totalPages ??
    (vouchersRaw as any)?.totalPages ??
    Math.max(1, Math.ceil(totalItems / 15));

  const handleActionConfirm = async () => {
    if (!selectedVoucherForAction || !actionType) return;
    if (actionType !== 'UNBLOCK' && !actionReason.trim()) {
      setActionError('Reason is mandatory. Please enter a valid reason.');
      return;
    }
    setActionError('');
    try {
      if (actionType === 'CANCEL') {
        await cancelMutation.mutateAsync({
          id: selectedVoucherForAction.id,
          data: { reason: actionReason.trim() },
        });
      } else if (actionType === 'BLOCK') {
        await blockMutation.mutateAsync({
          id: selectedVoucherForAction.id,
          data: { reason: actionReason.trim() },
        });
      } else if (actionType === 'UNBLOCK') {
        await unblockMutation.mutateAsync({ id: selectedVoucherForAction.id });
      }
      setSelectedVoucherForAction(null);
      setActionType(null);
      setActionReason('');
      setActionError('');
      void refetchVouchers();
      void refetchKpis();
    } catch (err: any) {
      alert(err?.response?.data?.message || err?.message || 'Action failed');
    }
  };

  const getStatusBadge = (status: string, isExp: boolean, isSoon: boolean) => {
    if (status === 'REDEEMED') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
          REDEEMED
        </span>
      );
    }
    if (status === 'CANCELLED') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">
          CANCELLED
        </span>
      );
    }
    if (status === 'BLOCKED') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
          BLOCKED
        </span>
      );
    }
    if (status === 'PENDING_PAYMENT') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
          PENDING PAYMENT
        </span>
      );
    }
    if (status === 'SCHEDULED') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
          SCHEDULED
        </span>
      );
    }
    if (status === 'EXPIRED' || (status === 'ACTIVE' && isExp)) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">
          EXPIRED
        </span>
      );
    }
    if (status === 'ACTIVE') {
      return (
        <span
          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
            isSoon ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          {isSoon ? 'EXPIRING SOON' : 'ACTIVE'}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 text-stone-600">
        {status}
      </span>
    );
  };

  return (
    <div className={cn('space-y-6', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      {isCashierTerminal ? <CashierPortalBackButton /> : null}

      {/* Top Header with Back to POS Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          {!isCashierTerminal ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigate('/pos')}
              className="gap-1.5 rounded-full border-[#EBDDE8] bg-white text-xs font-bold text-[#70204F] hover:bg-[#FAF5F8] shadow-2xs shrink-0 cursor-pointer"
            >
              <ArrowLeft size={14} strokeWidth={2.5} />
              <span>Back to POS</span>
            </Button>
          ) : null}
          {!isCashierTerminal && (
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-stone-900">Voucher Management</h1>
                <span className="px-2 py-0.5 rounded-md bg-[#70204F]/10 text-[#70204F] text-xs font-bold font-mono">
                  {totalItems} total
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Paid and complimentary Hair Avenue vouchers • Sequential voucher codes
              </p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          {canManageSettings && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsSettingsOpen(true)}
              className="gap-1.5 border-stone-200 text-stone-700 hover:bg-stone-50 font-bold rounded-xl text-xs"
            >
              <Settings size={14} />
              Settings
            </Button>
          )}
          {canIssuePaid && (
            <Button
              size="sm"
              onClick={() => setIsSellOpen(true)}
              className="gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold rounded-xl text-xs"
            >
              <ShoppingBag size={14} />
              Sell Paid Voucher
            </Button>
          )}
          {canIssueFree && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIsFreeOpen(true)}
              className="gap-1.5 border-[#70204F] text-[#70204F] hover:bg-[#70204F]/5 font-bold rounded-xl text-xs"
            >
              <Sparkles size={14} />
              Issue Free Voucher
            </Button>
          )}
        </div>
      </div>

      {/* KPI Summary Cards */}
      {kpiData && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Total Issued</span>
            <div className="text-xl font-black text-stone-900 mt-1">{kpiData.totalIssued}</div>
            <div className="text-[10px] text-stone-500 mt-0.5">
              {kpiData.totalPaidVouchers} Paid • {kpiData.totalFreeVouchers} Free
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Active Vouchers</span>
            <div className="text-xl font-black text-emerald-700 mt-1">{kpiData.totalActive}</div>
            <div className="text-[10px] text-stone-500 mt-0.5">Eligible at POS</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Redeemed</span>
            <div className="text-xl font-black text-indigo-700 mt-1">{kpiData.totalRedeemed}</div>
            <div className="text-[10px] text-stone-500 mt-0.5">Consumed in bills</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Expired / Inactive</span>
            <div className="text-xl font-black text-stone-700 mt-1">
              {kpiData.totalExpired + kpiData.totalCancelled + (kpiData.totalBlocked || 0)}
            </div>
            <div className="text-[10px] text-stone-500 mt-0.5">
              {kpiData.totalExpired} Exp • {kpiData.totalCancelled} Cancelled{kpiData.totalBlocked ? ` • ${kpiData.totalBlocked} Blocked` : ''}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Paid Obligation</span>
            <div className="text-base font-black font-mono text-amber-700 mt-1">
              LKR {Number(kpiData.outstandingPaidVoucherLiability).toLocaleString('en-US', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-stone-500 mt-0.5">Outstanding liability</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#70204F]">Paid Sales Volume</span>
            <div className="text-base font-black font-mono text-[#70204F] mt-1">
              LKR {Number(kpiData.totalPaidVoucherSalesVolume).toLocaleString('en-US', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-stone-500 mt-0.5">Total collected</div>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[280px]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search code (e.g. #0001 or 0001) or customer..."
              className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#70204F]"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                className="absolute right-2.5 top-2.5 text-stone-400 hover:text-stone-600 transition-colors"
                title="Clear search"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
          >
            <option value="ALL">All Types</option>
            <option value="PAID">Paid Vouchers</option>
            <option value="FREE">Free / Complimentary</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="REDEEMED">Redeemed</option>
            <option value="PENDING_PAYMENT">Pending Payment</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void refetchVouchers();
            void refetchKpis();
          }}
          className="gap-1.5 rounded-xl text-xs font-semibold"
        >
          <RefreshCw size={13} />
          Refresh
        </Button>
      </div>

      {/* Vouchers Table */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/80 text-[10px] uppercase font-bold text-stone-400">
                <th className="py-3 px-4">Code</th>
                <th className="py-3 px-4">Type &amp; Benefit</th>
                <th className="py-3 px-4">Customer / Recipient</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Validity Period</th>
                <th className="py-3 px-4">Issued By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-400">
                    Loading vouchers...
                  </td>
                </tr>
              ) : vouchers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-stone-400">
                    No vouchers found matching criteria.
                  </td>
                </tr>
              ) : (
                vouchers.map((v) => (
                  <tr key={v.id} className="hover:bg-stone-50/60 transition-colors">
                    {/* Code */}
                    <td className="py-3 px-4">
                      <div className="font-mono font-black text-sm text-[#70204F]">#{v.voucherCode}</div>
                      <div className="text-[10px] text-stone-400">
                        {formatVoucherDate(v.issuedAt)}
                      </div>
                    </td>

                    {/* Type & Benefit */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-stone-900">
                        {v.type === 'PAID'
                          ? `LKR ${Number(v.faceValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : v.benefitType === 'FIXED_AMOUNT'
                            ? `LKR ${Number(v.faceValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })} Discount`
                            : v.benefitType === 'PERCENTAGE'
                              ? `${v.percentageValue}% Off`
                              : v.serviceName || 'Free Service'}
                      </div>
                      <div className="text-[10px] font-semibold text-stone-500">
                        {voucherTypeLabel(v.type, v.benefitType)}
                        {v.issueReason && ` • ${v.issueReason}`}
                      </div>
                    </td>

                    {/* Customer */}
                    <td className="py-3 px-4">
                      <div className="font-bold text-stone-800">
                        {v.recipientName || v.purchaserName || 'Walk-in Client'}
                      </div>
                      {v.recipientPhone && <div className="text-[10px] font-mono text-stone-500">{v.recipientPhone}</div>}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">{getStatusBadge(v.status, v.isExpired, v.isExpiringSoon)}</td>

                    {/* Validity */}
                    <td className="py-3 px-4">
                      <div className="text-stone-700">
                        Until {formatVoucherDate(v.expiresAt)}
                      </div>
                      <div className="text-[10px] text-stone-400">{v.daysRemaining} days remaining</div>
                    </td>

                    {/* Issued By */}
                    <td className="py-3 px-4 text-stone-600">{v.issuedByName || 'Staff'}</td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {v.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={() => navigate(`/pos?voucherCode=${v.voucherCode}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#70204F]/10 text-[#70204F] hover:bg-[#70204F] hover:text-white font-bold text-[11px] transition-all"
                            title="Create Invoice & Redeem at POS"
                          >
                            <ShoppingCart size={12} />
                            <span>Create Invoice</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailVoucherId(v.id)}
                          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
                          title="View Details & History"
                        >
                          <Eye size={14} />
                        </button>

                        {/* More Actions Dropdown (Print, Cancel, Block/Unblock) */}
                        <div className="relative inline-block text-left voucher-action-dropdown">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenActionMenuId(openActionMenuId === v.id ? null : v.id);
                            }}
                            className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
                            title="More options"
                            aria-label="More options"
                          >
                            <MoreHorizontal size={15} />
                          </button>

                          {openActionMenuId === v.id && (
                            <div className="absolute right-0 z-30 mt-1 w-44 rounded-xl border border-stone-200 bg-white py-1 shadow-lg divide-y divide-stone-100 text-left">
                              {(canPrint || canReprint) && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      setPrintVoucherId(v.id);
                                      setIsReprintMode(true);
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50 font-medium transition-colors"
                                  >
                                    <Printer size={13} className="text-stone-500" />
                                    <span>Print Slip</span>
                                  </button>
                                </div>
                              )}

                              {canBlock && (v.status === 'ACTIVE' || v.status === 'BLOCKED') && (
                                <div className="py-0.5">
                                  {v.status === 'ACTIVE' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        setSelectedVoucherForAction(v);
                                        setActionType('BLOCK');
                                      }}
                                      className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 font-medium transition-colors"
                                    >
                                      <ShieldAlert size={13} className="text-amber-600" />
                                      <span>Block Voucher</span>
                                    </button>
                                  )}
                                  {v.status === 'BLOCKED' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenActionMenuId(null);
                                        setSelectedVoucherForAction(v);
                                        setActionType('UNBLOCK');
                                      }}
                                      className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-emerald-700 hover:bg-emerald-50 font-medium transition-colors"
                                    >
                                      <CheckCircle2 size={13} className="text-emerald-600" />
                                      <span>Unblock Voucher</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              {canCancel && v.status !== 'REDEEMED' && v.status !== 'CANCELLED' && (
                                <div className="py-0.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenActionMenuId(null);
                                      setSelectedVoucherForAction(v);
                                      setActionType('CANCEL');
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50 font-medium transition-colors"
                                  >
                                    <Ban size={13} className="text-rose-600" />
                                    <span>Cancel Voucher</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Controls */}
      <div className="flex items-center justify-between border border-stone-200 px-4 py-3 bg-white rounded-2xl shadow-xs">
        <div className="text-xs text-stone-500 font-medium">
          Showing {vouchers.length > 0 ? (page - 1) * 15 + 1 : 0} to{' '}
          {Math.min(page * 15, totalItems)} of {totalItems} voucher{totalItems === 1 ? '' : 's'}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || isLoading}
            className="text-xs rounded-xl h-8 px-3"
          >
            Previous
          </Button>
          <span className="text-xs text-stone-600 font-semibold px-2">
            Page {page} of {Math.max(1, totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || isLoading}
            className="text-xs rounded-xl h-8 px-3"
          >
            Next
          </Button>
        </div>
      </div>

      {/* Dialogs */}
      <SellPaidVoucherDialog
        isOpen={isSellOpen}
        onClose={() => setIsSellOpen(false)}
        onSuccess={(v) => {
          setPrintVoucherId(v.id);
          setIsReprintMode(false);
          void refetchVouchers();
          void refetchKpis();
        }}
      />

      <IssueFreeVoucherDialog
        isOpen={isFreeOpen}
        onClose={() => setIsFreeOpen(false)}
        onSuccess={(v) => {
          setPrintVoucherId(v.id);
          setIsReprintMode(false);
          void refetchVouchers();
          void refetchKpis();
        }}
      />

      <VoucherPrintDialog
        isOpen={Boolean(printVoucherId)}
        onClose={() => setPrintVoucherId(null)}
        voucherId={printVoucherId}
        isReprint={isReprintMode}
      />

      {/* Detail Modal */}
      {detailVoucherId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-[#70204F] text-white">
              <div className="flex items-center gap-2">
                <Ticket className="h-5 w-5 text-pink-200" />
                <div>
                  <h3 className="text-sm font-bold">
                    Voucher #{detailVoucher?.voucherCode ?? '…'}
                  </h3>
                  <p className="text-[11px] text-pink-200">
                    {detailVoucher
                      ? voucherTypeLabel(detailVoucher.type, detailVoucher.benefitType)
                      : 'Loading details…'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailVoucherId(null)}
                className="text-pink-200 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs text-stone-800">
              {isDetailLoading || !detailVoucher ? (
                <p className="py-12 text-center text-stone-400">Loading voucher details…</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3 bg-stone-50 rounded-xl">
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Status</span>
                      <div className="mt-0.5">
                        {getStatusBadge(
                          detailVoucher.status,
                          detailVoucher.isExpired,
                          detailVoucher.isExpiringSoon,
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Face value / benefit</span>
                      <div className="font-bold font-mono text-sm text-[#70204F] mt-0.5">
                        {detailVoucher.type === 'PAID' || detailVoucher.benefitType === 'FIXED_AMOUNT'
                          ? `LKR ${Number(detailVoucher.faceValue || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : detailVoucher.benefitType === 'PERCENTAGE'
                            ? `${detailVoucher.percentageValue}% discount`
                            : detailVoucher.serviceName || 'Free service'}
                      </div>
                      {detailVoucher.type === 'PAID' && detailVoucher.purchasePrice != null && (
                        <p className="text-[10px] text-stone-500 mt-0.5">
                          Collected: LKR{' '}
                          {Number(detailVoucher.purchasePrice).toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-stone-200 divide-y divide-stone-100">
                    <p className="px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[#70204F] bg-stone-50">
                      Dates & validity (Asia/Colombo)
                    </p>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 p-3">
                      <VoucherDetailRow label="Issued" value={formatVoucherDateTime(detailVoucher.issuedAt)} />
                      <VoucherDetailRow label="Issued by" value={detailVoucher.issuedByName || 'Staff'} />
                      <VoucherDetailRow label="Valid from" value={formatVoucherDateTime(detailVoucher.validFrom)} />
                      <VoucherDetailRow label="Expires" value={formatVoucherDateTime(detailVoucher.expiresAt)} />
                      <VoucherDetailRow
                        label="Activation"
                        value={activationModeLabel(detailVoucher.activationMode)}
                      />
                      <VoucherDetailRow
                        label="Time remaining"
                        value={
                          detailVoucher.isExpired
                            ? 'Expired'
                            : `${detailVoucher.daysRemaining} day(s) — expiring ${formatVoucherDate(detailVoucher.expiresAt)}`
                        }
                      />
                    </dl>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Purchaser</span>
                      <p className="font-bold text-stone-900 mt-0.5">
                        {detailVoucher.purchaserName || 'Walk-in client'}
                      </p>
                    </div>
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Recipient</span>
                      <p className="font-bold text-stone-900 mt-0.5">
                        {detailVoucher.recipientName || '—'}
                      </p>
                      {detailVoucher.recipientPhone && (
                        <p className="font-mono text-[10px] text-stone-500">{detailVoucher.recipientPhone}</p>
                      )}
                    </div>
                  </div>

                  {detailVoucher.allowedSectionNames && detailVoucher.allowedSectionNames.length > 0 && (
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Eligible sections</span>
                      <p className="text-stone-700 mt-0.5">{detailVoucher.allowedSectionNames.join(', ')}</p>
                    </div>
                  )}

                  {detailVoucher.issueReason && (
                    <div>
                      <span className="text-stone-400 font-bold uppercase text-[10px]">Issue reason</span>
                      <p className="text-stone-700 mt-0.5 italic">&quot;{detailVoucher.issueReason}&quot;</p>
                    </div>
                  )}

                  <div>
                    <span className="text-stone-400 font-bold uppercase text-[10px]">Redemption</span>
                    {detailVoucher.redeemedAt ? (
                      <div className="mt-1 p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-0.5">
                        <p className="font-bold text-emerald-900">
                          {formatVoucherDateTime(detailVoucher.redeemedAt)}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          By: {detailVoucher.redeemedByName || 'Cashier'}
                        </p>
                        {detailVoucher.redeemedInvoiceNumber && (
                          <p className="text-[11px] text-emerald-800 font-mono">
                            Invoice {detailVoucher.redeemedInvoiceNumber}
                            {detailVoucher.redemptionAmount != null
                              ? ` · LKR ${Number(detailVoucher.redemptionAmount).toFixed(2)} applied`
                              : ''}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-stone-500 italic mt-1">Not redeemed — single use only at POS settlement.</p>
                    )}
                  </div>

                  {(detailVoucher.cancelledAt || detailVoucher.blockedAt) && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                      {detailVoucher.cancelledAt && (
                        <p>Cancelled {formatVoucherDateTime(detailVoucher.cancelledAt)}</p>
                      )}
                      {detailVoucher.cancellationReason && (
                        <p className="italic text-[11px]">{detailVoucher.cancellationReason}</p>
                      )}
                      {detailVoucher.blockedAt && (
                        <p className="mt-1">Blocked {formatVoucherDateTime(detailVoucher.blockedAt)}</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="px-6 py-3 border-t border-stone-100 bg-stone-50 flex justify-end gap-2">
              {detailVoucher && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPrintVoucherId(detailVoucher.id);
                    setIsReprintMode(true);
                  }}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <Printer size={13} />
                  Print slip
                </Button>
              )}
              <Button size="sm" onClick={() => setDetailVoucherId(null)} className="text-xs font-semibold">
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Policy Settings Modal */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100 bg-stone-900 text-white">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-stone-300" />
                <h3 className="text-sm font-bold">Voucher Policy Settings</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="text-stone-400 hover:text-white p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePolicy} className="p-6 space-y-4 text-xs text-stone-800">
              <p className="text-[11px] text-stone-600 leading-relaxed rounded-xl bg-stone-50 border border-stone-200 p-3">
                Salon-wide defaults for <strong>new</strong> vouchers: how many days they stay valid, when the list
                shows &quot;Expiring soon&quot;, and whether expiry is exact 24-hour duration or end of day
                (Colombo time). Does not change vouchers already issued.
              </p>
              {policyMessage && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                  {policyMessage}
                </div>
              )}

              <div>
                <label className="font-bold text-stone-700 block mb-1">Default Validity (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="730"
                  value={policyValidityDays}
                  onChange={(e) => setPolicyValidityDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  required
                />
                <p className="text-[10px] text-stone-400 mt-1">Default validity assigned to new vouchers (default: 90 days)</p>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">Expiring Soon Threshold (Days)</label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={policyExpiringSoonDays}
                  onChange={(e) => setPolicyExpiringSoonDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                  required
                />
                <p className="text-[10px] text-stone-400 mt-1">Days before expiry when status changes to 'Expiring Soon'</p>
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">Expiry Policy</label>
                <select
                  value={policyExpiryPolicy}
                  onChange={(e) => setPolicyExpiryPolicy(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#70204F]"
                >
                  <option value="EXACT_DURATION">Exact Duration (validityDays * 24 hours)</option>
                  <option value="END_OF_DAY">End of Day (Midnight Colombo Local Time)</option>
                </select>
                <p className="text-[10px] text-stone-400 mt-1">Enforced using backend server time (Asia/Colombo)</p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-stone-100">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsSettingsOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={updatePolicyMutation.isPending}
                  className="bg-[#70204F] hover:bg-[#5C1B42] text-white font-bold"
                >
                  {updatePolicyMutation.isPending ? 'Saving...' : 'Save Settings'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Sensitive Actions */}
      {actionType && selectedVoucherForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-bold text-stone-900">
              {actionType === 'CANCEL' ? 'Cancel Voucher' : actionType === 'BLOCK' ? 'Block Voucher' : 'Unblock Voucher'}
            </h3>
            <p className="text-xs text-stone-600">
              Are you sure you want to {actionType.toLowerCase()} voucher #{selectedVoucherForAction.voucherCode}?
            </p>
            {actionType !== 'UNBLOCK' && (
              <div className="space-y-1">
                <input
                  type="text"
                  value={actionReason}
                  onChange={(e) => {
                    setActionReason(e.target.value);
                    if (actionError) setActionError('');
                  }}
                  placeholder="Enter mandatory reason..."
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:ring-2 focus:ring-[#70204F] ${
                    actionError ? 'border-rose-400 bg-rose-50/30' : 'border-stone-200'
                  }`}
                  required
                />
                {actionError && (
                  <p className="text-[11px] text-rose-600 font-semibold">{actionError}</p>
                )}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setActionType(null);
                  setSelectedVoucherForAction(null);
                  setActionReason('');
                  setActionError('');
                }}
              >
                Back
              </Button>
              <Button
                size="sm"
                onClick={handleActionConfirm}
                disabled={actionType !== 'UNBLOCK' && !actionReason.trim()}
                className="bg-[#70204F] hover:bg-[#5C1B42] text-white disabled:opacity-50"
              >
                Confirm
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
