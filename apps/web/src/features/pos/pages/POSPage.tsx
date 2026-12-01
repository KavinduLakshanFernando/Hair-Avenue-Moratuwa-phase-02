import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { POSCatalogBrowser } from '../components/POSCatalogBrowser';
import { POSCart, CartLineItem, POSPaymentDetails } from '../components/POSCart';
import { POSTerminalShell } from '../components/POSTerminalShell';
import { SHOW_INVOICE_DRAFT_UI } from '../constants/invoiceDraftUi';
import { POSTerminalHeader } from '../components/POSTerminalHeader';
import { POSSectionSelection } from '../components/POSSectionSelection';
import { isPosBillingSectionCode, type PosBillingSectionCode } from '../types/posTerminal';
import { POS_WORKSPACE_GRID, CASHIER_PORTAL_PAGE_CLASS } from '../types/posTerminal';
import { InvoicePrintDialog } from '../components/InvoicePrintDialog';
import { PaymentModal } from '@/features/payments';
import { CustomerDisplayCashierProvider } from '@/features/customer-display/components/CustomerDisplayCashierBridge';
import { useCashDrawerControllerGetCurrentSession } from '@/generated/api/cash-drawer/cash-drawer';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useServicesControllerFindAll } from '@/generated/api/services/services';
import {
  useInvoicesControllerCreateDraft,
  useInvoicesControllerUpdateDraft,
  useInvoicesControllerIssueInvoice,
  useInvoicesControllerConvertAppointment,
  useInvoicesControllerFindById,
} from '@/generated/api/invoices-pos/invoices-pos';
import {
  usePaymentsControllerCollectCashPayment,
  usePaymentsControllerInitiateCardPayment,
  usePaymentsControllerConfirmCardPayment,
  usePaymentsControllerInitiateBankTransfer,
} from '@/generated/api/payments-settlement/payments-settlement';
import { getEligibleStylistsForLine, getEmployeeDisplayName } from '../utils/posEmployeeAssignment';
import { usePosStylists } from '../hooks/usePosStylists';
import type { CustomerLookupItemDto, ProductResponseDto, ServiceResponseDto } from '@/generated/api/model';
import { isRetailLine, isServiceLine } from '../utils/posEmployeeAssignment';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { cn } from '@/lib/utils';
import { isSalonCombinedPos } from '../components/POSSalonCatalogTabs';
import { PosRetailUnitScanBar } from '../components/PosRetailUnitScanBar';
import { productRequiresUnitBarcodeScan } from '../utils/productSerialization';
import { customAxiosInstance } from '@/lib/axios';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';
import type { InvoiceSettlementContextResponseDto } from '@/generated/api/model';
import {
  invoiceStatusFromPayment,
  pickSectionBankAccountId,
  pickSectionCardTerminalId,
  unwrapPaymentResponse,
} from '../utils/posPaymentResponse';

async function fetchIssuedInvoiceOutstanding(invoiceId: string): Promise<number> {
  const ctx = await customAxiosInstance<InvoiceSettlementContextResponseDto>({
    url: `/api/v1/payments/invoice/${invoiceId}/context`,
    method: 'GET',
  });
  const data = (ctx as { data?: InvoiceSettlementContextResponseDto }).data ?? ctx;
  return Number(data.outstandingAmount ?? 0);
}

/** Never tender above server outstanding (guards stale cart totals). */
function clampToOutstanding(requested: number, outstanding: number): number {
  if (outstanding <= 0) return 0;
  if (requested <= 0) return 0;
  return Math.min(requested, outstanding);
}

function mapCartToInvoiceDraftLines(lines: CartLineItem[]) {
  const serviceLines = lines.filter(isServiceLine).map((l) => ({
    serviceId: l.serviceId,
    performerId: l.performerId,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    appointmentServiceId: l.appointmentServiceId || undefined,
  }));
  const productLines = lines
    .filter(isRetailLine)
    .filter((l) => l.productId)
    .map((l) =>
      l.retailUnitId
        ? {
            retailInventoryUnitId: l.retailUnitId,
            productId: l.productId,
            quantity: 1,
            unitPrice: l.unitPrice,
          }
        : {
            productId: l.productId!,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
          },
    );
  return { serviceLines, productLines };
}

function scaleTenderPartsToOutstanding(
  parts: { cash: number; card: number; bank: number },
  outstanding: number,
): { cash: number; card: number; bank: number } {
  const sum = parts.cash + parts.card + parts.bank;
  if (sum <= 0 || sum <= outstanding + 0.001) {
    return parts;
  }
  const ratio = outstanding / sum;
  let cash = Math.round(parts.cash * ratio * 100) / 100;
  let card = Math.round(parts.card * ratio * 100) / 100;
  let bank = Math.round(parts.bank * ratio * 100) / 100;
  const drift = Math.round((outstanding - (cash + card + bank)) * 100) / 100;
  if (Math.abs(drift) >= 0.01) {
    if (bank > 0) bank = Math.round((bank + drift) * 100) / 100;
    else if (card > 0) card = Math.round((card + drift) * 100) / 100;
    else cash = Math.round((cash + drift) * 100) / 100;
  }
  return { cash, card, bank };
}

export const POSPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posWorkspaceSection, setPosWorkspaceSection] = React.useState<string | null>(null);
  const [catalogSectionCode, setCatalogSectionCode] = React.useState<'GENTS' | 'LADIES' | null>(null);

  const draftIdParam = searchParams.get('draftId');
  const appointmentIdParam = searchParams.get('appointmentId');
  const voucherCodeParam = searchParams.get('voucherCode');

  // Local POS State
  const [lines, setLines] = React.useState<CartLineItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = React.useState<CustomerLookupItemDto | null>(null);
  const [customerSelectDialogOpen, setCustomerSelectDialogOpen] = React.useState(false);

  const promptCustomerSelectIfNeeded = React.useCallback(
    (cartWasEmpty: boolean) => {
      if (cartWasEmpty && !selectedCustomer) {
        setCustomerSelectDialogOpen(true);
      }
    },
    [selectedCustomer],
  );

  const enterPosWorkspaceSection = React.useCallback(
    (code: PosBillingSectionCode) => {
      setPosWorkspaceSection(code);
      if (code === 'GENTS' || code === 'LADIES') {
        setCatalogSectionCode(code);
      } else {
        setCatalogSectionCode(null);
      }
      if (!selectedCustomer) {
        setCustomerSelectDialogOpen(true);
      }
    },
    [selectedCustomer],
  );

  React.useEffect(() => {
    if (posWorkspaceSection !== null && !selectedCustomer) {
      setCustomerSelectDialogOpen(true);
    }
  }, [posWorkspaceSection, selectedCustomer]);
  const [activeDraftId, setActiveDraftId] = React.useState<string | null>(null);
  const [activeDraftNumber, setActiveDraftNumber] = React.useState<string | null>(null);

  // Dialog & Banner state
  const [printInvoiceId, setPrintInvoiceId] = React.useState<string | null>(null);
  const [isPrintOpen, setIsPrintOpen] = React.useState<boolean>(false);
  const [paymentInvoiceId, setPaymentInvoiceId] = React.useState<string | null>(null);
  const [isPaymentOpen, setIsPaymentOpen] = React.useState<boolean>(false);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Live date & time matching reference design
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

  const formatPosClockShort = React.useCallback((d: Date) => {
    const datePart = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    const timePart = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    return `${datePart} • ${timePart}`;
  }, []);

  const [clock, setClock] = React.useState(() => new Date());
  const currentTimeStr = formatPosClock(clock);
  const shortTimeStr = formatPosClockShort(clock);

  React.useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const isCashierTerminal = useCashierTerminalLayout();

  const { data: drawerCurrent } = useCashDrawerControllerGetCurrentSession({
    query: { staleTime: 10_000, refetchInterval: 30_000 },
  });
  const hasActiveSession = Boolean(
    (drawerCurrent as any)?.hasActiveSession ?? (drawerCurrent as any)?.data?.hasActiveSession,
  );

  React.useEffect(() => {
    // If cashier is on POS and there is no active drawer session, force them to the drawer landing
    if (drawerCurrent !== undefined && !hasActiveSession && posWorkspaceSection !== null) {
      setPosWorkspaceSection(null);
    }
  }, [drawerCurrent, hasActiveSession, posWorkspaceSection]);

  const isSectionLanding = posWorkspaceSection === null;
  const useLandingChrome = isCashierTerminal && isSectionLanding;

  const allEmployees = usePosStylists();

  const { data: allServicesData } = useServicesControllerFindAll(
    { isActive: true, limit: 100 },
    { query: { staleTime: 120_000 } },
  );

  React.useEffect(() => {
    const list = Array.isArray(allServicesData)
      ? allServicesData
      : ((allServicesData as { items?: ServiceResponseDto[] })?.items ?? []);
    if (!list.length) return;
    const imageByServiceId = new Map(list.map((s) => [s.id, s.imageUrl ?? null]));
    setLines((prev) => {
      let changed = false;
      const next = prev.map((line) => {
        if (line.imageUrl || line.lineKind === 'RETAIL') return line;
        const url = imageByServiceId.get(line.serviceId);
        if (!url) return line;
        changed = true;
        return { ...line, imageUrl: url };
      });
      return changed ? next : prev;
    });
  }, [allServicesData]);

  const { data: sectionsData } = useSectionsControllerFindAll();
  const sectionsList = Array.isArray(sectionsData)
    ? sectionsData
    : (((sectionsData as unknown) as { data?: Array<{ id: string; code: string; name: string }> })?.data) || [];
  const retailSection = sectionsList.find((s) => s.code === 'RETAIL');
  const billingSectionId = React.useMemo(
    () => sectionsList.find((s) => s.code === posWorkspaceSection)?.id,
    [sectionsList, posWorkspaceSection],
  );
  const activeCatalogCode =
    posWorkspaceSection && isSalonCombinedPos(posWorkspaceSection)
      ? catalogSectionCode ?? (posWorkspaceSection as 'GENTS' | 'LADIES')
      : posWorkspaceSection;

  // API Mutations
  const createDraftMutation = useInvoicesControllerCreateDraft();
  const updateDraftMutation = useInvoicesControllerUpdateDraft();
  const issueMutation = useInvoicesControllerIssueInvoice();
  const convertAppointmentMutation = useInvoicesControllerConvertAppointment();

  // Payment Settlement Mutations
  const collectCashMutation = usePaymentsControllerCollectCashPayment();
  const initiateCardMutation = usePaymentsControllerInitiateCardPayment();
  const confirmCardMutation = usePaymentsControllerConfirmCardPayment();
  const initiateBankMutation = usePaymentsControllerInitiateBankTransfer();

  // 1. If draftId query param provided, fetch and populate draft
  const { data: existingDraftData } = useInvoicesControllerFindById(
    draftIdParam || '',
    {
      query: {
        enabled: SHOW_INVOICE_DRAFT_UI && Boolean(draftIdParam),
      },
    },
  );

  React.useEffect(() => {
    if (existingDraftData) {
      setActiveDraftId(existingDraftData.id);
      setActiveDraftNumber(existingDraftData.invoiceNumber);

      if (existingDraftData.customerId) {
        setSelectedCustomer({
          id: existingDraftData.customerId,
          fullName: existingDraftData.customerName || 'Customer',
          customerCode: existingDraftData.customerCode || '',
          mobileNumber: existingDraftData.customerMobile || '',
          normalizedMobileNumber: existingDraftData.customerMobile || '',
          isActive: true,
          hasSharedPhone: false,
        });
      } else {
        setSelectedCustomer(null);
      }

      const populatedLines: CartLineItem[] = existingDraftData.lines.map((l: any) => ({
        id: l.id,
        serviceId: l.serviceId,
        serviceCode: l.serviceCode,
        serviceName: l.serviceName,
        sectionId: l.sectionId,
        sectionCode: l.sectionCode,
        sectionName: l.sectionName,
        unitPrice: Number(l.unitPrice),
        catalogUnitPrice: Number(l.unitPrice),
        quantity: l.quantity,
        performerId: l.performerId,
        performerName: l.performerName,
        appointmentServiceId: l.appointmentServiceId || null,
        notes: l.notes || undefined,
      }));

      setLines(populatedLines);
      const billingCode =
        (existingDraftData as { billingSectionCode?: string }).billingSectionCode ??
        populatedLines[0]?.sectionCode;
      if (billingCode && isPosBillingSectionCode(billingCode)) {
        setPosWorkspaceSection(billingCode);
        if (isSalonCombinedPos(billingCode)) {
          setCatalogSectionCode(billingCode as 'GENTS' | 'LADIES');
        }
      }
    }
  }, [existingDraftData]);

  // 2. If appointmentId query param provided, trigger conversion
  React.useEffect(() => {
    if (appointmentIdParam && !activeDraftId) {
      convertAppointmentMutation
        .mutateAsync({
          appointmentId: appointmentIdParam,
          data: {},
        })
        .then((draft) => {
          setSuccessMessage(`Appointment converted into draft invoice ${draft.invoiceNumber}`);
          setActiveDraftId(draft.id);
          setActiveDraftNumber(draft.invoiceNumber);

          if (draft.customerId) {
            setSelectedCustomer({
              id: draft.customerId,
              fullName: draft.customerName || 'Customer',
              customerCode: draft.customerCode || '',
              mobileNumber: draft.customerMobile || '',
              normalizedMobileNumber: draft.customerMobile || '',
              isActive: true,
              hasSharedPhone: false,
            });
          }

          const populatedLines: CartLineItem[] = draft.lines.map((l: any) => ({
            id: l.id,
            serviceId: l.serviceId,
            serviceCode: l.serviceCode,
            serviceName: l.serviceName,
            sectionId: l.sectionId,
            sectionCode: l.sectionCode,
            sectionName: l.sectionName,
            unitPrice: Number(l.unitPrice),
            catalogUnitPrice: Number(l.unitPrice),
            quantity: l.quantity,
            performerId: l.performerId,
            performerName: l.performerName,
            appointmentServiceId: l.appointmentServiceId || null,
          }));

          setLines(populatedLines);
          if (populatedLines.length > 0 && populatedLines[0].sectionCode) {
            setPosWorkspaceSection(populatedLines[0].sectionCode);
          }
          setSearchParams({}, { replace: true });
        })
        .catch((err) => {
          const msg = err.response?.data?.message || err.message || 'Failed to convert appointment';
          setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
        });
    }
  }, [appointmentIdParam]);

  // Auto-dismiss banners after 6s
  React.useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(null), 6000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  React.useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => setErrorMessage(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  // Add service to cart
  const handleAddService = (service: ServiceResponseDto) => {
    const cartWasEmpty = lines.length === 0;
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.serviceId === service.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx].quantity += 1;
        return updated;
      }

      const targetSecId = service.sectionId;
      const targetSecCode = service.section?.code || (service as any).sectionCode;

      const probeLine = {
        sectionId: targetSecId,
        sectionCode: targetSecCode || 'GENTS',
      } as CartLineItem;
      const eligible = getEligibleStylistsForLine(probeLine, allEmployees);
      const defaultPerformer = eligible.length === 1 ? eligible[0] : null;

      const newLine: CartLineItem = {
        id: `cart-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        lineKind: 'SERVICE',
        serviceId: service.id,
        serviceCode: service.serviceCode,
        serviceName: service.name,
        sectionId: service.sectionId,
        sectionCode: targetSecCode || 'GENTS',
        sectionName: service.section?.name || (service as any).sectionName || 'Gents Saloon',
        unitPrice: Number(service.price),
        catalogUnitPrice: Number(service.price),
        quantity: 1,
        performerId: defaultPerformer ? defaultPerformer.id : '',
        performerName: defaultPerformer ? getEmployeeDisplayName(defaultPerformer) : '',
        imageUrl: service.imageUrl ?? null,
      };

      return [...prev, newLine];
    });
    promptCustomerSelectIfNeeded(cartWasEmpty);
  };

  const handleAddScannedRetailUnit = (unit: {
    unitId: string;
    unitBarcode: string;
    productId: string;
    productName: string;
    productSku: string;
    unitPrice: number;
  }) => {
    const cartWasEmpty = lines.length === 0;
    setLines((prev) => {
      if (prev.some((l) => l.retailUnitId === unit.unitId)) {
        setErrorMessage('This unit barcode is already in the cart.');
        return prev;
      }
      const newLine: CartLineItem = {
        id: `unit-${unit.unitId}`,
        lineKind: 'RETAIL',
        productId: unit.productId,
        retailUnitId: unit.unitId,
        unitBarcode: unit.unitBarcode,
        serializedUnit: true,
        serviceId: unit.productId,
        serviceCode: unit.productSku,
        serviceName: unit.productName,
        sectionId: retailSection?.id || '',
        sectionCode: 'RETAIL',
        sectionName: retailSection?.name || 'Retail',
        unitPrice: unit.unitPrice,
        catalogUnitPrice: unit.unitPrice,
        quantity: 1,
        performerId: '',
        performerName: '',
      };
      setErrorMessage(null);
      return [...prev, newLine];
    });
    promptCustomerSelectIfNeeded(cartWasEmpty);
  };

  const handleAddProduct = (product: ProductResponseDto) => {
    if (productRequiresUnitBarcodeScan(product)) {
      setErrorMessage(`Scan the unit barcode for "${product.name}" — quantity tap is disabled for serialized stock.`);
      return;
    }
    if (product.isOutOfStock || product.currentStock <= 0) return;
    const cartWasEmpty = lines.length === 0;
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.lineKind === 'RETAIL' && l.productId === product.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        if (updated[existingIdx].quantity >= product.currentStock) return prev;
        updated[existingIdx].quantity += 1;
        return updated;
      }
      const newLine: CartLineItem = {
        id: `cart-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        lineKind: 'RETAIL',
        productId: product.id,
        serviceId: product.id,
        serviceCode: product.sku,
        serviceName: product.name,
        sectionId: retailSection?.id || '',
        sectionCode: 'RETAIL',
        sectionName: retailSection?.name || 'Retail',
        unitPrice: Number(product.sellingPrice),
        catalogUnitPrice: Number(product.sellingPrice),
        quantity: 1,
        performerId: '',
        performerName: '',
        availableStock: product.currentStock,
      };
      return [...prev, newLine];
    });
    promptCustomerSelectIfNeeded(cartWasEmpty);
  };

  const clampLineDiscountOnLine = (line: CartLineItem): CartLineItem => {
    if (!line.lineDiscountAmount || line.lineDiscountAmount <= 0) return line;
    const gross = line.unitPrice * line.quantity;
    const clamped = Math.min(line.lineDiscountAmount, gross);
    if (Math.abs(clamped - line.lineDiscountAmount) < 0.009) return line;
    return { ...line, lineDiscountAmount: clamped };
  };

  const handleUpdateQuantity = (lineId: string, quantity: number) => {
    const target = lines.find((l) => l.id === lineId);
    if (target?.serializedUnit) return;
    if (quantity < 1) return;
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId ? clampLineDiscountOnLine({ ...l, quantity }) : l,
      ),
    );
  };

  const handleUpdateUnitPrice = (lineId: string, unitPrice: number) => {
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return;
    setLines((prev) =>
      prev.map((l) =>
        l.id === lineId ? clampLineDiscountOnLine({ ...l, unitPrice }) : l,
      ),
    );
  };

  const handleUpdateLineDiscount = (lineId: string, lineDiscountAmount: number) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== lineId) return l;
        const next =
          Number.isFinite(lineDiscountAmount) && lineDiscountAmount > 0
            ? { ...l, lineDiscountAmount: Math.round(lineDiscountAmount * 100) / 100 }
            : { ...l, lineDiscountAmount: undefined };
        return clampLineDiscountOnLine(next);
      }),
    );
  };

  const handleUpdatePerformer = (lineId: string, performerId: string, performerName: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, performerId, performerName } : l)),
    );
  };

  const handleRemoveLine = (lineId: string) => {
    setLines((prev) => prev.filter((l) => l.id !== lineId));
  };

  const handleClearCart = () => {
    setLines([]);
    setActiveDraftId(null);
    setActiveDraftNumber(null);
    setSelectedCustomer(null);
    setCustomerSelectDialogOpen(false);
  };

  /** Section picker (Ladies / Gents / Retail hub) — second POS screen for cashiers. */
  const returnToPosSectionHome = React.useCallback(() => {
    setPosWorkspaceSection(null);
    setCatalogSectionCode(null);
    const next = new URLSearchParams(searchParams);
    let changed = false;
    if (next.has('draftId')) {
      next.delete('draftId');
      changed = true;
    }
    if (next.has('appointmentId')) {
      next.delete('appointmentId');
      changed = true;
    }
    if (changed) {
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Save Draft
  const handleSaveDraft = async (discountAmount?: number) => {
    try {
      setErrorMessage(null);
      const { serviceLines: linesDto, productLines } = mapCartToInvoiceDraftLines(lines);

      if (activeDraftId) {
        const updated = await updateDraftMutation.mutateAsync({
          id: activeDraftId,
          data: {
            customerId: selectedCustomer?.id ?? null,
            lines: linesDto,
            productLines,
            discountAmount: discountAmount !== undefined ? discountAmount : undefined,
            billingSectionId: billingSectionId || undefined,
          },
        });
        setActiveDraftId(updated.id);
        setActiveDraftNumber(updated.invoiceNumber);
        setSuccessMessage(`Draft invoice ${updated.invoiceNumber} saved successfully`);
        return updated;
      } else {
        const created = await createDraftMutation.mutateAsync({
          data: {
            customerId: selectedCustomer?.id ?? null,
            lines: linesDto,
            productLines,
            discountAmount: discountAmount !== undefined ? discountAmount : undefined,
            billingSectionId: billingSectionId || undefined,
          },
        });
        setActiveDraftId(created.id);
        setActiveDraftNumber(created.invoiceNumber);
        setSuccessMessage(`Draft invoice ${created.invoiceNumber} saved successfully`);
        return created;
      }
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to save draft invoice';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
      return null;
    }
  };

  // Issue Invoice & Process Optional Integrated Settlement
  const releaseCheckoutRetailHolds = async (invoiceId: string, reason: string) => {
    try {
      await customAxiosInstance({
        url: `/api/v1/invoices/${invoiceId}/release-retail-holds`,
        method: 'POST',
        data: { reason },
      });
      invalidateQueriesByDomain({ products: true, invoices: true });
    } catch (releaseErr) {
      console.warn('Could not release retail unit holds after failed checkout', releaseErr);
    }
  };

  const handleIssueInvoice = async (paymentDetails?: POSPaymentDetails, discountAmount?: number) => {
    let issuedInvoiceId: string | null = null;
    try {
      setErrorMessage(null);
      if (!selectedCustomer?.id) {
        setCustomerSelectDialogOpen(true);
        setErrorMessage('Select a registered customer before completing this sale.');
        return;
      }
      let invoiceIdToIssue = activeDraftId;

      // If draft already exists, update its lines and discount
      const { serviceLines: linesDto, productLines } = mapCartToInvoiceDraftLines(lines);
      const deferRetailHold = { reserveRetailUnits: false as const };

      if (invoiceIdToIssue) {
        await updateDraftMutation.mutateAsync({
          id: invoiceIdToIssue,
          data: {
            customerId: selectedCustomer?.id ?? null,
            lines: linesDto,
            productLines,
            discountAmount: discountAmount !== undefined ? discountAmount : undefined,
            billingSectionId: billingSectionId || undefined,
            ...deferRetailHold,
          },
        });
      } else {
        const created = await createDraftMutation.mutateAsync({
          data: {
            customerId: selectedCustomer?.id ?? null,
            lines: linesDto,
            productLines,
            discountAmount: discountAmount !== undefined ? discountAmount : undefined,
            billingSectionId: billingSectionId || undefined,
            ...deferRetailHold,
          },
        });
        invoiceIdToIssue = created.id;
      }

      // Issue invoice
      const issued = await issueMutation.mutateAsync({
        id: invoiceIdToIssue,
        data: {
          idempotencyKey: `issue-${invoiceIdToIssue}-${Date.now()}`,
        },
      });
      issuedInvoiceId = issued.id;

      // Process payment settlement if tender details were provided
      let settlementNote = 'Outstanding — complete payment on POS';
      const hasVouchers = Boolean(
        paymentDetails &&
          (Boolean(paymentDetails.voucher) ||
            Boolean(paymentDetails.vouchers?.length) ||
            paymentDetails.method === 'VOUCHER')
      );
      const vouchersList = paymentDetails?.vouchers?.length
        ? paymentDetails.vouchers
        : paymentDetails?.voucher
          ? [paymentDetails.voucher]
          : undefined;

      if (paymentDetails && (paymentDetails.totalAmount > 0 || hasVouchers)) {
        try {
          const issuedOutstanding = await fetchIssuedInvoiceOutstanding(issued.id);

          if (paymentDetails.method === 'VOUCHER' || (hasVouchers && paymentDetails.totalAmount <= 0)) {
            await customAxiosInstance<{
              paymentStatus: string;
              paidAmount: string;
              outstandingAmount: string;
            }>({
              url: '/api/v1/payments/mixed-settle',
              method: 'POST',
              data: {
                invoiceId: issued.id,
                idempotencyKey: `pos-voucher-${issued.id}-${Date.now()}`,
                vouchers: vouchersList,
                voucher: vouchersList?.[0],
                notes: 'POS Voucher full settlement',
              },
            });
            settlementNote = 'PAID IN FULL (Voucher)';
          } else if (hasVouchers && paymentDetails.totalAmount > 0) {
            // Mixed settlement with Voucher + (Cash | Card | Bank | Split)
            const ctx = await customAxiosInstance<InvoiceSettlementContextResponseDto>({
              url: `/api/v1/payments/invoice/${issued.id}/context`,
              method: 'GET',
            });
            const cardTerminalId = pickSectionCardTerminalId(ctx, paymentDetails.terminalId);
            const bankAccountId = pickSectionBankAccountId(ctx, paymentDetails.bankAccountId || paymentDetails.splitBankAccountId);
            const terminalSlipRef = paymentDetails.terminalSlipRef || `POS-CARD-${Date.now().toString().slice(-6)}`;
            const transferRef = paymentDetails.bankTransferRef || paymentDetails.splitBankTransferRef || `POS-BT-${Date.now().toString().slice(-6)}`;

            const isCash = paymentDetails.method === 'CASH' || (paymentDetails.method === 'SPLIT' && (paymentDetails.splitCashAmount ?? 0) > 0);
            const isCard = paymentDetails.method === 'CARD' || (paymentDetails.method === 'SPLIT' && (paymentDetails.splitCardAmount ?? 0) > 0);
            const isBank = paymentDetails.method === 'BANK_TRANSFER' || (paymentDetails.method === 'SPLIT' && (paymentDetails.splitBankAmount ?? 0) > 0);

            const scaledMixed = scaleTenderPartsToOutstanding(
              {
                cash:
                  paymentDetails.method === 'CASH'
                    ? paymentDetails.totalAmount
                    : (paymentDetails.splitCashAmount ?? 0),
                card:
                  paymentDetails.method === 'CARD'
                    ? paymentDetails.totalAmount
                    : (paymentDetails.splitCardAmount ?? 0),
                bank:
                  paymentDetails.method === 'BANK_TRANSFER'
                    ? paymentDetails.totalAmount
                    : (paymentDetails.splitBankAmount ?? 0),
              },
              issuedOutstanding,
            );
            const { cash: cashAmt, card: cardAmt, bank: bankAmt } = scaledMixed;

            if (isCard && !cardTerminalId) {
              throw new Error('No card terminal assigned to this invoice section. Configure section terminal routing before mixed settlement.');
            }
            if (isBank && !bankAccountId) {
              throw new Error('No bank account assigned to this invoice section. Configure section bank routing before mixed settlement.');
            }

            const mixedResult = await customAxiosInstance<{
              paymentStatus: string;
              paidAmount: string;
              outstandingAmount: string;
            }>({
              url: '/api/v1/payments/mixed-settle',
              method: 'POST',
              data: {
                invoiceId: issued.id,
                idempotencyKey: `pos-mixed-${issued.id}-${Date.now()}`,
                vouchers: vouchersList,
                voucher: vouchersList?.[0],
                cash: isCash && cashAmt > 0 ? {
                  amount: cashAmt,
                  cashTendered: paymentDetails.cashReceived || paymentDetails.splitCashReceived || cashAmt,
                } : undefined,
                card: isCard && cardAmt > 0 ? {
                  amount: cardAmt,
                  cardTerminalId: cardTerminalId!,
                  terminalTxnRef: terminalSlipRef,
                  cardAuthCode: 'AUTO-POS',
                  cardLast4: '0000',
                } : undefined,
                bankTransfer: isBank && bankAmt > 0 ? {
                  amount: bankAmt,
                  bankAccountId: bankAccountId!,
                  transferRef,
                  transferDate: new Date().toISOString(),
                  counterConfirmAtPos: true,
                } : undefined,
                notes: 'POS Voucher + Mixed tender settlement',
              },
            });

            settlementNote =
              mixedResult.paymentStatus === 'PAID'
                ? 'PAID IN FULL (Voucher + Payment)'
                : `Outstanding — LKR ${mixedResult.paidAmount} paid, LKR ${mixedResult.outstandingAmount} remaining`;
          } else if (paymentDetails.method === 'CASH') {
            const cashAmount = clampToOutstanding(paymentDetails.totalAmount, issuedOutstanding);
            const cashTendered = Math.max(
              cashAmount,
              clampToOutstanding(paymentDetails.cashReceived ?? paymentDetails.totalAmount, issuedOutstanding),
            );
            await collectCashMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                amount: cashAmount,
                cashTendered: paymentDetails.cashReceived ? cashTendered : cashAmount,
                idempotencyKey: `cash-${issued.id}-${Date.now()}`,
                notes: 'POS Cash checkout tender',
              },
            });
            settlementNote = 'PAID IN FULL (Cash)';
          } else if (paymentDetails.method === 'CARD') {
            const ctx = await customAxiosInstance<InvoiceSettlementContextResponseDto>({
              url: `/api/v1/payments/invoice/${issued.id}/context`,
              method: 'GET',
            });
            const cardTerminalId = pickSectionCardTerminalId(ctx, paymentDetails.terminalId);
            const terminalSlipRef =
              paymentDetails.terminalSlipRef ||
              `POS-CARD-${Date.now().toString().slice(-6)}`;

            if (!cardTerminalId) {
              throw new Error(
                'No card terminal assigned to this invoice section. Configure section terminal routing first.',
              );
            }

            const cardAmount = clampToOutstanding(paymentDetails.totalAmount, issuedOutstanding);
            const initiated = await initiateCardMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                cardTerminalId,
                amount: cardAmount,
                idempotencyKey: `card-init-${issued.id}-${Date.now()}`,
              },
            });
            const pendingPayment = unwrapPaymentResponse(initiated);
            if (!pendingPayment?.id) {
              throw new Error('Card payment initiation failed — no payment record returned.');
            }

            const confirmed = await confirmCardMutation.mutateAsync({
              paymentId: pendingPayment.id,
              data: {
                terminalTxnRef: terminalSlipRef,
                cardAuthCode: 'AUTO-POS',
                cardLast4: '0000',
              },
            });
            const confirmedPayment = unwrapPaymentResponse(confirmed);
            const invoicePs =
              invoiceStatusFromPayment(confirmedPayment) ??
              (confirmedPayment?.receipt?.invoice?.paymentStatus as string | undefined);
            settlementNote =
              invoicePs === 'PAID'
                ? 'PAID IN FULL (Card)'
                : invoicePs === 'PARTIALLY_PAID'
                  ? 'Outstanding balance — see Sales or finish tender'
                  : 'Card recorded — refresh invoice if status looks stale';
          } else if (paymentDetails.method === 'BANK_TRANSFER') {
            const ctx = await customAxiosInstance<InvoiceSettlementContextResponseDto>({
              url: `/api/v1/payments/invoice/${issued.id}/context`,
              method: 'GET',
            });
            const bankAccountId = pickSectionBankAccountId(ctx, paymentDetails.bankAccountId);
            const bankTransferRef =
              paymentDetails.bankTransferRef ||
              `POS-BT-${Date.now().toString().slice(-6)}`;

            if (!bankAccountId) {
              throw new Error(
                'No bank account assigned to this invoice section. Configure section bank routing first.',
              );
            }
            const bankAmount = clampToOutstanding(paymentDetails.totalAmount, issuedOutstanding);
            await initiateBankMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                bankAccountId,
                amount: bankAmount,
                transferRef: bankTransferRef,
                transferDate: new Date().toISOString(),
                idempotencyKey: `bt-init-${issued.id}-${Date.now()}`,
                counterConfirmAtPos: true,
              } as Parameters<typeof initiateBankMutation.mutateAsync>[0]['data'] & {
                counterConfirmAtPos: true;
              },
            });
            settlementNote = 'PAID IN FULL (Bank Transfer)';
          } else if (paymentDetails.method === 'SPLIT') {
            const scaledSplit = scaleTenderPartsToOutstanding(
              {
                cash: paymentDetails.splitCashAmount ?? 0,
                card: paymentDetails.splitCardAmount ?? 0,
                bank: paymentDetails.splitBankAmount ?? 0,
              },
              issuedOutstanding,
            );
            const { cash: cashAmt, card: cardAmt, bank: bankAmt } = scaledSplit;

            const ctx = await customAxiosInstance<InvoiceSettlementContextResponseDto>({
              url: `/api/v1/payments/invoice/${issued.id}/context`,
              method: 'GET',
            });

            const cardTerminalId = pickSectionCardTerminalId(ctx, paymentDetails.terminalId);
            const bankAccountId = pickSectionBankAccountId(ctx, paymentDetails.splitBankAccountId);
            const terminalSlipRef =
              paymentDetails.terminalSlipRef ||
              `POS-CARD-${Date.now().toString().slice(-6)}`;
            const transferRef =
              paymentDetails.splitBankTransferRef ||
              `POS-BT-${Date.now().toString().slice(-6)}`;

            if (cardAmt > 0 && !cardTerminalId) {
              throw new Error(
                'No card terminal assigned to this invoice section. Configure section terminal routing before mixed settlement.',
              );
            }
            if (bankAmt > 0 && !bankAccountId) {
              throw new Error(
                'No bank account assigned to this invoice section. Configure section bank routing before mixed settlement.',
              );
            }

            const mixedResult = await customAxiosInstance<{
              paymentStatus: string;
              paidAmount: string;
              outstandingAmount: string;
            }>({
              url: '/api/v1/payments/mixed-settle',
              method: 'POST',
              data: {
                invoiceId: issued.id,
                idempotencyKey: `pos-mixed-${issued.id}-${Date.now()}`,
                cash:
                  cashAmt > 0
                    ? {
                        amount: cashAmt,
                        cashTendered:
                          paymentDetails.splitCashReceived && paymentDetails.splitCashReceived >= cashAmt
                            ? paymentDetails.splitCashReceived
                            : cashAmt,
                      }
                    : undefined,
                card:
                  cardAmt > 0
                    ? {
                        amount: cardAmt,
                        cardTerminalId,
                        terminalTxnRef: terminalSlipRef,
                        cardAuthCode: 'AUTO-POS',
                        cardLast4: '0000',
                      }
                    : undefined,
                bankTransfer:
                  bankAmt > 0
                    ? {
                        amount: bankAmt,
                        bankAccountId,
                        transferRef,
                        transferDate: new Date().toISOString(),
                        counterConfirmAtPos: true,
                      }
                    : undefined,
                notes: 'POS mixed tender settlement',
              },
            });

            settlementNote =
              mixedResult.paymentStatus === 'PAID'
                ? 'PAID IN FULL (Mixed)'
                : `Outstanding — LKR ${mixedResult.paidAmount} paid, LKR ${mixedResult.outstandingAmount} remaining`;
          }
        } catch (payErr: unknown) {
          const errAny = payErr as { response?: { data?: { message?: string | string[] } }; message?: string };
          const raw = errAny?.response?.data?.message || errAny?.message || 'Payment settlement failed';
          const errText = Array.isArray(raw) ? raw.join(' ') : String(raw);
          if (issuedInvoiceId) {
            await releaseCheckoutRetailHolds(issuedInvoiceId, 'POS payment failed');
          }
          setErrorMessage(errText);
          throw new Error(errText);
        }
      }

      setSuccessMessage(
        `Invoice ${issued.invoiceNumber} issued successfully! (Payment Status: ${settlementNote})`,
      );

      // Open printable invoice dialog & prepare payment collection
      invalidateQueriesByDomain({
        invoices: true,
        payments: true,
        cashDrawer: true,
        products: true,
        vouchers: true,
      });
      setPrintInvoiceId(issued.id);
      setPaymentInvoiceId(null);
      setIsPrintOpen(true);

      // Reset cart and return cashier to POS section home
      handleClearCart();
      returnToPosSectionHome();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to issue invoice';
      if (issuedInvoiceId) {
        await releaseCheckoutRetailHolds(issuedInvoiceId, 'POS checkout did not complete');
      }
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Print preview for current draft or active invoice
  const handlePrintPreview = async () => {
    if (activeDraftId) {
      setPrintInvoiceId(activeDraftId);
      setIsPrintOpen(true);
      return;
    }
    if (SHOW_INVOICE_DRAFT_UI) {
      const saved = await handleSaveDraft();
      if (saved?.id) {
        setPrintInvoiceId(saved.id);
        setIsPrintOpen(true);
      }
    } else {
      setErrorMessage('Complete Pay Now to issue the invoice before printing.');
    }
  };

  const cartItemCount = lines.reduce((sum, line) => sum + line.quantity, 0);
  const hasActiveBillingSession = lines.length > 0 || Boolean(activeDraftId);

  return (
    <CustomerDisplayCashierProvider
      selectedCustomer={selectedCustomer}
      isWalkIn={!selectedCustomer}
      hasActiveBillingSession={hasActiveBillingSession}
      onSelectCustomer={setSelectedCustomer}
      onSetWalkIn={() => undefined}
    >
      <div className={cn(isCashierTerminal ? CASHIER_PORTAL_PAGE_CLASS : 'flex h-full min-h-0 w-full flex-col')}>
      <POSTerminalShell
        fullBleed={isCashierTerminal}
        className={cn(
          isCashierTerminal
            ? 'h-full min-h-0 max-h-[100dvh]'
            : 'min-h-[560px] h-[calc(100dvh-5.25rem)] max-h-[calc(100dvh-5.25rem)]',
        )}
      >
        <POSTerminalHeader
          currentTimeStr={currentTimeStr}
          shortTimeStr={shortTimeStr}
          variant={posWorkspaceSection === null ? 'landing' : 'workspace'}
          showCashierSessionActions={useLandingChrome}
          useShortClock={useLandingChrome}
          onBrandClick={posWorkspaceSection !== null ? returnToPosSectionHome : undefined}
        />

      {/* Alert Notices */}
      {successMessage && (
        <div className="shrink-0 mb-2 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <div className="flex items-center gap-2">
            {paymentInvoiceId && (
              <Button
                size="sm"
                onClick={() => setIsPaymentOpen(true)}
                className="h-6 px-2.5 text-xs font-bold bg-[#70204F] text-white hover:bg-[#5C1B42] gap-1 rounded-lg"
              >
                <span>Collect Payment</span>
              </Button>
            )}
            <button onClick={() => setSuccessMessage(null)} className="p-1 hover:text-emerald-950">
              &times;
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="shrink-0 mb-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle size={15} className="text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="p-1 hover:text-rose-950">
            &times;
          </button>
        </div>
      )}

      {voucherCodeParam && (
        <div className="bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-900 flex items-center justify-between rounded-xl mb-2">
          <div className="flex items-center gap-2">
            <Ticket size={16} className="text-emerald-700 shrink-0" />
            <span>
              Voucher <strong>#{voucherCodeParam}</strong> is loaded for this sale session. Add services or products to the cart and proceed to Pay Now to redeem it.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('voucherCode');
              setSearchParams(next);
            }}
            className="text-stone-400 hover:text-stone-700 p-1 text-xs font-bold"
            title="Dismiss voucher banner"
          >
            ✕
          </button>
        </div>
      )}

      {posWorkspaceSection === null ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <POSSectionSelection
            onSelectSection={enterPosWorkspaceSection}
            cartItemCount={cartItemCount}
          />
        </div>
      ) : (
        <div className={`${POS_WORKSPACE_GRID} min-h-0 flex-1`}>
          <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <PosRetailUnitScanBar
              onUnitScanned={handleAddScannedRetailUnit}
              onError={(msg) => setErrorMessage(msg)}
            />
            <POSCatalogBrowser
              sectionCode={activeCatalogCode || posWorkspaceSection || 'GENTS'}
              billingSectionCode={posWorkspaceSection || undefined}
              catalogSectionCode={
                isSalonCombinedPos(posWorkspaceSection || '') && catalogSectionCode
                  ? catalogSectionCode
                  : undefined
              }
              onCatalogSectionChange={
                isSalonCombinedPos(posWorkspaceSection || '') ? setCatalogSectionCode : undefined
              }
              onSectionSwitch={enterPosWorkspaceSection}
              onAddService={handleAddService}
              onAddProduct={handleAddProduct}
              onRequestChangeSection={() => setPosWorkspaceSection(null)}
            />
          </div>
          <div className="flex h-full min-h-0 flex-col overflow-hidden">
            <POSCart
              stylists={allEmployees}
              lines={lines}
              selectedCustomer={selectedCustomer}
              onSelectCustomer={setSelectedCustomer}
              customerSelectDialogOpen={customerSelectDialogOpen}
              onCustomerSelectDialogOpenChange={setCustomerSelectDialogOpen}
              onBackToPosHome={() => {
                setCustomerSelectDialogOpen(false);
                returnToPosSectionHome();
              }}
              onUpdateQuantity={handleUpdateQuantity}
              onUpdateUnitPrice={handleUpdateUnitPrice}
              onUpdateLineDiscount={handleUpdateLineDiscount}
              onUpdatePerformer={handleUpdatePerformer}
              onRemoveLine={handleRemoveLine}
              onClearCart={handleClearCart}
              onSaveDraft={handleSaveDraft}
              onIssueInvoice={handleIssueInvoice}
              onPrintPreview={handlePrintPreview}
              isSavingDraft={createDraftMutation.isPending || updateDraftMutation.isPending}
              isIssuing={issueMutation.isPending}
              activeDraftNumber={activeDraftNumber}
              initialVoucherCode={voucherCodeParam || undefined}
            />
          </div>
        </div>
      )}

      {/* Printable Invoice Dialog */}
      {isPrintOpen && (
        <InvoicePrintDialog
          isOpen={isPrintOpen}
          onClose={() => {
            setIsPrintOpen(false);
            setPrintInvoiceId(null);
          }}
          invoiceId={printInvoiceId}
        />
      )}

      {/* Collect Payment Modal (For full payment history, adjustments or card retry) */}
      {isPaymentOpen && paymentInvoiceId && (
        <PaymentModal
          isOpen={isPaymentOpen}
          onClose={() => {
            setIsPaymentOpen(false);
            setPaymentInvoiceId(null);
          }}
          invoiceId={paymentInvoiceId}
        />
      )}
      </POSTerminalShell>
      </div>
    </CustomerDisplayCashierProvider>
  );
};
