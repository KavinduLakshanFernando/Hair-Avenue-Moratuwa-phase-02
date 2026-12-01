import * as React from 'react';
import {
  Search,
  UserPlus,
  Users,
  RefreshCw,
  CheckCircle2,
  Phone,
  FileSpreadsheet,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { ExcelImportDialog } from '@/components/ExcelImportDialog';
import { useCustomersControllerFindAll } from '@/generated/api/customers/customers';
import { CustomersTable } from '../components/CustomersTable';
import { CustomerFormDialog } from '../components/CustomerFormDialog';
import { CustomerDetailsDialog } from '../components/CustomerDetailsDialog';
import { CustomerStatusDialog } from '../components/CustomerStatusDialog';
import type { CustomerResponseDto } from '@/generated/api/model';

export const CustomersPage: React.FC = () => {
  // Search & Filters state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [page, setPage] = React.useState(1);
  const limit = 10;

  // Debounce search input
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<CustomerResponseDto | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false);
  const [detailsCustomer, setDetailsCustomer] = React.useState<CustomerResponseDto | null>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = React.useState(false);
  const [statusCustomer, setStatusCustomer] = React.useState<CustomerResponseDto | null>(null);
  const [isImportOpen, setIsImportOpen] = React.useState(false);

  // Query params
  const queryParams = React.useMemo(() => {
    const p: {
      page: number;
      limit: number;
      search?: string;
      isActive?: boolean;
    } = { page, limit };

    if (debouncedSearch) p.search = debouncedSearch;
    if (statusFilter === 'active') p.isActive = true;
    if (statusFilter === 'inactive') p.isActive = false;

    return p;
  }, [page, limit, debouncedSearch, statusFilter]);

  // Query paginated customers
  const {
    data: customersData,
    isLoading,
    isFetching,
    refetch,
  } = useCustomersControllerFindAll(queryParams);

  const customers: CustomerResponseDto[] =
    (customersData as any)?.items || (customersData as any)?.data?.items || [];
  const total: number =
    (customersData as any)?.total ?? (customersData as any)?.data?.total ?? 0;
  const totalPages: number =
    (customersData as any)?.totalPages ?? (customersData as any)?.data?.totalPages ?? 1;

  // Handlers
  const handleOpenCreate = () => {
    setEditingCustomer(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (cust: CustomerResponseDto) => {
    setEditingCustomer(cust);
    setIsFormOpen(true);
  };

  const handleOpenDetails = (cust: CustomerResponseDto) => {
    setDetailsCustomer(cust);
    setIsDetailsOpen(true);
  };

  const handleOpenToggleStatus = (cust: CustomerResponseDto) => {
    setStatusCustomer(cust);
    setIsStatusDialogOpen(true);
  };

  // Metrics
  const activeCount = customers.filter((c) => c.isActive).length;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title="Customer Master & CRM"
        description="Unified client directory shared across Gents, Ladies, Weddings, and Retail with Sri Lankan phone normalization."
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5 text-xs"
          >
            <RefreshCw size={13} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </Button>

          <PermissionGate permission="customers.create">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
              className="gap-1.5 text-xs border-[#EBDDE8] bg-[#F6EAF2]/60 hover:bg-[#F6EAF2] text-[#70204F] font-semibold rounded-xl shadow-2xs"
            >
              <FileSpreadsheet size={14} className="text-[#70204F]" />
              <span>Import Customers (CSV/Excel)</span>
            </Button>
          </PermissionGate>

          <PermissionGate permission="customers.create">
            <Button size="sm" onClick={handleOpenCreate} className="gap-1.5 text-xs bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs">
              <UserPlus size={14} />
              <span>Register Customer</span>
            </Button>
          </PermissionGate>
        </div>
      </PageHeader>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">
              Total Customers
            </span>
            <Users size={18} className="text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{total}</div>
          <p className="mt-1 text-[11px] text-slate-400">Master client accounts</p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Active Profiles (Page)
            </span>
            <CheckCircle2 size={18} className="text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-900">{activeCount}</div>
          <p className="mt-1 text-[11px] text-emerald-700">Eligible for POS checkout</p>
        </div>

        <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-blue-800">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Phone Search
            </span>
            <Phone size={18} className="text-blue-600" />
          </div>
          <div className="mt-2 text-xs font-medium text-blue-900">
            E.164 Normalization Active
          </div>
          <p className="mt-1 text-[11px] text-blue-700">07X local &amp; +94 canonical resolution</p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, phone, code..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-800 focus:border-slate-500 focus:outline-hidden"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 focus:border-slate-500 focus:outline-hidden"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <CustomersTable
        customers={customers}
        isLoading={isLoading}
        onViewDetails={handleOpenDetails}
        onEdit={handleOpenEdit}
        onToggleStatus={handleOpenToggleStatus}
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-2 py-4">
          <div className="text-xs text-slate-500">
            Showing {(page - 1) * limit + 1} to {Math.min(page * limit, total)} of {total} customers
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="text-xs"
            >
              Previous
            </Button>
            <span className="text-xs text-slate-600 font-medium px-2">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="text-xs"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Dialogs */}
      <CustomerFormDialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={() => {
          refetch();
        }}
        customer={editingCustomer}
      />

      <CustomerDetailsDialog
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        customer={detailsCustomer}
        onEdit={handleOpenEdit}
      />

      <CustomerStatusDialog
        isOpen={isStatusDialogOpen}
        onClose={() => setIsStatusDialogOpen(false)}
        onSuccess={refetch}
        customer={statusCustomer}
      />

      {/* Customer Import Dialog */}
      <ExcelImportDialog
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={() => {
          refetch();
        }}
        defaultType="customers"
        allowedTypes={['customers']}
      />
    </div>
  );
};

export default CustomersPage;

