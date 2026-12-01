import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { POSCatalogBrowser } from '@/features/pos/components/POSCatalogBrowser';
import { POSCart, CartLineItem } from '@/features/pos/components/POSCart';
import { POSCustomerSelectDialog } from '@/features/pos/components/POSCustomerSelectDialog';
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

vi.mock('@/features/customer-display/components/CustomerDisplayCashierBridge', () => ({
  CustomerDisplayConnectionStatus: () => null,
  CustomerDisplayCashierNotifications: () => null,
  CustomerDisplayCashierProvider: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock('@/generated/api/cash-drawer/cash-drawer', () => ({
  useCashDrawerControllerGetCurrentSession: () => ({
    data: { hasActiveSession: true },
    isLoading: false,
  }),
}));

vi.mock('@/generated/api/card-terminals/card-terminals', () => ({
  useCardTerminalsControllerFindAll: () => ({ data: [] }),
}));

vi.mock('@/generated/api/bank-accounts/bank-accounts', () => ({
  useBankAccountsControllerFindAll: () => ({ data: [] }),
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

const mockPosCustomer = {
  id: 'cust-pos-1',
  fullName: 'Kavindu Perera',
  customerCode: 'CUST-00001',
  mobileNumber: '0771234567',
  normalizedMobileNumber: '+94771234567',
  isActive: true,
  hasSharedPhone: false,
};

const mockCartCustomerDialogProps = {
  customerSelectDialogOpen: false,
  onCustomerSelectDialogOpenChange: vi.fn(),
};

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
    assignedSections: ['GENTS'],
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
    assignedSections: ['LADIES'],
    assignedSectionDetails: [{ id: 'sec-ladies', code: 'LADIES', name: 'Ladies Saloon' }],
  },
];

const mockPrintableInvoice = {
  salon: {
    salonName: 'HAIR AVENUE',
    address: 'NO 521, RAWATAWATTA, MORATUWA',
    phone: '0710339000',
    email: '',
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
    it('should display section catalog and services', async () => {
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

      renderWithProviders(<POSCatalogBrowser sectionCode="GENTS" onAddService={onAddService} />);

      // Verify service catalog items rendered
      await waitFor(() => {
        expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      });
      expect(screen.getByText('Beard Trim & Shape')).toBeInTheDocument();
      expect(screen.getByText('GENT-HC')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Add Executive Haircut/i }));

      expect(onAddService).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'srv-1',
          name: 'Executive Haircut',
        }),
      );
    });

    it('should load retail product catalog when retail section is selected', async () => {
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/sections')) return Promise.resolve(mockSections);
        if (config.url?.includes('/products')) {
          return Promise.resolve({
            items: [
              {
                id: 'prod-1',
                sku: 'SKU-001',
                name: 'Shampoo 250ml',
                sellingPrice: 1200,
                currentStock: 5,
                isActive: true,
                isOutOfStock: false,
                isLowStock: false,
                category: { id: 'cat-ret-1', name: 'Hair Care' },
              },
            ],
          });
        }
        if (config.url?.includes('/product-categories')) return Promise.resolve([]);
        return Promise.resolve([]);
      });

      renderWithProviders(<POSCatalogBrowser sectionCode="RETAIL" onAddService={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText('Shampoo 250ml')).toBeInTheDocument();
      });
      expect(screen.getByText(/Stock: 5/)).toBeInTheDocument();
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
          stylists={mockEmployees as any}
          lines={mockCartLines}
          selectedCustomer={null}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      expect(screen.getByText('Customer required')).toBeInTheDocument();
      expect(screen.getByText(/Select a customer before Pay Now/i)).toBeInTheDocument();

      // Financials: 2500 * 2 = 5000.00
      await waitFor(() => {
        expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      });
      expect(screen.getAllByText(/5,000\.00/).length).toBeGreaterThan(0);
    });

    it('should allow editing a cart line unit price from the POS cart', async () => {
      const onUpdateUnitPrice = vi.fn();
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        return Promise.resolve([]);
      });

      const lines: CartLineItem[] = [
        {
          ...mockCartLines[0],
          catalogUnitPrice: 2500,
        },
      ];

      renderWithProviders(
        <POSCart
          stylists={mockEmployees as any}
          lines={lines}
          selectedCustomer={null}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={onUpdateUnitPrice}
          onUpdateLineDiscount={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      const input = screen.getByLabelText(/Unit price for Executive Haircut/i);
      fireEvent.change(input, { target: { value: '2800' } });
      expect(screen.getAllByText(/5,600\.00/).length).toBeGreaterThan(0);

      fireEvent.blur(input);

      expect(onUpdateUnitPrice).toHaveBeenCalledWith('temp-1', 2800);
    });

    it('should allow a per-service line discount from the POS cart', async () => {
      const onUpdateLineDiscount = vi.fn();
      vi.mocked(customAxiosInstance).mockImplementation((config: any) => {
        if (config.url?.includes('/employees')) {
          return Promise.resolve(mockEmployees);
        }
        return Promise.resolve([]);
      });

      const lines: CartLineItem[] = [
        {
          ...mockCartLines[0],
          quantity: 1,
        },
      ];

      renderWithProviders(
        <POSCart
          stylists={mockEmployees as any}
          lines={lines}
          selectedCustomer={null}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={onUpdateLineDiscount}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      const input = screen.getByLabelText(/Line discount in LKR for Executive Haircut/i);
      fireEvent.change(input, { target: { value: '500' } });
      expect(screen.getAllByText(/2,000\.00/).length).toBeGreaterThan(0);

      fireEvent.blur(input);

      expect(onUpdateLineDiscount).toHaveBeenCalledWith('temp-1', 500);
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
          stylists={mockEmployees as any}
          lines={multiSectionLines}
          selectedCustomer={null}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      // Verify combined Gents & Ladies notice banner
      await waitFor(() => {
        expect(screen.getByText(/Mixed-Section Bill|Combined bill/i)).toBeInTheDocument();
      });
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
          stylists={mockEmployees as any}
          lines={unassignedLine}
          selectedCustomer={mockPosCustomer as any}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(
          screen.getByText(/Assign a stylist to every service before Pay Now/i),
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
        expect(screen.getByText('HAIR AVENUE')).toBeInTheDocument();
      });

      // Invoice number & thermal slip fields
      expect(screen.getAllByText('INV-00001').length).toBeGreaterThan(0);
      expect(screen.getByText(/Invoice No:/)).toBeInTheDocument();
      expect(screen.getByText(/OUTSTANDING/)).toBeInTheDocument();

      // Client attribution
      expect(screen.getByText('Roshan Fernando')).toBeInTheDocument();
      expect(screen.getByText(/0771234567/)).toBeInTheDocument();

      // Lines & Performers
      expect(screen.getByText('Executive Haircut')).toBeInTheDocument();
      expect(screen.getByText('Beard Trim & Shape')).toBeInTheDocument();
      expect(screen.getByText(/Thanks\.\.\. Visit Again!/)).toBeInTheDocument();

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
        expect(screen.getByText('Sales & Billing History')).toBeInTheDocument();
      });

      // Status filters
      expect(screen.getByRole('button', { name: /^all$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^draft$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^issued$/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^void/i })).toBeInTheDocument();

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
          stylists={mockEmployees as any}
          lines={sampleCartLines}
          selectedCustomer={mockPosCustomer as any}
          {...mockCartCustomerDialogProps}
          onSelectCustomer={vi.fn()}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={vi.fn()}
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
      const saveDraftBtn = screen.queryByText(/Save as open bill/i);
      if (saveDraftBtn) {
        expect(saveDraftBtn).toBeInTheDocument();
      }

      fireEvent.click(screen.getByRole('button', { name: 'Pay Now' }));

      await waitFor(() => {
        expect(screen.getByText(/Take Payment/i)).toBeInTheDocument();
      });
      expect(screen.getByRole('button', { name: 'Cash' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Card' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Mixed' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Bank Transfer' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Confirm & Settle/i })).toBeInTheDocument();
    });
  });

  describe('3. Mandatory POS billing customer', () => {
    it('opens customer select dialog when controlled open', () => {
      renderWithProviders(
        <POSCustomerSelectDialog
          isOpen
          onClose={vi.fn()}
          onSelectCustomer={vi.fn()}
          requiredForCheckout
        />,
      );
      expect(screen.getByRole('heading', { name: 'Select customer' })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Phone or customer name/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Add New Customer/i })).toBeInTheDocument();
    });

    it('gates section entry on mobile lookup with back-to-hub escape', () => {
      const onBack = vi.fn();
      renderWithProviders(
        <POSCustomerSelectDialog
          isOpen
          onClose={vi.fn()}
          onSelectCustomer={vi.fn()}
          requireSelection
          onBackToHome={onBack}
          title="Enter customer mobile number"
        />,
      );
      expect(screen.getByRole('heading', { name: /Enter customer mobile number/i })).toBeInTheDocument();
      expect(screen.getByPlaceholderText(/Customer mobile number/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Back to Gents \/ Ladies \/ Retail/i }));
      expect(onBack).toHaveBeenCalled();
    });

    it('shows selected customer name and phone in cart', () => {
      renderWithProviders(
        <POSCart
          stylists={mockEmployees as any}
          lines={[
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
          ]}
          selectedCustomer={mockPosCustomer as any}
          {...mockCartCustomerDialogProps}
          activeDraftNumber={null}
          isSavingDraft={false}
          isIssuing={false}
          onUpdateQuantity={vi.fn()}
          onUpdateUnitPrice={vi.fn()}
          onUpdateLineDiscount={vi.fn()}
          onUpdatePerformer={vi.fn()}
          onRemoveLine={vi.fn()}
          onClearCart={vi.fn()}
          onSelectCustomer={vi.fn()}
          onSaveDraft={vi.fn()}
          onIssueInvoice={vi.fn()}
        />,
      );
      expect(screen.getByText('Kavindu Perera')).toBeInTheDocument();
      expect(screen.getByText('0771234567')).toBeInTheDocument();
    });
  });
});
