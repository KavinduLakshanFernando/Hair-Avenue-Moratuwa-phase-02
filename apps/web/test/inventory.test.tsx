import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductsCatalogTable } from '@/features/inventory/components/ProductsCatalogTable';
import { ProductCategoriesTable } from '@/features/inventory/components/ProductCategoriesTable';
import { ProductPriceDialog } from '@/features/inventory/components/ProductPriceDialog';
import { StockAdjustmentDialog } from '@/features/inventory/components/StockAdjustmentDialog';
import { StockCountDialog } from '@/features/inventory/components/StockCountDialog';
import { BarcodeScannerBar } from '@/features/inventory/components/BarcodeScannerBar';
import * as usePermissionModule from '@/features/access-control/hooks/usePermission';
import type {
  ProductResponseDto,
  ProductCategoryResponseDto,
} from '@/generated/api/model';

const mockCategories: ProductCategoryResponseDto[] = [
  {
    id: 'cat-1',
    name: 'Hair Shampoos',
    description: 'Professional cleansers',
    isActive: true,
    productCount: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'cat-2',
    name: 'Styling Pomades',
    description: 'Men styling wax and clay',
    isActive: true,
    productCount: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockProducts: ProductResponseDto[] = [
  {
    id: 'prod-1',
    sku: 'SHAM-001',
    barcode: '8901234567890',
    name: "L'Oréal Expert Absolut Repair Shampoo 250ml",
    category: { id: 'cat-1', name: 'Hair Shampoos' },
    brand: "L'Oréal",
    description: 'Restructuring shampoo',
    unitOfMeasure: 'BOTTLE',
    sellingPrice: 4500.0,
    costPrice: 3200.0,
    minStockLevel: 5,
    currentStock: 25,
    isLowStock: false,
    isOutOfStock: false,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod-2',
    sku: 'POM-002',
    barcode: '8909876543210',
    name: 'Uppercut Deluxe Matt Pomade 100g',
    category: { id: 'cat-2', name: 'Styling Pomades' },
    brand: 'Uppercut',
    unitOfMeasure: 'TIN',
    sellingPrice: 3800.0,
    minStockLevel: 4,
    currentStock: 3, // Low stock
    isLowStock: true,
    isOutOfStock: false,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'prod-3',
    sku: 'OIL-003',
    name: 'Moroccanoil Treatment 100ml',
    category: { id: 'cat-1', name: 'Hair Shampoos' },
    brand: 'Moroccanoil',
    sellingPrice: 7500.0,
    minStockLevel: 2,
    currentStock: 0, // Out of stock
    isLowStock: true,
    isOutOfStock: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const renderWithProviders = (ui: React.ReactElement) => {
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
};

describe('Retail Inventory UI Components', () => {
  beforeEach(() => {
    vi.spyOn(usePermissionModule, 'usePermission').mockReturnValue(true);
  });

  describe('ProductsCatalogTable', () => {
    it('renders products list with SKU, name, price and stock badges', () => {
      renderWithProviders(
        <ProductsCatalogTable
          products={mockProducts}
          isLoading={false}
          onEditProduct={vi.fn()}
          onUpdatePrice={vi.fn()}
          onOpeningStock={vi.fn()}
          onAdjustStock={vi.fn()}
          onStockCount={vi.fn()}
          onViewMovements={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('SHAM-001')).toBeInTheDocument();
      expect(screen.getByText("L'Oréal Expert Absolut Repair Shampoo 250ml")).toBeInTheDocument();
      expect(screen.getByText(/4,?500/)).toBeInTheDocument();
      expect(screen.getByText('25')).toBeInTheDocument(); // In stock

      // Low stock item
      expect(screen.getByText('POM-002')).toBeInTheDocument();
      expect(screen.getByText(/3 \(Low\)/)).toBeInTheDocument();

      // Out of stock item
      expect(screen.getByText('OIL-003')).toBeInTheDocument();
      expect(screen.getByText(/0 \(Out\)/)).toBeInTheDocument();
    });

    it('renders empty state when no products found', () => {
      renderWithProviders(
        <ProductsCatalogTable
          products={[]}
          isLoading={false}
          onEditProduct={vi.fn()}
          onUpdatePrice={vi.fn()}
          onOpeningStock={vi.fn()}
          onAdjustStock={vi.fn()}
          onStockCount={vi.fn()}
          onViewMovements={vi.fn()}
          onToggleStatus={vi.fn()}
        />,
      );

      expect(screen.getByText('No products found')).toBeInTheDocument();
    });
  });

  describe('ProductCategoriesTable', () => {
    it('renders product categories with SKU count and active badges', () => {
      renderWithProviders(
        <ProductCategoriesTable
          categories={mockCategories}
          isLoading={false}
          onEditCategory={vi.fn()}
          onRefresh={vi.fn()}
        />,
      );

      expect(screen.getByText('Hair Shampoos')).toBeInTheDocument();
      expect(screen.getByText('Styling Pomades')).toBeInTheDocument();
      expect(screen.getByText('5')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
    });
  });

  describe('ProductPriceDialog', () => {
    it('renders current price and calculates variance on change', () => {
      renderWithProviders(
        <ProductPriceDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          product={mockProducts[0]}
        />,
      );

      expect(screen.getByText('Change Retail Price')).toBeInTheDocument();
      expect(screen.getByText('LKR 4500.00')).toBeInTheDocument();

      const priceInput = screen.getByPlaceholderText('4800.00');
      fireEvent.change(priceInput, { target: { value: '5000' } });

      expect(screen.getByText(/\+LKR 500\.00/)).toBeInTheDocument();
    });
  });

  describe('StockAdjustmentDialog', () => {
    it('renders decrease adjustment and warns on negative stock', () => {
      renderWithProviders(
        <StockAdjustmentDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          product={mockProducts[0]} // currentStock is 25
        />,
      );

      expect(screen.getByText('Manual Stock Adjustment')).toBeInTheDocument();
      expect(screen.getByText('25 units')).toBeInTheDocument();

      const qtyInput = screen.getByPlaceholderText('1');
      // Excessive reduction: try to decrease by 30 units when stock is only 25
      fireEvent.change(qtyInput, { target: { value: '30' } });

      expect(screen.getByText(/Negative stock blocked/i)).toBeInTheDocument();
    });
  });

  describe('StockCountDialog', () => {
    it('calculates live variance between shelf count and system stock', () => {
      renderWithProviders(
        <StockCountDialog
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
          product={mockProducts[0]} // system stock is 25
        />,
      );

      expect(screen.getByText('Physical Stock Count Verification')).toBeInTheDocument();
      expect(screen.getByText('25 units')).toBeInTheDocument();

      const countInput = screen.getByPlaceholderText('0');
      // Shelf count is 22 (shortage of 3)
      fireEvent.change(countInput, { target: { value: '22' } });

      expect(screen.getByText(/-3 \(Shortage\)/i)).toBeInTheDocument();
    });
  });

  describe('BarcodeScannerBar', () => {
    it('renders barcode scanner input', () => {
      renderWithProviders(<BarcodeScannerBar onSelectProduct={vi.fn()} />);

      expect(
        screen.getByPlaceholderText(/Scan barcode or enter SKU code/i),
      ).toBeInTheDocument();
      expect(screen.getByText('Scan / Lookup')).toBeInTheDocument();
    });
  });
});

