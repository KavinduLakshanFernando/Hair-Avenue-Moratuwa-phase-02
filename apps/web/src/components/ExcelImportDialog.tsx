import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Users,
  Package,
  Layers,
  Receipt,
  Scissors,
  Loader2,
  X,
  UserPlus,
  FileDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import { downloadImportTemplate } from '@/lib/importExcelTemplates';

export interface ImportSummary {
  totalRows: number;
  imported: number;
  skipped: number;
  errors: string[];
}

export type ImportType = 'staff' | 'retail' | 'salon-stock' | 'services' | 'pos-bills' | 'customers';

export interface ImportJob {
  id: ImportType;
  title: string;
  description: string;
  endpoint: string;
  expectedFile: string;
  icon: React.ElementType;
}

export const IMPORT_JOBS: Record<ImportType, ImportJob> = {
  customers: {
    id: 'customers',
    title: 'Customer Directory (CSV/Excel)',
    description:
      'Column A = full name, column B = mobile (no header row required). Optional headered sheet with Gender/City. Duplicates skipped by phone.',
    endpoint: '/api/v1/imports/customers',
    expectedFile: 'Hair_Avenue_Customers_Template.xlsx',
    icon: UserPlus,
  },
  staff: {
    id: 'staff',
    title: 'Staff & Stylists Data',
    description: 'Imports Member No, Full Name, Initials, NIC, and Joined/Exit dates directly into Employee Master.',
    endpoint: '/api/v1/imports/staff',
    expectedFile: 'STAFF DETAILS.xlsx',
    icon: Users,
  },
  retail: {
    id: 'retail',
    title: 'Retail Products Catalog',
    description: 'Imports retail aftercare products with cost, selling prices & stock balance.',
    endpoint: '/api/v1/imports/retail-stock',
    expectedFile: 'RETAIL STOCK LIST.xlsx',
    icon: Package,
  },
  'salon-stock': {
    id: 'salon-stock',
    title: 'Color Tubes & Salon Supplies',
    description: 'Imports color shades (with brand & code) and internal consumables as SALON_USE stock.',
    endpoint: '/api/v1/imports/salon-stock',
    expectedFile: 'COLOR STOCK LIST.xlsx / GENERAL STOCK.xlsx',
    icon: Layers,
  },
  services: {
    id: 'services',
    title: 'Salon Services Catalog',
    description: 'Imports service names, prices, durations, codes, and sections (Gents / Ladies).',
    endpoint: '/api/v1/imports/services',
    expectedFile: 'SERVICES.xlsx',
    icon: Scissors,
  },
  'pos-bills': {
    id: 'pos-bills',
    title: 'POS Bills, Services & Customers',
    description: 'Auto-extracts Services (Gents/Ladies), deduplicates Customers by Phone, and saves Invoices.',
    endpoint: '/api/v1/imports/pos-bills',
    expectedFile: 'POS AUG FULL MONTH BILL.xlsx',
    icon: Receipt,
  },
};

interface ExcelImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  defaultType?: ImportType;
  allowedTypes?: ImportType[];
  title?: string;
  description?: string;
}

export const ExcelImportDialog: React.FC<ExcelImportDialogProps> = ({
  isOpen,
  onClose,
  onSuccess,
  defaultType = 'staff',
  allowedTypes,
  title,
  description,
}) => {
  const jobsToDisplay = React.useMemo(() => {
    if (!allowedTypes || allowedTypes.length === 0) {
      return Object.values(IMPORT_JOBS);
    }
    return allowedTypes.map((type) => IMPORT_JOBS[type]).filter(Boolean);
  }, [allowedTypes]);

  const [selectedJob, setSelectedJob] = React.useState<ImportJob>(() => {
    return IMPORT_JOBS[defaultType] || jobsToDisplay[0] || IMPORT_JOBS.staff;
  });

  React.useEffect(() => {
    if (defaultType && IMPORT_JOBS[defaultType]) {
      setSelectedJob(IMPORT_JOBS[defaultType]);
    } else if (jobsToDisplay.length > 0) {
      setSelectedJob(jobsToDisplay[0]);
    }
    setFile(null);
    setSummary(null);
    setError(null);
  }, [defaultType, isOpen]);

  const [file, setFile] = React.useState<File | null>(null);
  const [isUploading, setIsUploading] = React.useState(false);
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setError(null);
      setSummary(null);
    }
  };

  const handleStartImport = async () => {
    if (!file) {
      setError('Please select an Excel file (.xlsx) first');
      return;
    }

    setIsUploading(true);
    setError(null);
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await customAxiosInstance<ImportSummary>({
        url: selectedJob.endpoint,
        method: 'POST',
        data: formData,
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      const data = (res as any)?.data || res;
      setSummary(data);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Failed to process Excel import';
      setError(typeof msg === 'string' ? msg : JSON.stringify(msg));
    } finally {
      setIsUploading(false);
    }
  };

  const displayTitle = title || (jobsToDisplay.length === 1 ? `Import ${selectedJob.title}` : 'Excel Data Import Center');
  const displayDesc = description || (jobsToDisplay.length === 1 ? selectedJob.description : 'Migrate salon records directly from your Excel sheets');

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4 animate-in fade-in-50">
      <div className="w-full max-w-2xl rounded-2xl border border-[#EBDDE8] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#EBDDE8] px-6 py-4 bg-[#FFFCFE]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F6EAF2] text-[#70204F] border border-[#EBDDE8]">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900">{displayTitle}</h2>
              <p className="text-xs text-stone-500 font-medium">
                {displayDesc}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Target Type Selector only shown if more than 1 option */}
          {jobsToDisplay.length > 1 && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
                1. Choose Import Target
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {jobsToDisplay.map((job) => {
                  const Icon = job.icon;
                  const isSelected = selectedJob.id === job.id;
                  return (
                    <button
                      key={job.id}
                      type="button"
                      onClick={() => {
                        setSelectedJob(job);
                        setFile(null);
                        setSummary(null);
                        setError(null);
                      }}
                      className={`flex items-start gap-3 p-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? 'border-[#70204F] bg-[#F6EAF2]/50 shadow-2xs'
                          : 'border-[#EBDDE8] bg-white hover:bg-stone-50'
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-[#70204F] text-white'
                            : 'bg-[#F6EAF2] text-[#70204F]'
                        }`}
                      >
                        <Icon size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-stone-900">{job.title}</p>
                        <p className="text-[11px] text-stone-500 leading-snug mt-0.5 line-clamp-2">
                          {job.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Upload Area */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-stone-700">
                {jobsToDisplay.length > 1 ? '2. ' : ''}Select Excel File ({selectedJob.expectedFile})
              </label>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  downloadImportTemplate(selectedJob.id);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#70204F] hover:text-[#5C1B42] underline-offset-2 hover:underline shrink-0"
              >
                <FileDown size={13} aria-hidden />
                Download template
              </button>
            </div>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#EBDDE8] rounded-2xl p-6 bg-[#FBF7FA] hover:bg-[#F6EAF2]/30 transition-colors cursor-pointer flex flex-col items-center justify-center text-center group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileSelect}
                className="hidden"
              />
              <div className="h-12 w-12 rounded-2xl bg-white border border-[#EBDDE8] flex items-center justify-center text-[#70204F] mb-2 group-hover:scale-105 transition-transform shadow-2xs">
                <UploadCloud size={24} />
              </div>
              <p className="text-xs font-bold text-stone-800">
                {file ? file.name : 'Click to browse Excel file (.xlsx)'}
              </p>
              <p className="text-[11px] text-stone-400 mt-1">
                {file
                  ? `Size: ${(file.size / 1024).toFixed(1)} KB`
                  : `Expected format: ${selectedJob.expectedFile}`}
              </p>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-700 flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Success Summary */}
          {summary && (
            <div
              className={`rounded-xl border p-4 space-y-2 animate-in fade-in ${
                summary.imported > 0
                  ? 'border-emerald-200 bg-emerald-50'
                  : 'border-amber-200 bg-amber-50'
              }`}
            >
              <div
                className={`flex items-center gap-2 font-bold text-xs ${
                  summary.imported > 0 ? 'text-emerald-800' : 'text-amber-900'
                }`}
              >
                {summary.imported > 0 ? (
                  <CheckCircle2 size={16} className="text-emerald-600" />
                ) : (
                  <AlertTriangle size={16} className="text-amber-600" />
                )}
                <span>
                  {summary.imported > 0
                    ? 'Import completed'
                    : 'Import finished — no new records were added'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                <div className="bg-white rounded-lg p-2 border border-emerald-100">
                  <span className="text-stone-400 block text-[10px]">Total Rows</span>
                  <span className="font-bold text-stone-800">{summary.totalRows}</span>
                </div>
                <div className="bg-white rounded-lg p-2 border border-emerald-100">
                  <span className="text-emerald-600 block text-[10px]">Imported</span>
                  <span className="font-bold text-emerald-700">{summary.imported}</span>
                </div>
                <div className="bg-white rounded-lg p-2 border border-emerald-100">
                  <span className="text-stone-400 block text-[10px]">Skipped/Duplicates</span>
                  <span className="font-bold text-stone-600">{summary.skipped}</span>
                </div>
              </div>
              {summary.errors.length > 0 && (
                <div className="mt-2 text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
                  <span className="font-bold">Notices:</span> {summary.errors.slice(0, 3).join(', ')}
                  {summary.errors.length > 3 && ` (+${summary.errors.length - 3} more)`}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#EBDDE8] px-6 py-3.5 bg-[#FFFCFE]">
          <Button type="button" variant="outline" onClick={onClose} disabled={isUploading}>
            Cancel
          </Button>

          <Button
            type="button"
            onClick={handleStartImport}
            disabled={!file || isUploading}
            className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs gap-1.5"
          >
            {isUploading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Processing Excel...</span>
              </>
            ) : (
              <>
                <UploadCloud size={14} />
                <span>Run Import Now</span>
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};