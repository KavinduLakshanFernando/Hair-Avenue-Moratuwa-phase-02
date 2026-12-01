import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { SellPaidVoucherDialog } from '@/features/vouchers/components/SellPaidVoucherDialog';
import { IssueFreeVoucherDialog } from '@/features/vouchers/components/IssueFreeVoucherDialog';
import { VoucherPrintDialog } from '@/features/vouchers/components/VoucherPrintDialog';
import { POSCheckoutPaymentDialog } from '@/features/pos/components/POSCheckoutPaymentDialog';
import { VouchersPage } from '@/features/vouchers/pages/VouchersPage';

const mockIssuePaidVoucher = vi.fn().mockResolvedValue({ id: 'v-1', voucherCode: '1001' });

let mockDetailVoucher: any = null;
let mockFindAll = vi.fn().mockImplementation((params?: any) => ({
  data: {
    items: [
      {
        id: 'v-walkin-1',
        voucherCode: '1001',
        type: 'PAID',
        benefitType: 'FIXED_AMOUNT',
        faceValue: 5000,
        purchasePrice: 5000,
        status: 'ACTIVE',
        purchaserName: undefined,
        recipientName: undefined,
        issuedAt: '2026-11-25T10:00:00.000Z',
        validFrom: '2026-11-25T10:00:00.000Z',
        expiresAt: '2027-02-25T10:00:00.000Z',
      },
    ],
    total: 1,
  },
  isLoading: false,
  refetch: vi.fn(),
}));
let mockValidateVoucher = vi.fn().mockResolvedValue({
  isValid: true,
  applicableAmount: 5000,
  voucher: {
    id: 'v-1001',
    voucherCode: '1001',
    type: 'PAID',
    faceValue: 5000,
    status: 'ACTIVE',
    validFrom: '2026-11-20T00:00:00.000Z',
    expiresAt: '2027-02-20T00:00:00.000Z',
  },
});

vi.mock('@/features/access-control/hooks/usePermission', () => ({
  usePermission: () => true,
}));

vi.mock('@/generated/api/vouchers-gift-cards/vouchers-gift-cards', () => ({
  useVouchersControllerFindAll: (params?: any) => mockFindAll(params),
  useVouchersControllerGetSummaryKpis: () => ({
    data: {
      totalIssued: 1,
      totalPaidVouchers: 1,
      totalFreeVouchers: 0,
      totalActive: 1,
      totalRedeemed: 0,
      totalExpired: 0,
      totalCancelled: 0,
      totalBlocked: 0,
      outstandingPaidVoucherLiability: 0,
      totalPaidVoucherSalesVolume: 0,
    },
    isLoading: false,
  }),
  useVouchersControllerFindById: (id: string) => ({
    data: mockDetailVoucher || {
      id,
      voucherCode: '1001',
      type: 'PAID',
      benefitType: 'FIXED_AMOUNT',
      faceValue: 5000,
      purchasePrice: 5000,
      status: 'ACTIVE',
      purchaserName: undefined,
      recipientName: undefined,
      issuedAt: '2026-11-25T10:00:00.000Z',
      validFrom: '2026-11-25T10:00:00.000Z',
      expiresAt: '2027-02-25T10:00:00.000Z',
      activationMode: 'IMMEDIATE',
      daysRemaining: 90,
      isExpired: false,
      isExpiringSoon: false,
    },
    isLoading: false,
  }),
  useVouchersControllerCancelVoucher: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVouchersControllerBlockVoucher: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVouchersControllerUnblockVoucher: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVouchersControllerGetPolicy: () => ({
    data: { defaultValidityDays: 90, expiryPolicy: 'EXACT_DURATION' },
    isLoading: false,
  }),
  useVouchersControllerUpdatePolicy: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useVouchersControllerIssuePaidVoucher: () => ({
    mutateAsync: mockIssuePaidVoucher,
    isPending: false,
  }),
  useVouchersControllerIssueFreeVoucher: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ id: 'v-2', voucherCode: '1002' }),
    isPending: false,
  }),
  useVouchersControllerGetPrintableVoucher: () => ({
    data: {
      salonName: 'HAIR AVENUE',
      branch: 'Moratuwa',
      address: '123 Galle Road',
      phone: '+94 11 234 5678',
      voucherCode: '0001',
      type: 'PAID',
      benefitType: 'FIXED_AMOUNT',
      benefitSummary: 'LKR 5,000.00',
      validFrom: '2026-11-25T00:00:00.000Z',
      expiresAt: '2026-12-25T00:00:00.000Z',
      applicableSections: ['Gents', 'Ladies'],
      issuedByName: 'Admin',
      terms: 'One-time use only.',
      isReprint: false,
    },
    isLoading: false,
    error: null,
  }),
  useVouchersControllerValidateVoucher: () => ({
    mutateAsync: (...args: any[]) => mockValidateVoucher(...args),
    isPending: false,
  }),
}));

vi.mock('@/generated/api/customers/customers', () => ({
  useCustomersControllerFindAll: () => ({ data: { items: [] } }),
}));

vi.mock('@/generated/api/card-terminals/card-terminals', () => ({
  useCardTerminalsControllerFindAll: () => ({ data: [] }),
}));

vi.mock('@/generated/api/bank-accounts/bank-accounts', () => ({
  useBankAccountsControllerFindAll: () => ({ data: [] }),
}));

vi.mock('@/generated/api/cash-drawer/cash-drawer', () => ({
  useCashDrawerControllerGetCurrentSession: () => ({
    data: { data: { hasActiveSession: true } },
  }),
}));

const mockSections = [
  { id: 'sec-gents', name: 'Gents' },
  { id: 'sec-ladies', name: 'Ladies' },
  { id: 'sec-weddings', name: 'Weddings' },
  { id: 'sec-retail', name: 'Retail' },
];

vi.mock('@/generated/api/sections/sections', () => ({
  useSectionsControllerFindAll: () => ({ data: mockSections }),
}));

vi.mock('@/generated/api/services/services', () => ({
  useServicesControllerFindAll: () => ({ data: { items: [] } }),
}));

describe('Vouchers Module Frontend Components', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  const renderWithProviders = (ui: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>{ui}</BrowserRouter>
      </QueryClientProvider>
    );
  };

  it('SellPaidVoucherDialog renders manual serial number input and face value presets', () => {
    renderWithProviders(
      <SellPaidVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText(/Sell Paid.*Voucher/i)).toBeInTheDocument();
    expect(screen.getByText(/Voucher Serial Number/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/e\.g\. 1001 or HA-0042/i)).toBeInTheDocument();
    expect(screen.getByText('LKR 1000')).toBeInTheDocument();
    expect(screen.getByText('LKR 2000')).toBeInTheDocument();
    expect(screen.getByText('LKR 5000')).toBeInTheDocument();
  });

  it('SellPaidVoucherDialog renders New Customer button and expands inline customer registration form (Bug 01)', async () => {
    renderWithProviders(
      <SellPaidVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const newCustomerButton = screen.getByTitle('Create new customer');
    expect(newCustomerButton).toBeInTheDocument();

    fireEvent.click(newCustomerButton);
    expect(screen.getByRole('heading', { name: /Register New Customer/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Sunil Wickramasinghe/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/0771234567 or \+94771234567/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/sunil\.w@example\.com/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/45 Galle Road, Colombo 03/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Register Customer/i })).toBeInTheDocument();
  });

  it('IssueFreeVoucherDialog renders manual serial number and mandatory issue reason', () => {
    renderWithProviders(
      <IssueFreeVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    expect(screen.getByText('Issue Free / Complimentary Voucher')).toBeInTheDocument();
    expect(screen.getByText(/Voucher Serial Number/i)).toBeInTheDocument();
    expect(screen.getByText('Customer Appreciation')).toBeInTheDocument();
    expect(screen.getByText('Birthday Gift')).toBeInTheDocument();
  });

  it('POSCheckoutPaymentDialog supports voucher redemption and displays multi-voucher section', () => {
    const mockOnConfirm = vi.fn();
    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={7500}
        subtotal={7500}
        discountAmount={0}
        lines={[
          {
            id: 'line-1',
            serviceId: 's-1',
            serviceCode: 'SRV-001',
            serviceName: 'Haircut & Styling',
            sectionId: 'sec-gents',
            sectionCode: 'GENTS',
            sectionName: 'Gents',
            unitPrice: 7500,
            quantity: 1,
            performerId: 'emp-1',
            performerName: 'Stylist John',
          },
        ]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={mockOnConfirm}
      />
    );

    expect(screen.getByText(/Redeem Vouchers/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Enter voucher code/i)).toBeInTheDocument();
  });

  it('VoucherPrintDialog renders printable voucher card with print reset classes and triggers window.print (Bug 03)', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderWithProviders(
      <VoucherPrintDialog
        isOpen={true}
        onClose={vi.fn()}
        voucherId="v-1"
      />
    );

    expect(screen.getByText('Print Voucher Slip')).toBeInTheDocument();
    expect(screen.getByText('HAIR AVENUE')).toBeInTheDocument();
    expect(screen.getByText('#0001')).toBeInTheDocument();
    expect(screen.getByText('LKR 5,000.00')).toBeInTheDocument();

    const printableCard = document.querySelector('.printable-area');
    expect(printableCard).toBeInTheDocument();
    expect(document.querySelector('.voucher-print-overlay')).toBeInTheDocument();
    expect(document.querySelector('.voucher-print-dialog')).toBeInTheDocument();

    const printButton = screen.getByRole('button', { name: /Print/i });
    fireEvent.click(printButton);
    expect(printSpy).toHaveBeenCalled();
    printSpy.mockRestore();
  });

  it('SellPaidVoucherDialog dynamically displays balance/change when cash tendered exceeds face value (Bug 05)', async () => {
    renderWithProviders(
      <SellPaidVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    // Select 2000 face value preset
    const preset2000 = screen.getByText('LKR 2000');
    fireEvent.click(preset2000);

    // Cash tendered input should default to 2000
    const cashInput = screen.getByPlaceholderText(/Amount handed by client/i);
    expect(cashInput).toHaveValue(2000);

    // Initial state: Exact Cash Tendered: LKR 0.00
    expect(screen.getByText(/Exact Cash Tendered:/i)).toBeInTheDocument();
    expect(screen.getByText('LKR 0.00')).toBeInTheDocument();

    // Now tender 5000 (as reported in Bug 05: face value 2000, cash tendered 5000)
    fireEvent.change(cashInput, { target: { value: '5000' } });

    // Balance/Change banner should clearly mention the balance: LKR 3,000.00
    expect(screen.getByText(/Balance \/ Change to Return:/i)).toBeInTheDocument();
    expect(screen.getByText('LKR 3,000.00')).toBeInTheDocument();

    // If tendered is less than face value, it shows shortfall and disables submit
    fireEvent.change(cashInput, { target: { value: '1500' } });
    expect(screen.getByText(/Insufficient Cash Tendered \(Shortfall\):/i)).toBeInTheDocument();
    expect(screen.getByText('LKR 500.00')).toBeInTheDocument();
    const submitBtn = screen.getByRole('button', { name: /Confirm & Collect Payment/i });
    expect(submitBtn).toBeDisabled();
  });

  it('renders "Walk-in client" for Purchaser and "—" for Recipient in Voucher Detail modal when purchaser is walk-in (Bug 10)', async () => {
    mockDetailVoucher = {
      id: 'v-walkin-1',
      voucherCode: '1001',
      type: 'PAID',
      benefitType: 'FIXED_AMOUNT',
      faceValue: 5000,
      purchasePrice: 5000,
      status: 'ACTIVE',
      purchaserName: undefined,
      recipientName: undefined,
      recipientPhone: undefined,
      issuedAt: '2026-11-25T10:00:00.000Z',
      validFrom: '2026-11-25T10:00:00.000Z',
      expiresAt: '2027-02-25T10:00:00.000Z',
      activationMode: 'IMMEDIATE',
      daysRemaining: 90,
      isExpired: false,
      isExpiringSoon: false,
    };

    renderWithProviders(<VouchersPage />);

    // Click "View Details & History" button on the table row
    const viewBtn = screen.getByTitle('View Details & History');
    fireEvent.click(viewBtn);

    // Voucher details popup opens
    expect(screen.getByText('Voucher #1001')).toBeInTheDocument();

    // Purchaser should mention "Walk-in client"
    const purchaserLabel = screen.getByText('Purchaser');
    expect(purchaserLabel).toBeInTheDocument();
    const purchaserValue = purchaserLabel.parentElement?.querySelector('p');
    expect(purchaserValue).toHaveTextContent('Walk-in client');

    // Recipient should be blank ("—")
    const recipientLabel = screen.getByText('Recipient');
    expect(recipientLabel).toBeInTheDocument();
    const recipientValue = recipientLabel.parentElement?.querySelector('p');
    expect(recipientValue).toHaveTextContent('—');
  });

  it('renders registered customer for Purchaser and distinct Recipient in Voucher Detail modal (Bug 09 & 10)', async () => {
    mockDetailVoucher = {
      id: 'v-cust-1',
      voucherCode: '1002',
      type: 'PAID',
      benefitType: 'FIXED_AMOUNT',
      faceValue: 5000,
      purchasePrice: 5000,
      status: 'ACTIVE',
      purchaserName: 'Kasun Perera',
      recipientName: 'Ruwani Silva',
      recipientPhone: '0712345678',
      issuedAt: '2026-11-25T10:00:00.000Z',
      validFrom: '2026-11-25T10:00:00.000Z',
      expiresAt: '2027-02-25T10:00:00.000Z',
      activationMode: 'IMMEDIATE',
      daysRemaining: 90,
      isExpired: false,
      isExpiringSoon: false,
    };

    renderWithProviders(<VouchersPage />);

    const viewBtn = screen.getByTitle('View Details & History');
    fireEvent.click(viewBtn);

    const purchaserLabel = screen.getByText('Purchaser');
    expect(purchaserLabel.parentElement?.querySelector('p')).toHaveTextContent('Kasun Perera');

    const recipientLabel = screen.getByText('Recipient');
    expect(recipientLabel.parentElement?.querySelector('p')).toHaveTextContent('Ruwani Silva');
    expect(recipientLabel.parentElement?.textContent).toContain('0712345678');
  });

  it('POSCheckoutPaymentDialog normalizes "#0001" and displays friendly error when voucher is already redeemed (Bug 11)', async () => {
    mockValidateVoucher.mockResolvedValueOnce({
      isValid: false,
      message: 'This voucher has already been redeemed on 2026-11-20. One-time use only.',
    });

    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={7500}
        subtotal={7500}
        discountAmount={0}
        lines={[
          {
            id: 'line-1',
            serviceId: 's-1',
            serviceCode: 'SRV-001',
            serviceName: 'Haircut & Styling',
            sectionId: 'sec-gents',
            sectionCode: 'GENTS',
            sectionName: 'Gents',
            unitPrice: 7500,
            quantity: 1,
            performerId: 'emp-1',
            performerName: 'Stylist John',
          },
        ]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Enter voucher code/i);
    const applyBtn = screen.getByRole('button', { name: /Apply/i });

    // Cashier types #0001 (as seen formatted on screen)
    fireEvent.change(input, { target: { value: '#0001' } });
    fireEvent.click(applyBtn);

    // Verify code was normalized to '0001' without leading '#'
    expect(mockValidateVoucher).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          voucherCode: '0001',
        }),
      })
    );

    // Verify user-friendly error message is displayed in dialog
    expect(await screen.findByText('This voucher has already been redeemed on 2026-11-20. One-time use only.')).toBeInTheDocument();
  });

  it('POSCheckoutPaymentDialog displays friendly error when voucher is blocked (Bug 12)', async () => {
    mockValidateVoucher.mockResolvedValueOnce({
      isValid: false,
      message: 'This voucher is blocked. Please contact a manager.',
    });

    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={7500}
        subtotal={7500}
        discountAmount={0}
        lines={[
          {
            id: 'line-1',
            serviceId: 's-1',
            serviceCode: 'SRV-001',
            serviceName: 'Haircut & Styling',
            sectionId: 'sec-gents',
            sectionCode: 'GENTS',
            sectionName: 'Gents',
            unitPrice: 7500,
            quantity: 1,
            performerId: 'emp-1',
            performerName: 'Stylist John',
          },
        ]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Enter voucher code/i);
    const applyBtn = screen.getByRole('button', { name: /Apply/i });

    fireEvent.change(input, { target: { value: '0005' } });
    fireEvent.click(applyBtn);

    expect(await screen.findByText('This voucher is blocked. Please contact a manager.')).toBeInTheDocument();
  });

  it('POSCheckoutPaymentDialog successfully applies an unblocked active voucher when manually entered with # (Bug 13)', async () => {
    mockValidateVoucher.mockResolvedValueOnce({
      isValid: true,
      applicableAmount: 2500,
      voucher: {
        id: 'v-unblocked-7',
        voucherCode: '0007',
        type: 'PAID',
        faceValue: 2500,
        status: 'ACTIVE',
        validFrom: '2026-11-20T00:00:00.000Z',
        expiresAt: '2027-02-20T00:00:00.000Z',
      },
    });

    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={7500}
        subtotal={7500}
        discountAmount={0}
        lines={[
          {
            id: 'line-1',
            serviceId: 's-1',
            serviceCode: 'SRV-001',
            serviceName: 'Haircut & Styling',
            sectionId: 'sec-gents',
            sectionCode: 'GENTS',
            sectionName: 'Gents',
            unitPrice: 7500,
            quantity: 1,
            performerId: 'emp-1',
            performerName: 'Stylist John',
          },
        ]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Enter voucher code/i);
    const applyBtn = screen.getByRole('button', { name: /Apply/i });

    // Manually type #0007 as shown on unblocked voucher
    fireEvent.change(input, { target: { value: '#0007' } });
    fireEvent.click(applyBtn);

    // Verify it called validation with normalized '0007'
    expect(mockValidateVoucher).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          voucherCode: '0007',
        }),
      })
    );

    // Verify voucher deduction is applied and displayed in summary
    expect(await screen.findByText(/VOUCHER #0007/i)).toBeInTheDocument();
  });

  it('POSCheckoutPaymentDialog displays friendly message with reason when voucher is blocked (Bug 14)', async () => {
    mockValidateVoucher.mockResolvedValueOnce({
      isValid: false,
      message: 'This voucher is blocked (Reason: Damaged barcode slip). Please contact a manager.',
    });

    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={5000}
        subtotal={5000}
        discountAmount={0}
        lines={[]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Enter voucher code/i);
    const applyBtn = screen.getByRole('button', { name: /Apply/i });

    fireEvent.change(input, { target: { value: '0008' } });
    fireEvent.click(applyBtn);

    expect(
      await screen.findByText('This voucher is blocked (Reason: Damaged barcode slip). Please contact a manager.')
    ).toBeInTheDocument();
  });

  it('POSCheckoutPaymentDialog displays friendly error message when trying to apply a cancelled voucher (Bug 15)', async () => {
    mockValidateVoucher.mockResolvedValueOnce({
      isValid: false,
      message: 'This voucher is cancelled (Reason: Customer refund). Please contact a manager.',
    });

    renderWithProviders(
      <POSCheckoutPaymentDialog
        isOpen={true}
        onClose={vi.fn()}
        totalAmount={5000}
        subtotal={5000}
        discountAmount={0}
        lines={[]}
        selectedCustomer={null}
        isIssuing={false}
        onConfirm={vi.fn()}
      />
    );

    const input = screen.getByPlaceholderText(/Enter voucher code/i);
    const applyBtn = screen.getByRole('button', { name: /Apply/i });

    fireEvent.change(input, { target: { value: '0009' } });
    fireEvent.click(applyBtn);

    expect(
      await screen.findByText('This voucher is cancelled (Reason: Customer refund). Please contact a manager.')
    ).toBeInTheDocument();
  });

  it('VouchersPage requires a mandatory reason to block a voucher (Bug 14)', async () => {
    renderWithProviders(<VouchersPage />);

    // Locate the block button on the active voucher row
    const blockButton = screen.getByTitle('Block Voucher');
    expect(blockButton).toBeInTheDocument();
    fireEvent.click(blockButton);

    // Modal opens
    expect(screen.getByText('Block Voucher')).toBeInTheDocument();
    const reasonInput = screen.getByPlaceholderText('Enter mandatory reason...');
    expect(reasonInput).toBeInTheDocument();

    const confirmButton = screen.getByRole('button', { name: 'Confirm' });
    // Button is disabled when reason is empty
    expect(confirmButton).toBeDisabled();

    // Typing whitespace does not enable
    fireEvent.change(reasonInput, { target: { value: '    ' } });
    expect(confirmButton).toBeDisabled();

    // Typing a valid reason enables the button
    fireEvent.change(reasonInput, { target: { value: 'Customer card dispute' } });
    expect(confirmButton).not.toBeDisabled();
  });

  it('VouchersPage status dropdown does not include unnecessary Scheduled status (Bug 16)', () => {
    renderWithProviders(<VouchersPage />);

    const select = screen.getByDisplayValue('All Statuses');
    expect(select).toBeInTheDocument();

    const optionValues = Array.from(select.querySelectorAll('option')).map((opt) => opt.value);
    expect(optionValues).not.toContain('SCHEDULED');
    expect(optionValues).toEqual([
      'ALL',
      'ACTIVE',
      'REDEEMED',
      'PENDING_PAYMENT',
      'EXPIRED',
      'CANCELLED',
      'BLOCKED',
    ]);
  });

  it('VouchersPage supports searching by code with # and customer name with debouncing (Bug 17)', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    renderWithProviders(<VouchersPage />);

    const searchInput = screen.getByPlaceholderText(/Search code \(e\.g\. #0001 or 0001\) or customer\.\.\./i);
    expect(searchInput).toBeInTheDocument();

    // User types voucher code with # icon e.g. #0001
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: '#0001' } });
    });

    // Fast-forward debounce timer (300ms) inside act
    await act(async () => {
      vi.advanceTimersByTime(350);
    });

    expect(mockFindAll).toHaveBeenCalledWith(
      expect.objectContaining({
        search: '#0001',
        page: 1,
      })
    );

    // User types customer name e.g. Kasun
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: 'Kasun' } });
    });
    await act(async () => {
      vi.advanceTimersByTime(350);
    });

    expect(mockFindAll).toHaveBeenCalledWith(
      expect.objectContaining({
        search: 'Kasun',
        page: 1,
      })
    );

    // Clear search button appears and resets search
    const clearButton = screen.getByTitle('Clear search');
    expect(clearButton).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(clearButton);
    });

    await act(async () => {
      vi.advanceTimersByTime(350);
    });

    expect(mockFindAll).toHaveBeenCalledWith(
      expect.objectContaining({
        search: undefined,
        page: 1,
      })
    );

    vi.useRealTimers();
  });

  it('IssueFreeVoucherDialog does not enforce step constraint on discount amount (Bug 18)', () => {
    renderWithProviders(
      <IssueFreeVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    const discountInput = screen.getByPlaceholderText('e.g. 2000');
    expect(discountInput).toBeInTheDocument();
    // Step attribute must be "any" to avoid browser step mismatch validation errors on amounts like 2000, 1500, etc.
    expect(discountInput).toHaveAttribute('step', 'any');
  });

  it('SellPaidVoucherDialog and IssueFreeVoucherDialog enforce mandatory serial number and omit auto-generated text (Bug 19)', async () => {
    // 1. SellPaidVoucherDialog
    const { unmount } = renderWithProviders(
      <SellPaidVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    // Auto-generated helper text should be removed
    expect(screen.queryByText(/Auto-generated if blank/i)).not.toBeInTheDocument();

    const sellSerialInput = screen.getByPlaceholderText(/e\.g\. 1001 or HA-0042/i);
    expect(sellSerialInput).toHaveAttribute('required');

    // Submitting without serial number displays error message
    const sellSubmit = screen.getByRole('button', { name: /Confirm & Collect Payment/i });
    fireEvent.submit(sellSubmit.closest('form')!);
    expect(await screen.findByText(/Voucher serial number is required/i)).toBeInTheDocument();

    unmount();

    // 2. IssueFreeVoucherDialog
    renderWithProviders(
      <IssueFreeVoucherDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
      />
    );

    // Auto-generated helper text should be removed
    expect(screen.queryByText(/Auto-generated if blank/i)).not.toBeInTheDocument();

    const freeSerialInput = screen.getByPlaceholderText(/e\.g\. 1002 or HA-FREE-01/i);
    expect(freeSerialInput).toHaveAttribute('required');

    const freeSubmit = screen.getByRole('button', { name: /Confirm & Issue Free Voucher/i });
    fireEvent.submit(freeSubmit.closest('form')!);
    expect(await screen.findByText(/Voucher serial number is required/i)).toBeInTheDocument();
  });

  it('VouchersPage properly unpacks and loads vouchers with wrapped data payload', async () => {
    // Mock response with nested { data: { items: [...], total: 10 } } envelope
    mockFindAll.mockReturnValueOnce({
      data: {
        data: {
          items: [
            {
              id: 'v-wrapped-1',
              voucherCode: '2001',
              type: 'PAID',
              benefitType: 'FIXED_AMOUNT',
              faceValue: 5000,
              status: 'ACTIVE',
              recipientName: 'Kasun Perera',
              issuedAt: '2026-11-25T10:00:00.000Z',
              validFrom: '2026-11-25T10:00:00.000Z',
              expiresAt: '2027-02-25T10:00:00.000Z',
            },
          ],
          total: 10,
        },
      },
      isLoading: false,
      refetch: vi.fn(),
    });

    renderWithProviders(<VouchersPage />);

    expect(await screen.findByText('#2001')).toBeInTheDocument();
    expect(screen.getByText('Kasun Perera')).toBeInTheDocument();
    expect(screen.getByText('10 total')).toBeInTheDocument();
  });
});
