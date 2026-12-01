import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentReceiptDialog } from '@/features/payments/components/PaymentReceiptDialog';
import { PaymentModal } from '@/features/payments/components/PaymentModal';
import { customAxiosInstance } from '@/lib/axios';
import type { PaymentReceiptResponseDto } from '@/generated/api/model';

vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
}));

const mockReceiptCash: PaymentReceiptResponseDto = {
  id: 'rec-001',
  receiptNumber: 'REC-00001',
  paymentId: 'pay-001',
  invoiceId: 'inv-001',
  receiptDate: '2026-11-06T10:00:00.000Z',
  salon: {
    name: 'Hair Avenue Salon',
    branch: 'Main Branch - Colombo',
    address: '123 Galle Road, Colombo 03, Sri Lanka',
    phone: '+94 11 234 5678',
    taxRegistration: 'TIN-987654321',
  },
  invoice: {
    id: 'inv-001',
    invoiceNumber: 'INV-00001',
    issuedAt: '2026-11-06T09:30:00.000Z',
    totalAmount: 6000.0,
    paidAmount: 2500.0,
    outstandingAmount: 3500.0,
    paymentStatus: 'PARTIALLY_PAID',
  },
  customer: {
    fullName: 'Kavindu Perera',
    code: 'CUST-00001',
    mobileNumber: '+94771234567',
  },
  cashier: {
    id: 'u1',
    fullName: 'Kasun Cashier',
    username: 'kasun.c',
  },
  section: {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
  },
  payment: {
    paymentNumber: 'PAY-00001',
    method: 'CASH',
    amount: 2500.0,
    cashTendered: 3000.0,
    changeReturned: 500.0,
  },
};

const mockReceiptCard: PaymentReceiptResponseDto = {
  id: 'rec-002',
  receiptNumber: 'REC-00002',
  paymentId: 'pay-002',
  invoiceId: 'inv-001',
  receiptDate: '2026-11-06T10:15:00.000Z',
  salon: {
    name: 'Hair Avenue Salon',
    branch: 'Main Branch - Colombo',
    address: '123 Galle Road, Colombo 03, Sri Lanka',
    phone: '+94 11 234 5678',
    taxRegistration: 'TIN-987654321',
  },
  invoice: {
    id: 'inv-001',
    invoiceNumber: 'INV-00001',
    issuedAt: '2026-11-06T09:30:00.000Z',
    totalAmount: 6000.0,
    paidAmount: 6000.0,
    outstandingAmount: 0.0,
    paymentStatus: 'PAID',
  },
  customer: {
    fullName: 'Kavindu Perera',
    code: 'CUST-00001',
    mobileNumber: '+94771234567',
  },
  cashier: {
    id: 'u1',
    fullName: 'Kasun Cashier',
    username: 'kasun.c',
  },
  section: {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
  },
  payment: {
    paymentNumber: 'PAY-00002',
    method: 'CARD',
    amount: 3500.0,
    cardTerminalCode: 'CT-GENTS-01',
    terminalTxnRef: 'TXN-CB-984210',
    cardAuthCode: 'AUTH-49281',
    cardLast4: '4321',
  },
};

const mockSettlementContext = {
  invoiceId: 'inv-001',
  invoiceNumber: 'INV-00001',
  status: 'ISSUED',
  paymentStatus: 'PARTIALLY_PAID',
  totalAmount: 6000.0,
  paidAmount: 2500.0,
  outstandingAmount: 3500.0,
  currency: 'LKR',
  isMixedSection: false,
  section: {
    id: 'sec-gents',
    code: 'GENTS',
    name: 'Gents Section',
  },
  customer: {
    id: 'cust-1',
    fullName: 'Kavindu Perera',
    mobileNumber: '+94771234567',
  },
  activeCashDrawerSession: {
    hasActiveSession: true,
    sessionId: 'session-001',
    sessionNumber: 'CDS-00001',
    drawerName: 'Main Salon Cash Drawer',
  },
  eligibleCardTerminals: [
    {
      id: 'term-001',
      terminalCode: 'CT-GENTS-01',
      terminalName: 'Gents Counter POS Terminal',
      provider: 'Commercial Bank',
      isDefault: true,
    },
  ],
  existingPayments: [
    {
      id: 'pay-001',
      paymentNumber: 'PAY-00001',
      invoiceId: 'inv-001',
      invoiceNumber: 'INV-00001',
      method: 'CASH',
      status: 'CONFIRMED',
      amount: 2500.0,
      cashTendered: 3000.0,
      changeReturned: 500.0,
      currency: 'LKR',
      section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
      createdBy: { id: 'u1', fullName: 'Kasun Cashier', username: 'kasun.c' },
      createdAt: '2026-11-06T10:00:00.000Z',
      updatedAt: '2026-11-06T10:00:00.000Z',
      receipt: mockReceiptCash,
    },
  ],
  canCollectCash: true,
  canCollectCard: true,
  settlementBlockedReason: null,
};

const mockMixedSettlementContext = {
  ...mockSettlementContext,
  invoiceNumber: 'INV-00002',
  isMixedSection: true,
  section: undefined,
  canCollectCash: false,
  canCollectCard: false,
  settlementBlockedReason:
    'Multi-section invoice settlement is currently blocked pending business policy sign-off (TBD-004 / D-015). Single-section invoices must be billed separately.',
};

describe('Payment Receipt Slip Component', () => {
  it('renders official Cash payment receipt with salon branding, change returned, and cashier', () => {
    render(<PaymentReceiptDialog receipt={mockReceiptCash} onClose={() => {}} />);

    expect(screen.getByText('Hair Avenue Salon')).toBeDefined();
    expect(screen.getByText('REC-00001')).toBeDefined();
    expect(screen.getByText('INV-00001')).toBeDefined();
    expect(screen.getByText(/Kavindu Perera/)).toBeDefined();
    expect(screen.getByText('CASH')).toBeDefined();
    expect(screen.getAllByText(/2,500\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Cash Tendered:/)).toBeDefined();
    expect(screen.getByText(/Change Returned:/)).toBeDefined();
    expect(screen.getAllByText(/500\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Kasun Cashier/)).toBeDefined();
  }, 15000);

  it('renders official Card payment receipt with terminal reference and masked card', () => {
    render(<PaymentReceiptDialog receipt={mockReceiptCard} onClose={() => {}} />);

    expect(screen.getByText('REC-00002')).toBeDefined();
    expect(screen.getByText('CARD')).toBeDefined();
    expect(screen.getByText('CT-GENTS-01')).toBeDefined();
    expect(screen.getByText('TXN-CB-984210')).toBeDefined();
    expect(screen.getByText('AUTH-49281')).toBeDefined();
    expect(screen.getByText(/•••• •••• •••• 4321/)).toBeDefined();
    expect(screen.getByText('PAID')).toBeDefined();
  });
});

describe('PaymentModal Settlement Dialog', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    vi.clearAllMocks();
  });

  it('renders settlement financial summary, active cash drawer, and pre-fills remaining balance', async () => {
    (customAxiosInstance as any).mockImplementation(({ url }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    expect(screen.getByText('INV-00001')).toBeDefined();
    expect(screen.getAllByText(/6,000\.00/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/3,500\.00/).length).toBeGreaterThan(0);
    expect(screen.getByText('CDS-00001')).toBeDefined();

    // Verify cash tender form has 3,500 pre-filled
    const appliedInput = screen.getByLabelText(/Amount to Settle/) as HTMLInputElement;
    await waitFor(() => {
      expect(appliedInput.value).toBe('3500.00');
    });
  });

  it('calculates change to return dynamically when cash tendered is modified', async () => {
    (customAxiosInstance as any).mockImplementation(({ url }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    const tenderedInput = screen.getByLabelText(/Cash Tendered from Client/) as HTMLInputElement;
    // Enter 5000 note for 3500 bill
    fireEvent.change(tenderedInput, { target: { value: '5000' } });

    // Change should be 1500.00
    expect(screen.getByText(/1500\.00/)).toBeDefined();
  });

  it('submits cash payment and calls correct API endpoint', async () => {
    (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      if (url.includes('/payments/cash') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-002',
            paymentNumber: 'PAY-00002',
            amount: 3500.0,
            status: 'CONFIRMED',
            receipt: mockReceiptCash,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    const submitBtn = screen.getByText(/Confirm Cash Settlement/);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(customAxiosInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/payments/cash',
          method: 'POST',
          data: expect.objectContaining({
            invoiceId: 'inv-001',
            amount: 3500.0,
          }),
        }),
        undefined,
      );
    });
  });

  it('prominently blocks payment collection and displays amber banner on mixed-section invoices (TBD-004)', async () => {
    (customAxiosInstance as any).mockImplementation(({ url }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockMixedSettlementContext });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-002" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText(/Settlement blocked/);

    expect(screen.getByText(/TBD-004 \/ D-015/)).toBeDefined();

    // Confirm button must be disabled
    const submitBtn = screen.getByText(/Confirm Cash Settlement/).closest('button');
    expect(submitBtn?.disabled).toBe(true);
  });

  it('allows switching to Card tab, initiating terminal charge, and attesting terminal slip', async () => {
    (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      if (url.includes('/card/initiate') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-card-pending-1',
            paymentNumber: 'PAY-00003',
            amount: 3500.0,
            status: 'PENDING',
            cardTerminal: { id: 'term-001', terminalCode: 'CT-GENTS-01' },
          },
        });
      }
      if (url.includes('/confirm') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-card-pending-1',
            paymentNumber: 'PAY-00003',
            amount: 3500.0,
            status: 'CONFIRMED',
            receipt: mockReceiptCard,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    // Switch to Card tab
    const cardTab = screen.getByText(/Card Terminal Tender/);
    fireEvent.click(cardTab);

    // Expect terminal selection and initiate button
    expect(screen.getByText(/Gents Counter POS Terminal/)).toBeDefined();
    const initiateBtn = screen.getByText(/Initiate Card Charge on Terminal/);
    fireEvent.click(initiateBtn);

    // Should transition to Step 2: Terminal Attestation
    await waitFor(() => {
      expect(screen.getByText(/Step 2: Terminal Attestation/)).toBeDefined();
    });

    expect(screen.getByText(/PENDING SLIP ATTESTATION/)).toBeDefined();

    // Fill terminal reference
    const slipInput = screen.getByPlaceholderText(/TXN-984210/);
    fireEvent.change(slipInput, { target: { value: 'TXN-998877' } });

    // Confirm card payment
    const confirmBtn = screen.getByText(/Confirm & Settle Card Payment/);
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(customAxiosInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/payments/card/pay-card-pending-1/confirm',
          method: 'POST',
          data: expect.objectContaining({
            terminalTxnRef: 'TXN-998877',
          }),
        }),
        undefined,
      );
    });
  });

  it('renders split tender history with previous transactions', async () => {
    (customAxiosInstance as any).mockImplementation(({ url }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    // Switch to History tab
    const historyTab = screen.getByText(/Split Tender History/);
    fireEvent.click(historyTab);

    expect(screen.getByText('PAY-00001')).toBeDefined();
    expect(screen.getAllByText('CONFIRMED').length).toBeGreaterThan(0);
    expect(screen.getByText('REC-00001')).toBeDefined();
  });

  it('switches to Split Payment tab and auto-balances card amount when cash amount changes', async () => {
    (customAxiosInstance as any).mockImplementation(({ url }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    // Switch to Split Payment tab
    const splitTab = screen.getByText(/Split Payment \(Cash \+ Card\)/);
    fireEvent.click(splitTab);

    // Verify informational banner
    expect(screen.getByText('Dynamic Split-Tender Settlement')).toBeDefined();

    // Find the split inputs
    const cashInput = screen.getByLabelText(/Cash Settlement Amount/) as HTMLInputElement;
    const cardInput = screen.getByLabelText(/Card Charge Amount/) as HTMLInputElement;

    // Outstanding is 3,500.00
    // Test: Change Cash to 2,000 -> Card should automatically update to 1,500.00
    fireEvent.change(cashInput, { target: { value: '2000' } });
    expect(cardInput.value).toBe('1500.00');

    // Test: Change Cash to 1,000 -> Card should automatically update to 2,500.00
    fireEvent.change(cashInput, { target: { value: '1000' } });
    expect(cardInput.value).toBe('2500.00');

    // Test: Change Card to 500 -> Cash should automatically update to 3,000.00
    fireEvent.change(cardInput, { target: { value: '500' } });
    expect(cashInput.value).toBe('3000.00');

    // Verify 100% Balanced indicator
    expect(screen.getByText('100% Balanced')).toBeDefined();
  });

  it('executes split payment settlement calling cash and card endpoints sequentially', async () => {
    (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
      if (url.includes('/context')) {
        return Promise.resolve({ data: mockSettlementContext });
      }
      if (url.includes('/payments/cash') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-cash-split',
            paymentNumber: 'PAY-SPLIT-CASH',
            amount: 2000.0,
            status: 'CONFIRMED',
          },
        });
      }
      if (url.includes('/payments/card/initiate') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-card-split',
            paymentNumber: 'PAY-SPLIT-CARD',
            amount: 1500.0,
            status: 'PENDING',
          },
        });
      }
      if (url.includes('/payments/card/pay-card-split/confirm') && method === 'POST') {
        return Promise.resolve({
          data: {
            id: 'pay-card-split',
            paymentNumber: 'PAY-SPLIT-CARD',
            amount: 1500.0,
            status: 'CONFIRMED',
            receipt: mockReceiptCard,
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={queryClient}>
        <PaymentModal invoiceId="inv-001" isOpen={true} onClose={() => {}} />
      </QueryClientProvider>,
    );

    await screen.findByText('Total Bill');

    // Switch to Split Payment tab
    const splitTab = screen.getByText(/Split Payment \(Cash \+ Card\)/);
    fireEvent.click(splitTab);

    // Enter Cash = 2000 (Card auto-balances to 1500)
    const cashInput = screen.getByLabelText(/Cash Settlement Amount/) as HTMLInputElement;
    fireEvent.change(cashInput, { target: { value: '2000' } });

    // Enter Cash Tendered = 2000
    const tenderedInput = screen.getByLabelText(/Cash Tendered from Customer/) as HTMLInputElement;
    fireEvent.change(tenderedInput, { target: { value: '2000' } });

    // Enter Terminal Slip Reference
    const slipInput = screen.getByPlaceholderText(/TXN-89410/);
    fireEvent.change(slipInput, { target: { value: 'TXN-SPLIT-001' } });

    // Submit Split Settlement
    const submitBtn = screen.getByText(/Confirm Split Settlement/);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      // 1. Verifies Cash collection was called
      expect(customAxiosInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/payments/cash',
          method: 'POST',
          data: expect.objectContaining({
            amount: 2000,
            invoiceId: 'inv-001',
          }),
        }),
        undefined,
      );
      // 2. Verifies Card initiation was called
      expect(customAxiosInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/payments/card/initiate',
          method: 'POST',
          data: expect.objectContaining({
            amount: 1500,
            invoiceId: 'inv-001',
          }),
        }),
        undefined,
      );
      // 3. Verifies Card confirmation was called
      expect(customAxiosInstance).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/api/v1/payments/card/pay-card-split/confirm',
          method: 'POST',
          data: expect.objectContaining({
            terminalTxnRef: 'TXN-SPLIT-001',
          }),
        }),
        undefined,
      );
    });
  });
});
