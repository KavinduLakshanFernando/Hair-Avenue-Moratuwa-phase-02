import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { HealthPage } from '@/features/health/HealthPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { UnauthorizedPage } from '@/features/auth/pages/UnauthorizedPage';
import { UsersPage } from '@/features/users/pages/UsersPage';
import { RolesPage } from '@/features/roles/pages/RolesPage';
import { EmployeesPage } from '@/features/employees/pages/EmployeesPage';
import { EmployeePerformancePage } from '@/features/employees/pages/EmployeePerformancePage';
import { EmployeePerformanceBrowsePage } from '@/features/employees/pages/EmployeePerformanceBrowsePage';
import { EmployeePerformanceDetailPage } from '@/features/employees/pages/EmployeePerformanceDetailPage';
import { CustomersPage } from '@/features/customers/pages/CustomersPage';
import { ServicesPage } from '@/features/services/pages/ServicesPage';
import { AppointmentsPage } from '@/features/appointments/pages/AppointmentsPage';
import { BankingPage } from '@/features/banking/pages/BankingPage';
import { CashDrawerPage } from '@/features/cash-drawer/pages/CashDrawerPage';
import { POSPage } from '@/features/pos/pages/POSPage';
import { InvoicesPage } from '@/features/pos/pages/InvoicesPage';
import {
  CashierEmployeeSalesHubPage,
  CashierEmployeeSalesDetailPage,
} from '@/features/pos/pages/CashierMyPerformancePage';
import { BankApprovalsPage, PaymentsSettlementsPage } from '@/features/payments';
import {
  InventoryPage,
  ProductsPage,
  OpeningStockPage,
  OpeningStockDetailPage,
  LegacyConversionPage,
  RetailBrandsPage,
  ProductCategoriesPage,
  RetailUnitsPage,
  BarcodeVerifyPage,
  RetailSetupGuidePage,
} from '@/features/inventory';
import { GrnListPage, GrnDetailPage } from '@/features/grn';
import { VouchersPage } from '@/features/vouchers/pages/VouchersPage';
import { SuppliersPage } from '@/features/suppliers';
import { ExpensesPage } from '@/features/expenses';
import { CustomerDisplayPage } from '@/features/customer-display/pages/CustomerDisplayPage';
import { CustomerEBillPage } from '@/features/pos/pages/CustomerEBillPage';
import { AuthGuard } from '@/features/auth/components/AuthGuard';
import { RouteErrorBoundary } from '@/components/shared/RouteErrorBoundary';

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/unauthorized',
    element: <UnauthorizedPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/customer-display',
    element: <CustomerDisplayPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/e-bill/:invoiceId',
    element: <CustomerEBillPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/',
    element: (
      <AuthGuard>
        <AppLayout />
      </AuthGuard>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        index: true,
        element: <DashboardPage />,
      },
      {
        path: 'health',
        element: <HealthPage />,
      },
      {
        path: 'users',
        element: (
          <AuthGuard requiredPermission="users.read">
            <UsersPage />
          </AuthGuard>
        ),
      },
      {
        path: 'roles',
        element: (
          <AuthGuard requiredPermission="roles.read">
            <RolesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'employees/performance/browse',
        element: (
          <AuthGuard requiredPermission="employees.read">
            <EmployeePerformanceBrowsePage />
          </AuthGuard>
        ),
      },
      {
        path: 'employees/performance/:employeeId',
        element: (
          <AuthGuard requiredPermission="employees.read">
            <EmployeePerformanceDetailPage />
          </AuthGuard>
        ),
      },
      {
        path: 'employees/performance',
        element: (
          <AuthGuard requiredPermission="employees.read">
            <EmployeePerformancePage />
          </AuthGuard>
        ),
      },
      {
        path: 'employees',
        element: (
          <AuthGuard requiredPermission="employees.read">
            <EmployeesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'customers',
        element: (
          <AuthGuard requiredPermission="customers.read">
            <CustomersPage />
          </AuthGuard>
        ),
      },
      {
        path: 'services',
        element: (
          <AuthGuard requiredPermission="services.read">
            <ServicesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'appointments',
        element: (
          <AuthGuard requiredPermission="appointments.read">
            <AppointmentsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'banking',
        element: (
          <AuthGuard requiredPermission="bank_accounts.read">
            <BankingPage />
          </AuthGuard>
        ),
      },
      {
        path: 'cash-drawer',
        element: (
          <AuthGuard requiredPermission="cash_drawer.read">
            <CashDrawerPage />
          </AuthGuard>
        ),
      },
      {
        path: 'pos',
        element: (
          <AuthGuard requiredPermission="pos.access">
            <POSPage />
          </AuthGuard>
        ),
      },
      {
        path: 'invoices',
        element: (
          <AuthGuard requiredPermission="invoices.read">
            <InvoicesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'my-sales',
        element: (
          <AuthGuard requiredPermission="pos.access">
            <CashierEmployeeSalesHubPage />
          </AuthGuard>
        ),
      },
      {
        path: 'my-sales/employee/:employeeId',
        element: (
          <AuthGuard requiredPermission="employees.read">
            <CashierEmployeeSalesDetailPage />
          </AuthGuard>
        ),
      },
      {
        path: 'payments',
        element: (
          <AuthGuard requiredPermission="payments.read">
            <PaymentsSettlementsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'expenses',
        element: (
          <AuthGuard
            requireAnyPermission={[
              'expenses.read',
              'expenses.create',
              'pos:operate',
              'pos.access',
              'cash_drawer.record_cash_out',
            ]}
          >
            <ExpensesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'bank-approvals',
        element: (
          <AuthGuard requiredPermission="payments.read_bank_transfers">
            <BankApprovalsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'products',
        element: (
          <AuthGuard requiredPermission="products.read">
            <ProductsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory',
        element: (
          <AuthGuard requiredPermission="inventory.read">
            <InventoryPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/opening-stock',
        element: (
          <AuthGuard requiredPermission="opening_stock.read">
            <OpeningStockPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/opening-stock/:id',
        element: (
          <AuthGuard requiredPermission="opening_stock.read">
            <OpeningStockDetailPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/legacy-conversion',
        element: (
          <AuthGuard requiredPermission="inventory.migrate_legacy.preview">
            <LegacyConversionPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/setup',
        element: (
          <AuthGuard requiredPermission="inventory.read">
            <RetailSetupGuidePage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/categories',
        element: (
          <AuthGuard requiredPermission="product_categories.read">
            <ProductCategoriesPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/brands',
        element: (
          <AuthGuard requiredPermission="retail_brands.read">
            <RetailBrandsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/units',
        element: (
          <AuthGuard requiredPermission="retail_units.read">
            <RetailUnitsPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/barcode-verify',
        element: (
          <AuthGuard requiredPermission="retail_units.verify">
            <BarcodeVerifyPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/grn',
        element: (
          <AuthGuard requiredPermission="grn.read">
            <GrnListPage />
          </AuthGuard>
        ),
      },
      {
        path: 'inventory/grn/:id',
        element: (
          <AuthGuard requiredPermission="grn.read">
            <GrnDetailPage />
          </AuthGuard>
        ),
      },
      {
        path: 'vouchers',
        element: (
          <AuthGuard requiredPermission="voucher.read">
            <VouchersPage />
          </AuthGuard>
        ),
      },
      {
        path: 'suppliers',
        element: (
          <AuthGuard requiredPermission="suppliers.read">
            <SuppliersPage />
          </AuthGuard>
        ),
      },
    ],
  },
]);
