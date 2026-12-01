import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BankAccountsTab } from '@/features/banking/components/BankAccountsTab';
import { CardTerminalsTab } from '@/features/banking/components/CardTerminalsTab';
import { SectionRoutingTab } from '@/features/banking/components/SectionRoutingTab';
import { RetailRoutingTab } from '@/features/banking/components/RetailRoutingTab';
import { RetailRoutingDialog } from '@/features/banking/components/RetailRoutingDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import { customAxiosInstance } from '@/lib/axios';
import type {
  BankAccountResponseDto,
  CardTerminalResponseDto,
  SectionRoutingResponseDto,
  RetailRoutingResponseDto,
  ResolvedPaymentRoutingResponseDto,
} from '@/generated/api/model';

// Mock axios
vi.mock('@/lib/axios', () => ({
  customAxiosInstance: vi.fn(),
}));

const mockBankAccounts: BankAccountResponseDto[] = [
  {
    id: 'bank-1',
    accountAlias: 'CommBank - Gents Ops',
    bankName: 'Commercial Bank of Ceylon',
    accountHolderName: 'Hair Avenue (Pvt) Ltd',
    accountNumberMasked: '•••• •••• 5678',
    branch: 'Kollupitiya Branch' as any,
    currency: 'LKR',
    isActive: true,
    notes: 'Main gents collection account' as any,
    assignedSections: [
      { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
    ],
    linkedTerminalCount: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bank-2',
    accountAlias: 'Sampath Bank - Ladies Ops',
    bankName: 'Sampath Bank PLC',
    accountHolderName: 'Hair Avenue (Pvt) Ltd',
    accountNumberMasked: '•••• •••• 1234',
    branch: 'Bambalapitiya Branch' as any,
    currency: 'LKR',
    isActive: true,
    notes: null,
    assignedSections: [
      { id: 'sec-ladies', code: 'LADIES', name: 'Ladies Section', isDefault: true },
    ],
    linkedTerminalCount: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockTerminals: CardTerminalResponseDto[] = [
  {
    id: 'term-1',
    terminalCode: 'TERM-GENTS-01',
    terminalName: 'Gents Main POS Terminal',
    provider: 'Commercial Bank',
    model: 'Pax A920 Pro' as any,
    serialNumber: 'SN-GENTS-001' as any,
    tid: 'TID-001' as any,
    settlementBankAccountId: 'bank-1' as any,
    settlementBankAccount: {
      id: 'bank-1',
      accountAlias: 'CommBank - Gents Ops',
      bankName: 'Commercial Bank of Ceylon',
      accountNumberMasked: '•••• •••• 5678',
    } as any,
    isActive: true,
    notes: null,
    assignedSections: [
      { id: 'sec-gents', code: 'GENTS', name: 'Gents Section', isDefault: true },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockSectionRoutings: SectionRoutingResponseDto[] = [
  {
    section: { id: 'sec-gents', code: 'GENTS', name: 'Gents Section' },
    bankAccounts: [
      {
        id: 'bank-1',
        accountAlias: 'CommBank - Gents Ops',
        bankName: 'Commercial Bank of Ceylon',
        accountHolderName: 'Hair Avenue (Pvt) Ltd',
        accountNumberMasked: '•••• •••• 5678',
        branch: 'Kollupitiya Branch' as any,
        currency: 'LKR',
        isActive: true,
        isDefault: true,
      },
    ],
    cardTerminals: [
      {
        id: 'term-1',
        terminalCode: 'TERM-GENTS-01',
        terminalName: 'Gents Main POS Terminal',
        provider: 'Commercial Bank',
        model: 'Pax A920 Pro' as any,
        tid: 'TID-001' as any,
        isActive: true,
        isDefault: true,
      },
    ],
    defaultBankAccount: {
      id: 'bank-1',
      accountAlias: 'CommBank - Gents Ops',
      bankName: 'Commercial Bank of Ceylon',
      accountHolderName: 'Hair Avenue (Pvt) Ltd',
      accountNumberMasked: '•••• •••• 5678',
      branch: 'Kollupitiya Branch' as any,
      currency: 'LKR',
      isActive: true,
      isDefault: true,
    },
    defaultCardTerminal: {
      id: 'term-1',
      terminalCode: 'TERM-GENTS-01',
      terminalName: 'Gents Main POS Terminal',
      provider: 'Commercial Bank',
      model: 'Pax A920 Pro' as any,
      tid: 'TID-001' as any,
      isActive: true,
      isDefault: true,
    },
  },
  {
    section: { id: 'sec-ladies', code: 'LADIES', name: 'Ladies Section' },
    bankAccounts: [],
    cardTerminals: [],
    defaultBankAccount: null,
    defaultCardTerminal: null,
  },
  {
    section: { id: 'sec-weddings', code: 'WEDDINGS', name: 'Weddings & Events' },
    bankAccounts: [],
    cardTerminals: [],
    defaultBankAccount: null,
    defaultCardTerminal: null,
  },
  {
    section: { id: 'sec-retail', code: 'RETAIL', name: 'Retail & Merchandise' },
    bankAccounts: [],
    cardTerminals: [],
    defaultBankAccount: null,
    defaultCardTerminal: null,
  },
];

const mockRetailRouting: RetailRoutingResponseDto = {
  retailSection: { id: 'sec-retail', code: 'RETAIL', name: 'Retail & Merchandise' },
  parentSection: {
    id: 'sec-ladies',
    code: 'LADIES',
    name: 'Ladies Section',
  },
  isConfigured: true,
  resolvedBankAccounts: [],
  resolvedCardTerminals: [],
  lastUpdatedAt: new Date().toISOString() as any,
  defaultBankAccount: null,
  defaultCardTerminal: null,
};

const mockResolvedConfig: ResolvedPaymentRoutingResponseDto = {
  originalSection: { id: 'sec-retail', code: 'RETAIL', name: 'Retail & Merchandise' },
  effectiveSection: { id: 'sec-ladies', code: 'LADIES', name: 'Ladies Section' },
  isRouted: true,
  bankAccounts: [
    {
      id: 'bank-2',
      accountAlias: 'Sampath Bank - Ladies Ops',
      bankName: 'Sampath Bank PLC',
      accountHolderName: 'Hair Avenue (Pvt) Ltd',
      accountNumberMasked: '•••• •••• 1234',
      branch: 'Bambalapitiya Branch' as any,
      currency: 'LKR',
      isActive: true,
      isDefault: true,
    },
  ],
  cardTerminals: [],
  defaultBankAccount: {
    id: 'bank-2',
    accountAlias: 'Sampath Bank - Ladies Ops',
    bankName: 'Sampath Bank PLC',
    accountHolderName: 'Hair Avenue (Pvt) Ltd',
    accountNumberMasked: '•••• •••• 1234',
    branch: 'Bambalapitiya Branch' as any,
    currency: 'LKR',
    isActive: true,
    isDefault: true,
  },
  defaultCardTerminal: null,
};

describe('Banking & Payment Routing UI Components', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    vi.clearAllMocks();
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  const renderWithProviders = (ui: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    );
  };

  it('renders bank accounts table with masked account numbers and aliases', async () => {
    vi.mocked(customAxiosInstance).mockResolvedValueOnce({
      data: mockBankAccounts,
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
    });

    renderWithProviders(<BankAccountsTab />);

    await waitFor(() => {
      expect(screen.getByText('CommBank - Gents Ops')).toBeInTheDocument();
      expect(screen.getByText('Sampath Bank - Ladies Ops')).toBeInTheDocument();
      expect(screen.getByText('•••• •••• 5678')).toBeInTheDocument();
      expect(screen.getByText('•••• •••• 1234')).toBeInTheDocument();
    });
  });

  it('renders card terminals table with terminal code and settlement account alias', async () => {
    vi.mocked(customAxiosInstance).mockResolvedValueOnce({
      data: mockTerminals,
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });

    renderWithProviders(<CardTerminalsTab />);

    await waitFor(() => {
      expect(screen.getByText('TERM-GENTS-01')).toBeInTheDocument();
      expect(screen.getByText('Gents Main POS Terminal')).toBeInTheDocument();
      expect(screen.getByText('CommBank - Gents Ops')).toBeInTheDocument();
      expect(screen.getByText('Pax A920 Pro')).toBeInTheDocument();
    });
  });

  it('renders section routing cards and excludes RETAIL from direct card assignments', async () => {
    vi.mocked(customAxiosInstance).mockResolvedValueOnce(mockSectionRoutings);

    renderWithProviders(<SectionRoutingTab />);

    await waitFor(() => {
      expect(screen.getByText('Gents Section')).toBeInTheDocument();
      expect(screen.getByText('Ladies Section')).toBeInTheDocument();
      expect(screen.getByText('Weddings & Events')).toBeInTheDocument();
    });

    // RETAIL must not appear as a direct configuration card
    expect(screen.queryByText('Retail & Merchandise')).not.toBeInTheDocument();
  });

  it('renders retail routing tab showing current parent and effective tender resolution preview', async () => {
    vi.mocked(customAxiosInstance).mockImplementation(async (config: any) => {
      if (config.url === '/api/v1/payment-routing/retail') {
        return mockRetailRouting;
      }
      if (config.url === '/api/v1/payment-routing/sections') {
        return mockSectionRoutings;
      }
      if (config.url?.startsWith('/api/v1/payment-routing/resolve/')) {
        return mockResolvedConfig;
      }
      if (config.url === '/api/v1/payment-routing/retail/history') {
        return [];
      }
      return {};
    });

    renderWithProviders(<RetailRoutingTab />);

    await waitFor(() => {
      expect(screen.getByText('Retail Section Tender Routing Invariant')).toBeInTheDocument();
      expect(screen.getByText('Current Parent Section')).toBeInTheDocument();
      expect(screen.getByText('Effective Resolved Tender Preview')).toBeInTheDocument();
      expect(screen.getByText('Settles via:')).toBeInTheDocument();
      expect(screen.getByText('Sampath Bank - Ladies Ops')).toBeInTheDocument();
    });
  });

  it('prevents selecting RETAIL as a parent in RetailRoutingDialog', () => {
    renderWithProviders(
      <RetailRoutingDialog
        isOpen={true}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        currentParentId="sec-ladies"
        availableSections={mockSectionRoutings}
      />,
    );

    expect(screen.getByText('Change Retail Parent Section')).toBeInTheDocument();
    const select = screen.getByRole('combobox');
    const options = Array.from(select.querySelectorAll('option')).map((o) => o.textContent);

    // Options should include GENTS, LADIES, WEDDINGS but NOT RETAIL
    expect(options.some((o) => o?.includes('GENTS'))).toBe(true);
    expect(options.some((o) => o?.includes('LADIES'))).toBe(true);
    expect(options.some((o) => o?.includes('WEDDINGS'))).toBe(true);
    expect(options.some((o) => o?.includes('RETAIL'))).toBe(false);
  });
});
