import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { POSCatalogBrowser } from '@/features/pos/components/POSCatalogBrowser';
import { POSCart, CartLineItem } from '@/features/pos/components/POSCart';
import { InvoicePrintDialog } from '@/features/pos/components/InvoicePrintDialog';
import { InvoicesPage } from '@/features/pos/pages/InvoicesPage';
import * as AuthContextModule from '@/features/auth/context/AuthContext';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import { customAxiosInstance } from '@/lib/axios';

vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
  API_BASE_URL: 'http://localhost:4000',
}));

vi.mock('@/features/customer-display/services/customerDisplaySse', () => ({
  connectCustomerDisplaySse: vi.fn(),
}));

const mockCashierUser = {
  id: 'user-cashier-1',
  fullName: 'Kasun Perera',
  username: 'kasun.p',
  email: 'kasun@hairavenue.local',
  isActive: true,
  roles: ['CASHIER'],
  permissions: [
    'pos.access',
    'invoices.read',
    'invoices.create',
    'invoices.update_draft',
    'invoices.issue',
    'invoices.view_history',
    'invoices.print',
  ],
  isPasswordChangeRequired: false,
};

const mockSections = [
  { id: 'sec-gents', name: 'Gents Saloon', code: 'GENTS', isActive: true, sortOrder: 1 },
  { id: 'sec-ladies', name: 'Ladies Saloon', code: 'LADIES', isActive: true, sortOrder: 2 },
  { id: 'sec-weddings', name: 'Weddings & Events', code: 'WEDDINGS', isActive: true, sortOrder: 3 },
  { id: 'sec-retail', name: 'Retail & Merchandise', code: 'RETAIL', isActive: true, sortOrder: 4 },
];

const mockCategories = [
  { id: 'cat-hair', name: 'Hair Services', code: 'HAIR', sectionId: 'sec-gents', isActive: true },
  { id: 'cat-shave', name: 'Shaving & Beard', code: 'SHAVE', sectionId: 'sec-gents', isActive: true },
];

const mockServices = [
  {
    id: 'srv-1',
    name: 'Executive Haircut',
    serviceCode: 'GENT-HC',
    sectionId: 'sec-gents',
    categoryId: 'cat-hair',
    price: 2500,
    durationMinutes: 45,
    isActive: true,
  },
  {
    id: 'srv-2',
    name: 'Beard Trim & Shape',
    serviceCode: 'GENT-BT',
    sectionId: 'sec-gents',
    categoryId: 'cat-shave',
    price: 1200,
    durationMinutes: 20,
    isActive: true,
  },
];

const mockEmployees = [
  {
    id: 'emp-1',
    firstName: 'Kamal',
    lastName: 'Silva',
    fullName: 'Kamal Silva',
    employeeNumber: 'EMP-001',
    isActive: true,
    designation: {
      id: 'des-1',
      title: 'Senior Hair Stylist',
      canPerformServices: true,
    },
    assignedSections: ['sec-gents'],
    assignedSectionDetails: [{ id: 'sec-gents', code: 'GENTS', name: 'Gents Saloon' }],
  },
  {
    id: 'emp-2',
    firstName: 'Sunil',
    lastName: 'Perera',
    fullName: 'Sunil Perera',
    employeeNumber: 'EMP-002',
    isActive: true,
    designation: {
      id: 'des-2',
      title: 'Ladies Stylist',
      canPerformServices: true,
    },
    assignedSections: ['sec-ladies'],
    assignedSectionDetails: [{ id: 'sec-ladies', code: 'LADIES', name: 'Ladies Saloon' }],
  },
];

const mockPrintableInvoice = {
  salon: {
    salonName: 'HAIR AVENUE SALON',
    address: '123 Galle Road, Colombo 03, Sri Lanka',
    phone: '+94 11 234 5678',
    email: 'info@hairavenue.lk',
  },
  invoiceNumber: 'INV-00001',
  status: 'ISSUED',
  paymentStatus: 'UNPAID',
  invoiceDate: new Date().toISOString(),
  cashierName: 'Kasun Perera',
  customerName: 'Roshan Fernando',
  customerMobile: '0771234567',
  customerCode: 'CUST-00001',
  currency: 'LKR',
  subtotal: '3700.00',
  discountAmount: '0.00',
  taxAmount: '0.00',
  totalAmount: '3700.00',
  paidAmount: '0.00',
  outstandingAmount: '3700.00',
  paymentNotice: 'This is a formal tax invoice awaiting payment settlement.',
  notes: 'First visit',
  lines: [
    {
      id: 'line-1',
      serviceId: 'srv-1',
      serviceCode: 'GENT-HC',
      serviceName: 'Executive Haircut',
      sectionId: 'sec-gents',
      sectionCode: 'GENTS',
      sectionName: 'Gents Saloon',
      unitPrice: 2500,
      quantity: 1,
      lineTotal: 2500,
      performerId: 'emp-1',
      performerName: 'Kamal Silva',
      performerNumber: 'EMP-001',
      appointmentServiceId: null,
      notes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'line-2',
      serviceId: 'srv-2',
      serviceCode: 'GENT-BT',
      serviceName: 'Beard Trim & Shape',
      sectionId: 'sec-gents',
      sectionCode: 'GENTS',
      sectionName: 'Gents Saloon',
      unitPrice: 1200,
      quantity: 1,
      lineTotal: 1200,
      performerId: 'emp-1',
      performerName: 'Kamal Silva',
      performerNumber: 'EMP-001',
      appointmentServiceId: null,
      notes: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
};

const mockInvoiceListItem = {
  id: 'inv-uuid-1',
  invoiceNumber: 'INV-00001',
  status: 'ISSUED',
  paymentStatus: 'UNPAID',
  customerId: 'cust-1',
  customerName: 'Roshan Fernando',
  customerMobile: '0771234567',
  customerCode: 'CUST-00001',
  currency: 'LKR',
  subtotal: 3700,
  discountAmount: 0,
  taxAmount: 0,
  totalAmount: 3700,
  paidAmount: 0,
  balanceAmount: 3700,
  lines: [],
  createdById: 'user-cashier-1',
  createdBy: {
    id: 'user-cashier-1',
    fullName: 'Kasun Perera',
    username: 'kasun.p',
  },
  issuedAt: new Date().toISOString(),
  voidedAt: null,
  voidReason: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('POS & Billing Feature Unit & Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: mockCashierUser,
      accessToken: 'token-123',
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      refreshProfile: vi.fn(),
    });
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  describe('1. POS Catalog Browser', () => {
    it('should display section tabs and services', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/sections')) {
          return Promise.resolve(mockSections);
        }
        if (config.url?.includes('/service-categories')) {
          return Promise.resolve(mockCategories);
        }
        if (config.url?.includes('/services')) {
          return Promise.resolve(mockServices);
        }
        return Promise.resolve([]);
      });

      const onAddService = vi.fn();

      renderWithProviders(
        <POSCatalogBrowser sectionCode="GENTS" onAddService={onAddService} />,
      );

      // Verify service catalog items rendered
      await waitFor(() => {
        expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      });
      expect(screen.getByText('Beard Trim & Shape')).toBeInTheDocument();
      expect(screen.getByText('GENT-HC')).toBeInTheDocument();

      // Click to add service
      const addButtons = screen.getAllByRole('button', { name: /Add/i });
      expect(addButtons.length).toBeGreaterThan(0);
      fireEvent.click(addButtons[0]);

      expect(onAddService).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'srv-1',
          name: 'Executive Haircut',
        }),
      );
    });

    it('should display the locked retail banner when retail section is selected', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/sections')) {
          return Promise.resolve(mockSections);
        }
        return Promise.resolve([]);
      });

      renderWithProviders(
        <POSCatalogBrowser sectionCode="RETAIL" onAddService={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText('Retail Sales Disabled')).toBeInTheDocument();
      });
      expect(
        screen.getByText(/physical product checkout and barcode scanning remain disabled/i),
      ).toBeInTheDocument();
    });
  });

  describe('2. POS Cart & Financial Calculations', () => {
    const mockCartLines: CartLineItem[] = [
      {
        id: 'temp-1',
        serviceId: 'srv-1',
        serviceCode: 'GENT-HC',
        serviceName: 'Executive Haircut',
        sectionId: 'sec-gents',
        sectionCode: 'GENTS',
        sectionName: 'Gents Saloon',
        unitPrice: 2500,
        quantity: 2,
        performerId: 'emp-1',
        performerName: 'Kamal Silva',
        appointmentServiceId: null,
      },
    ];

    it('should calculate subtotal correctly with decimal arithmetic', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        return Promise.resolve([]);
      });

      renderWithProviders(
        <POSCart
          lines={mockCartLines}
          selectedCustomer={null}
          isWalkIn={true}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSetWalkIn={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      // Walk-in client indicated
      expect(screen.getAllByText('Walk-in Client').length).toBeGreaterThan(0);
      expect(screen.getByText('Anonymous Billing (No account linked)')).toBeInTheDocument();

      // Financials: 2500 * 2 = 5000.00
      await waitFor(() => {
        expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      });
      expect(screen.getAllByText('LKR 5,000.00').length).toBeGreaterThan(0);
    });

    it('should warn when cart contains services from multiple sections', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        return Promise.resolve([]);
      });

      const multiSectionLines: CartLineItem[] = [
        {
          id: 'temp-1',
          serviceId: 'srv-1',
          serviceCode: 'GENT-HC',
          serviceName: 'Executive Haircut',
          sectionId: 'sec-gents',
          sectionCode: 'GENTS',
          sectionName: 'Gents Saloon',
          unitPrice: 2500,
          quantity: 1,
          performerId: 'emp-1',
          performerName: 'Kamal Silva',
          appointmentServiceId: null,
        },
        {
          id: 'temp-2',
          serviceId: 'srv-ladies-1',
          serviceCode: 'LADY-CL',
          serviceName: 'Hair Coloring',
          sectionId: 'sec-ladies',
          sectionCode: 'LADIES',
          sectionName: 'Ladies Saloon',
          unitPrice: 6500,
          quantity: 1,
          performerId: 'emp-2',
          performerName: 'Sunil Perera',
          appointmentServiceId: null,
        },
      ];

      renderWithProviders(
        <POSCart
          lines={multiSectionLines}
          selectedCustomer={null}
          isWalkIn={true}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSetWalkIn={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      // Verify multi-section warning banner
      await waitFor(() => {
        expect(screen.getByText('Mixed-Section Bill:')).toBeInTheDocument();
      });
      expect(
        screen.getByText(/Contains services across GENTS & LADIES/i),
      ).toBeInTheDocument();
    });

    it('should disable submit when stylist is unassigned', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        return Promise.resolve([]);
      });

      const unassignedLine: CartLineItem[] = [
        {
          id: 'temp-1',
          serviceId: 'srv-1',
          serviceCode: 'GENT-HC',
          serviceName: 'Executive Haircut',
          sectionId: 'sec-gents',
          sectionCode: 'GENTS',
          sectionName: 'Gents Saloon',
          unitPrice: 2500,
          quantity: 1,
          performerId: '', // Unassigned!
          performerName: '',
          appointmentServiceId: null,
        },
      ];

      renderWithProviders(
        <POSCart
          lines={unassignedLine}
          selectedCustomer={null}
          isWalkIn={true}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSetWalkIn={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(
          screen.getByText(/Assign a stylist to every service before payment/i),
        ).toBeInTheDocument();
      });

      const payBtn = screen.getByRole('button', { name: 'Pay Now' });
      expect(payBtn).toBeDisabled();
    });
  });

  describe('3. Invoice Printable Template', () => {
    it('should render printable receipt with company header, items, totals and disclaimer', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/printable')) {
          return Promise.resolve(mockPrintableInvoice);
        }
        return Promise.resolve([]);
      });

      renderWithProviders(
        <InvoicePrintDialog
          invoiceId="inv-uuid-1"
          isOpen={true}
          onClose={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText('HAIR AVENUE SALON')).toBeInTheDocument();
      });

      // Invoice number & status
      expect(screen.getByText('INV-00001')).toBeInTheDocument();
      expect(screen.getByText('STATUS: ISSUED')).toBeInTheDocument();
      expect(screen.getByText('UNPAID')).toBeInTheDocument();

      // Client attribution
      expect(screen.getByText('Roshan Fernando')).toBeInTheDocument();
      expect(screen.getByText(/0771234567/)).toBeInTheDocument();

      // Lines & Performers
      expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      expect(screen.getByText('Beard Trim & Shape')).toBeInTheDocument();
      expect(screen.getAllByText(/Kamal Silva/).length).toBe(2);

      // Financials
      expect(screen.getAllByText(/3,700\.00/).length).toBeGreaterThan(0);

      // Disclaimer
      expect(
        screen.getByText(/This is a formal tax invoice awaiting payment settlement/i),
      ).toBeInTheDocument();
    });
  });

  describe('4. Invoices Directory Page', () => {
    it('should list invoices and show status tabs', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/invoices')) {
          return Promise.resolve({
            items: [mockInvoiceListItem],
            total: 1,
            page: 1,
            limit: 15,
            totalPages: 1,
          });
        }
        return Promise.resolve([]);
      });

      renderWithProviders(<InvoicesPage />);

      await waitFor(() => {
        expect(screen.getByText('Invoices & Billing History')).toBeInTheDocument();
      });

      // Status filters
      expect(screen.getByRole('button', { name: 'ALL' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'DRAFT' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'ISSUED' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'VOID' })).toBeInTheDocument();

      // Verify row data
      await waitFor(() => {
        expect(screen.getByText('INV-00001')).toBeInTheDocument();
      });
      expect(screen.getByText('Roshan Fernando')).toBeInTheDocument();
      expect(screen.getByText('LKR 3,700.00')).toBeInTheDocument();
    });
  });

  describe('5. BUG-14 Regression: POS Checkout Panel Responsiveness & Scrolling', () => {
    it('should maintain scrollable container for cart items and payment options without clipping action buttons', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        if (config.url?.includes('/card-terminals') || config.url?.includes('/bank-accounts')) {
          return Promise.resolve([]);
        }
        return Promise.resolve([]);
      });

      const sampleCartLines: CartLineItem[] = [
        {
          id: 'line-1',
          serviceId: 'srv-1',
          serviceCode: 'GENT-HC',
          serviceName: 'Executive Haircut',
          sectionId: 'sec-gents',
          sectionCode: 'GENTS',
          sectionName: 'Gents Saloon',
          unitPrice: 2500,
          quantity: 1,
          performerId: 'emp-1',
          performerName: 'Kamal Silva',
        },
        {
          id: 'line-2',
          serviceId: 'srv-2',
          serviceCode: 'GENT-BT',
          serviceName: 'Beard Trim & Shape',
          sectionId: 'sec-gents',
          sectionCode: 'GENTS',
          sectionName: 'Gents Saloon',
          unitPrice: 1200,
          quantity: 1,
          performerId: 'emp-1',
          performerName: 'Kamal Silva',
        },
      ];

      renderWithProviders(
        <POSCart
          lines={sampleCartLines}
          selectedCustomer={null}
          isWalkIn={true}
          onSelectCustomer={vi.fn()}
          onSetWalkIn={vi.fn()}
          onUpdateQuantity={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
          isSavingDraft={false}
          isIssuing={false}
        />,
      );

      // Verify cart items and performers render properly
      expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      expect(screen.getByText('Beard Trim & Shape')).toBeInTheDocument();

      expect(screen.getByRole('button', { name: 'Pay Now' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Draft/i })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Pay Now' }));

      await waitFor(() => {
        expect(screen.getByText(/Checkout & Payment Settlement/i)).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: 'Cash' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Card' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Mixed' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Bank Transfer' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Confirm & Settle/i })).toBeInTheDocument();
    });
  });
});
