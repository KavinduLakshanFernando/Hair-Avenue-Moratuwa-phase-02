import * as React from 'react';
import {
  Search,
  UserPlus,
  Briefcase,
  RefreshCw,
  Scissors,
  Users,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { StaffManagementNav } from '@/components/layout/StaffManagementNav';
import { EmployeeImportWizard } from '../components/EmployeeImportWizard';
import { FileSpreadsheet } from 'lucide-react';
import { useEmployeesControllerFindAll } from '@/generated/api/employees/employees';
import { useDesignationsControllerFindAll } from '@/generated/api/designations/designations';
import { EmployeesTable } from '../components/EmployeesTable';
import { EmployeeFormDialog } from '../components/EmployeeFormDialog';
import { EmployeeDetailsDialog } from '../components/EmployeeDetailsDialog';
import { DesignationManagementDialog } from '../components/DesignationManagementDialog';
import { LinkUserAccountDialog } from '../components/LinkUserAccountDialog';
import { EmployeeStatusDialog } from '../components/EmployeeStatusDialog';
import type {
  EmployeeResponseDto,
  DesignationResponseDto,
  EmployeesControllerFindAllSection,
} from '@/generated/api/model';
import { VALID_SECTIONS } from '../schemas/employee.schema';
import { BusinessDateRangeFilter } from '@/components/shared/BusinessDateRangeFilter';
import {
  FilterToolbar,
  FilterToolbarRow,
  filterSearchClass,
  filterSelectClass,
} from '@/components/shared/FilterToolbar';
import { businessDateRangeToIso, type BusinessDatePreset } from '@/lib/businessDateRange';

export const EmployeesPage: React.FC = () => {
  // Search & Filters state
  const [searchTerm, setSearchTerm] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [designationFilter, setDesignationFilter] = React.useState<string>('');
  const [sectionFilter, setSectionFilter] = React.useState<string>('');
  const [statusFilter, setStatusFilter] = React.useState<string>('');
  const [incompleteOnly, setIncompleteOnly] = React.useState<boolean>(false);
  const [page, setPage] = React.useState(1);
  const limit = 10;
  const [datePreset, setDatePreset] = React.useState<BusinessDatePreset>('THIS_MONTH');
  const [customStart, setCustomStart] = React.useState('');
  const [customEnd, setCustomEnd] = React.useState('');

  // Debounce search
  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [selectedEmployee, setSelectedEmployee] =
    React.useState<EmployeeResponseDto | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false);
  const [detailsEmployee, setDetailsEmployee] =
    React.useState<EmployeeResponseDto | null>(null);
  const [isDesignationsOpen, setIsDesignationsOpen] = React.useState(false);
  const [isImportOpen, setIsImportOpen] = React.useState(false);
  const [isLinkAccountOpen, setIsLinkAccountOpen] = React.useState(false);
  const [linkAccountEmployee, setLinkAccountEmployee] =
    React.useState<EmployeeResponseDto | null>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = React.useState(false);
  const [statusEmployee, setStatusEmployee] =
    React.useState<EmployeeResponseDto | null>(null);

  // Fetch designations for dropdowns and dialogs
  const { data: designationsData, refetch: refetchDesignations } =
    useDesignationsControllerFindAll();
  const designations: DesignationResponseDto[] = Array.isArray(designationsData)
    ? designationsData
    : Array.isArray((designationsData as any)?.data)
    ? (designationsData as any).data
    : [];

  // Query params
  const queryParams = React.useMemo(() => {
    const p: {
      page: number;
      limit: number;
      search?: string;
      designationId?: string;
      section?: EmployeesControllerFindAllSection;
      isActive?: boolean;
      incompleteOnly?: boolean;
      performanceStartDate?: string;
      performanceEndDate?: string;
    } = { page, limit };

    if (debouncedSearch) p.search = debouncedSearch;
    if (designationFilter) p.designationId = designationFilter;
    if (sectionFilter) {
      p.section = sectionFilter as EmployeesControllerFindAllSection;
    }
    if (statusFilter === 'active') p.isActive = true;
    if (statusFilter === 'inactive') p.isActive = false;
    if (incompleteOnly) p.incompleteOnly = true;

    if (datePreset !== 'ALL') {
      const { startDate, endDate } = businessDateRangeToIso({
        preset: datePreset,
        customStart,
        customEnd,
      });
      if (startDate) p.performanceStartDate = startDate;
      if (endDate) p.performanceEndDate = endDate;
    }

    return p;
  }, [
    page,
    limit,
    debouncedSearch,
    designationFilter,
    sectionFilter,
    statusFilter,
    incompleteOnly,
    datePreset,
    customStart,
    customEnd,
  ]);

  // Fetch paginated employees
  const {
    data: employeesData,
    isLoading,
    isFetching,
    refetch: refetchEmployees,
  } = useEmployeesControllerFindAll(queryParams);

  const employees: EmployeeResponseDto[] =
    (employeesData as any)?.items || (employeesData as any)?.data?.items || [];
  const total: number =
    (employeesData as any)?.total ?? (employeesData as any)?.data?.total ?? 0;
  const totalPages: number =
    (employeesData as any)?.totalPages ?? (employeesData as any)?.data?.totalPages ?? 1;

  // Handlers
  const handleOpenCreate = () => {
    setSelectedEmployee(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (emp: EmployeeResponseDto) => {
    setSelectedEmployee(emp);
    setIsFormOpen(true);
  };

  const handleOpenDetails = (emp: EmployeeResponseDto) => {
    setDetailsEmployee(emp);
    setIsDetailsOpen(true);
  };

  const handleOpenLinkAccount = (emp: EmployeeResponseDto) => {
    setLinkAccountEmployee(emp);
    setIsLinkAccountOpen(true);
  };

  const handleOpenToggleStatus = (emp: EmployeeResponseDto) => {
    setStatusEmployee(emp);
    setIsStatusDialogOpen(true);
  };

  const handleRefreshAll = () => {
    refetchEmployees();
    refetchDesignations();
  };

  // Metrics calculation
  const hairdresserCount = employees.filter(
    (e) =>
      e.isActive &&
      (e.designation?.canPerformServices ||
        e.designation?.name?.toLowerCase().includes('hairdresser')),
  ).length;
  const activeCount = employees.filter((e) => e.isActive).length;

  return (
    <div className="space-y-4">
      <StaffManagementNav />
      {/* Page Header */}
      <PageHeader
        title="Employee Master & Staff"
        description="Centralized employee records, dynamic job designations, hairdresser designations, section assignments, and career transitions."
      >
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefreshAll}
            disabled={isFetching}
            className="gap-1.5"
          >
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </Button>

          <PermissionGate permission="employees.manage_designations">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDesignationsOpen(true)}
              className="gap-1.5"
            >
              <Briefcase size={14} />
              <span>Manage Designations</span>
            </Button>
          </PermissionGate>

          <PermissionGate permission="employees.create">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
              className="border-[#EBDDE8] bg-[#F6EAF2]/60 hover:bg-[#F6EAF2] text-[#70204F] font-semibold rounded-xl gap-1.5 shadow-2xs"
            >
              <FileSpreadsheet size={14} className="text-[#70204F]" />
              <span>Import Employees</span>
            </Button>
          </PermissionGate>

          <PermissionGate permission="employees.create">
            <Button size="sm" onClick={handleOpenCreate} className="gap-1.5">
              <UserPlus size={14} />
              <span>Register Employee</span>
            </Button>
          </PermissionGate>
        </div>
      </PageHeader>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">
              Total Staff
            </span>
            <Users size={18} className="text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{total}</div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-amber-800">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Active Hairdressers
            </span>
            <Scissors size={18} className="text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-900">
            {hairdresserCount}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Active Staff (Page)
            </span>
            <CheckCircle2 size={18} className="text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-900">
            {activeCount}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">
              Designations
            </span>
            <Briefcase size={18} className="text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {designations.length}
          </div>
        </div>
      </div>

      <FilterToolbar>
        <FilterToolbarRow noBorder className="py-3">
          <div className="relative w-full">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by code, name, phone…"
              className={filterSearchClass}
            />
          </div>
        </FilterToolbarRow>

        <FilterToolbarRow label="Staff">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={designationFilter}
              onChange={(e) => {
                setDesignationFilter(e.target.value);
                setPage(1);
              }}
              className={filterSelectClass}
            >
              <option value="">All designations</option>
              {designations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={sectionFilter}
              onChange={(e) => {
                setSectionFilter(e.target.value);
                setPage(1);
              }}
              className={filterSelectClass}
            >
              <option value="">All sections</option>
              {VALID_SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  {sec}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className={filterSelectClass}
            >
              <option value="">All statuses</option>
              <option value="active">Active only</option>
              <option value="inactive">Inactive only</option>
            </select>
            <button
              type="button"
              onClick={() => {
                setIncompleteOnly(!incompleteOnly);
                setPage(1);
              }}
              className={`h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                incompleteOnly
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-white'
              }`}
            >
              Incomplete profiles
            </button>
          </div>
        </FilterToolbarRow>

        <FilterToolbarRow
          label="Period"
          trailing={
            <span className="hidden max-w-xs text-[11px] leading-snug text-slate-500 lg:block">
              Issued sales use invoice issue dates (Asia/Colombo).
            </span>
          }
        >
          <BusinessDateRangeFilter
            preset={datePreset}
            onPresetChange={(p) => {
              setDatePreset(p);
              setPage(1);
            }}
            customStart={customStart}
            customEnd={customEnd}
            onCustomStartChange={(v) => {
              setCustomStart(v);
              setPage(1);
            }}
            onCustomEndChange={(v) => {
              setCustomEnd(v);
              setPage(1);
            }}
          />
        </FilterToolbarRow>
      </FilterToolbar>

      {/* Main Table */}
      <EmployeesTable
        employees={employees}
        isLoading={isLoading}
        onViewDetails={handleOpenDetails}
        onEdit={handleOpenEdit}
        onToggleStatus={handleOpenToggleStatus}
        onLinkUserAccount={handleOpenLinkAccount}
        onViewHistory={handleOpenDetails}
      />

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 px-2 py-4">
          <div className="text-xs text-slate-500">
            Showing {(page - 1) * limit + 1} to{' '}
            {Math.min(page * limit, total)} of {total} employees
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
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
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Form Dialog (Create / Edit) */}
      <EmployeeFormDialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={handleRefreshAll}
        employee={selectedEmployee}
        designations={designations}
      />

      {/* Details & History Dialog */}
      <EmployeeDetailsDialog
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        employee={detailsEmployee}
      />

      {/* Designation Management Dialog */}
      <DesignationManagementDialog
        isOpen={isDesignationsOpen}
        onClose={() => setIsDesignationsOpen(false)}
        designations={designations}
        onRefresh={handleRefreshAll}
      />

      {/* Link User Account Dialog */}
      <LinkUserAccountDialog
        isOpen={isLinkAccountOpen}
        onClose={() => setIsLinkAccountOpen(false)}
        onSuccess={handleRefreshAll}
        employee={linkAccountEmployee}
      />

      {/* Bulk Employee Import Wizard */}
      <EmployeeImportWizard
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleRefreshAll}
      />

      {/* Status Toggle Dialog */}
      <EmployeeStatusDialog
        isOpen={isStatusDialogOpen}
        onClose={() => setIsStatusDialogOpen(false)}
        onSuccess={handleRefreshAll}
        employee={statusEmployee}
      />
    </div>
  );
};
