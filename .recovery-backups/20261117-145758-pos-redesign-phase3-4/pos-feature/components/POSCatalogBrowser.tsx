import * as React from 'react';
import { Search, Scissors, Lock, Clock, Plus, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';
import { useServiceCategoriesControllerFindAll } from '@/generated/api/service-categories/service-categories';
import { useServicesControllerFindAll } from '@/generated/api/services/services';
import type { ServiceResponseDto } from '@/generated/api/model';

interface POSCatalogBrowserProps {
  onAddService: (service: ServiceResponseDto) => void;
}

export const POSCatalogBrowser: React.FC<POSCatalogBrowserProps> = ({ onAddService }) => {
  const [selectedSectionCode, setSelectedSectionCode] = React.useState<string>('GENTS');
  const [selectedCategoryId, setSelectedCategoryId] = React.useState<string>('ALL');
  const [searchQuery, setSearchQuery] = React.useState<string>('');

  // 1. Fetch Sections
  const { data: sectionsData, isLoading: isSectionsLoading } = useSectionsControllerFindAll();
  const sections = Array.isArray(sectionsData)
    ? sectionsData
    : (sectionsData as any)?.data || [];

  const currentSection = sections.find((s: any) => s.code === selectedSectionCode);

  // Auto-select first available non-retail section if selectedSectionCode is not found
  React.useEffect(() => {
    if (sections.length > 0 && !currentSection) {
      const firstServiceSection = sections.find((s: any) => s.code !== 'RETAIL');
      if (firstServiceSection) {
        setSelectedSectionCode(firstServiceSection.code);
      }
    }
  }, [sections, currentSection]);

  // 2. Fetch Categories for current section
  const { data: categoriesData } = useServiceCategoriesControllerFindAll(
    {
      sectionId: currentSection?.id,
      isActive: true,
    },
    {
      query: {
        enabled: Boolean(currentSection?.id) && selectedSectionCode !== 'RETAIL',
      },
    },
  );
  const allCategories: any[] = Array.isArray(categoriesData)
    ? categoriesData
    : (categoriesData as any)?.items ||
      (categoriesData as any)?.data?.items ||
      (categoriesData as any)?.data ||
      [];

  const sectionCategories = allCategories.filter(
    (c: any) => (!currentSection?.id || c.sectionId === currentSection.id) && c.isActive !== false,
  );

  // Reset category filter when section changes
  React.useEffect(() => {
    setSelectedCategoryId('ALL');
  }, [selectedSectionCode]);

  // 3. Fetch Services
  const { data: servicesData, isLoading: isServicesLoading } = useServicesControllerFindAll(
    {
      sectionId: currentSection?.id,
      isActive: true,
      limit: 100,
    },
    {
      query: {
        enabled: Boolean(currentSection?.id) && selectedSectionCode !== 'RETAIL',
      },
    },
  );
  const allServices: ServiceResponseDto[] = Array.isArray(servicesData)
    ? servicesData
    : (servicesData as any)?.items ||
      (servicesData as any)?.data?.items ||
      (servicesData as any)?.data ||
      [];

  // Filter services by section, category, search, and active status
  const filteredServices = React.useMemo(() => {
    if (selectedSectionCode === 'RETAIL') return [];

    return allServices.filter((s) => {
      if (currentSection?.id && s.sectionId && s.sectionId !== currentSection.id) return false;
      if (s.isActive === false) return false;
      if (selectedCategoryId !== 'ALL' && s.categoryId !== selectedCategoryId) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = s.name?.toLowerCase().includes(q);
        const matchesCode = s.serviceCode?.toLowerCase().includes(q);
        return matchesName || matchesCode;
      }

      return true;
    });
  }, [allServices, currentSection?.id, selectedSectionCode, selectedCategoryId, searchQuery]);

  return (
    <div className="flex flex-col h-full bg-[#FFFCFE] rounded-3xl border border-[#EBDDE8] shadow-sm overflow-hidden">
      {/* 1. Canonical Section Tabs: Centered elegant tabs matching reference */}
      <div className="border-b border-[#EBDDE8] bg-[#F6EAF2]/40 p-2.5 shrink-0 flex items-center justify-center">
        <div className="flex items-center justify-center gap-2.5 overflow-x-auto pb-1 sm:pb-0 max-w-full">
          {sections.map((sec: any) => {
            const isSelected = sec.code === selectedSectionCode;
            const isRetail = sec.code === 'RETAIL';

            return (
              <button
                key={sec.code}
                type="button"
                onClick={() => setSelectedSectionCode(sec.code)}
                className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-bold transition-all whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#70204F] text-white shadow-xs'
                    : 'bg-white text-[#281B2A] hover:bg-[#F6EAF2]/60 border border-[#EBDDE8]'
                }`}
              >
                {isRetail ? (
                  <Tag size={13} className={isSelected ? 'text-pink-200' : 'text-[#70204F]'} />
                ) : (
                  <Scissors size={13} className={isSelected ? 'text-pink-200' : 'text-[#70204F]'} />
                )}
                <span>{sec.name}</span>
                {isRetail && (
                  <span className="text-[10px] bg-amber-500 text-white px-1.5 py-0.2 rounded font-semibold ml-0.5">
                    Inventory
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* RETAIL SECTION DISABLED NOTICE */}
      {selectedSectionCode === 'RETAIL' ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#F6EAF2]/20">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 mb-3">
            <Lock size={26} />
          </div>
          <h3 className="text-base font-bold text-[#281B2A]">Retail Sales Disabled</h3>
          <p className="mt-1.5 text-xs text-[#85778A] max-w-md leading-relaxed">
            In accordance with approved business rules, physical product checkout and barcode scanning remain disabled until the SKU Product Master, Inventory, and Goods Receiving (GRN) modules are implemented.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium">
            <span>Service billing operates under Gents, Ladies, and Weddings</span>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          {/* 2. Search & Category Filters matching reference layout */}
          <div className="p-3 border-b border-[#EBDDE8] space-y-2.5 bg-white shrink-0">
            {/* Search row with attached pill badge */}
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#70204F] text-white text-xs font-bold shrink-0 shadow-2xs">
                <Scissors size={12} className="text-pink-200" />
                <span>Services</span>
                <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-semibold">
                  {filteredServices.length}
                </span>
              </div>
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85778A]"
                />
                <input
                  type="text"
                  placeholder="Search services..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#F6EAF2]/30 border border-[#EBDDE8] rounded-full placeholder-[#85778A] focus:outline-none focus:ring-1 focus:ring-[#70204F] focus:bg-white transition-all shadow-2xs"
                />
              </div>
            </div>

            {/* Category pills */}
            <div className="flex items-center justify-between gap-1.5 text-xs pt-0.5">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId('ALL')}
                  className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                    selectedCategoryId === 'ALL'
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : 'bg-white text-[#281B2A] hover:bg-[#F6EAF2] border border-[#EBDDE8]'
                  }`}
                >
                  All
                </button>
                {sectionCategories.map((cat: any) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className={`px-3.5 py-1 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                      selectedCategoryId === cat.id
                        ? 'bg-[#70204F] text-white shadow-xs'
                        : 'bg-white text-[#281B2A] hover:bg-[#F6EAF2] border border-[#EBDDE8]'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* View layout icons */}
              <div className="flex items-center gap-1 shrink-0 text-[#85778A] pl-2 border-l border-[#EBDDE8]">
                <div className="p-1 rounded-lg bg-[#70204F] text-white">
                  <span className="text-[11px] font-bold block leading-none px-0.5">⊞</span>
                </div>
                <div className="p-1 rounded-lg text-[#85778A] hover:text-[#281B2A] hover:bg-[#F6EAF2] cursor-pointer">
                  <span className="text-[11px] font-bold block leading-none px-0.5">☰</span>
                </div>
              </div>
            </div>

            {/* Subheading row */}
            <div className="flex items-center justify-between px-1 pt-0.5 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="h-3.5 w-1 bg-[#70204F] rounded-full inline-block" />
                <h3 className="font-extrabold text-[#281B2A] text-sm">Services</h3>
              </div>
              <span className="text-xs text-[#85778A] font-semibold">{filteredServices.length} items</span>
            </div>
          </div>

          {/* 3. Services Grid: 1-col on mobile, 2-col on tablet/small laptop, 3-col on large laptop */}
          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
            {isServicesLoading || isSectionsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2.5">
                {[...Array(9)].map((_, i) => (
                  <div key={i} className="h-[95px] sm:h-[105px] rounded-2xl bg-[#F6EAF2]/40 animate-pulse border border-[#EBDDE8]" />
                ))}
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center">
                <Tag size={24} className="text-[#85778A] mb-2" />
                <p className="text-xs font-semibold text-[#281B2A]">No active services found</p>
                <p className="text-[11px] text-[#85778A] mt-0.5">
                  Try adjusting your category selection or search keywords
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2 sm:gap-2.5 auto-rows-max">
                {filteredServices.map((svc) => (
                  <div
                    key={svc.id}
                    className="min-h-[96px] sm:h-[105px] flex items-center gap-2.5 p-2 sm:p-2.5 rounded-2xl border border-[#EBDDE8] hover:border-[#70204F] hover:shadow-xs transition-all bg-white group cursor-pointer"
                    onClick={() => onAddService(svc)}
                  >
                    {/* Left Hairstyle Avatar Image / Placeholder */}
                    <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-[#F6EAF2] to-[#ECCFE2] overflow-hidden shrink-0 flex items-center justify-center text-[#70204F] font-bold text-xs shadow-2xs border border-[#EBDDE8]">
                      {(svc as any).imageUrl ? (
                        <img
                          src={(svc as any).imageUrl}
                          alt={svc.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Scissors size={20} className="text-[#70204F] opacity-70" />
                      )}
                    </div>

                    {/* Right details */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between h-full py-0.5">
                      <div>
                        <h4 className="text-xs font-bold text-[#281B2A] group-hover:text-[#70204F] truncate">
                          {svc.name}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[10px] text-[#85778A] font-medium mt-0.5">
                          <span className="font-mono text-[#85778A] bg-[#F6EAF2]/60 border border-[#EBDDE8] px-1 py-0.2 rounded text-[9px]">
                            {svc.serviceCode}
                          </span>
                          {svc.durationMinutes && (
                            <span className="flex items-center gap-0.5 text-[#85778A]">
                              <Clock size={10} className="text-[#70204F]" />
                              <span>{svc.durationMinutes}m</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="pt-1 flex items-center justify-between">
                        {/* Purple / Plum price */}
                        <div className="text-xs font-extrabold text-[#70204F] font-mono">
                          LKR {Number(svc.price).toLocaleString('en-US', { minimumFractionDigits: 0 })}
                        </div>

                        {/* Blush circular add button with plum icon */}
                        <Button
                          size="sm"
                          aria-label="Add"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddService(svc);
                          }}
                          className="h-6 w-6 rounded-full p-0 flex items-center justify-center bg-[#F6EAF2] hover:bg-[#70204F] text-[#70204F] hover:text-white border border-[#EBDDE8] shadow-2xs transition-colors shrink-0"
                        >
                          <Plus size={13} />
                          <span className="sr-only">Add</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
