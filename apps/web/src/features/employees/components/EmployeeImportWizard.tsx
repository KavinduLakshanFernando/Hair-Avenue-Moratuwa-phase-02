import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  Loader2,
  X,
  FileDown,
  Info,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';

interface EmployeeImportWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface RawParsedRow {
  __rowNum: number;
  [key: string]: any;
}

type TargetField =
  | 'memberNo'
  | 'fullName'
  | 'nameWithInitials'
  | 'nic'
  | 'joinDate'
  | 'exitDate'
  | 'phone'
  | 'email'
  | 'designation'
  | 'assignedSections'
  | 'address'
  | 'notes';

const TARGET_FIELDS: { key: TargetField; label: string; required?: boolean }[] = [
  { key: 'fullName', label: 'Full Name', required: true },
  { key: 'memberNo', label: 'Member No. (Legacy)' },
  { key: 'nameWithInitials', label: 'Name in Initials' },
  { key: 'nic', label: 'NIC' },
  { key: 'joinDate', label: 'Joined Date' },
  { key: 'exitDate', label: 'Exit Date' },
  { key: 'phone', label: 'Phone Number' },
  { key: 'email', label: 'Email Address' },
  { key: 'designation', label: 'Job Designation' },
  { key: 'assignedSections', label: 'Assigned Business Sections' },
  { key: 'address', label: 'Address' },
  { key: 'notes', label: 'Notes' },
];

export const EmployeeImportWizard: React.FC<EmployeeImportWizardProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [step, setStep] = React.useState<1 | 2 | 3 | 4 | 5>(1);
  const [file, setFile] = React.useState<File | null>(null);
  const [fileHeaders, setFileHeaders] = React.useState<string[]>([]);
  const [parsedRows, setParsedRows] = React.useState<RawParsedRow[]>([]);
  const [columnMapping, setColumnMapping] = React.useState<Record<string, TargetField | ''>>({});
  const [dateFormat, setDateFormat] = React.useState<string>('DD/MM/YYYY');
  const [updateExisting, setUpdateExisting] = React.useState<boolean>(true);

  // Validation results
  const [isValidating, setIsValidating] = React.useState<boolean>(false);
  const [validationResult, setValidationResult] = React.useState<any | null>(null);

  // Import execution results
  const [isImporting, setIsImporting] = React.useState<boolean>(false);
  const [importResult, setImportResult] = React.useState<any | null>(null);
  const [generalError, setGeneralError] = React.useState<string | null>(null);

  // Reset wizard on open/close
  React.useEffect(() => {
    if (isOpen) {
      setStep(1);
      setFile(null);
      setFileHeaders([]);
      setParsedRows([]);
      setColumnMapping({});
      setValidationResult(null);
      setImportResult(null);
      setGeneralError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // STEP 1: Handle File Selection & Parse headers
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setGeneralError(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'binary', cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[firstSheetName];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
          defval: '',
          raw: false,
        });

        if (!rawJson || rawJson.length === 0) {
          setGeneralError('Uploaded sheet appears to be empty.');
          return;
        }

        // Get headers from first row
        const headers = Object.keys(rawJson[0]).filter((h) => !h.startsWith('__EMPTY'));
        setFileHeaders(headers);

        const rowsWithNum = rawJson.map((r, idx) => ({
          __rowNum: idx + 2, // 1-based header is row 1
          ...r,
        }));
        setParsedRows(rowsWithNum);

        // Auto-suggest column mappings
        const initialMapping: Record<string, TargetField | ''> = {};
        headers.forEach((h) => {
          const norm = h.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (norm.includes('memberno') || norm === 'member' || norm === 'memberid') {
            initialMapping[h] = 'memberNo';
          } else if (norm === 'nameininitials' || norm.includes('initials')) {
            initialMapping[h] = 'nameWithInitials';
          } else if (norm === 'name' || norm === 'fullname') {
            initialMapping[h] = 'fullName';
          } else if (norm === 'nic' || norm.includes('identity')) {
            initialMapping[h] = 'nic';
          } else if (norm.includes('joined') || norm.includes('joindate')) {
            initialMapping[h] = 'joinDate';
          } else if (norm.includes('exit') || norm.includes('resigned') || norm.includes('terminated')) {
            initialMapping[h] = 'exitDate';
          } else if (norm.includes('phone') || norm.includes('mobile') || norm.includes('contact')) {
            initialMapping[h] = 'phone';
          } else if (norm.includes('email') || norm.includes('mail')) {
            initialMapping[h] = 'email';
          } else if (norm.includes('designation') || norm.includes('job') || norm.includes('role')) {
            initialMapping[h] = 'designation';
          } else if (norm.includes('section') || norm.includes('department')) {
            initialMapping[h] = 'assignedSections';
          } else if (norm.includes('address')) {
            initialMapping[h] = 'address';
          } else {
            initialMapping[h] = '';
          }
        });

        setColumnMapping(initialMapping);
      } catch (err: any) {
        setGeneralError(`Failed to parse file: ${err.message}`);
      }
    };

    reader.readAsBinaryString(selected);
  };

  // Map rows according to user's column mappings
  const buildMappedRows = () => {
    return parsedRows.map((row) => {
      const mapped: any = { rowIndex: row.__rowNum };
      Object.entries(columnMapping).forEach(([fileCol, targetField]) => {
        if (targetField && row[fileCol] !== undefined) {
          const val = String(row[fileCol]).trim();
          if (val) {
            if (targetField === 'memberNo') {
              const num = parseInt(val, 10);
              if (!isNaN(num)) mapped.memberNo = num;
            } else if (targetField === 'assignedSections') {
              mapped.assignedSections = val.split(/[,;/]+/).map((s: string) => s.trim().toUpperCase());
            } else {
              mapped[targetField] = val;
            }
          }
        }
      });
      return mapped;
    });
  };

  // STEP 3 & 4: Trigger backend validation
  const runValidation = async () => {
    const rowsToValidate = buildMappedRows();
    if (!rowsToValidate.some((r) => r.fullName)) {
      setGeneralError('Please map at least one column to "Full Name".');
      return;
    }

    setIsValidating(true);
    setGeneralError(null);
    try {
      const res = await customAxiosInstance<{ data: any }>({
        url: '/api/v1/employees/bulk/validate',
        method: 'POST',
        data: {
          dateFormat,
          rows: rowsToValidate,
        },
      });
      const data = (res as any)?.data || res;
      setValidationResult(data);
      setStep(4);
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Validation request failed';
      setGeneralError(Array.isArray(msg) ? msg.join('; ') : msg);
    } finally {
      setIsValidating(false);
    }
  };

  // STEP 5: Execute Import
  const runImport = async () => {
    const rowsToImport = buildMappedRows();
    setIsImporting(true);
    setGeneralError(null);
    try {
      const res = await customAxiosInstance<{ data: any }>({
        url: '/api/v1/employees/bulk/import',
        method: 'POST',
        data: {
          dateFormat,
          updateExisting,
          rows: rowsToImport,
        },
      });
      const data = (res as any)?.data || res;
      setImportResult(data);
      setStep(5);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      const msg = err.response?.data?.message || err.message || 'Import execution failed';
      setGeneralError(Array.isArray(msg) ? msg.join('; ') : msg);
    } finally {
      setIsImporting(false);
    }
  };

  // Export error / audit report to CSV
  const downloadErrorReport = () => {
    if (!importResult?.details) return;
    const reportData = importResult.details.map((d: any) => ({
      Row: d.rowIndex,
      Name: d.fullName,
      'Member No': d.memberNo || '',
      NIC: d.nic || '',
      Status: d.status,
      'Employee Code': d.employeeCode || '',
      Details: d.message || '',
    }));

    const ws = XLSX.utils.json_to_sheet(reportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Import Report');
    XLSX.writeFile(wb, `Hair_Avenue_Employee_Import_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl border border-[#EBDDE8] bg-white shadow-2xl my-6 flex flex-col max-h-[90vh]">
        {/* Wizard Header */}
        <div className="flex items-center justify-between border-b border-[#EBDDE8] px-6 py-4 bg-[#FBF7FA] rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F6EAF2] text-[#70204F]">
              <FileSpreadsheet size={22} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Bulk Employee Import Wizard
              </h2>
              <p className="text-xs text-slate-500">
                Seamless CSV & Excel (.xlsx) employee migration & profile sync
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Step Indicator */}
        <div className="border-b border-[#EBDDE8] px-6 py-3 bg-white">
          <div className="flex items-center justify-between max-w-2xl mx-auto text-xs font-semibold">
            {[
              { num: 1, label: 'Upload' },
              { num: 2, label: 'Map Columns' },
              { num: 3, label: 'Preview' },
              { num: 4, label: 'Validate' },
              { num: 5, label: 'Complete' },
            ].map((s) => (
              <div
                key={s.num}
                className={`flex items-center gap-2 ${
                  step === s.num
                    ? 'text-[#70204F]'
                    : step > s.num
                    ? 'text-emerald-700'
                    : 'text-slate-400'
                }`}
              >
                <div
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                    step === s.num
                      ? 'bg-[#70204F] text-white shadow-xs'
                      : step > s.num
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {step > s.num ? '✓' : s.num}
                </div>
                <span>{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Wizard Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {generalError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <XCircle size={16} className="shrink-0" />
              <span>{generalError}</span>
            </div>
          )}

          {/* STEP 1: Upload File */}
          {step === 1 && (
            <div className="space-y-6 py-6 text-center max-w-xl mx-auto">
              <div className="rounded-2xl border-2 border-dashed border-[#EBDDE8] bg-[#FBF7FA] p-8 hover:bg-[#F6EAF2]/30 transition-all flex flex-col items-center">
                <UploadCloud size={48} className="text-[#70204F] mb-3" />
                <h3 className="text-sm font-bold text-slate-800">
                  Select Employee Excel or CSV File
                </h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Supports STAFF DETAILS.xlsx or standard CSV with legacy member numbers
                </p>
                <label className="cursor-pointer inline-flex items-center gap-2 rounded-xl bg-[#70204F] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#5A193F] transition-all">
                  <span>Browse File</span>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {file && (
                  <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-800 font-medium">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    <span>Selected: {file.name} ({parsedRows.length} rows detected)</span>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-left text-xs text-blue-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <Info size={14} className="text-blue-700" />
                  <span>Legacy Import Invariant</span>
                </div>
                <p>
                  Files without phone numbers or designations are accepted through the incomplete-profile workflow.
                  System Employee Codes are automatically generated without replacing Member No.
                </p>
              </div>
            </div>
          )}

          {/* STEP 2: Map Columns */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Map File Columns to Employee Fields</h3>
                  <p className="text-xs text-slate-500">
                    We automatically matched columns based on your header names. Adjust as needed.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600 font-medium">Date Format:</span>
                  <select
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                    className="text-xs border border-slate-300 rounded-lg px-2.5 py-1 bg-white font-medium"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY (Sri Lanka standard)</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD (ISO)</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY (US format)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-4 py-2.5">File Column (Excel/CSV)</th>
                      <th className="px-4 py-2.5">Sample Value</th>
                      <th className="px-4 py-2.5">Maps To Hair Avenue Field</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fileHeaders.map((header) => {
                      const sampleVal = parsedRows[0]?.[header] || '';
                      return (
                        <tr key={header} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-medium text-slate-900">{header}</td>
                          <td className="px-4 py-2.5 text-slate-500 font-mono text-[11px]">
                            {String(sampleVal).slice(0, 30)}
                          </td>
                          <td className="px-4 py-2.5">
                            <select
                              value={columnMapping[header] || ''}
                              onChange={(e) =>
                                setColumnMapping((prev) => ({
                                  ...prev,
                                  [header]: e.target.value as TargetField | '',
                                }))
                              }
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-[#70204F] focus:outline-hidden"
                            >
                              <option value="">(Ignore Column)</option>
                              {TARGET_FIELDS.map((tf) => (
                                <option key={tf.key} value={tf.key}>
                                  {tf.label} {tf.required ? '*' : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 3: Preview Records */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-800">Preview Mapped Records</h3>
                <p className="text-xs text-slate-500">
                  Showing first {Math.min(parsedRows.length, 10)} of {parsedRows.length} rows to be validated.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Full Name</th>
                      <th className="px-3 py-2">Member No</th>
                      <th className="px-3 py-2">Initials</th>
                      <th className="px-3 py-2">NIC</th>
                      <th className="px-3 py-2">Joined Date</th>
                      <th className="px-3 py-2">Exit Date</th>
                      <th className="px-3 py-2">Phone</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {buildMappedRows()
                      .slice(0, 10)
                      .map((r, i) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-mono text-slate-400">{r.rowIndex}</td>
                          <td className="px-3 py-2 font-semibold text-slate-900">{r.fullName || '—'}</td>
                          <td className="px-3 py-2 font-mono text-slate-600">{r.memberNo ?? '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{r.nameWithInitials || '—'}</td>
                          <td className="px-3 py-2 font-mono text-slate-600">{r.nic || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{r.joinDate || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{r.exitDate || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{r.phone || <span className="italic text-slate-400">Empty</span>}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 4: Validation Report */}
          {step === 4 && validationResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">Total Rows</span>
                  <div className="text-xl font-bold text-slate-900">{validationResult.totalRows}</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <span className="text-[11px] font-semibold text-emerald-800 uppercase">Valid Rows</span>
                  <div className="text-xl font-bold text-emerald-700">{validationResult.validRows}</div>
                </div>
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3">
                  <span className="text-[11px] font-semibold text-red-800 uppercase">Invalid Rows</span>
                  <div className="text-xl font-bold text-red-700">{validationResult.invalidRows}</div>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
                  <span className="text-[11px] font-semibold text-blue-800 uppercase">New Staff</span>
                  <div className="text-xl font-bold text-blue-700">{validationResult.newCount}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                  <span className="text-[11px] font-semibold text-amber-800 uppercase">Incomplete</span>
                  <div className="text-xl font-bold text-amber-700">{validationResult.incompleteCount}</div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={updateExisting}
                    onChange={(e) => setUpdateExisting(e.target.checked)}
                    className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F]"
                  />
                  <span>Update existing employees matched by legacy Member No or NIC ({validationResult.updateCount} found)</span>
                </label>
              </div>

              {/* Row validation list */}
              <div className="rounded-xl border border-slate-200 overflow-y-auto max-h-[300px]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase tracking-wider text-[11px] sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Employee</th>
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Action</th>
                      <th className="px-3 py-2">Profile</th>
                      <th className="px-3 py-2">Diagnostics</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {validationResult.rows.map((row: any) => (
                      <tr key={row.rowIndex} className={`hover:bg-slate-50 ${!row.isValid ? 'bg-red-50/30' : ''}`}>
                        <td className="px-3 py-2 font-mono text-slate-400">{row.rowIndex}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">
                          {row.fullName}
                          {row.memberNo && <span className="ml-1 text-[11px] text-slate-400 font-mono">#{row.memberNo}</span>}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              row.computedStatus === 'ACTIVE'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {row.computedStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                              row.action === 'CREATE'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}
                          >
                            {row.action}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          {row.isIncomplete ? (
                            <span className="text-amber-700 font-semibold text-[11px]">Incomplete</span>
                          ) : (
                            <span className="text-emerald-700 font-semibold text-[11px]">Complete</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[11px]">
                          {row.errors.length > 0 && (
                            <span className="text-red-600 block">{row.errors.join(', ')}</span>
                          )}
                          {row.warnings.length > 0 && (
                            <span className="text-amber-600 block">{row.warnings.join(', ')}</span>
                          )}
                          {row.errors.length === 0 && row.warnings.length === 0 && (
                            <span className="text-emerald-600">Ready for import</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 5: Import Summary & Confirmation */}
          {step === 5 && importResult && (
            <div className="space-y-6 py-4 text-center max-w-xl mx-auto">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Bulk Employee Import Completed</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Employee master records have been atomically updated and audited.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                  <span className="text-[11px] font-semibold text-emerald-800 uppercase">Created</span>
                  <div className="text-xl font-bold text-emerald-700">{importResult.createdCount}</div>
                </div>
                <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-3">
                  <span className="text-[11px] font-semibold text-purple-800 uppercase">Updated</span>
                  <div className="text-xl font-bold text-purple-700">{importResult.updatedCount}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase">Skipped</span>
                  <div className="text-xl font-bold text-slate-700">{importResult.skippedCount}</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                  <span className="text-[11px] font-semibold text-amber-800 uppercase">Incomplete</span>
                  <div className="text-xl font-bold text-amber-700">{importResult.incompleteProfilesCount}</div>
                </div>
              </div>

              <div className="flex justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={downloadErrorReport}
                  className="gap-1.5 text-xs font-semibold"
                >
                  <FileDown size={14} />
                  <span>Download Audit & Error Report</span>
                </Button>
                <Button
                  size="sm"
                  onClick={onClose}
                  className="bg-[#70204F] hover:bg-[#5A193F] text-white text-xs font-semibold"
                >
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Wizard Footer Controls */}
        <div className="flex items-center justify-between border-t border-[#EBDDE8] px-6 py-4 bg-[#FBF7FA] rounded-b-2xl">
          <div>
            {step > 1 && step < 5 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep((prev) => (prev - 1) as any)}
                className="gap-1.5 text-xs"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 1 && (
              <Button
                size="sm"
                disabled={!file || parsedRows.length === 0}
                onClick={() => setStep(2)}
                className="bg-[#70204F] hover:bg-[#5A193F] text-white gap-1.5 text-xs font-semibold"
              >
                <span>Continue to Mapping</span>
                <ArrowRight size={14} />
              </Button>
            )}

            {step === 2 && (
              <Button
                size="sm"
                onClick={() => setStep(3)}
                className="bg-[#70204F] hover:bg-[#5A193F] text-white gap-1.5 text-xs font-semibold"
              >
                <span>Preview Records</span>
                <ArrowRight size={14} />
              </Button>
            )}

            {step === 3 && (
              <Button
                size="sm"
                disabled={isValidating}
                onClick={runValidation}
                className="bg-[#70204F] hover:bg-[#5A193F] text-white gap-1.5 text-xs font-semibold"
              >
                {isValidating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Validating...</span>
                  </>
                ) : (
                  <>
                    <span>Validate Records</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </Button>
            )}

            {step === 4 && (
              <Button
                size="sm"
                disabled={isImporting || validationResult?.validRows === 0}
                onClick={runImport}
                className="bg-[#70204F] hover:bg-[#5A193F] text-white gap-1.5 text-xs font-semibold"
              >
                {isImporting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <span>Commit Import ({validationResult?.validRows} rows)</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  </AppModalPortal>
  );
};