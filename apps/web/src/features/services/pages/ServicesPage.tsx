import * as React from 'react';
import {
  Tag,
  FolderTree,
  Layers,
  Plus,
  Search,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { ExcelImportDialog } from '@/components/ExcelImportDialog';
import { FileSpreadsheet } from 'lucide-react';
import { ServicesCatalogTable } from '../components/ServicesCatalogTable';
import { ServiceFormDialog } from '../components/ServiceFormDialog';
import { ServiceDetailsDialog } from '../components/ServiceDetailsDialog';
import { ServicePriceDialog } from '../components/ServicePriceDialog';
import { ServiceStatusDialog } from '../components/ServiceStatusDialog';
import { ServiceCategoriesTable } from '../components/ServiceCategoriesTable';
import { ServiceCategoryFormDialog } from '../components/ServiceCategoryFormDialog';
import { SectionsList } from '../components/SectionsList';
import { SectionFormDialog } from '../components/SectionFormDialog';
import { customAxiosInstance } from '@/lib/axios';
import { useServicesControllerFindAll } from '@/generated/api/services/services';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useServiceCategoriesControllerFindAll } from '@/generated/api/service-categories/service-categories';
import type {
  ServiceResponseDto,
  ServiceCategoryResponseDto,
  SectionResponseDto,
} from '@/generated/api/model';

export const ServicesPage: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'services' | 'categories' | 'sections'>('services');

  // Search and filter states for Services
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = React.useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = React.useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = React.useState<'all' | 'true' | 'false'>('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 10;

  // Filter state for Categories tab
  const [categoryTabSectionFilter, setCategoryTabSectionFilter] = React.useState('');

  // Dialog states
  const [isServiceFormOpen, setIsServiceFormOpen] = React.useState(false);
  const [editingService, setEditingService] = React.useState<ServiceResponseDto | null>(null);

  const [isDetailsOpen, setIsDetailsOpen] = React.useState(false);
  const [detailsService, setDetailsService] = React.useState<ServiceResponseDto | null>(null);

  const [isPriceDialogOpen, setIsPriceDialogOpen] = React.useState(false);
  const [pricingService, setPricingService] = React.useState<ServiceResponseDto | null>(null);

  const [isStatusDialogOpen, setIsStatusDialogOpen] = React.useState(false);
  const [statusService, setStatusService] = React.useState<ServiceResponseDto | null>(null);

  const [isCategoryFormOpen, setIsCategoryFormOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<ServiceCategoryResponseDto | null>(null);

  const [isSectionFormOpen, setIsSectionFormOpen] = React.useState(false);
  const [editingSection, setEditingSection] = React.useState<SectionResponseDto | null>(null);
  const [isImportOpen, setIsImportOpen] = React.useState(false);

  // Debounce search input
  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Queries
  const {
    data: sectionsData,
    isLoading: isSectionsLoading,
    refetch: refetchSections,
  } = useSectionsControllerFindAll();

  const sections: SectionResponseDto[] = Array.isArray(sectionsData)
    ? (sectionsData as any)
    : (sectionsData as any)?.data || [];

  const {
    data: categoriesData,
    isLoading: isCategoriesLoading,
    refetch: refetchCategories,
  } = useServiceCategoriesControllerFindAll();

  const allCategories: ServiceCategoryResponseDto[] = Array.isArray(categoriesData)
    ? (categoriesData as any)
    : (categoriesData as any)?.data || [];

  // Services query with pagination and filters
  const {
    data: servicesData,
    isLoading: isServicesLoading,
    refetch: refetchServices,
  } = useServicesControllerFindAll({
    page: currentPage,
    limit: pageSize,
    search: debouncedSearch || undefined,
    sectionId: selectedSectionFilter || undefined,
    categoryId: selectedCategoryFilter || undefined,
    isActive:
      selectedStatusFilter === 'all'
        ? undefined
        : selectedStatusFilter === 'true',
  });

  const services: ServiceResponseDto[] =
    (servicesData as any)?.data?.items || (servicesData as any)?.items || [];
  const totalServices: number =
    (servicesData as any)?.data?.total ?? (servicesData as any)?.total ?? 0;
  const totalPages: number =
    (servicesData as any)?.data?.totalPages ?? (servicesData as any)?.totalPages ?? 1;

  // Filtered categories for Services dropdown
  const filteredCategoryOptions = React.useMemo(() => {
    if (!selectedSectionFilter) return allCategories;
    return allCategories.filter((c) => c.sectionId === selectedSectionFilter);
  }, [allCategories, selectedSectionFilter]);

  // Filtered categories for Categories Tab
  const categoriesForTab = React.useMemo(() => {
    if (!categoryTabSectionFilter) return allCategories;
    return allCategories.filter((c) => c.sectionId === categoryTabSectionFilter);
  }, [allCategories, categoryTabSectionFilter]);

  // Metrics
  const activeServicesCount = React.useMemo(() => {
    return services.filter((s) => s.isActive).length;
  }, [services]);

  const handleRefreshAll = () => {
    refetchServices();
    refetchCategories();
    refetchSections();
  };

  const handleDeleteCategory = async (category: ServiceCategoryResponseDto) => {
    if (category.serviceCount > 0) {
      alert(`Cannot delete category "${category.name}" because it has ${category.serviceCount} active services. Please reassign or delete the services first.`);
      return;
    }

    if (!window.confirm(`Are you sure you want to permanently delete category "${category.name}"?`)) {
      return;
    }

    try {
      await customAxiosInstance({
        url: `/api/v1/service-categories/${category.id}`,
        method: 'DELETE',
      });
      refetchCategories();
      refetchSections();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete service category');
    }
  };

  const handleToggleCategoryStatus = async (category: ServiceCategoryResponseDto) => {
    try {
      await customAxiosInstance({
        url: `/api/v1/service-categories/${category.id}/status`,
        method: 'PATCH',
        data: { isActive: !category.isActive },
      });
      refetchCategories();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update category status');
    }
  };

  const handleDeleteService = async (serviceToDelete: ServiceResponseDto) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete service "${serviceToDelete.name}" (${serviceToDelete.serviceCode})? If it has historical invoices or appointments, it will be safely deactivated instead.`,
    );
    if (!confirmed) return;

    try {
      const res = await customAxiosInstance<{ success: boolean; message: string }>({
        url: `/api/v1/services/${serviceToDelete.id}`,
        method: 'DELETE',
      });
      alert((res as any)?.message || 'Service deleted successfully');
      handleRefreshAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete service');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sections & Services Catalog
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage canonical salon sections, categorized service offerings, durations and base prices
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <PermissionGate permission="services.create">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsImportOpen(true)}
              className="border-[#EBDDE8] bg-[#F6EAF2]/60 hover:bg-[#F6EAF2] text-[#70204F] font-semibold rounded-xl gap-1.5 shadow-2xs"
            >
              <FileSpreadsheet className="h-4 w-4 text-[#70204F]" />
              <span>Import Services Excel</span>
            </Button>
          </PermissionGate>

          <PermissionGate permission="service_categories.create">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingCategory(null);
                setIsCategoryFormOpen(true);
              }}
              className="gap-1.5"
            >
              <FolderTree className="h-4 w-4 text-slate-500" />
              Add Category
            </Button>
          </PermissionGate>

          <PermissionGate permission="services.create">
            <Button
              size="sm"
              onClick={() => {
                setEditingService(null);
                setIsServiceFormOpen(true);
              }}
              className="gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              <Plus className="h-4 w-4" />
              New Service
            </Button>
          </PermissionGate>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Catalog Services</span>
            <Tag className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalServices}</div>
          <p className="mt-1 text-[11px] text-slate-400">Total registered salon services</p>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Active Services</span>
            <CheckCircle2 className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{activeServicesCount}</div>
          <p className="mt-1 text-[11px] text-slate-400">Available on current page</p>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Service Categories</span>
            <FolderTree className="h-4 w-4 text-purple-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{allCategories.length}</div>
          <p className="mt-1 text-[11px] text-slate-400">Across all salon sections</p>
        </Card>

        <Card className="p-4 border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Business Sections</span>
            <Layers className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{sections.length}</div>
          <p className="mt-1 text-[11px] text-slate-400">Gents, Ladies, Weddings, Retail</p>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-6 text-sm font-medium" aria-label="Tabs">
          <button
            type="button"
            onClick={() => setActiveTab('services')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'services'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <Tag className="h-4 w-4" />
            Services Catalog
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600">
              {totalServices}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'categories'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <FolderTree className="h-4 w-4" />
            Service Categories
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600">
              {allCategories.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('sections')}
            className={`pb-3 border-b-2 flex items-center gap-2 transition-colors ${
              activeTab === 'sections'
                ? 'border-emerald-600 text-emerald-600 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
            }`}
          >
            <Layers className="h-4 w-4" />
            Business Sections
            <span className="ml-1 px-1.5 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-600">
              {sections.length}
            </span>
          </button>
        </nav>
      </div>

      {/* Tab 1: Services Catalog */}
      {activeTab === 'services' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by code or service name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-slate-200 pl-9 pr-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-hidden"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Section Filter */}
              <select
                value={selectedSectionFilter}
                onChange={(e) => {
                  setSelectedSectionFilter(e.target.value);
                  setSelectedCategoryFilter('');
                  setCurrentPage(1);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="">All Business Sections</option>
                {sections
                  .filter((s) => s.code !== 'RETAIL')
                  .map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
              </select>

              {/* Category Filter */}
              <select
                value={selectedCategoryFilter}
                onChange={(e) => {
                  setSelectedCategoryFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="">All Categories</option>
                {filteredCategoryOptions.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={selectedStatusFilter}
                onChange={(e) => {
                  setSelectedStatusFilter(e.target.value as any);
                  setCurrentPage(1);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="all">All Statuses</option>
                <option value="true">Active Only</option>
                <option value="false">Inactive Only</option>
              </select>

              {(searchQuery || selectedSectionFilter || selectedCategoryFilter || selectedStatusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSectionFilter('');
                    setSelectedCategoryFilter('');
                    setSelectedStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  className="text-xs text-emerald-600 hover:text-emerald-700 font-medium px-2 py-1"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Services Table */}
          <ServicesCatalogTable
            services={services}
            isLoading={isServicesLoading}
            onViewDetails={(s) => {
              setDetailsService(s);
              setIsDetailsOpen(true);
            }}
            onEdit={(s) => {
              setEditingService(s);
              setIsServiceFormOpen(true);
            }}
            onAdjustPrice={(s) => {
              setPricingService(s);
              setIsPriceDialogOpen(true);
            }}
            onToggleStatus={(s) => {
              setStatusService(s);
              setIsStatusDialogOpen(true);
            }}
            onDeleteService={handleDeleteService}
          />

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-2 pt-2 text-xs text-slate-500">
              <div>
                Showing {(currentPage - 1) * pageSize + 1} to{' '}
                {Math.min(currentPage * pageSize, totalServices)} of {totalServices} services
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => p - 1)}
                  className="h-7 px-2"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <span className="px-2 font-medium">
                  {currentPage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="h-7 px-2"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Service Categories */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 bg-white p-3.5 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">Filter by Section:</span>
              <select
                value={categoryTabSectionFilter}
                onChange={(e) => setCategoryTabSectionFilter(e.target.value)}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 focus:border-emerald-500 focus:outline-hidden"
              >
                <option value="">All Salon Sections</option>
                {sections
                  .filter((s) => s.code !== 'RETAIL')
                  .map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name}
                    </option>
                  ))}
              </select>
            </div>

            <PermissionGate permission="service_categories.create">
              <Button
                size="sm"
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryFormOpen(true);
                }}
                className="gap-1.5 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
              >
                <Plus className="h-4 w-4" />
                New Category
              </Button>
            </PermissionGate>
          </div>

          <ServiceCategoriesTable
            categories={categoriesForTab}
            isLoading={isCategoriesLoading}
            onEdit={(cat) => {
              setEditingCategory(cat);
              setIsCategoryFormOpen(true);
            }}
            onToggleStatus={handleToggleCategoryStatus}
            onDelete={handleDeleteCategory}
          />
        </div>
      )}

      {/* Tab 3: Business Sections */}
      {activeTab === 'sections' && (
        <div className="space-y-4">
          <SectionsList
            sections={sections}
            isLoading={isSectionsLoading}
            onEdit={(sec) => {
              setEditingSection(sec);
              setIsSectionFormOpen(true);
            }}
          />
        </div>
      )}

      {/* Modals & Dialogs */}
      <ServiceFormDialog
        isOpen={isServiceFormOpen}
        onClose={() => {
          setIsServiceFormOpen(false);
          setEditingService(null);
        }}
        onSuccess={handleRefreshAll}
        service={editingService}
        sections={sections}
        categories={allCategories}
      />

      <ServiceDetailsDialog
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setDetailsService(null);
        }}
        service={detailsService}
        onEdit={(s) => {
          setEditingService(s);
          setIsServiceFormOpen(true);
        }}
        onAdjustPrice={(s) => {
          setPricingService(s);
          setIsPriceDialogOpen(true);
        }}
        onToggleStatus={(s) => {
          setStatusService(s);
          setIsStatusDialogOpen(true);
        }}
        onDeleteService={handleDeleteService}
        onImageUpdated={handleRefreshAll}
      />

      <ServicePriceDialog
        isOpen={isPriceDialogOpen}
        onClose={() => {
          setIsPriceDialogOpen(false);
          setPricingService(null);
        }}
        onSuccess={handleRefreshAll}
        service={pricingService}
      />

      <ServiceStatusDialog
        isOpen={isStatusDialogOpen}
        onClose={() => {
          setIsStatusDialogOpen(false);
          setStatusService(null);
        }}
        onSuccess={handleRefreshAll}
        service={statusService}
      />

      <ServiceCategoryFormDialog
        isOpen={isCategoryFormOpen}
        onClose={() => {
          setIsCategoryFormOpen(false);
          setEditingCategory(null);
        }}
        onSuccess={() => {
          refetchCategories();
          refetchSections();
        }}
        category={editingCategory}
        sections={sections}
      />

      <SectionFormDialog
        isOpen={isSectionFormOpen}
        onClose={() => {
          setIsSectionFormOpen(false);
          setEditingSection(null);
        }}
        onSuccess={() => {
          refetchSections();
          refetchServices();
        }}
        section={editingSection}
      />

      {/* Services Excel Import Dialog */}
      <ExcelImportDialog
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onSuccess={handleRefreshAll}
        defaultType="services"
        allowedTypes={['services', 'pos-bills']}
        title="Import Services Catalog"
        description="Upload SERVICES.xlsx (or POS billing export) to populate salon services, categories, durations, and prices."
      />
    </div>
  );
};
