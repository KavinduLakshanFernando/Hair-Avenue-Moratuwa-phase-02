import * as React from 'react';
import type { CustomerLookupItemDto } from '@/generated/api/model';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getCounterDisplayStatus } from '../services/customerDisplayApi';
import { connectCustomerDisplaySse } from '../services/customerDisplaySse';
import type { CustomerDisplaySseCustomerEvent } from '../services/customerDisplayApi';

const COUNTER_ID = 'MAIN-POS-01';
const BRANCH_ID = 'MAIN';
const RECONNECT_MS = 4_000;

interface UseCustomerDisplayCashierOptions {
  selectedCustomer: CustomerLookupItemDto | null;
  isWalkIn: boolean;
  hasActiveBillingSession: boolean;
  onSelectCustomer: (customer: CustomerLookupItemDto | null) => void;
  onSetWalkIn: (walkIn: boolean) => void;
}

export function useCustomerDisplayCashier({
  selectedCustomer,
  isWalkIn,
  hasActiveBillingSession,
  onSelectCustomer,
  onSetWalkIn,
}: UseCustomerDisplayCashierOptions) {
  const { accessToken } = useAuth();
  const [isDisplayConnected, setIsDisplayConnected] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [confirmReplace, setConfirmReplace] = React.useState<{
    customer: CustomerLookupItemDto;
    eventId: string;
  } | null>(null);

  const processedRef = React.useRef<Set<string>>(new Set());
  const selectedCustomerRef = React.useRef(selectedCustomer);
  const isWalkInRef = React.useRef(isWalkIn);
  const hasActiveBillingSessionRef = React.useRef(hasActiveBillingSession);
  const reconnectTimerRef = React.useRef<number | null>(null);

  selectedCustomerRef.current = selectedCustomer;
  isWalkInRef.current = isWalkIn;
  hasActiveBillingSessionRef.current = hasActiveBillingSession;

  const applyCustomer = React.useCallback(
    (customer: CustomerLookupItemDto, eventType: CustomerDisplaySseCustomerEvent['eventType']) => {
      onSelectCustomer(customer);
      onSetWalkIn(false);
      const label =
        eventType === 'CUSTOMER_REGISTERED'
          ? `New customer linked: ${customer.fullName}`
          : `Customer linked: ${customer.fullName}`;
      setStatusMessage(label);
    },
    [onSelectCustomer, onSetWalkIn],
  );

  const handleCustomerEvent = React.useCallback(
    (event: CustomerDisplaySseCustomerEvent) => {
      if (processedRef.current.has(event.id)) return;
      processedRef.current.add(event.id);

      const customer = event.customer as CustomerLookupItemDto;
      const needsConfirmation =
        (!isWalkInRef.current && selectedCustomerRef.current !== null) ||
        hasActiveBillingSessionRef.current;

      if (needsConfirmation) {
        setConfirmReplace({ customer, eventId: event.id });
        setStatusMessage('Customer screen entry needs cashier confirmation.');
        return;
      }

      applyCustomer(customer, event.eventType);
    },
    [applyCustomer],
  );

  React.useEffect(() => {
    void getCounterDisplayStatus(COUNTER_ID)
      .then((status) => setIsDisplayConnected(Boolean(status.isPaired)))
      .catch(() => setIsDisplayConnected(false));
  }, []);

  React.useEffect(() => {
    if (!accessToken) return;

    const abortController = new AbortController();
    let stopped = false;

    const connect = () => {
      if (stopped) return;
      connectCustomerDisplaySse({
        counterId: COUNTER_ID,
        branchId: BRANCH_ID,
        accessToken,
        signal: abortController.signal,
        onCustomer: handleCustomerEvent,
        onReady: () => setIsDisplayConnected(true),
        onError: () => {
          setIsDisplayConnected(false);
          if (stopped) return;
          reconnectTimerRef.current = window.setTimeout(connect, RECONNECT_MS);
        },
      });
    };

    connect();

    return () => {
      stopped = true;
      abortController.abort();
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
  }, [accessToken, handleCustomerEvent]);

  const handleConfirmReplace = () => {
    if (!confirmReplace) return;
    applyCustomer(confirmReplace.customer, 'CUSTOMER_IDENTIFIED');
    setConfirmReplace(null);
  };

  const handleRejectReplace = () => {
    setConfirmReplace(null);
    setStatusMessage('Customer display entry declined.');
  };

  return {
    isDisplayConnected,
    statusMessage,
    confirmReplace,
    selectedCustomer,
    handleConfirmReplace,
    handleRejectReplace,
    counterId: COUNTER_ID,
  };
}