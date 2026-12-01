import * as React from 'react';
import { Monitor, Tablet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CustomerLookupItemDto } from '@/generated/api/model';
import { useCustomerDisplayCashier } from '../hooks/useCustomerDisplayCashier';
import { CustomerDisplayPairingDialog } from './CustomerDisplayPairingDialog';

interface CustomerDisplayCashierBridgeProps {
  selectedCustomer: CustomerLookupItemDto | null;
  isWalkIn: boolean;
  hasActiveBillingSession: boolean;
  onSelectCustomer: (customer: CustomerLookupItemDto | null) => void;
  onSetWalkIn: (walkIn: boolean) => void;
  children?: React.ReactNode;
}

type CashierDisplayState = ReturnType<typeof useCustomerDisplayCashier>;

const CustomerDisplayCashierContext = React.createContext<CashierDisplayState | null>(null);

export const CustomerDisplayCashierProvider: React.FC<CustomerDisplayCashierBridgeProps> = ({
  children,
  ...options
}) => {
  const state = useCustomerDisplayCashier(options);
  return (
    <CustomerDisplayCashierContext.Provider value={state}>{children}</CustomerDisplayCashierContext.Provider>
  );
};

function useCashierDisplayContext(): CashierDisplayState {
  const ctx = React.useContext(CustomerDisplayCashierContext);
  if (!ctx) {
    throw new Error('Customer display components must be used within CustomerDisplayCashierProvider');
  }
  return ctx;
}

export const CustomerDisplayConnectionStatus: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { isDisplayConnected, counterId } = useCashierDisplayContext();
  const [pairOpen, setPairOpen] = React.useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setPairOpen(true)}
        className={
          compact
            ? `flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[10px] font-semibold leading-none ${
                isDisplayConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-stone-100 text-stone-500'
              }`
            : `flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold ${
                isDisplayConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-stone-100 text-stone-500'
              }`
        }
        title="Customer display (SSE)"
      >
        <Monitor size={compact ? 11 : 13} />
        <span>
          {isDisplayConnected
            ? compact
              ? 'Screen'
              : 'Customer Screen'
            : compact
              ? 'Offline'
              : 'Screen Offline'}
        </span>
        <Tablet size={compact ? 10 : 12} />
      </button>
      <CustomerDisplayPairingDialog
        counterId={counterId}
        counterName="Front Desk POS"
        isOpen={pairOpen}
        isDisplayConnected={isDisplayConnected}
        onClose={() => setPairOpen(false)}
      />
    </>
  );
};

export const CustomerDisplayCashierNotifications: React.FC = () => {
  const {
    statusMessage,
    confirmReplace,
    selectedCustomer,
    handleConfirmReplace,
    handleRejectReplace,
  } = useCashierDisplayContext();

  return (
    <div className="space-y-1 mt-1.5">
      {statusMessage && !confirmReplace && (
        <div className="text-[11px] text-[#70204F] bg-[#F6EAF2] border border-[#EBDDE8] px-2.5 py-1 rounded-lg flex items-center gap-1.5">
          <CheckCircle2 size={12} />
          <span>{statusMessage}</span>
        </div>
      )}

      {confirmReplace && (
        <div className="text-[11px] bg-amber-50 border border-amber-300 text-amber-950 px-2.5 py-2 rounded-lg space-y-2">
          <p>
            Customer screen linked{' '}
            <span className="font-bold">{confirmReplace.customer.fullName}</span>
            {selectedCustomer ? ` — replace ${selectedCustomer.fullName}?` : ' — apply to billing session?'}
          </p>
          <div className="flex gap-2">
            <Button type="button" size="sm" className="h-7 text-xs" onClick={handleConfirmReplace}>
              Confirm
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-7 text-xs" onClick={handleRejectReplace}>
              Decline
            </Button>
          </div>
          <p className="text-[10px] text-amber-800 flex items-center gap-1">
            <AlertCircle size={11} />
            Cart items and payment state are preserved until you confirm.
          </p>
        </div>
      )}
    </div>
  );
};