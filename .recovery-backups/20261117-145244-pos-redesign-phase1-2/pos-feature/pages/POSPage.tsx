import * as React from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  AlertCircle,
  Building2,
  Calendar,
  History,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { POSCatalogBrowser } from '../components/POSCatalogBrowser';
import { POSCart, CartLineItem, POSPaymentDetails } from '../components/POSCart';
import { InvoicePrintDialog } from '../components/InvoicePrintDialog';
import { PaymentModal } from '@/features/payments';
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
import { useEmployeesControllerFindAll } from '@/generated/api/employees/employees';
import type { CustomerLookupItemDto, ServiceResponseDto, EmployeeResponseDto } from '@/generated/api/model';

export const POSPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const draftIdParam = searchParams.get('draftId');
  const appointmentIdParam = searchParams.get('appointmentId');

  // Local POS State
  const [lines, setLines] = React.useState<CartLineItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = React.useState<CustomerLookupItemDto | null>(null);
  const [isWalkIn, setIsWalkIn] = React.useState<boolean>(true);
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
  const [currentTimeStr, setCurrentTimeStr] = React.useState<string>(() => {
    const d = new Date();
    return (
      d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
      ' • ' +
      d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    );
  });

  React.useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeStr(
        d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
          ' • ' +
          d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      );
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Fetch employees to auto-assign default eligible performer when service is added
  const { data: employeesData } = useEmployeesControllerFindAll(
    { limit: 100, isActive: true },
    { query: { staleTime: 60000 } },
  );
  const allEmployees: EmployeeResponseDto[] = Array.isArray(employeesData)
    ? employeesData
    : (employeesData as any)?.items ||
      (employeesData as any)?.data?.items ||
      (employeesData as any)?.data ||
      [];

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
        enabled: Boolean(draftIdParam),
      },
    },
  );

  React.useEffect(() => {
    if (existingDraftData) {
      setActiveDraftId(existingDraftData.id);
      setActiveDraftNumber(existingDraftData.invoiceNumber);

      if (existingDraftData.customerId) {
        setIsWalkIn(false);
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
        setIsWalkIn(true);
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
        quantity: l.quantity,
        performerId: l.performerId,
        performerName: l.performerName,
        appointmentServiceId: l.appointmentServiceId || null,
        notes: l.notes || undefined,
      }));

      setLines(populatedLines);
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
            setIsWalkIn(false);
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
            quantity: l.quantity,
            performerId: l.performerId,
            performerName: l.performerName,
            appointmentServiceId: l.appointmentServiceId || null,
          }));

          setLines(populatedLines);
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
    setLines((prev) => {
      const existingIdx = prev.findIndex((l) => l.serviceId === service.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx].quantity += 1;
        return updated;
      }

      const targetSecId = service.sectionId;
      const targetSecCode = service.section?.code || (service as any).sectionCode;

      // Check if there is an eligible stylist to pre-select
      const eligible = allEmployees.filter((emp: any) => {
        if (!emp.isActive) return false;
        if (emp.designation && emp.designation.canPerformServices === false) return false;
        const assignedSections = emp.assignedSections || [];
        const assignedDetails = emp.assignedSectionDetails || [];
        if (assignedSections.length === 0 && assignedDetails.length === 0) return true;
        return (
          assignedSections.includes(targetSecId) ||
          (targetSecCode && assignedSections.includes(targetSecCode)) ||
          assignedDetails.some((sec: any) => sec.id === targetSecId || (targetSecCode && sec.code === targetSecCode))
        );
      });

      const defaultPerformer = eligible.length === 1 ? eligible[0] : null;

      const newLine: CartLineItem = {
        id: `cart-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        serviceId: service.id,
        serviceCode: service.serviceCode,
        serviceName: service.name,
        sectionId: service.sectionId,
        sectionCode: targetSecCode || 'GENTS',
        sectionName: service.section?.name || (service as any).sectionName || 'Gents Saloon',
        unitPrice: Number(service.price),
        quantity: 1,
        performerId: defaultPerformer ? defaultPerformer.id : '',
        performerName: defaultPerformer ? defaultPerformer.fullName : '',
      };

      return [...prev, newLine];
    });
  };

  const handleUpdateQuantity = (lineId: string, quantity: number) => {
    if (quantity < 1) return;
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, quantity } : l)),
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
    setIsWalkIn(true);
    setSelectedCustomer(null);
  };

  // Save Draft
  const handleSaveDraft = async () => {
    try {
      setErrorMessage(null);
      const linesDto = lines.map((l) => ({
        serviceId: l.serviceId,
        performerId: l.performerId,
        quantity: l.quantity,
        appointmentServiceId: l.appointmentServiceId || undefined,
      }));

      if (activeDraftId) {
        const updated = await updateDraftMutation.mutateAsync({
          id: activeDraftId,
          data: {
            customerId: isWalkIn ? null : selectedCustomer?.id || null,
            lines: linesDto,
          },
        });
        setActiveDraftId(updated.id);
        setActiveDraftNumber(updated.invoiceNumber);
        setSuccessMessage(`Draft invoice ${updated.invoiceNumber} saved successfully`);
        return updated;
      } else {
        const created = await createDraftMutation.mutateAsync({
          data: {
            customerId: isWalkIn ? null : selectedCustomer?.id || null,
            lines: linesDto,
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
  const handleIssueInvoice = async (paymentDetails?: POSPaymentDetails) => {
    try {
      setErrorMessage(null);
      let invoiceIdToIssue = activeDraftId;

      // If draft not saved yet, save it first
      if (!invoiceIdToIssue) {
        const linesDto = lines.map((l) => ({
          serviceId: l.serviceId,
          performerId: l.performerId,
          quantity: l.quantity,
          appointmentServiceId: l.appointmentServiceId || undefined,
        }));

        const created = await createDraftMutation.mutateAsync({
          data: {
            customerId: isWalkIn ? null : selectedCustomer?.id || null,
            lines: linesDto,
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

      // Process payment settlement if tender details were provided
      let settlementNote = 'UNPAID • Awaiting Settlement';
      if (paymentDetails && paymentDetails.totalAmount > 0) {
        try {
          if (paymentDetails.method === 'CASH') {
            await collectCashMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                amount: paymentDetails.totalAmount,
                cashTendered: paymentDetails.cashReceived || paymentDetails.totalAmount,
                idempotencyKey: `cash-${issued.id}-${Date.now()}`,
                notes: 'POS Cash checkout tender',
              },
            });
            settlementNote = 'PAID IN FULL (Cash)';
          } else if (paymentDetails.method === 'CARD' && paymentDetails.terminalId && paymentDetails.terminalSlipRef) {
            const initiated = await initiateCardMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                cardTerminalId: paymentDetails.terminalId,
                amount: paymentDetails.totalAmount,
                idempotencyKey: `card-init-${issued.id}-${Date.now()}`,
              },
            });
            const cardPayment = (initiated as any)?.data || initiated;
            if (cardPayment?.id) {
              await confirmCardMutation.mutateAsync({
                paymentId: cardPayment.id,
                data: {
                  terminalTxnRef: paymentDetails.terminalSlipRef,
                  cardAuthCode: 'AUTO-POS',
                  cardLast4: '0000',
                },
              });
              settlementNote = 'PAID IN FULL (Card)';
            }
          } else if (paymentDetails.method === 'BANK_TRANSFER' && paymentDetails.bankAccountId && paymentDetails.bankTransferRef) {
            await initiateBankMutation.mutateAsync({
              data: {
                invoiceId: issued.id,
                bankAccountId: paymentDetails.bankAccountId,
                amount: paymentDetails.totalAmount,
                transferRef: paymentDetails.bankTransferRef,
                transferDate: new Date().toISOString(),
                idempotencyKey: `bt-init-${issued.id}-${Date.now()}`,
              },
            });
            settlementNote = 'PENDING (Bank Transfer Verification)';
          }
        } catch (payErr: any) {
          console.warn('Payment settlement pending verification:', payErr);
        }
      }

      setSuccessMessage(
        `Invoice ${issued.invoiceNumber} issued successfully! (Payment Status: ${settlementNote})`,
      );

      // Open printable invoice dialog & prepare payment collection
      setPrintInvoiceId(issued.id);
      setPaymentInvoiceId(issued.id);
      setIsPrintOpen(true);

      // Reset cart for next client
      handleClearCart();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Failed to issue invoice';
      setErrorMessage(Array.isArray(msg) ? msg.join(' ') : msg);
    }
  };

  // Print preview for current draft or active invoice
  const handlePrintPreview = async () => {
    if (activeDraftId) {
      setPrintInvoiceId(activeDraftId);
      setIsPrintOpen(true);
    } else {
      const saved = await handleSaveDraft();
      if (saved?.id) {
        setPrintInvoiceId(saved.id);
        setIsPrintOpen(true);
      }
    }
  };

  return (
    <div className="flex flex-col h-full max-h-full min-h-0 overflow-hidden">
      {/* Top Status & Navigation Bar matching reference image */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 shrink-0 mb-3">
        {/* Left: Branch selector & Draft history */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl border border-[#EBDDE8] bg-white text-xs font-bold text-[#281B2A] shadow-2xs hover:bg-[#F6EAF2]/60 transition-colors"
          >
            <Building2 size={14} className="text-[#70204F]" />
            <span>Hair Avenue Salon - Colombo Main</span>
            <ChevronDown size={13} className="text-[#85778A] ml-1" />
          </button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/invoices')}
            className="h-8 text-xs gap-1.5 border-[#EBDDE8] bg-white text-[#281B2A] hover:bg-[#F6EAF2]/60 shadow-2xs rounded-2xl font-semibold"
          >
            <History size={13} className="text-[#70204F]" />
            <span>Draft History</span>
          </Button>
        </div>

        {/* Right: Date/Time */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border border-[#EBDDE8] bg-white text-xs font-bold text-[#281B2A] shadow-2xs">
            <Calendar size={13} className="text-[#70204F]" />
            <span>{currentTimeStr}</span>
          </div>
        </div>
      </div>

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

      {/* Main Dual-Column POS Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 xl:grid-cols-12 gap-3 overflow-hidden">
        {/* Left: Service Catalog Browser (7 cols on xl/desktop) */}
        <div className="xl:col-span-7 h-full min-h-0 flex flex-col overflow-hidden">
          <POSCatalogBrowser onAddService={handleAddService} />
        </div>

        {/* Right: Active Billing Cart (5 cols on xl/desktop) */}
        <div className="xl:col-span-5 h-full min-h-0 flex flex-col overflow-hidden">
          <POSCart
            lines={lines}
            selectedCustomer={selectedCustomer}
            isWalkIn={isWalkIn}
            onSelectCustomer={setSelectedCustomer}
            onSetWalkIn={setIsWalkIn}
            onUpdateQuantity={handleUpdateQuantity}
            onUpdatePerformer={handleUpdatePerformer}
            onRemoveLine={handleRemoveLine}
            onClearCart={handleClearCart}
            onSaveDraft={handleSaveDraft}
            onIssueInvoice={handleIssueInvoice}
            onPrintPreview={handlePrintPreview}
            isSavingDraft={createDraftMutation.isPending || updateDraftMutation.isPending}
            isIssuing={issueMutation.isPending}
            activeDraftNumber={activeDraftNumber}
          />
        </div>
      </div>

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
    </div>
  );
};
