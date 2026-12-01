import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Loader2, User, Calendar, Scissors, ChevronRight } from 'lucide-react';
import { customAxiosInstance } from '@/lib/axios';

interface GlobalSearchItem {
  id: string;
  customerCode?: string;
  fullName?: string;
  mobileNumber?: string;
  appointmentNumber?: string;
  customerName?: string;
  appointmentDate?: string;
  status?: string;
  serviceCode?: string;
  name?: string;
  price?: string;
  sectionName?: string;
}

interface GlobalSearchResponse {
  customers: GlobalSearchItem[];
  appointments: GlobalSearchItem[];
  services: GlobalSearchItem[];
}

export const GlobalSearchBar: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = React.useState('');
  const [results, setResults] = React.useState<GlobalSearchResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isOpen, setIsOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Keyboard shortcut CMD+K or CTRL+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      }
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside listener
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced query
  React.useEffect(() => {
    if (!searchTerm || searchTerm.trim().length < 2) {
      setResults(null);
      setIsLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await customAxiosInstance<GlobalSearchResponse>({
          url: '/api/v1/dashboard/search',
          method: 'GET',
          params: { q: searchTerm.trim() },
        });
        const data = (res as any)?.data || res;
        setResults(data);
        setIsOpen(true);
      } catch {
        setResults({ customers: [], appointments: [], services: [] });
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleSelect = (path: string) => {
    setIsOpen(false);
    setSearchTerm('');
    navigate(path);
  };

  const hasAnyResults =
    results &&
    (results.customers.length > 0 ||
      results.appointments.length > 0 ||
      results.services.length > 0);

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#85778A]">
          <Search size={15} />
        </div>
        <input
          ref={inputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          onFocus={() => {
            if (results) setIsOpen(true);
          }}
          placeholder="Search customers, bookings, services..."
          className="w-full pl-9 pr-12 py-1.5 rounded-full border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] placeholder:text-[#85778A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] shadow-2xs hover:border-[#DCB0CC] transition-all"
        />
        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
          {isLoading ? (
            <Loader2 size={13} className="animate-spin text-[#70204F]" />
          ) : (
            <span className="text-[10px] font-mono text-[#85778A] bg-[#F6EAF2] border border-[#EBDDE8] px-1.5 py-0.5 rounded font-semibold">
              ⌘ K
            </span>
          )}
        </div>
      </div>

      {/* Dropdown Results */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-2 z-50 rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-100 max-h-[70vh] overflow-y-auto">
          {isLoading && !results && (
            <div className="p-4 text-center text-xs text-slate-500">Searching records...</div>
          )}

          {!isLoading && results && !hasAnyResults && (
            <div className="p-4 text-center text-xs text-slate-500">
              No matching records found for "{searchTerm}".
            </div>
          )}

          {results && hasAnyResults && (
            <div className="space-y-3">
              {/* Customers Section */}
              {results.customers.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <User size={12} className="text-[#70204F]" />
                    <span>Customers ({results.customers.length})</span>
                  </div>
                  <div className="space-y-0.5">
                    {results.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelect('/customers')}
                        className="w-full text-left flex items-center justify-between p-2 rounded-xl hover:bg-[#F6EAF2]/60 transition-colors text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{c.fullName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {c.customerCode} • {c.mobileNumber}
                          </div>
                        </div>
                        <ChevronRight size={14} className="text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Appointments Section */}
              {results.appointments.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Calendar size={12} className="text-[#70204F]" />
                    <span>Appointments ({results.appointments.length})</span>
                  </div>
                  <div className="space-y-0.5">
                    {results.appointments.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleSelect('/appointments')}
                        className="w-full text-left flex items-center justify-between p-2 rounded-xl hover:bg-[#F6EAF2]/60 transition-colors text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">
                            {a.appointmentNumber} — {a.customerName}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {a.appointmentDate} • Status: {a.status}
                          </div>
                        </div>
                        <ChevronRight size={14} className="text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Services Section */}
              {results.services.length > 0 && (
                <div>
                  <div className="flex items-center gap-1.5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Scissors size={12} className="text-[#70204F]" />
                    <span>Salon Services ({results.services.length})</span>
                  </div>
                  <div className="space-y-0.5">
                    {results.services.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelect('/services')}
                        className="w-full text-left flex items-center justify-between p-2 rounded-xl hover:bg-[#F6EAF2]/60 transition-colors text-xs"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {s.serviceCode} • LKR {s.price} {s.sectionName ? `(${s.sectionName})` : ''}
                          </div>
                        </div>
                        <ChevronRight size={14} className="text-slate-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

