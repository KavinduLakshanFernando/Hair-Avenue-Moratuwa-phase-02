import * as React from 'react';
import { customAxiosInstance } from '@/lib/axios';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Award,
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  PauseCircle,
  Layers,
  RotateCcw,
  Eye,
  X,
  Loader2,
  AlertTriangle,
  Upload,
  ImagePlus,
} from 'lucide-react';
import { RetailInventorySubNav } from '../components/RetailInventorySubNav';
import { RETAIL_INVENTORY_PAGE_ROOT_CLASS } from '../layout/retailInventoryPageLayout';
import { AppModalPortal } from '@/components/shared/AppModalPortal';
import { AppConfirmDialog } from '@/components/shared/AppConfirmDialog';
import { padBarcodeSegment } from '../utils/barcode-display.util';

type Brand = {
  id: string;
  brandCode: number;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  isActive: boolean;
  productCount: number;
  createdAt?: string;
  updatedAt?: string;
};

export const RetailBrandsPage: React.FC = () => {
  const [brands, setBrands] = React.useState<Brand[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [error, setError] = React.useState<string | null>(null);

  // Dialog state
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingBrand, setEditingBrand] = React.useState<Brand | null>(null);
  const [formName, setFormName] = React.useState('');
  const [formDescription, setFormDescription] = React.useState('');
  const [formIsActive, setFormIsActive] = React.useState(true);
  const [logoFile, setLogoFile] = React.useState<File | null>(null);
  const [logoPreview, setLogoPreview] = React.useState<string | null>(null);
  const [removeExistingLogo, setRemoveExistingLogo] = React.useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [dialogError, setDialogError] = React.useState<string | null>(null);

  const [confirmState, setConfirmState] = React.useState<{
    open: boolean;
    title: string;
    description?: string;
    variant?: 'danger' | 'warning' | 'default';
    confirmLabel?: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = React.useState(false);

  // View brand detail drawer
  const [viewingBrand, setViewingBrand] = React.useState<Brand | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await customAxiosInstance<Brand[]>({
        url: '/api/v1/retail-brands',
        method: 'GET',
      });
      setBrands(res);
    } catch (e: any) {
      setError(e.response?.data?.message ?? e.message ?? 'Failed to load brands');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const openCreateDialog = () => {
    setEditingBrand(null);
    setFormName('');
    setFormDescription('');
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveExistingLogo(false);
    setFormIsActive(true);
    setDialogError(null);
    setIsDialogOpen(true);
  };

  const openEditDialog = (b: Brand) => {
    setEditingBrand(b);
    setFormName(b.name);
    setFormDescription(b.description || '');
    setLogoFile(null);
    setLogoPreview(b.logoUrl || null);
    setRemoveExistingLogo(false);
    setFormIsActive(b.isActive);
    setDialogError(null);
    setIsDialogOpen(true);
  };

  const onLogoFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDialogError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setDialogError('Image must be 5 MB or smaller.');
      return;
    }
    setDialogError(null);
    setRemoveExistingLogo(false);
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const uploadBrandLogo = async (brandId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    await customAxiosInstance({
      url: `/api/v1/retail-brands/${brandId}/logo`,
      method: 'POST',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      setDialogError('Brand name is required');
      return;
    }

    setIsSubmitting(true);
    setDialogError(null);

    try {
      let brandId = editingBrand?.id;

      if (editingBrand) {
        await customAxiosInstance({
          url: `/api/v1/retail-brands/${editingBrand.id}`,
          method: 'PATCH',
          data: {
            name: formName.trim(),
            description: formDescription.trim() || undefined,
            isActive: formIsActive,
          },
        });
        brandId = editingBrand.id;
        if (removeExistingLogo && !logoFile) {
          await customAxiosInstance({
            url: `/api/v1/retail-brands/${editingBrand.id}/logo`,
            method: 'DELETE',
          });
        }
      } else {
        const created = await customAxiosInstance<Brand>({
          url: '/api/v1/retail-brands',
          method: 'POST',
          data: {
            name: formName.trim(),
            description: formDescription.trim() || undefined,
            isActive: formIsActive,
          },
        });
        brandId = created.id;
      }

      if (logoFile && brandId) {
        await uploadBrandLogo(brandId, logoFile);
      }

      setIsDialogOpen(false);
      load();
    } catch (err: any) {
      setDialogError(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = (b: Brand) => {
    if (b.productCount > 0) {
      setError(
        `Cannot delete brand "${b.name}" because it is assigned to ${b.productCount} product(s). Deactivate it instead.`,
      );
      return;
    }
    setConfirmState({
      open: true,
      title: 'Delete retail brand?',
      description: `This permanently removes "${b.name}". Historical product barcodes remain unchanged.`,
      variant: 'danger',
      confirmLabel: 'Delete Brand',
      action: async () => {
        await customAxiosInstance({
          url: `/api/v1/retail-brands/${b.id}`,
          method: 'DELETE',
        });
        await load();
      },
    });
  };

  const handleToggleActive = (b: Brand) => {
    const nextActive = !b.isActive;
    setConfirmState({
      open: true,
      title: nextActive ? 'Reactivate brand?' : 'Deactivate brand?',
      description: nextActive
        ? `"${b.name}" will be available for new products again.`
        : `"${b.name}" will be hidden from new product setup. Existing SKUs and barcodes are preserved.`,
      variant: nextActive ? 'default' : 'warning',
      confirmLabel: nextActive ? 'Reactivate' : 'Deactivate',
      action: async () => {
        await customAxiosInstance({
          url: `/api/v1/retail-brands/${b.id}`,
          method: 'PATCH',
          data: { isActive: nextActive },
        });
        await load();
      },
    });
  };

  // Metrics
  const totalBrands = brands.length;
  const activeBrands = brands.filter((b) => b.isActive).length;
  const inactiveBrands = brands.filter((b) => !b.isActive).length;
  const assignedProducts = brands.reduce((acc, b) => acc + (b.productCount || 0), 0);

  // Filtered List
  const filteredBrands = brands.filter((b) => {
    if (statusFilter === 'ACTIVE' && !b.isActive) return false;
    if (statusFilter === 'INACTIVE' && b.isActive) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const codeStr = padBarcodeSegment(b.brandCode, 4);
      return (
        b.name.toLowerCase().includes(q) ||
        (b.description && b.description.toLowerCase().includes(q)) ||
        codeStr.includes(q)
      );
    }
    return true;
  });

  return (
    <div className={RETAIL_INVENTORY_PAGE_ROOT_CLASS}>
      {/* Sub-Navigation */}
      <RetailInventorySubNav />

      {/* Header matching Reference Design */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 bg-pink-100/70 text-[#70204F] rounded-2xl flex-shrink-0 shadow-sm mt-0.5">
            <Award className="h-6 w-6 text-[#70204F]" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Retail Brands</h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
              Manage retail brands and their immutable 4-digit numeric codes (e.g.{' '}
              <span className="font-mono font-semibold text-slate-700">0001</span>,{' '}
              <span className="font-mono font-semibold text-slate-700">0002</span>) used as the second segment in structured unit barcodes.
            </p>
          </div>
        </div>

        <Button
          onClick={openCreateDialog}
          className="bg-[#70204F] hover:bg-[#5a1a3f] text-white flex items-center gap-1.5 shadow-sm text-sm font-semibold px-4 py-2.5 rounded-xl h-auto transition-all"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          Add Brand
        </Button>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 border border-red-200">
          <AlertTriangle className="h-5 w-5 flex-shrink-0 text-red-500 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* 4 KPI Stat Cards matching Product Categories Page */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-pink-50 border border-pink-100 text-[#70204F] flex items-center justify-center flex-shrink-0">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Brands</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{totalBrands}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">Active Brands</div>
            <div className="text-2xl font-black text-emerald-700 mt-0.5">{activeBrands}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
            <PauseCircle className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Inactive Brands</div>
            <div className="text-2xl font-black text-slate-700 mt-0.5">{inactiveBrands}</div>
          </div>
        </Card>

        <Card className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-purple-50 border border-purple-100 text-purple-700 flex items-center justify-center flex-shrink-0">
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-purple-700 uppercase tracking-wider">Assigned SKUs</div>
            <div className="text-2xl font-black text-purple-800 mt-0.5">{assignedProducts}</div>
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex items-center gap-2.5 flex-1 max-w-xl">
          <div className="relative w-full">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by brand name, description, or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200/90 pl-10 pr-4 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] focus:outline-none transition-all"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="appearance-none rounded-xl border border-slate-200/90 bg-white px-4 py-2 pr-9 text-sm font-medium text-slate-700 focus:border-[#70204F] focus:outline-none cursor-pointer shadow-sm hover:border-slate-300 transition-colors"
            >
              <option value="ALL">All Statuses ({brands.length})</option>
              <option value="ACTIVE">Active ({activeBrands})</option>
              <option value="INACTIVE">Inactive ({inactiveBrands})</option>
            </select>
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">▼</div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200/90 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors shadow-sm"
          >
            <RotateCcw className="h-4 w-4 text-slate-500" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Brands Table matching Standard Page Design */}
      <div className="overflow-hidden border border-slate-200/80 rounded-2xl bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF7F9]/70 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-4">CODE</th>
                <th className="px-5 py-4">BRAND NAME</th>
                <th className="px-5 py-4">DESCRIPTION</th>
                <th className="px-5 py-4 text-center">ASSIGNED SKUS</th>
                <th className="px-5 py-4 text-center">STATUS</th>
                <th className="px-5 py-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-[#70204F]" />
                    Loading brands...
                  </td>
                </tr>
              ) : filteredBrands.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-400">
                    No retail brands match the filter. Click "+ Add Brand" to create one.
                  </td>
                </tr>
              ) : (
                filteredBrands.map((b) => {
                  const codeStr = padBarcodeSegment(b.brandCode, 4);
                  return (
                    <tr key={b.id} className="hover:bg-pink-50/20 transition-colors">
                      {/* Code Pill */}
                      <td className="px-5 py-4 font-mono text-xs">
                        <span className="inline-block bg-pink-50 text-[#70204F] border border-pink-200/80 font-mono font-bold px-3 py-1 rounded-full text-xs tracking-wider">
                          {codeStr}
                        </span>
                      </td>

                      {/* Brand Name with Circle Logo/Initial */}
                      <td className="px-5 py-4 font-bold text-slate-900 text-sm">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center font-bold text-slate-800 text-xs shrink-0 overflow-hidden">
                            {b.logoUrl ? (
                              <img src={b.logoUrl} alt={b.name} className="w-full h-full object-cover" />
                            ) : (
                              <span>{b.name.charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <span>{b.name}</span>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="px-5 py-4 text-slate-500 text-xs max-w-sm truncate">
                        {b.description || '—'}
                      </td>

                      {/* Assigned SKUs */}
                      <td className="px-5 py-4 text-center font-bold text-slate-800 text-sm">
                        {b.productCount ?? 0}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 text-center">
                        <div className="flex justify-center">
                          {b.isActive ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                              <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
                              Inactive
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            title={b.isActive ? 'Deactivate Brand' : 'Reactivate Brand'}
                            onClick={() => handleToggleActive(b)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          >
                            {b.isActive ? (
                              <PauseCircle className="h-4 w-4" />
                            ) : (
                              <RotateCcw className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            title="Edit Brand"
                            onClick={() => openEditDialog(b)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="View Brand Details"
                            onClick={() => setViewingBrand(b)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            title="Delete Brand"
                            onClick={() => handleDelete(b)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Dialog */}
      <AppModalPortal isOpen={isDialogOpen}>
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-[#FAF7F9]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[#F6EAF2] text-[#70204F] rounded-xl">
                  <Award className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-base text-slate-900">
                  {editingBrand ? 'Edit Brand' : 'Add New Retail Brand'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {dialogError && (
              <div className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                {dialogError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Brand Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Adidas, Blakhena, L'Oréal"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Sportswear and personal care retail brand..."
                  rows={3}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#70204F]/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Brand Logo <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <div className="flex items-start gap-3">
                  <div className="h-16 w-16 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0">
                    {logoPreview && !removeExistingLogo ? (
                      <img src={logoPreview} alt="Brand logo preview" className="h-full w-full object-cover" />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-slate-400" />
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={onLogoFileSelected}
                    />
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl text-xs h-8 gap-1.5"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {logoPreview && !removeExistingLogo ? 'Replace' : 'Upload Logo'}
                      </Button>
                      {(logoPreview || editingBrand?.logoUrl) && !removeExistingLogo ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRemoveExistingLogo(true);
                            setLogoFile(null);
                            setLogoPreview(null);
                          }}
                          className="rounded-xl text-xs h-8 text-rose-700 border-rose-200 hover:bg-rose-50"
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                    <p className="text-[10px] text-slate-500">JPEG, PNG, or WebP up to 5 MB.</p>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#70204F] focus:ring-[#70204F] h-4 w-4"
                />
                <span>Active Brand</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  disabled={isSubmitting}
                  className="rounded-xl text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="bg-[#70204F] hover:bg-[#5C1A41] text-white rounded-xl text-xs gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <span>{editingBrand ? 'Save Changes' : 'Create Brand'}</span>
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </AppModalPortal>

      {/* View Brand Details Drawer */}
      {viewingBrand && (
        <AppModalPortal isOpen={!!viewingBrand}>
          <div className="fixed inset-0 z-[200] flex justify-end bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col border-l border-slate-200">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-[#FAF7F9]">
                <h3 className="font-bold text-base text-slate-900">Brand Details</h3>
                <button
                  type="button"
                  onClick={() => setViewingBrand(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-4 flex-1 overflow-y-auto text-xs">
                <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
                  <div className="w-12 h-12 rounded-full bg-white border border-slate-200 flex items-center justify-center font-bold text-slate-800 text-lg">
                    {viewingBrand.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{viewingBrand.name}</h4>
                    <span className="font-mono text-xs text-[#70204F] font-bold">
                      Code: {padBarcodeSegment(viewingBrand.brandCode, 4)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="font-semibold text-slate-700">Description</span>
                  <p className="text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                    {viewingBrand.description || 'No description provided.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-[11px] text-slate-500 block">Assigned SKUs</span>
                    <span className="font-mono font-bold text-base text-slate-900 mt-1 block">
                      {viewingBrand.productCount || 0}
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-[11px] text-slate-500 block">Status</span>
                    <span className="font-bold text-emerald-600 text-sm mt-1 block">
                      {viewingBrand.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </AppModalPortal>
      )}

      <AppConfirmDialog
        isOpen={!!confirmState?.open}
        title={confirmState?.title ?? 'Confirm'}
        description={confirmState?.description}
        variant={confirmState?.variant}
        confirmLabel={confirmState?.confirmLabel}
        isLoading={confirmLoading}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
        onConfirm={async () => {
          if (!confirmState) return;
          try {
            setConfirmLoading(true);
            await confirmState.action();
            setConfirmState(null);
          } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Action failed');
            setConfirmState(null);
          } finally {
            setConfirmLoading(false);
          }
        }}
      />
    </div>
  );
};
