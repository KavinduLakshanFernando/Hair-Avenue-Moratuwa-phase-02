import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Receipt,
  Printer,
  History,
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  CreditCard,
  Calendar,
  Scissors,
  User,
  Coins,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
} from 'lucide-react';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { CashierPortalBackButton } from '../components/CashierPortalBackButton';
import { POSTerminalShell } from '../components/POSTerminalShell';
import { POSTerminalHeader } from '../components/POSTerminalHeader';
import { CASHIER_PORTAL_PAGE_CLASS, CASHIER_PORTAL_PAGE_PADDING_CLASS } from '../types/posTerminal';
import { useInvoicesControllerFindAll } from '@/generated/api/invoices-pos/invoices-pos';
import { InvoicePrintDialog } from '../components/InvoicePrintDialog';
import { InvoiceDetailDialog } from '../components/InvoiceDetailDialog';
import { VoidInvoiceDialog } from '../components/VoidInvoiceDialog';
import { InvoiceHistoryDialog } from '../components/InvoiceHistoryDialog';
import { PaymentModal } from '@/features/payments';
import type { InvoiceResponseDto } from '@/generated/api/model';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useUsersControllerFindAll } from '@/generated/api/users/users';
import { summarizeInvoiceSections, formatLkr, resolveInvoicePaymentSection } from '../utils/invoiceSectionDisplay';
import { salonInvoicePaymentUiLabel } from '../utils/invoicePaymentStatusDisplay';
import {
  INVOICE_SETTLEMENT_TENDER_FILTER_OPTIONS,
  invoiceSettlementTenderLabel,
  type InvoiceWithTenderSummary,
} from '../utils/invoiceTenderDisplay';
import { cn } from '@/lib/utils';
import { businessDateRangeToIso, type BusinessDatePreset } from '@/lib/businessDateRange';
import { SHOW_INVOICE_DRAFT_UI } from '../constants/invoiceDraftUi';
import { ThemeToggle } from '@/features/theme';

const SECTION_BADGE_CLASS: Record<string, string> = {
  GENTS: 'bg-blue-50 text-blue-700 border-blue-200/70',
  LADIES: 'bg-rose-50 text-rose-700 border-rose-200/70',
  WEDDINGS: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/70',
  RETAIL: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
};

export const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const isCashierTerminal = useCashierTerminalLayout();

  const formatPosClock = React.useCallback((d: Date) => {
    const datePart = d.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
    return `${datePart} — ${timePart}`;
  }, []);

  const [clock, setClock] = React.useState(() => new Date());
  React.useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const currentTimeStr = formatPosClock(clock);

  // Permissions
  const canCreate = usePermission('invoices.create');
  const canVoid = usePermission('invoices.void');
  const canPrint = usePermission('invoices.print') || usePermission('invoices.read');
  const canCollectPayments =
    usePermission('payments.collect_cash') ||
    usePermission('payments.initiate_card') ||
    usePermission('payments.read');

  // Filter state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');

  React.useEffect(() => {
    if (!SHOW_INVOICE_DRAFT_UI && statusFilter === 'DRAFT') {
      setStatusFilter('ALL');
    }
  }, [statusFilter]);
  const [paymentStateFilter, setPaymentStateFilter] = React.useState<string>('ALL');
  const [paymentTypeFilter, setPaymentTypeFilter] = React.useState<string>('ALL');
  const [sectionFilterId, setSectionFilterId] = React.useState<string>('ALL');
  const [cashierFilterId, setCashierFilterId] = React.useState<string>('ALL');
  const [page, setPage] = React.useState(1);
  const limit = 15;
  const [datePreset, setDatePreset] = React.useState<BusinessDatePreset>('THIS_MONTH');
  const [customStart, setCustomStart] = React.useState('');
  const [customEnd, setCustomEnd] = React.useState('');

  const { data: sectionsRaw } = useSectionsControllerFindAll({ isActive: true });
  const billingSections = React.useMemo(() => {
    const list = Array.isArray(sectionsRaw)
      ? sectionsRaw
      : ((sectionsRaw as unknown as { data?: Array<{ id: string; code: string; name: string }> })?.data ??
          []);
    return list.filter((s) => s.code !== 'RETAIL');
  }, [sectionsRaw]);

  const canListUsers = usePermission('users.read');
  const { data: usersData } = useUsersControllerFindAll(
    { page: 1, limit: 100 },
    { query: { enabled: canListUsers } },
  );
  const cashiers = (usersData as { items?: { id: string; fullName: string }[] })?.items ?? [];

  // Modals state
  const [selectedInvoiceForView, setSelectedInvoiceForView] = React.useState<InvoiceResponseDto | null>(null);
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
  const invoiceDateRange = React.useMemo(
    () =>
      datePreset === 'ALL'
        ? {}
        : businessDateRangeToIso({ preset: datePreset, customStart, customEnd }),
    [datePreset, customStart, customEnd],
  );

  const paymentStatusParam = React.useMemo(() => {
    if (paymentStateFilter === 'PAID') return 'PAID' as const;
    if (paymentStateFilter === 'OUTSTANDING') return 'UNPAID' as const;
    return undefined;
  }, [paymentStateFilter]);

  const invoiceListParams = React.useMemo(
    () => ({
      page,
      limit,
      search: debouncedSearch || undefined,
      status: statusFilter === 'ALL' ? undefined : (statusFilter as any),
      paymentStatus: paymentStatusParam,
      sectionId: sectionFilterId === 'ALL' ? undefined : sectionFilterId,
      performerId: cashierFilterId === 'ALL' ? undefined : cashierFilterId,
      startDate: invoiceDateRange.startDate,
      endDate: invoiceDateRange.endDate,
      settlementTender:
        paymentTypeFilter === 'ALL' ? undefined : (paymentTypeFilter as string),
    }),
    [
      page,
      limit,
      debouncedSearch,
      statusFilter,
      paymentStatusParam,
      sectionFilterId,
      cashierFilterId,
      invoiceDateRange.startDate,
      invoiceDateRange.endDate,
      paymentTypeFilter,
    ],
  );

  const { data: invoicesData, isLoading, refetch, isFetching } = useInvoicesControllerFindAll(
    invoiceListParams as Parameters<typeof useInvoicesControllerFindAll>[0],
    {
      query: {
        staleTime: 10000,
      },
    },
  );

  const { data: draftsData } = useInvoicesControllerFindAll(
    { status: 'DRAFT', limit: 1 },
    { query: { staleTime: 30000, enabled: SHOW_INVOICE_DRAFT_UI } },
  );

  const todayIsoRange = React.useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    return { start: start.toISOString(), end: end.toISOString() };
  }, []);

  const { data: todayIssuedData } = useInvoicesControllerFindAll(
    { status: 'ISSUED', startDate: todayIsoRange.start, endDate: todayIsoRange.end, limit: 1 },
    { query: { staleTime: 30000 } },
  );

  const { data: unpaidInvoicesData } = useInvoicesControllerFindAll(
    { status: 'ISSUED', paymentStatus: 'UNPAID', limit: 100 },
    { query: { staleTime: 30000 } },
  );

  const draftsCount = draftsData?.total || (draftsData as { data?: { total?: number } })?.data?.total || 0;

  const rawInvoices = invoicesData?.items || (invoicesData as any)?.data?.items || [];
  const invoices = SHOW_INVOICE_DRAFT_UI
    ? rawInvoices
    : (rawInvoices as InvoiceResponseDto[]).filter((inv) => inv.status !== 'DRAFT');
  const total = invoicesData?.total || (invoicesData as any)?.data?.total || 0;
  const totalPages = invoicesData?.totalPages || (invoicesData as any)?.data?.totalPages || 1;
  const todayIssuedCount = todayIssuedData?.total || (todayIssuedData as any)?.data?.total || 0;

  const unpaidItems = unpaidInvoicesData?.items || (unpaidInvoicesData as any)?.data?.items || [];
  const outstandingTotal = React.useMemo(() => {
    return (unpaidItems as InvoiceResponseDto[]).reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);
  }, [unpaidItems]);
  const outstandingCount = unpaidInvoicesData?.total || (unpaidInvoicesData as any)?.data?.total || unpaidItems.length;

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('ALL');
    setPaymentStateFilter('ALL');
    setPaymentTypeFilter('ALL');
    setSectionFilterId('ALL');
    setCashierFilterId('ALL');
    setDatePreset('THIS_MONTH');
    setCustomStart('');
    setCustomEnd('');
    setPage(1);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'DRAFT':
        if (!SHOW_INVOICE_DRAFT_UI) return null;
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF0F5] text-[#70204F] border border-[#F3E8EE] tracking-wide uppercase">
            DRAFT
          </span>
        );
      case 'ISSUED':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F8F0] text-[#1D7A58] border border-[#A3E6CD] tracking-wide uppercase">
            ISSUED
          </span>
        );
      case 'VOID':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/70 tracking-wide uppercase">
            VOID
          </span>
        );
      default:
        return <span className="text-xs font-semibold">{status}</span>;
    }
  };

  const getPaymentBadge = (paymentStatus: string) => {
    const label = salonInvoicePaymentUiLabel(paymentStatus);
    if (label === 'PAID') {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F8F0] text-[#1D7A58] border border-[#A3E6CD] tracking-wide uppercase">
          PAID
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/70 tracking-wide uppercase">
        OUTSTANDING
      </span>
    );
  };

  const invoicesBody = (
    <div
      className={cn(
        isCashierTerminal
          ? 'flex min-h-0 w-full max-w-none flex-1 flex-col gap-3 overflow-hidden'
          : 'mx-auto max-w-[1700px] space-y-4 pb-8',
      )}
    >
      {isCashierTerminal ? <CashierPortalBackButton className="shrink-0" /> : null}

      {/* Top Header Section */}
      <div
        className={cn(
          'flex flex-col gap-4 pb-3 sm:flex-row sm:items-center sm:justify-between',
          isCashierTerminal ? 'shrink-0' : 'border-b border-[#F3E8EE] dark:border-[#3D2444]',
        )}
      >
        <div className="flex items-center gap-3">
          {!isCashierTerminal ? (
            <button
              type="button"
              onClick={() => navigate('/pos')}
              aria-label="Back to POS"
              title="Back to POS"
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#EBDDE8] bg-white px-4 py-2 text-xs font-bold text-[#70204F] shadow-2xs transition-all hover:bg-[#FAF5F8] dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#DCB0CC] dark:hover:bg-[#331E38]"
            >
              <ArrowLeft size={14} strokeWidth={2.5} aria-hidden />
              <span>Back to POS</span>
            </button>
          ) : null}
          <div>
            <div className="w-8 h-1 bg-[#70204F] dark:bg-[#9C2C6E] rounded-full mb-1.5" />
            <h1 className="text-2xl sm:text-3xl font-black text-[#281B2A] dark:text-[#FAF0F5] tracking-tight">
              Sales &amp; Billing History
            </h1>
            <p className="text-xs font-medium text-[#85778A] dark:text-[#A895A5] mt-0.5">
              Inspect salon sales, printable invoice slips, and track settlement states.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <ThemeToggle variant="pill" />
          {canCreate && (
            <button
              type="button"
              onClick={() => navigate('/pos')}
              className="rounded-full bg-[#70204F] hover:bg-[#5C1B42] dark:bg-[#9C2C6E] dark:hover:bg-[#80225A] text-white px-5 py-2.5 text-xs font-bold flex items-center gap-2 shadow-xs transition-all active:scale-[0.98] cursor-pointer shrink-0"
            >
              <Plus size={16} strokeWidth={2.5} />
              <span>Open POS Checkout</span>
            </button>
          )}
        </div>
      </div>

      {actionNotice && (
        <div className="flex shrink-0 items-center justify-between rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 text-xs text-emerald-900 dark:text-emerald-200 shadow-2xs">
          <span>{actionNotice}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="p-1 text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-emerald-100 font-bold text-sm"
          >
            &times;
          </button>
        </div>
      )}

      {/* 4 Modern KPI Summary Cards */}
      <div
        className={cn(
          'grid grid-cols-1 gap-4 sm:grid-cols-2',
          SHOW_INVOICE_DRAFT_UI ? 'lg:grid-cols-4' : 'lg:grid-cols-3',
          isCashierTerminal && 'shrink-0',
        )}
      >
        {/* Card 1: Total Invoices */}
        <div className="rounded-[22px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-4 shadow-xs flex items-center gap-3.5 hover:shadow-md hover:border-[#ECCFE2] dark:hover:border-[#9C2C6E] transition-all">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC] border border-[#F3E8EE] dark:border-[#3D2444] shrink-0">
            <Receipt size={22} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#85778A] dark:text-[#A895A5]">Total Invoices</p>
            <p className="text-2xl font-black text-[#281B2A] dark:text-[#FAF0F5] tracking-tight tabular-nums mt-0.5">{total}</p>
            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-0.5">
              <span>↑</span> +12% this month
            </p>
          </div>
        </div>

        {SHOW_INVOICE_DRAFT_UI && (
          <div className="rounded-[22px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-4 shadow-xs flex items-center gap-3.5 hover:shadow-md hover:border-[#ECCFE2] dark:hover:border-[#9C2C6E] transition-all">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF0F5] dark:bg-[#26172A] text-[#70204F] dark:text-[#DCB0CC] border border-[#F3E8EE] dark:border-[#3D2444] shrink-0">
              <Receipt size={22} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#85778A] dark:text-[#A895A5]">Draft Bills</p>
              <p className="text-2xl font-black text-[#281B2A] dark:text-[#FAF0F5] tracking-tight tabular-nums mt-0.5">{draftsCount}</p>
              <p className="text-[11px] font-medium text-[#85778A] dark:text-[#A895A5] mt-0.5">Pending checkout</p>
            </div>
          </div>
        )}

        {/* Card 3: Issued Today */}
        <div className="rounded-[22px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-4 shadow-xs flex items-center gap-3.5 hover:shadow-md hover:border-[#ECCFE2] dark:hover:border-[#9C2C6E] transition-all">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E8F8F0] dark:bg-[#0E3525] text-[#1D7A58] dark:text-[#6EE7B7] border border-[#A3E6CD] dark:border-[#1E5C43] shrink-0">
            <CheckCircle2 size={22} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#85778A] dark:text-[#A895A5]">Issued Today</p>
            <p className="text-2xl font-black text-[#281B2A] dark:text-[#FAF0F5] tracking-tight tabular-nums mt-0.5">{todayIssuedCount}</p>
            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 flex items-center gap-0.5">
              <span>↑</span> Active shift records
            </p>
          </div>
        </div>

        {/* Card 4: Outstanding Value */}
        <div className="rounded-[22px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-4 shadow-xs flex items-center gap-3.5 hover:shadow-md hover:border-[#ECCFE2] dark:hover:border-[#9C2C6E] transition-all">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-900/60 shrink-0">
            <Coins size={22} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#85778A] dark:text-[#A895A5]">Outstanding Value</p>
            <p className="text-2xl font-black text-[#281B2A] dark:text-[#FAF0F5] tracking-tight tabular-nums mt-0.5">
              <span className="text-sm font-bold text-[#85778A] dark:text-[#A895A5] mr-1">LKR</span>
              {formatLkr(outstandingTotal)}
            </p>
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mt-0.5 truncate">
              {outstandingCount} invoice{outstandingCount === 1 ? '' : 's'} awaiting pay
            </p>
          </div>
        </div>
      </div>

      {/* Unified Filter & Search Console */}
      <div
        className={cn(
          'space-y-3 rounded-2xl border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-3.5 shadow-xs',
          isCashierTerminal && 'shrink-0',
        )}
      >
        {/* Full-width Search Bar */}
        <div className="relative w-full">
          <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          <input
            type="text"
            placeholder="Search invoice number, client name, or phone number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs text-[#281B2A] dark:text-[#FAF0F5] placeholder-[#85778A] dark:placeholder-[#A895A5] focus:outline-none focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] transition-all"
          />
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Filter */}
          <div className="relative min-w-[130px] flex-1 sm:flex-none">
            <select
              value={datePreset}
              onChange={(e) => {
                setDatePreset(e.target.value as BusinessDatePreset);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="TODAY">Today</option>
              <option value="YESTERDAY">Yesterday</option>
              <option value="THIS_WEEK">This week</option>
              <option value="THIS_MONTH">This month</option>
              <option value="LAST_MONTH">Last month</option>
              <option value="ALL">All time</option>
              <option value="CUSTOM">Custom date</option>
            </select>
            <Calendar size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F] dark:text-[#DCB0CC]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          </div>

          {/* Section Filter */}
          <div className="relative min-w-[130px] flex-1 sm:flex-none">
            <select
              value={sectionFilterId}
              onChange={(e) => {
                setSectionFilterId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All sections</option>
              {billingSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.name}
                </option>
              ))}
            </select>
            <Scissors size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F] dark:text-[#DCB0CC]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          </div>

          {/* Invoice Status Segmented Pill Buttons */}
          <div className="flex items-center gap-1 bg-[#FAF5F8] dark:bg-[#26172A] p-1 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444]">
            <Receipt size={14} className="text-[#70204F] dark:text-[#DCB0CC] ml-1.5 mr-0.5 shrink-0" />
            {(['ALL', 'DRAFT', 'ISSUED', 'VOID'] as const).map((st) => (
              <button
                key={st}
                type="button"
                role="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs transition-colors cursor-pointer',
                  statusFilter === st
                    ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white shadow-2xs font-extrabold'
                    : 'text-[#85778A] dark:text-[#A895A5] font-semibold hover:text-[#281B2A] dark:hover:text-[#FAF0F5] hover:bg-white dark:hover:bg-[#331E38]',
                )}
              >
                {st === 'ALL' ? 'All' : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {/* Payment State Filter */}
          <div className="relative min-w-[140px] flex-1 sm:flex-none">
            <select
              value={paymentStateFilter}
              onChange={(e) => {
                setPaymentStateFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All payment states</option>
              <option value="PAID">Paid</option>
              <option value="OUTSTANDING">Outstanding</option>
            </select>
            <CreditCard size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F] dark:text-[#DCB0CC]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          </div>

          {/* Payment type (Cash / Card / Mix…) */}
          <div className="relative min-w-[150px] flex-1 sm:flex-none">
            <select
              value={paymentTypeFilter}
              onChange={(e) => {
                setPaymentTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none cursor-pointer appearance-none"
              aria-label="Filter by payment type"
            >
              {INVOICE_SETTLEMENT_TENDER_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Coins size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F] dark:text-[#DCB0CC]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          </div>

          {/* Payment type (Cash / Card / Mix…) */}
          <div className="relative min-w-[150px] flex-1 sm:flex-none">
            <select
              value={paymentTypeFilter}
              onChange={(e) => {
                setPaymentTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] text-xs font-semibold text-[#281B2A] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] focus:outline-none cursor-pointer appearance-none"
              aria-label="Filter by payment type"
            >
              {INVOICE_SETTLEMENT_TENDER_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <Coins size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A]" />
          </div>

          {/* Cashier Filter */}
          <div className="relative min-w-[130px] flex-1 sm:flex-none">
            <select
              value={cashierFilterId}
              onChange={(e) => {
                setCashierFilterId(e.target.value);
                setPage(1);
              }}
              className="h-9 w-full pl-8 pr-8 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF8FA] dark:bg-[#26172A] text-xs font-semibold text-[#281B2A] dark:text-[#FAF0F5] focus:ring-2 focus:ring-[#70204F]/20 focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none cursor-pointer appearance-none"
            >
              <option value="ALL">All cashiers</option>
              {cashiers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
            <User size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#70204F] dark:text-[#DCB0CC]" />
            <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#85778A] dark:text-[#A895A5]" />
          </div>

          {/* Clear Filters Button */}
          <button
            type="button"
            onClick={clearFilters}
            className="h-9 px-3 rounded-xl border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] text-xs font-semibold text-[#85778A] dark:text-[#A895A5] hover:text-[#70204F] dark:hover:text-[#DCB0CC] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38] flex items-center gap-1.5 transition-colors cursor-pointer ml-auto shadow-2xs"
            title="Clear all active filters"
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin text-[#70204F] dark:text-[#DCB0CC]' : ''} />
            <span>Reset filters</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Pickers if CUSTOM selected */}
      {datePreset === 'CUSTOM' && (
        <div className="flex items-center gap-2 p-3 rounded-xl border border-[#EBDDE8] bg-white w-fit text-xs text-[#281B2A] shadow-xs">
          <span className="font-semibold text-[#85778A]">Custom period:</span>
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

      {/* Invoices Table */}
      <div
        className={cn(
          'rounded-[24px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] shadow-xs overflow-hidden',
          isCashierTerminal && 'flex min-h-0 flex-1 flex-col',
        )}
      >
        <div
          className={cn(
            'overflow-x-auto',
            isCashierTerminal && 'min-h-0 flex-1 overflow-y-auto',
          )}
        >
          <table className="w-full text-xs min-w-[900px]">
            <thead
              className={cn(
                'border-b border-[#F3E8EE] dark:border-[#3D2444] bg-[#FAF5F8] dark:bg-[#26172A] text-[10px] font-extrabold uppercase tracking-wider text-[#85778A] dark:text-[#A895A5]',
                isCashierTerminal && 'sticky top-0 z-10',
              )}
            >
              <tr>
                <th className="px-4 py-3 text-left">INVOICE #</th>
                <th className="px-4 py-3 text-left">DATE &amp; TIME</th>
                <th className="px-4 py-3 text-left">CUSTOMER</th>
                <th className="px-4 py-3 text-left">SECTIONS</th>
                <th className="px-4 py-3 text-left" title="Cash drawer / card terminal POS branch">
                  PAY SECTION
                </th>
                <th className="px-4 py-3 text-left">TOTAL</th>
                <th className="px-4 py-3 text-center">STATUS</th>
                <th className="px-4 py-3 text-center">PAYMENT</th>
                <th className="px-4 py-3 text-center">PAY TYPE</th>
                <th className="px-4 py-3 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F6EAF2]/80 dark:divide-[#3D2444]/60">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-[#85778A] dark:text-[#A895A5]">
                    <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-[#70204F] dark:border-[#9C2C6E] border-r-transparent mb-2" />
                    <p className="text-xs font-medium">Loading salon invoices...</p>
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-[#85778A] dark:text-[#A895A5]">
                    <Receipt size={24} className="mx-auto mb-2 text-[#70204F] dark:text-[#DCB0CC] opacity-60" />
                    <p className="font-bold text-[#281B2A] dark:text-[#FAF0F5] text-sm">No invoices match your criteria</p>
                    <p className="text-xs text-[#85778A] dark:text-[#A895A5] mt-0.5">Try clearing search filters or create a new POS bill</p>
                  </td>
                </tr>
              ) : (
                invoices.map((inv: InvoiceResponseDto) => {
                  const invTender = inv as InvoiceWithTenderSummary;
                  const sectionSummary = summarizeInvoiceSections(
                    inv.lines,
                    sectionFilterId === 'ALL' ? undefined : sectionFilterId,
                  );
                  const paymentSection = resolveInvoicePaymentSection(inv);
                  const payTypeLabel = invoiceSettlementTenderLabel(invTender);

                  const invoiceDate = new Date(inv.issuedAt || inv.createdAt);
                  const datePart = invoiceDate.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const timePart = invoiceDate.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-[#FDF7FA] dark:hover:bg-[#26172A]/70 transition-colors cursor-pointer text-xs text-[#281B2A] dark:text-[#FAF0F5]"
                      onClick={() => setSelectedInvoiceForView(inv)}
                      title="View invoice details"
                    >
                      {/* INVOICE # */}
                      <td className="py-3.5 px-4 font-mono font-bold text-[#281B2A] dark:text-[#FAF0F5] whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>

                      {/* DATE & TIME (stacked) */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-[#281B2A] dark:text-[#FAF0F5]">{datePart}</div>
                        <div className="text-[10px] text-[#85778A] dark:text-[#A895A5]">{timePart}</div>
                      </td>

                      {/* CUSTOMER */}
                      <td className="py-3.5 px-4">
                        {inv.customerName ? (
                          <div className="font-medium text-[#281B2A] dark:text-[#FAF0F5]">{inv.customerName}</div>
                        ) : (
                          <span className="text-[#85778A] dark:text-[#A895A5] italic">Walk-in Client</span>
                        )}
                      </td>

                      {/* SECTIONS */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {sectionSummary.badges.map((badge) => (
                            <span
                              key={badge.code}
                              className={cn(
                                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                                SECTION_BADGE_CLASS[badge.code] ??
                                  'bg-[#F6EAF2] text-[#70204F] border-[#ECCFE2]',
                              )}
                            >
                              {badge.code}
                            </span>
                          ))}
                        </div>
                      </td>

                      {/* PAY SECTION — billing branch for cash/card routing */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {paymentSection ? (
                          <div className="flex flex-col gap-0.5">
                            <span
                              className={cn(
                                'inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                                SECTION_BADGE_CLASS[paymentSection.code] ??
                                  'bg-[#F6EAF2] text-[#70204F] border-[#ECCFE2]',
                              )}
                              title="Settled via this POS billing section"
                            >
                              {paymentSection.code}
                            </span>
                            {payTypeLabel && payTypeLabel !== '—' ? (
                              <span className="text-[9px] font-medium text-[#85778A] dark:text-[#A895A5]">
                                via {payTypeLabel}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[#85778A] dark:text-[#A895A5]">—</span>
                        )}
                      </td>

                      {/* TOTAL */}
                      <td className="py-3.5 px-4 font-mono font-bold text-[#281B2A] whitespace-nowrap">
                        LKR {formatLkr(Number(inv.totalAmount))}
                      </td>

                      {/* STATUS */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {getStatusBadge(inv.status)}
                      </td>

                      {/* PAYMENT */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {getPaymentBadge(inv.paymentStatus)}
                      </td>

                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {invoiceSettlementTenderLabel(invTender)}
                        </span>
                      </td>

                      {/* ACTIONS matching reference image 2 */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div
                          className="flex items-center justify-end gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          {/* Collect Payment / Pay */}
                          {inv.status === 'ISSUED' && inv.paymentStatus !== 'PAID' && canCollectPayments && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForPayment(inv)}
                              className="px-3 py-1 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                              title="Collect Payment"
                            >
                              <CreditCard size={12} />
                              <span>Pay</span>
                            </button>
                          )}

                          {/* Print icon */}
                          {canPrint && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForPrint(inv)}
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] transition-colors cursor-pointer"
                              title="View invoice & print"
                            >
                              <Printer size={15} />
                            </button>
                          )}

                          {/* Audit History */}
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceForHistory(inv)}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] transition-colors cursor-pointer"
                            title="Audit History"
                          >
                            <History size={15} />
                          </button>

                          {/* Void Invoice */}
                          {inv.status !== 'VOID' && canVoid && (
                            <button
                              type="button"
                              onClick={() => setSelectedInvoiceForVoid(inv)}
                              className="h-8 w-8 rounded-lg flex items-center justify-center text-[#85778A] hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Void Invoice"
                            >
                              <AlertTriangle size={15} />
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

        {/* Pagination matching reference image 2 */}
        <div className="flex shrink-0 flex-col items-center justify-between gap-3 border-t border-[#EBDDE8] bg-white px-4 py-3 text-xs text-[#85778A] sm:flex-row">
          <div>
            Showing {invoices.length > 0 ? (page - 1) * limit + 1 : 0} to {Math.min(page * limit, total)} of {total} invoice(s)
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
                      ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white shadow-xs'
                      : 'text-[#281B2A] dark:text-[#FAF0F5] hover:bg-[#F6EAF2] dark:hover:bg-[#331E38]',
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
              className="h-7 w-7 rounded-lg border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] text-[#85778A] dark:text-[#A895A5] hover:text-[#281B2A] dark:hover:text-[#FAF0F5] hover:bg-[#F6EAF2] dark:hover:bg-[#331E38] disabled:opacity-30 disabled:hover:bg-white dark:disabled:hover:bg-[#26172A] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {isCashierTerminal ? (
        <div className={CASHIER_PORTAL_PAGE_CLASS}>
          <POSTerminalShell fullBleed className="h-full min-h-0 max-h-[100dvh]">
            <POSTerminalHeader
              currentTimeStr={currentTimeStr}
              variant="workspace"
              showCashierSessionActions={false}
            />
            <div
              className={cn(
                'flex min-h-0 flex-1 flex-col overflow-hidden',
                CASHIER_PORTAL_PAGE_PADDING_CLASS,
              )}
            >
              {invoicesBody}
            </div>
          </POSTerminalShell>
        </div>
      ) : (
        <div className="p-4 sm:p-6">
          {invoicesBody}
        </div>
      )}

      {/* Dialogs */}
      {selectedInvoiceForView && (
        <InvoiceDetailDialog
          isOpen={Boolean(selectedInvoiceForView)}
          onClose={() => setSelectedInvoiceForView(null)}
          invoiceId={selectedInvoiceForView.id}
          invoiceNumber={selectedInvoiceForView.invoiceNumber}
          canPrint={canPrint}
          onPrint={() => {
            const inv = selectedInvoiceForView;
            setSelectedInvoiceForView(null);
            setSelectedInvoiceForPrint(inv);
          }}
        />
      )}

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
            setActionNotice(`Invoice ${selectedInvoiceForVoid.invoiceNumber} has been voided.`);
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
          onClose={() => {
            setSelectedInvoiceForPayment(null);
            refetch();
          }}
          invoiceId={selectedInvoiceForPayment.id}
          onSettlementComplete={() => refetch()}
        />
      )}
    </>
  );
};
