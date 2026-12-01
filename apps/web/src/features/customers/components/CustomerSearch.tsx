import * as React from 'react';
import { Search, Phone, UserPlus, Users, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import type { CustomerLookupItemDto } from '@/generated/api/model';

interface CustomerSearchProps {
  onSelectCustomer: (customer: CustomerLookupItemDto) => void;
  onCreateInline?: (queryText: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  /** Overlay dropdown (default) or stacked list below input (better inside small modals). */
  dropdownLayout?: 'overlay' | 'inline';
  onDropdownOpenChange?: (open: boolean) => void;
}

export const CustomerSearch: React.FC<CustomerSearchProps> = ({
  onSelectCustomer,
  onCreateInline,
  placeholder = 'Lookup customer by mobile number or name...',
  className = '',
  autoFocus = false,
  dropdownLayout = 'overlay',
  onDropdownOpenChange,
}) => {
  const [searchTerm, setSearchTerm] = React.useState('');
  const [results, setResults] = React.useState<CustomerLookupItemDto[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);

  const containerRef = React.useRef<HTMLDivElement>(null);

  const setDropdownOpen = React.useCallback(
    (open: boolean) => {
      setIsOpen(open);
      onDropdownOpenChange?.(open);
    },
    [onDropdownOpenChange],
  );

  // Close dropdown on outside click
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownLayout === 'overlay') {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
    return undefined;
  }, [dropdownLayout, setDropdownOpen]);

  // Debounced search query
  React.useEffect(() => {
    if (!searchTerm || searchTerm.trim().length < 2) {
      setResults([]);
      setIsLoading(false);
      setDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const matches = await customAxiosInstance<CustomerLookupItemDto[]>({
          url: '/api/v1/customers/lookup',
          method: 'GET',
          params: { search: searchTerm.trim() },
        });

        const list = Array.isArray(matches) ? matches : (matches as any)?.data || [];
        setResults(list);
        setDropdownOpen(true);
      } catch {
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm, setDropdownOpen]);

  const handleSelect = (customer: CustomerLookupItemDto) => {
    onSelectCustomer(customer);
    setSearchTerm('');
    setDropdownOpen(false);
  };

  const resultsPanel = isOpen ? (
    <div
      className={
        dropdownLayout === 'inline'
          ? 'mt-3 min-h-[min(52vh,420px)] max-h-[min(52vh,420px)] flex-1 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xs dark:border-[#3D2444] dark:bg-[#26172A]'
          : 'absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl'
      }
    >
      {results.length > 0 ? (
        <div className="space-y-1">
          <div className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Matching Customers ({results.length})
          </div>
          {results.map((cust) => (
            <button
              key={cust.id}
              type="button"
              onClick={() => handleSelect(cust)}
              className={
                dropdownLayout === 'inline'
                  ? 'flex w-full min-h-[56px] items-center justify-between rounded-xl border border-transparent px-3 py-2.5 text-left transition-colors hover:border-[#EBDDE8] hover:bg-[#FAF8FA] dark:hover:border-[#3D2444] dark:hover:bg-[#331E38]'
                  : 'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-50'
              }
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-[#FAF0F5]">{cust.fullName}</span>
                  <span className="font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded dark:bg-[#3D2444] dark:text-[#A895A5]">
                    {cust.customerCode}
                  </span>
                  {cust.hasSharedPhone && (
                    <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded font-medium">
                      <Users size={10} /> Shared Phone
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-[#C9B8C4]">
                  <Phone size={11} className="text-slate-400" />
                  <span className="font-medium">{cust.mobileNumber}</span>
                  <span className="text-slate-400 font-mono text-[11px]">({cust.normalizedMobileNumber})</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-4 text-center">
          <p className="text-xs text-slate-500">No registered customer matches &quot;{searchTerm}&quot;</p>
          {onCreateInline && (
            <Button
              size="sm"
              onClick={() => {
                setDropdownOpen(false);
                onCreateInline(searchTerm);
              }}
              className="mt-2.5 gap-1.5 text-xs"
            >
              <UserPlus size={13} />
              <span>Register Inline</span>
            </Button>
          )}
        </div>
      )}
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className={`w-full ${dropdownLayout === 'inline' ? 'flex min-h-0 flex-1 flex-col' : 'relative'} ${className}`}
    >
      <div className="relative">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => {
            if (results.length > 0) setDropdownOpen(true);
          }}
          placeholder={placeholder}
          autoFocus={autoFocus}
          className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#70204F] focus:outline-hidden shadow-xs dark:border-[#3D2444] dark:bg-[#26172A] dark:text-[#FAF0F5]"
        />
        {isLoading && (
          <Loader2
            size={16}
            className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-slate-400"
          />
        )}
      </div>

      {resultsPanel}
    </div>
  );
};

