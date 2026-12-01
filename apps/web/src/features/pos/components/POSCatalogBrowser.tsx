import * as React from 'react';
import { Search, Clock, Package, Scissors } from 'lucide-react';
import { ServiceThumb } from './ServiceThumb';
import { CashierPortalBackButton } from './CashierPortalBackButton';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useServiceCategoriesControllerFindAll } from '@/generated/api/service-categories/service-categories';
import { useServicesControllerFindAll } from '@/generated/api/services/services';
import { useProductCategoriesControllerFindAll } from '@/generated/api/retail-product-categories/retail-product-categories';
import { useProductsControllerFindAll } from '@/generated/api/retail-products/retail-products';
import type { ProductResponseDto, ServiceResponseDto } from '@/generated/api/model';

type CatalogTab = 'SERVICES' | 'PACKAGES' | 'PRODUCTS';

interface POSCatalogBrowserProps {
  /** Active catalog (which services load) */
  sectionCode: string;
  /** Main POS billing context — unchanged when switching catalog tabs */
  billingSectionCode?: string;
  onAddService: (service: ServiceResponseDto) => void;
  onAddProduct?: (product: ProductResponseDto) => void;
  onRequestChangeSection?: () => void;
  catalogSectionCode?: string;
  onCatalogSectionChange?: (code: 'GENTS' | 'LADIES') => void;
  onSectionSwitch?: (code: 'GENTS' | 'LADIES' | 'RETAIL') => void;
}

function normalizeList<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const obj = data as { items?: T[]; data?: T[] | { items?: T[] } };
  if (Array.isArray(obj?.items)) return obj.items;
  if (Array.isArray(obj?.data)) return obj.data;
  if (obj?.data && typeof obj.data === 'object' && Array.isArray((obj.data as { items?: T[] }).items)) {
    return (obj.data as { items: T[] }).items;
  }
  return [];
}

export const POSCatalogBrowser: React.FC<POSCatalogBrowserProps> = ({
  sectionCode,
  billingSectionCode: _billingSectionCode,
  onAddService,
  onAddProduct,
  onRequestChangeSection,
  catalogSectionCode,
  onCatalogSectionChange,
  onSectionSwitch,
}) => {
  const isRetailSection = sectionCode === 'RETAIL';
  const [catalogTab, setCatalogTab] = React.useState<CatalogTab>(isRetailSection ? 'PRODUCTS' : 'SERVICES');
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  const { data: sectionsData, isLoading: isSectionsLoading } = useSectionsControllerFindAll();
  const sections = normalizeList<{ id: string; code: string; name: string }>(sectionsData);
  const currentSection = sections.find((s) => s.code === sectionCode);

  const showServices = catalogTab === 'SERVICES' && !isRetailSection;
  const showProducts = catalogTab === 'PRODUCTS';
  const showPackages = catalogTab === 'PACKAGES';

  const { data: categoriesData } = useServiceCategoriesControllerFindAll(
    { sectionId: currentSection?.id, isActive: true },
    { query: { enabled: Boolean(currentSection?.id) && showServices } },
  );
  const sectionCategories = normalizeList<{ id: string; name: string; sectionId?: string; isActive?: boolean }>(
    categoriesData,
  ).filter((c) => (!currentSection?.id || c.sectionId === currentSection.id) && c.isActive !== false);

  const { data: productCategoriesData } = useProductCategoriesControllerFindAll(
    { isActive: true },
    { query: { enabled: showProducts } },
  );
  const productCategories = normalizeList<{ id: string; name: string; isActive?: boolean }>(productCategoriesData).filter(
    (c) => c.isActive !== false,
  );

  const { data: servicesData, isLoading: isServicesLoading } = useServicesControllerFindAll(
    { sectionId: currentSection?.id, isActive: true, limit: 100 },
    { query: { enabled: Boolean(currentSection?.id) && showServices } },
  );
  const allServices = normalizeList<ServiceResponseDto>(servicesData);

  const { data: productsData, isLoading: isProductsLoading } = useProductsControllerFindAll(
    { isActive: true, limit: 100, search: searchQuery.trim() || undefined },
    { query: { enabled: showProducts } },
  );
  const allProducts = normalizeList<ProductResponseDto>(productsData);

  React.useEffect(() => {
    setCatalogTab(isRetailSection ? 'PRODUCTS' : 'SERVICES');
    setSelectedCategoryId('ALL');
    setSearchQuery('');
  }, [sectionCode, isRetailSection]);

  React.useEffect(() => {
    setSelectedCategoryId('ALL');
  }, [catalogTab]);

  const filteredServices = React.useMemo(() => {
    return allServices.filter((s) => {
      if (currentSection?.id && s.sectionId && s.sectionId !== currentSection.id) return false;
      if (s.isActive === false) return false;
      if (selectedCategoryId !== 'ALL' && s.categoryId !== selectedCategoryId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return s.name?.toLowerCase().includes(q) || s.serviceCode?.toLowerCase().includes(q);
      }
      return true;
    });
  }, [allServices, currentSection?.id, selectedCategoryId, searchQuery]);

  const filteredProducts = React.useMemo(() => {
    return allProducts.filter((p) => {
      if (p.isActive === false) return false;
      if (selectedCategoryId !== 'ALL' && p.category?.id !== selectedCategoryId) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [allProducts, selectedCategoryId, searchQuery]);

  const categories = showProducts ? productCategories : sectionCategories;
  const isLoading =
    isSectionsLoading ||
    (showServices && isServicesLoading) ||
    (showProducts && isProductsLoading);

  const categoryCount = (catId: string) => {
    if (showProducts) {
      return allProducts.filter((p) => {
        if (p.isActive === false) return false;
        if (catId !== 'ALL' && p.category?.id !== catId) return false;
        return true;
      }).length;
    }
    return allServices.filter((s) => {
      if (currentSection?.id && s.sectionId && s.sectionId !== currentSection.id) return false;
      if (s.isActive === false) return false;
      if (catId !== 'ALL' && s.categoryId !== catId) return false;
      return true;
    }).length;
  };

  const activeSection = catalogSectionCode || sectionCode;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-[24px] border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#1B111E] p-3 shadow-xs min-[1366px]:p-4">
      {onRequestChangeSection ? (
        <div className="mb-2 flex shrink-0 justify-start">
          <CashierPortalBackButton onClick={onRequestChangeSection} />
        </div>
      ) : null}

      {/* 1. Section Switcher Pills Matching Reference Image 2: [ Gents ] [ Ladies ] [ Retail ] */}
      <div className="mb-3 flex shrink-0 items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (onSectionSwitch) onSectionSwitch('GENTS');
            else if (onCatalogSectionChange) onCatalogSectionChange('GENTS');
          }}
          className={`rounded-full px-7 py-2 text-xs sm:text-sm font-extrabold transition-all shadow-xs ${
            activeSection === 'GENTS'
              ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white shadow-sm ring-2 ring-[#70204F]/20 dark:ring-[#9C2C6E]/30'
              : 'border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] text-[#281B2A] dark:text-[#FAF0F5] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]'
          }`}
        >
          Gents
        </button>

        <button
          type="button"
          onClick={() => {
            if (onSectionSwitch) onSectionSwitch('LADIES');
            else if (onCatalogSectionChange) onCatalogSectionChange('LADIES');
          }}
          className={`rounded-full px-7 py-2 text-xs sm:text-sm font-extrabold transition-all shadow-xs ${
            activeSection === 'LADIES'
              ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white shadow-sm ring-2 ring-[#70204F]/20 dark:ring-[#9C2C6E]/30'
              : 'border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] text-[#281B2A] dark:text-[#FAF0F5] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]'
          }`}
        >
          Ladies
        </button>

        <button
          type="button"
          onClick={() => {
            if (onSectionSwitch) onSectionSwitch('RETAIL');
            else setCatalogTab('PRODUCTS');
          }}
          className={`rounded-full px-7 py-2 text-xs sm:text-sm font-extrabold transition-all shadow-xs ${
            activeSection === 'RETAIL' || catalogTab === 'PRODUCTS'
              ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white shadow-sm ring-2 ring-[#70204F]/20 dark:ring-[#9C2C6E]/30'
              : 'border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] text-[#281B2A] dark:text-[#FAF0F5] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]'
          }`}
        >
          Retail
        </button>

      </div>

      {/* 2. Search Input Matching Reference Image 2: "Search services, packages or products..." */}
      <div className="relative mb-3 shrink-0">
        <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[#85778A]" />
        <input
          type="search"
          placeholder="Search services, packages or products..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full rounded-full border border-[#EBDDE8] dark:border-[#3D2444] bg-white dark:bg-[#26172A] py-2.5 pl-11 pr-4 text-xs sm:text-sm text-[#281B2A] dark:text-[#FAF0F5] placeholder:text-gray-400 dark:placeholder:text-[#85778A] focus:border-[#70204F] dark:focus:border-[#9C2C6E] focus:outline-none focus:ring-1 focus:ring-[#70204F]/20 shadow-2xs"
        />
      </div>

      {/* 3. Subcategories Pills (if any) */}
      {!showPackages && categories.length > 0 && (
        <div className="mb-3 flex shrink-0 gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('ALL')}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
              selectedCategoryId === 'ALL'
                ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white'
                : 'border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF5F8]/60 dark:bg-[#26172A] text-[#4B5563] dark:text-[#D1C5CF] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]'
            }`}
          >
            All ({categoryCount('ALL')})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold transition-colors ${
                selectedCategoryId === cat.id
                  ? 'bg-[#70204F] dark:bg-[#9C2C6E] text-white'
                  : 'border border-[#EBDDE8] dark:border-[#3D2444] bg-[#FAF5F8]/60 dark:bg-[#26172A] text-[#4B5563] dark:text-[#D1C5CF] hover:bg-[#FAF5F8] dark:hover:bg-[#331E38]'
              }`}
            >
              {cat.name} ({categoryCount(cat.id)})
            </button>
          ))}
        </div>
      )}

      {/* 4. Service / Product Cards Grid Matching Reference Image 2 */}
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        {showPackages ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D1D5DB] bg-[#FAF5F8]/30 py-16 text-center">
            <Package size={32} className="text-[#9CA3AF]" />
            <p className="mt-2 text-sm font-extrabold text-[#111827]">Service packages</p>
            <p className="mt-1 max-w-xs text-xs text-[#6B7280]">Package bundles will appear here when configured in the system.</p>
          </div>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 min-[1280px]:grid-cols-3 gap-3">
            {[...Array(9)].map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-gray-100" />
            ))}
          </div>
        ) : showProducts ? (
          filteredProducts.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#6B7280]">No active products found.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 min-[1280px]:grid-cols-3 gap-3">
              {filteredProducts.map((product) => {
                const outOfStock = product.isOutOfStock || product.currentStock <= 0;
                return (
                  <div
                    key={product.id}
                    role="button"
                    tabIndex={outOfStock ? -1 : 0}
                    onClick={() => {
                      if (!outOfStock) onAddProduct?.(product);
                    }}
                    onKeyDown={(e) => {
                      if (outOfStock) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onAddProduct?.(product);
                      }
                    }}
                    className={`group flex cursor-pointer items-center gap-3 rounded-2xl border bg-white dark:bg-[#231627] p-3 shadow-xs hover:border-[#70204F]/40 dark:hover:border-[#9C2C6E] hover:shadow-md transition-all ${
                      outOfStock
                        ? 'border-rose-200 dark:border-rose-900/60 opacity-80 cursor-not-allowed'
                        : 'border-[#F3E8EE] dark:border-[#3D2444]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#FAF5F8] dark:bg-[#2A1B2F] border border-[#F3E8EE] dark:border-[#3D2444] flex items-center justify-center">
                        <ServiceThumb name={product.name} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-bold text-[#281B2A] dark:text-[#FAF0F5] line-clamp-1 group-hover:text-[#70204F] dark:group-hover:text-[#DCB0CC] transition-colors">
                          {product.name}
                        </h4>
                        <p className="text-[10px] text-gray-400 dark:text-[#A895A5] mt-0.5">
                          Stock: {product.currentStock}
                        </p>
                        <p className="text-xs sm:text-sm font-extrabold text-[#281B2A] dark:text-[#FAF0F5] mt-1">
                          LKR {Number(product.sellingPrice).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : filteredServices.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#6B7280] dark:text-[#A895A5]">No active services in this section.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 min-[1280px]:grid-cols-3 gap-3">
            {filteredServices.map((svc) => (
              <div
                key={svc.id}
                role="button"
                tabIndex={0}
                onClick={() => onAddService(svc)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onAddService(svc);
                  }
                }}
                className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-[#F3E8EE] dark:border-[#3D2444] bg-white dark:bg-[#231627] p-3 shadow-xs hover:border-[#70204F]/40 dark:hover:border-[#9C2C6E] hover:shadow-md transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Thumbnail Image or Clean Scissors Placeholder matching Reference Image 2 */}
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#FAF5F8] dark:bg-[#2A1B2F] border border-[#F3E8EE] dark:border-[#3D2444] flex items-center justify-center">
                    {svc.imageUrl ? (
                      <img src={svc.imageUrl} alt={svc.name} className="h-full w-full object-cover" />
                    ) : (
                      <Scissors size={20} className="text-gray-400 dark:text-[#A895A5] stroke-[1.5]" />
                    )}
                  </div>

                  {/* Service Information */}
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-bold text-[#281B2A] dark:text-[#FAF0F5] line-clamp-1 group-hover:text-[#70204F] dark:group-hover:text-[#DCB0CC] transition-colors">
                      {svc.name}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-black dark:text-[#FAF0F5] mt-0.5">
                      <span className="font-mono font-bold">{svc.serviceCode}</span>
                      <span>·</span>
                      <Clock size={12} className="text-black dark:text-[#FAF0F5]" />
                      <span>{svc.durationMinutes || 30} mins</span>
                    </div>
                    <p className="text-xs sm:text-sm font-extrabold text-[#281B2A] dark:text-[#FAF0F5] mt-1">
                      LKR {Number(svc.price).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
};
