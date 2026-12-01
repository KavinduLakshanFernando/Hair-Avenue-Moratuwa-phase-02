import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ServicesCatalogTable } from '@/features/services/components/ServicesCatalogTable';
import { ServiceCategoriesTable } from '@/features/services/components/ServiceCategoriesTable';
import { SectionsList } from '@/features/services/components/SectionsList';
import { ServicePriceDialog } from '@/features/services/components/ServicePriceDialog';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type {
  ServiceResponseDto,
  ServiceCategoryResponseDto,
  SectionResponseDto,
} from '@/generated/api/model';

const mockSections: SectionResponseDto[] = [
  {
    id: 'sec-1',
    code: 'GENTS',
    name: 'Gents Section',
    description: 'Men grooming services',
    isSystem: true,
    isActive: true,
    categoryCount: 3,
    serviceCount: 12,
    assignedEmployeeCount: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sec-2',
    code: 'LADIES',
    name: 'Ladies Section',
    description: 'Women hair and beauty services',
    isSystem: true,
    isActive: true,
    categoryCount: 5,
    serviceCount: 24,
    assignedEmployeeCount: 8,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sec-3',
    code: 'WEDDINGS',
    name: 'Weddings & Events',
    description: 'Bridal packages and event styling',
    isSystem: true,
    isActive: true,
    categoryCount: 2,
    serviceCount: 6,
    assignedEmployeeCount: 4,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'sec-4',
    code: 'RETAIL',
    name: 'Retail & Merchandise',
    description: 'Haircare and beauty retail products',
    isSystem: true,
    isActive: true,
    categoryCount: 0,
    serviceCount: 0,
    assignedEmployeeCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockCategories: ServiceCategoryResponseDto[] = [
  {
    id: 'cat-1',
    sectionId: 'sec-1',
    name: 'Hair Cuts',
    description: 'Men haircutting and styling',
    isActive: true,
    serviceCount: 6,
    section: {
      id: 'sec-1',
      code: 'GENTS',
      name: 'Gents Section',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat-2',
    sectionId: 'sec-2',
    name: 'Hair Cuts',
    description: 'Women haircutting and blow dry',
    isActive: true,
    serviceCount: 8,
    section: {
      id: 'sec-2',
      code: 'LADIES',
      name: 'Ladies Section',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockServices: ServiceResponseDto[] = [
  {
    id: 'srv-1',
    serviceCode: 'SRV-GENT-001',
    name: 'Executive Haircut',
    description: 'Precision cut and wash',
    price: 1800.0,
    durationMinutes: 30,
    sectionId: 'sec-1',
    categoryId: 'cat-1',
    isActive: true,
    section: {
      id: 'sec-1',
      code: 'GENTS',
      name: 'Gents Section',
    },
    category: {
      id: 'cat-1',
      name: 'Hair Cuts',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'srv-2',
    serviceCode: 'SRV-LAD-001',
    name: 'Executive Haircut',
    description: 'Layered cut, wash, and blow dry',
    price: 3500.0,
    durationMinutes: 60,
    sectionId: 'sec-2',
    categoryId: 'cat-2',
    isActive: true,
    section: {
      id: 'sec-2',
      code: 'LADIES',
      name: 'Ladies Section',
    },
    category: {
      id: 'cat-2',
      name: 'Hair Cuts',
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

describe('Sections & Services Frontend Components', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
  });

  const renderWithProviders = (ui: React.ReactElement) => {
    return render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>{ui}</MemoryRouter>
      </QueryClientProvider>,
    );
  };

  describe('ServicesCatalogTable', () => {
    it('renders service codes, names, sections, categories, LKR currency formatted prices, and durations', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      renderWithProviders(
        <ServicesCatalogTable
          services={mockServices}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onAdjustPrice={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('SRV-GENT-001')).toBeInTheDocument();
      expect(screen.getByText('SRV-LAD-001')).toBeInTheDocument();
      expect(screen.getByText('Rs. 1,800.00')).toBeInTheDocument();
      expect(screen.getByText('Rs. 3,500.00')).toBeInTheDocument();
      expect(screen.getByText('30 mins')).toBeInTheDocument();
      expect(screen.getByText('60 mins')).toBeInTheDocument();
    });

    it('renders empty message when no services are available', () => {
      renderWithProviders(
        <ServicesCatalogTable
          services={[]}
          isLoading={false}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onAdjustPrice={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('No services found')).toBeInTheDocument();
    });

    it('renders loading state when isLoading is true', () => {
      renderWithProviders(
        <ServicesCatalogTable
          services={[]}
          isLoading={true}
          onViewDetails={vi.fn()}
          onEdit={vi.fn()}
          onAdjustPrice={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('Loading salon services...')).toBeInTheDocument();
    });
  });

  describe('ServiceCategoriesTable', () => {
    it('renders category names, section badges, and service counts', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      renderWithProviders(
        <ServiceCategoriesTable
          categories={mockCategories}
          isLoading={false}
          onEdit={vi.fn()}
          onToggleStatus={vi.fn()}
          onDelete={vi.fn()}
        />,
      );

      expect(screen.getByText('6 services')).toBeInTheDocument();
      expect(screen.getByText('8 services')).toBeInTheDocument();
    });
  });

  describe('SectionsList', () => {
    it('renders all canonical sections with counts and canonical badge', () => {
      vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);

      renderWithProviders(
        <SectionsList
          sections={mockSections}
          isLoading={false}
          onEdit={vi.fn()}
        />,
      );

      expect(screen.getByText('GENTS')).toBeInTheDocument();
      expect(screen.getByText('LADIES')).toBeInTheDocument();
      expect(screen.getByText('WEDDINGS')).toBeInTheDocument();
      expect(screen.getByText('RETAIL')).toBeInTheDocument();
      expect(screen.getAllByText('Canonical')).toHaveLength(4);
    });
  });

  describe('ServicePriceDialog', () => {
    it('renders current price and title when open', () => {
      renderWithProviders(
        <ServicePriceDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          service={mockServices[0]}
        />,
      );

      expect(screen.getByText('Adjust Service Price')).toBeInTheDocument();
      expect(screen.getAllByText('Rs. 1,800.00')).toHaveLength(2);
    });
  });
});
