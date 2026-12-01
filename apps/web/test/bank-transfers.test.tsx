import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PaymentModal } from '@/features/payments/components/PaymentModal';
import { BankTransferReviewDialog } from '@/features/payments/components/BankTransferReviewDialog';
import { ManagerPinManagementDialog } from '@/features/payments/components/ManagerPinManagementDialog';
import { customAxiosInstance } from '@/lib/axios';

vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
  API_BASE_URL: 'http://localhost:4000',
}));

// Mock AuthContext
const mockCurrentUser = {
  id: 'manager-user-1',
  username: 'kavindu.manager',
  role: { name: 'MANAGER', permissions: ['payments.approve_bank_transfer', 'payments.reject_bank_transfer', 'payments.view_bank_evidence', 'payments.manage_own_approval_pin'] },
};

vi.mock('@/features/auth/context/AuthContext', () => ({
  useAuth: () => ({
    user: mockCurrentUser,
    isAuthenticated: true,
  }),
}));

vi.mock('@/features/access-control/hooks/usePermission', () => ({
  usePermission: () => true,
}));

const mockSettlementContext = {
  invoiceId: 'inv-001',
  invoiceNumber: 'INV-00001',
  totalAmount: 10000.0,
  paidAmount: 4000.0,
  outstandingAmount: 6000.0,
  paymentStatus: 'PARTIALLY_PAID',
  section: { id: 'sec-gents', name: 'Gents Section', code: 'GENTS' },
  customer: { id: 'c1', fullName: 'Nuwan Bandara', phone: '0771234567' },
  isMixedSection: false,
  canCollectCash: true,
  canCollectCard: true,
  canCollectBankTransfer: true,
  eligibleCardTerminals: [
    { id: 'ct-1', terminalName: 'Gents POS', terminalCode: 'CT-GENTS-01', provider: 'Commercial Bank', isDefault: true },
  ],
  eligibleBankAccounts: [
    {
      id: 'ba-001',
      accountAlias: 'Main Gents Revenue',
      bankName: 'Commercial Bank of Ceylon',
      accountNumberMasked: '****3821',
      branch: 'Kollupitiya',
    },
  ],
  activeCashDrawerSession: {
    hasActiveSession: true,
    sessionId: 'session-1',
    sessionNumber: 'SES-00001',
    drawerName: 'Front Cash Drawer',
  },
  existingPayments: [],
};

const mockPendingTransfer = {
  id: 'pay-bank-1',
  paymentNumber: 'PAY-00010',
  method: 'BANK_TRANSFER',
  status: 'PENDING',
  amount: 6000.0,
  bankTransferRef: 'SLIP-984210',
  bankTransferDate: '2026-11-06T10:00:00.000Z',
  createdById: 'cashier-user-2', // Different from mockCurrentUser (maker-checker valid)
  createdBy: { id: 'cashier-user-2', username: 'kasun.cashier' },
  invoice: {
    id: 'inv-001',
    invoiceNumber: 'INV-00001',
    totalAmount: 10000.0,
    customer: { fullName: 'Nuwan Bandara', phone: '0771234567' },
  },
  bankAccount: {
    id: 'ba-001',
    bankName: 'Commercial Bank of Ceylon',
    accountAlias: 'Main Gents Revenue',
    accountNumberMasked: '****3821',
  },
  evidence: {
    id: 'ev-1',
    originalName: 'deposit_receipt.pdf',
    fileSize: 125000,
    mimeType: 'application/pdf',
  },
  createdAt: '2026-11-06T10:15:00.000Z',
};

describe('Bank Transfer Payments & Manager Approval PIN (Frontend)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  describe('1. PaymentModal - Bank Transfer Tab', () => {
    it('renders bank transfer tab with eligible destination accounts and amount', async () => {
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

      // Click on Bank Transfer tab
      const bankTab = screen.getByText(/Bank Transfer Tender/);
      fireEvent.click(bankTab);

      // Verify destination account option with masked number
      expect(screen.getByText(/Commercial Bank of Ceylon - Main Gents Revenue \(\*\*\*\*3821\)/)).toBeDefined();

      // Verify amount input contains remaining outstanding amount
      const amountInput = screen.getByDisplayValue('6000.00');
      expect(amountInput).toBeDefined();

      // Verify reference input is present
      expect(screen.getByPlaceholderText(/SLIP-98421 or FT241106/)).toBeDefined();
    });

    it('submits bank transfer with reference in PENDING status', async () => {
      (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
        if (url.includes('/context')) {
          return Promise.resolve({ data: mockSettlementContext });
        }
        if (url.includes('/bank-transfer') && method === 'POST') {
          return Promise.resolve({
            data: {
              id: 'pay-bank-1',
              paymentNumber: 'PAY-00010',
              status: 'PENDING',
              amount: 6000.0,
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

      // Switch to Bank Transfer
      fireEvent.click(screen.getByText(/Bank Transfer Tender/));

      // Enter customer reference
      const refInput = screen.getByPlaceholderText(/SLIP-98421 or FT241106/);
      fireEvent.change(refInput, { target: { value: 'SLIP-984210' } });

      // Click submit button
      const submitBtn = screen.getByText(/Submit Bank Transfer for Manager Verification/);
      fireEvent.click(submitBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/payments/bank-transfer',
            method: 'POST',
            data: expect.objectContaining({
              invoiceId: 'inv-001',
              bankAccountId: 'ba-001',
              amount: 6000,
              transferRef: 'SLIP-984210',
            }),
          }),
          undefined,
        );
      });
    });
  });

  describe('2. ManagerPinManagementDialog', () => {
    it('allows enrolling private approval PIN with password verification', async () => {
      (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
        if (url.includes('/status')) {
          return Promise.resolve({
            data: { isEnrolled: false, isLocked: false },
          });
        }
        if (url.includes('/enroll') && method === 'POST') {
          return Promise.resolve({
            data: { success: true },
          });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <ManagerPinManagementDialog isOpen={true} onClose={() => {}} />
        </QueryClientProvider>,
      );

      await screen.findByText('Enroll Approval PIN');

      // Enter login password
      const passwordInput = screen.getByPlaceholderText(/Enter your system login password/);
      fireEvent.change(passwordInput, { target: { value: 'ValidPassword123!' } });

      // Enter new PIN
      const pinInput = screen.getByPlaceholderText('4-8 digits');
      fireEvent.change(pinInput, { target: { value: '849201' } });

      // Confirm PIN
      const confirmInput = screen.getByPlaceholderText('Re-enter PIN');
      fireEvent.change(confirmInput, { target: { value: '849201' } });

      // Submit
      const enrollBtn = screen.getByRole('button', { name: 'Enroll Approval PIN' });
      fireEvent.click(enrollBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/manager-pin/enroll',
            method: 'POST',
            data: expect.objectContaining({
              currentPassword: 'ValidPassword123!',
              newPin: '849201',
              confirmPin: '849201',
            }),
          }),
          undefined,
        );
      });
    });

    it('displays lockout banner when approval PIN is locked', async () => {
      (customAxiosInstance as any).mockImplementation(({ url }: any) => {
        if (url.includes('/status')) {
          return Promise.resolve({
            data: {
              isEnrolled: true,
              isLocked: true,
              lockedUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <ManagerPinManagementDialog isOpen={true} onClose={() => {}} />
        </QueryClientProvider>,
      );

      await screen.findByText('PIN Temporarily Locked');
      expect(screen.getByText(/due to 5 consecutive failed attempts/)).toBeDefined();
    });
  });

  describe('3. BankTransferReviewDialog', () => {
    it('renders pending bank transfer details, slip evidence link, and requires attestation + PIN', async () => {
      (customAxiosInstance as any).mockImplementation(({ url }: any) => {
        if (url.includes('/bank-transfers/pay-bank-1') && !url.includes('/approve')) {
          return Promise.resolve({ data: mockPendingTransfer });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <BankTransferReviewDialog
            paymentId="pay-bank-1"
            isOpen={true}
            onClose={() => {}}
          />
        </QueryClientProvider>,
      );

      // Wait for data to load
      await screen.findByText('SLIP-984210');

      // Verify details
      expect(screen.getByText(/Main Gents Revenue/)).toBeDefined();
      expect(screen.getByText('deposit_receipt.pdf (122.1 KB)')).toBeDefined();

      // Attestation checkbox is required
      const attestation = screen.getByRole('checkbox');
      expect(attestation).toBeDefined();
      expect((attestation as HTMLInputElement).checked).toBe(false);

      // Approval PIN input is present
      const pinInput = screen.getByPlaceholderText(/4-8 digit numeric PIN/);
      expect(pinInput).toBeDefined();
    });

    it('enforces maker-checker invariant when submitter is the viewer', async () => {
      // Submitter is same as current user
      const selfSubmittedTransfer = {
        ...mockPendingTransfer,
        createdById: 'manager-user-1', // Same as mockCurrentUser
      };

      (customAxiosInstance as any).mockImplementation(({ url }: any) => {
        if (url.includes('/bank-transfers/pay-bank-1')) {
          return Promise.resolve({ data: selfSubmittedTransfer });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <BankTransferReviewDialog
            paymentId="pay-bank-1"
            isOpen={true}
            onClose={() => {}}
          />
        </QueryClientProvider>,
      );

      await screen.findByText('Maker-Checker Invariant Enforced');
      expect(screen.getByText(/You recorded this bank transfer payment as the cashier/)).toBeDefined();

      // Action form is disabled / not rendered
      expect(screen.queryByText('Approve & Settle Payment')).toBeNull();
    });

    it('approves transfer with attestation checkbox and valid PIN', async () => {
      (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
        if (url.includes('/bank-transfers/pay-bank-1') && method === 'GET') {
          return Promise.resolve({ data: mockPendingTransfer });
        }
        if (url.includes('/approve') && method === 'POST') {
          return Promise.resolve({
            data: {
              ...mockPendingTransfer,
              status: 'CONFIRMED',
              bankVerifiedById: 'manager-user-1',
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <BankTransferReviewDialog
            paymentId="pay-bank-1"
            isOpen={true}
            onClose={() => {}}
          />
        </QueryClientProvider>,
      );

      // Wait for data to load
      await screen.findByText('Approve & Settle Payment');

      // Check attestation
      const checkbox = screen.getByRole('checkbox');
      fireEvent.click(checkbox);
      expect((checkbox as HTMLInputElement).checked).toBe(true);

      // Enter PIN
      const pinInput = screen.getByPlaceholderText(/4-8 digit numeric PIN/);
      fireEvent.change(pinInput, { target: { value: '849201' } });

      // Click Approve
      const approveBtn = screen.getByText('Approve & Settle Payment');
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/payments/bank-transfers/pay-bank-1/approve',
            method: 'POST',
            data: expect.objectContaining({
              approvalPin: '849201',
              bankVerifiedAccountChecked: true,
            }),
          }),
          undefined,
        );
      });
    });

    it('reviews and approves a voucher sale bank transfer with manager PIN', async () => {
      const mockVoucherPendingTransfer = {
        id: 'vp-bank-1',
        paymentNumber: 'VOUCHER-VOUCH-001',
        invoiceId: 'v-001',
        invoiceNumber: 'Voucher #VOUCH-001',
        method: 'BANK_TRANSFER',
        status: 'PENDING',
        amount: 5000.0,
        bankTransferRef: 'BT-VOUCH-99',
        bankTransferDate: '2026-11-25T10:00:00.000Z',
        createdById: 'cashier-user-2',
        createdBy: { id: 'cashier-user-2', username: 'kasun.cashier' },
        customer: { id: 'c-10', fullName: 'John Doe', mobileNumber: '0712345678' },
        bankAccount: {
          id: 'ba-001',
          bankName: 'Commercial Bank of Ceylon',
          accountAlias: 'Main Revenue Account',
          accountNumberMasked: '****3821',
        },
        section: { id: 'sec-vouchers', code: 'VOUCHERS', name: 'Voucher Sales' },
        createdAt: '2026-11-25T10:15:00.000Z',
      };

      (customAxiosInstance as any).mockImplementation(({ url, method }: any) => {
        if (url.includes('/bank-transfers/vp-bank-1') && method === 'GET') {
          return Promise.resolve({ data: mockVoucherPendingTransfer });
        }
        if (url.includes('/bank-transfers/vp-bank-1/approve') && method === 'POST') {
          return Promise.resolve({
            data: {
              ...mockVoucherPendingTransfer,
              status: 'CONFIRMED',
              bankVerifiedById: 'manager-user-1',
            },
          });
        }
        return Promise.resolve({ data: {} });
      });

      render(
        <QueryClientProvider client={queryClient}>
          <BankTransferReviewDialog
            paymentId="vp-bank-1"
            isOpen={true}
            onClose={() => {}}
          />
        </QueryClientProvider>,
      );

      // Verify voucher reference and customer render
      await screen.findByText('Voucher #VOUCH-001');
      expect(screen.getByText('John Doe')).toBeDefined();
      expect(screen.getByText('0712345678')).toBeDefined();
      expect(screen.getByText('BT-VOUCH-99')).toBeDefined();

      // Check attestation
      const checkbox = screen.getByRole('checkbox');
      fireEvent.click(checkbox);
      expect((checkbox as HTMLInputElement).checked).toBe(true);

      // Enter PIN
      const pinInput = screen.getByPlaceholderText(/4-8 digit numeric PIN/);
      fireEvent.change(pinInput, { target: { value: '1234' } });

      // Click Approve
      const approveBtn = screen.getByText('Approve & Settle Payment');
      fireEvent.click(approveBtn);

      await waitFor(() => {
        expect(customAxiosInstance).toHaveBeenCalledWith(
          expect.objectContaining({
            url: '/api/v1/payments/bank-transfers/vp-bank-1/approve',
            method: 'POST',
            data: expect.objectContaining({
              approvalPin: '1234',
              bankVerifiedAccountChecked: true,
            }),
          }),
          undefined,
        );
      });
    });
  });
});
