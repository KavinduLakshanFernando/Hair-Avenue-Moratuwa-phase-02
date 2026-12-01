import * as React from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface VoucherSectionItem {
  id: string;
  name: string;
}

interface VoucherSectionMultiSelectProps {
  sections: VoucherSectionItem[];
  selectedSectionIds: string[];
  onChange: (ids: string[]) => void;
  className?: string;
}

export const VoucherSectionMultiSelect: React.FC<VoucherSectionMultiSelectProps> = ({
  sections,
  selectedSectionIds,
  onChange,
  className = '',
}) => {
  const [isOpen, setIsOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const summary = React.useMemo(() => {
    if (selectedSectionIds.length === 0) {
      return 'All Salon Sections (Default)';
    }
    if (selectedSectionIds.length === sections.length && sections.length > 0) {
      return `All Sections Selected (${sections.length})`;
    }
    const names = sections
      .filter((s) => selectedSectionIds.includes(s.id))
      .map((s) => s.name);
    if (names.length === 1) {
      return `${names[0]} Section`;
    }
    return `${names.length} Sections (${names.join(', ')})`;
  }, [selectedSectionIds, sections]);

  const handleToggle = (id: string) => {
    if (selectedSectionIds.includes(id)) {
      onChange(selectedSectionIds.filter((item) => item !== id));
    } else {
      onChange([...selectedSectionIds, id]);
    }
  };

  const handleSelectAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(sections.map((s) => s.id));
  };

  const handleClearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <button
        type="button"
        data-testid="section-multiselect-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs text-left focus:outline-none focus:ring-2 focus:ring-[#70204F] transition-all hover:border-stone-300"
      >
        <span className={`truncate mr-2 ${selectedSectionIds.length > 0 ? 'font-bold text-[#70204F]' : 'text-stone-700'}`}>
          {summary}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedSectionIds.length > 0 && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClearAll}
              onKeyDown={(e) => e.key === 'Enter' && handleClearAll(e as any)}
              className="text-[10px] text-stone-400 hover:text-stone-700 font-medium px-1.5 py-0.5 rounded hover:bg-stone-100"
              title="Reset to all sections"
            >
              Clear
            </span>
          )}
          <ChevronDown
            size={14}
            className={`text-stone-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-stone-600' : ''}`}
          />
        </div>
      </button>

      {isOpen && (
        <div
          data-testid="section-multiselect-popover"
          className="absolute left-0 right-0 top-full mt-1.5 z-50 bg-white border border-stone-200 rounded-xl shadow-xl p-2 max-h-52 overflow-y-auto space-y-1 text-xs"
        >
          <div className="flex items-center justify-between px-2 py-1 border-b border-stone-100 text-[11px] text-stone-500 font-medium">
            <span>Select applicable sections</span>
            <div className="flex items-center gap-2 text-[10px]">
              <button
                type="button"
                onClick={handleSelectAll}
                className="text-[#70204F] hover:underline font-semibold"
              >
                Select All
              </button>
              <span className="text-stone-300">•</span>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-stone-500 hover:underline font-semibold"
              >
                Clear (All)
              </button>
            </div>
          </div>

          <div className="pt-1 space-y-0.5">
            {sections.map((sec) => {
              const isChecked = selectedSectionIds.includes(sec.id);
              return (
                <label
                  key={sec.id}
                  className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer select-none transition-colors ${
                    isChecked
                      ? 'bg-[#70204F]/10 text-[#70204F] font-semibold'
                      : 'hover:bg-stone-50 text-stone-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => handleToggle(sec.id)}
                    className="h-3.5 w-3.5 rounded border-stone-300 text-[#70204F] focus:ring-[#70204F]"
                  />
                  <span className="flex-1">{sec.name}</span>
                  {isChecked && <Check size={13} className="text-[#70204F] shrink-0" />}
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
