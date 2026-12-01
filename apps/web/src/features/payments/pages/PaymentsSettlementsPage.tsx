import * as React from 'react';
import {
  Search,
  RefreshCw,
  Banknote,
  CreditCard,
  Building2,
  Clock,
  TrendingUp,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Trash2,
  Calendar,
  ChevronDown,
} from 'lucide-react';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import {
  usePaymentsControllerFindPaymentSettlements,
  usePaymentsControllerGetPaymentSettlementsSummary,
} from '@/generated/api/payments-settlement/payments-settlement';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useBankAccountsControllerFindAll } from '@/generated/api/bank-accounts/bank-accounts';
import { useCardTerminalsControllerFindAll } from '@/generated/api/card-terminals/card-terminals';
import { useUsersControllerFindAll } from '@/generated/api/users/users';
import { formatLkr } from '@/features/pos/utils/invoiceSectionDisplay';
import { PaymentSettlementDetailDrawer } from '../components/PaymentSettlementDetailDrawer';
import type {
  PaymentListItemDto,
  PaymentsControllerFindPaymentSettlementsDatePreset,
  PaymentsControllerFindPaymentSettlementsParams,
  PaymentsControllerFindPaymentSettlementsStatus,
} from '@/generated/api/model';
import { cn } from '@/lib/utils';
import {
  businessDateRangeToIso,
  type BusinessDatePreset,
} from '@/lib/businessDateRange';

type MethodTab = 'ALL' | 'CASH' | 'CARD' | 'BANK_TRANSFER' | 'MIXED';
type StatusTab = 'ALL' | PaymentsControllerFindPaymentSettlementsStatus;

const SECTION_BADGE_CLASS: Record<string, string> = {
  GENTS: 'bg-blue-50 text-blue-700 border-blue-200/70',
  LADIES: 'bg-rose-50 text-rose-700 border-rose-200/70',
  WEDDINGS: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/70',
  RETAIL: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
};

export const PaymentsSettlementsPage: React.FC = () => {
  const canRead = usePermission('payments.read');

  const [sectionId, setSectionId] = React.useState<string>('ALL');
  const [methodTab, setMethodTab] = React.useState<MethodTab>('ALL');
  const [statusTab, setStatusTab] = React.useState<StatusTab>('ALL');
  const [datePreset, setDatePreset] = React.useState<BusinessDatePreset>('THIS_MONTH');
  const [customStart, setCustomStart] = React.useState('');
  const [customEnd, setCustomEnd] = React.useState('');
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [cashierId, setCashierId] = React.useState('ALL');
  const [cardTerminalId, setCardTerminalId] = React.useState('ALL');
  const [bankAccountId, setBankAccountId] = React.useState('ALL');
  const [page, setPage] = React.useState(1);
  const limit = 15;
  const [detailPaymentId, setDetailPaymentId] = React.useState<string | null>(null);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchTerm]);

  const { data: sectionsRaw } = useSectionsControllerFindAll({ isActive: true });
  const sections = React.useMemo(() => {
    const list = Array.isArray(sectionsRaw)
      ? sectionsRaw
      : ((sectionsRaw as unknown as { data?: Array<{ id: string; code: string; name: string }> })?.data ??
          []);
    return list;
  }, [sectionsRaw]);

  const canListUsers = usePermission('users.read');
  const { data: usersData } = useUsersControllerFindAll(
    { page: 1, limit: 100 },
    { query: { enabled: canListUsers } },
  );
  const users = (usersData as { items?: { id: string; fullName: string }[] })?.items ?? [];

  const { data: bankAccountsData } = useBankAccountsControllerFindAll();
  const bankAccounts = Array.isArray((bankAccountsData as { data?: unknown[] })?.data)
    ? (bankAccountsData as { data: { id: string; accountAlias: string }[] }).data
    : [];

  const { data: terminalsData } = useCardTerminalsControllerFindAll({ isActive: true });
  const terminals = Array.isArray(terminalsData)
    ? terminalsData
    : ((terminalsData as { data?: unknown[] })?.data ?? []);

  const filterParams = React.useMemo((): PaymentsControllerFindPaymentSettlementsParams => {
    const dateRange =
      datePreset === 'ALL'
        ? {}
        : businessDateRangeToIso({ preset: datePreset, customStart, customEnd });

    const params: PaymentsControllerFindPaymentSettlementsParams = {
      page,
      limit,
      search: debouncedSearch.trim() || undefined,
      sectionId: sectionId === 'ALL' ? undefined : sectionId,
      cashierId: cashierId === 'ALL' ? undefined : cashierId,
      cardTerminalId: cardTerminalId === 'ALL' ? undefined : cardTerminalId,
      bankAccountId: bankAccountId === 'ALL' ? undefined : bankAccountId,
      status: statusTab === 'ALL' ? undefined : statusTab,
    };

    if (methodTab === 'MIXED') {
      params.mixedOnly = true;
    } else if (methodTab !== 'ALL') {
      params.method = methodTab;
    }

    if (datePreset !== 'ALL') {
      params.datePreset =
        datePreset === 'CUSTOM'
          ? 'CUSTOM'
          : (datePreset as PaymentsControllerFindPaymentSettlementsDatePreset);
      params.startDate = dateRange.startDate;
      params.endDate = dateRange.endDate;
    }

    return params;
  }, [
    page,
    limit,
    debouncedSearch,
    datePreset,
    sectionId,
    cashierId,
    cardTerminalId,
    bankAccountId,
    statusTab,
    methodTab,
    customStart,
    customEnd,
  ]);

  const {
    data: listData,
    isLoading,
    isFetching,
    refetch,
  } = usePaymentsControllerFindPaymentSettlements(filterParams, {
    query: { enabled: canRead, staleTime: 8000 },
  });

  const { data: summaryData } = usePaymentsControllerGetPaymentSettlementsSummary(filterParams, {
    query: { enabled: canRead, staleTime: 8000 },
  });

  const listPayload = (listData as { data?: typeof listData })?.data ?? listData;
  const items: PaymentListItemDto[] = listPayload?.items ?? [];
  const total = listPayload?.total ?? 0;
  const totalPages = listPayload?.totalPages ?? 1;

  const summary = (summaryData as { data?: typeof summaryData })?.data ?? summaryData;

  const clearFilters = () => {
    setSectionId('ALL');
    setMethodTab('ALL');
    setStatusTab('ALL');
    setDatePreset('THIS_MONTH');
    setCustomStart('');
    setCustomEnd('');
    setSearchTerm('');
    setCashierId('ALL');
    setCardTerminalId('ALL');
    setBankAccountId('ALL');
    setPage(1);
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      PENDING: 'bg-amber-50 text-amber-700 border-amber-200/70',
      FAILED: 'bg-rose-50 text-rose-700 border-rose-200/70',
      REJECTED: 'bg-rose-50 text-rose-800 border-rose-300/70',
      CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200',
    };
    return (
      <span
        className={cn(
          'inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wide',
          map[status] ?? 'bg-slate-50 text-slate-700 border-slate-200',
        )}
      >
        {status}
      </span>
    );
  };

  const kpiCard = (label: string, value: string, icon: React.ReactNode) => (
    <div className="rounded-2xl border border-[#EBDDE8] bg-white p-3.5 shadow-xs flex flex-col justify-between min-h-[82px] hover:border-[#ECCFE2] transition-colors">
      <div className="flex items-center justify-between gap-1">
        <p className="text-[10px] font-bold uppercase tracking-wider text-[#85778A] truncate">{label}</p>
        <span className="shrink-0">{icon}</span>
      </div>
      <p className="mt-2 text-base font-black text-[#281B2A] tabular-nums tracking-tight">
        LKR {formatLkr(Number(value || 0))}
      </p>
    </div>
  );

  if (!canRead) {
    return (
      <div className="p-6">
        <p className="text-sm font-semibold text-rose-700">You do not have permission to view payment settlements.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8 max-w-[1700px] mx-auto">
      {/* Header section matching reference image 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#281B2A] tracking-tight">Payments &amp; Settlements</h1>
          <p className="text-xs text-[#85778A] mt-1">
            Authoritative collections ledger with section-wise reporting on one shared MAIN cash drawer.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-xl border border-[#EBDDE8] bg-white px-3.5 py-2 text-xs font-semibold text-[#281B2A] hover:bg-[#F6EAF2] hover:text-[#70204F] transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin text-[#70204F]' : 'text-[#85778A]'} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Full-width Search Bar matching reference image */}
      <div className="relative w-full">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
        <input
          type="text"
          placeholder="Search payment, invoice, reference, or customer..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-[#EBDDE8] bg-white text-xs text-[#281B2A] placeholder-[#85778A] focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] shadow-xs transition-all"
        />
      </div>

      {/* Filter Row matching reference image 1 */}
      <div className="flex flex-wrap items-end gap-2.5 sm:gap-3">
        {/* Section Filter */}
        <div className="flex flex-col gap-1 min-w-[130px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Section</label>
          <div className="relative">
            <select
              value={sectionId}
              onChange={(e) => {
                setSectionId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Payment Method Filter */}
        <div className="flex flex-col gap-1 min-w-[130px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Payment method</label>
          <div className="relative">
            <select
              value={methodTab}
              onChange={(e) => {
                setMethodTab(e.target.value as MethodTab);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All methods</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="MIXED">Mixed</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Period Filter */}
        <div className="flex flex-col gap-1 min-w-[130px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Period</label>
          <div className="relative">
            <select
              value={datePreset}
              onChange={(e) => {
                setDatePreset(e.target.value as BusinessDatePreset);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="TODAY">Today</option>
              <option value="YESTERDAY">Yesterday</option>
              <option value="THIS_WEEK">This week</option>
              <option value="THIS_MONTH">This month</option>
              <option value="LAST_MONTH">Last month</option>
              <option value="ALL">All time</option>
              <option value="CUSTOM">Custom</option>
            </select>
            <Calendar size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Status Filter */}
        <div className="flex flex-col gap-1 min-w-[100px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Status</label>
          <div className="relative">
            <select
              value={statusTab}
              onChange={(e) => {
                setStatusTab(e.target.value as StatusTab);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Cashier Filter */}
        <div className="flex flex-col gap-1 min-w-[130px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Cashier</label>
          <div className="relative">
            <select
              value={cashierId}
              onChange={(e) => {
                setCashierId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All cashiers</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Terminal Filter */}
        <div className="flex flex-col gap-1 min-w-[130px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Terminal</label>
          <div className="relative">
            <select
              value={cardTerminalId}
              onChange={(e) => {
                setCardTerminalId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All terminals</option>
              {(terminals as { id: string; terminalName: string }[]).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.terminalName}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Bank Account Filter */}
        <div className="flex flex-col gap-1 min-w-[140px] flex-1 sm:flex-none">
          <label className="text-[11px] font-semibold text-[#85778A]">Bank account</label>
          <div className="relative">
            <select
              value={bankAccountId}
              onChange={(e) => {
                setBankAccountId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-3 pr-8 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] shadow-xs focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All bank accounts</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.accountAlias}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>
        </div>

        {/* Clear Filters Button */}
        <div className="flex flex-col justify-end">
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 px-3 rounded-xl text-xs font-semibold text-[#70204F] hover:bg-[#F6EAF2] hover:text-[#5C1B42] flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Clear all active filters"
          >
            <Trash2 size={13} />
            <span>Clear filters</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Pickers if CUSTOM selected */}
      {datePreset === 'CUSTOM' && (
        <div className="flex items-center gap-2 p-3 rounded-xl border border-[#EBDDE8] bg-white w-fit text-xs text-[#281B2A] shadow-xs">
          <span className="font-semibold text-[#85778A]">Custom range:</span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => {
              setCustomStart(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#EBDDE8] px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#70204F]"
          />
          <span className="text-[#85778A]">to</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => {
              setCustomEnd(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-[#EBDDE8] px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#70204F]"
          />
        </div>
      )}

      {/* KPI 7-Grid matching reference image 1 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpiCard(
          'Confirmed collections',
          summary?.totalConfirmedCollections ?? '0',
          <TrendingUp size={15} className="text-emerald-500" />,
        )}
        {kpiCard(
          'CASH',
          summary?.cashCollections ?? '0',
          <Banknote size={15} className="text-emerald-600" />,
        )}
        {kpiCard(
          'CARD',
          summary?.cardCollections ?? '0',
          <CreditCard size={15} className="text-[#8A2D72]" />,
        )}
        {kpiCard(
          'BANK TRANSFER',
          summary?.bankTransferCollections ?? '0',
          <Building2 size={15} className="text-teal-600" />,
        )}
        {kpiCard(
          'PENDING VERIFICATION',
          summary?.pendingVerification ?? '0',
          <Clock size={15} className="text-amber-500" />,
        )}
        {kpiCard(
          'REFUNDS',
          summary?.refunds ?? '0',
          <AlertCircle size={15} className="text-rose-500" />,
        )}
        {kpiCard(
          'NET COLLECTIONS',
          summary?.netCollections ?? '0',
          <TrendingUp size={15} className="text-[#70204F]" />,
        )}
      </div>

      {/* Data Table Container matching reference image 1 */}
      <div className="rounded-2xl border border-[#EBDDE8] bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[1000px]">
            <thead className="bg-white border-b border-[#EBDDE8] text-[11px] font-bold text-[#85778A]">
              <tr>
                <th className="text-left px-4 py-3 font-semibold">Payment ref</th>
                <th className="text-left px-4 py-3 font-semibold">Invoice</th>
                <th className="text-left px-4 py-3 font-semibold">Date / time</th>
                <th className="text-left px-4 py-3 font-semibold">Section</th>
                <th className="text-left px-4 py-3 font-semibold">Customer</th>
                <th className="text-left px-4 py-3 font-semibold">Cashier</th>
                <th className="text-left px-4 py-3 font-semibold">Method</th>
                <th className="text-right px-4 py-3 font-semibold">Amount</th>
                <th className="text-left px-4 py-3 font-semibold">Terminal / Bank</th>
                <th className="text-left px-4 py-3 font-semibold">Slip / ref</th>
                <th className="text-left px-4 py-3 font-semibold">Status</th>
                <th className="text-right px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6EAF2]/80">
              {isLoading && (
                <tr>
                  <td colSpan={12} className="px-4 py-16 text-center text-[#85778A]">
                    <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#70204F] border-r-transparent mb-2" />
                    <p className="text-xs font-medium">Loading payment settlements...</p>
                  </td>
                </tr>
              )}
              {!isLoading && items.length === 0 && (
                <tr>
                  <td colSpan={12} className="px-4 py-16 text-center text-[#85778A]">
                    <div className="h-10 w-10 mx-auto rounded-full bg-[#F6EAF2] flex items-center justify-center text-[#70204F] mb-2">
                      <CreditCard size={18} />
                    </div>
                    <p className="font-bold text-[#281B2A] text-sm">No payment records found</p>
                    <p className="text-xs text-[#85778A] mt-0.5">No payment transactions match the active filters or search query</p>
                  </td>
                </tr>
              )}
              {items.map((row) => (
                <tr key={row.id} className="hover:bg-[#FDF7FA] transition-colors text-xs text-[#281B2A]">
                  {/* Payment ref */}
                  <td className="px-4 py-3 font-mono font-bold text-[#281B2A] whitespace-nowrap">
                    {row.paymentNumber}
                  </td>

                  {/* Invoice */}
                  <td className="px-4 py-3 font-mono text-[#70204F] font-semibold whitespace-nowrap">
                    {row.invoiceNumber}
                  </td>

                  {/* Date / time */}
                  <td className="px-4 py-3 text-[#281B2A] whitespace-nowrap">
                    {new Date(row.createdAt).toLocaleDateString('en-GB')}, {new Date(row.createdAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>

                  {/* Section */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-semibold border',
                        SECTION_BADGE_CLASS[row.section?.code ?? ''] ??
                          'bg-[#F6EAF2] text-[#70204F] border-[#ECCFE2]',
                      )}
                    >
                      {row.section?.name ? `${row.section.name} Section` : 'Salon'}
                    </span>
                  </td>

                  {/* Customer */}
                  <td className="px-4 py-3 text-[#281B2A] max-w-[130px] truncate">
                    {row.customer?.fullName ?? <span className="text-[#85778A]">—</span>}
                  </td>

                  {/* Cashier */}
                  <td className="px-4 py-3 text-[#281B2A] whitespace-nowrap">
                    {row.createdBy?.fullName ?? 'System Administrator'}
                  </td>

                  {/* Method */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="font-semibold text-[#281B2A]">{row.method}</span>
                    {row.isMixedInvoice && (
                      <span className="ml-1 text-[9px] rounded bg-purple-100 text-purple-800 px-1 font-bold">
                        MIXED
                      </span>
                    )}
                  </td>

                  {/* Amount */}
                  <td className="px-4 py-3 text-right font-mono font-bold text-[#281B2A] whitespace-nowrap">
                    {formatLkr(Number(row.amount))}
                  </td>

                  {/* Terminal / Bank */}
                  <td className="px-4 py-3 text-[#85778A] max-w-[120px] truncate whitespace-nowrap">
                    {row.cardTerminal?.terminalCode ?? row.bankAccount?.accountAlias ?? '—'}
                  </td>

                  {/* Slip / ref */}
                  <td className="px-4 py-3 text-[#85778A] max-w-[100px] truncate whitespace-nowrap">
                    {row.slipOrBankReference ?? '—'}
                  </td>

                  {/* Status */}
                  <td className="px-4 py-3 whitespace-nowrap">
                    {statusBadge(row.status)}
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailPaymentId(row.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#EBDDE8] bg-white text-[11px] font-semibold text-[#281B2A] hover:bg-[#F6EAF2] hover:text-[#70204F] hover:border-[#ECCFE2] transition-colors shadow-2xs cursor-pointer"
                      title="View payment settlement details"
                    >
                      <Eye size={12} />
                      <span>Detail</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination matching reference image 1 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#EBDDE8] bg-white px-4 py-3 text-xs text-[#85778A]">
          <div>
            Showing {items.length > 0 ? (page - 1) * limit + 1 : 0}–{Math.min(page * limit, total)} of {total} payments
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7 rounded-lg border border-[#EBDDE8] bg-white text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: Math.min(totalPages, 5) }, (_, idx) => {
              const pageNum = idx + 1;
              const isActive = pageNum === page;
              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  className={cn(
                    'h-7 w-7 rounded-lg text-xs font-bold flex items-center justify-center transition-colors cursor-pointer',
                    isActive
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : 'text-[#281B2A] hover:bg-[#F6EAF2]',
                  )}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="h-7 w-7 rounded-lg border border-[#EBDDE8] bg-white text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] disabled:opacity-30 disabled:hover:bg-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      <PaymentSettlementDetailDrawer
        paymentId={detailPaymentId}
        isOpen={Boolean(detailPaymentId)}
        onClose={() => setDetailPaymentId(null)}
      />
    </div>
  );
};
