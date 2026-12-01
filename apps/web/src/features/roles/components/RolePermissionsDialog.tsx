import { AppModalPortal } from '@/components/shared/AppModalPortal';
import * as React from 'react';
import { X, ShieldCheck, AlertCircle, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { customAxiosInstance } from '@/lib/axios';
import { useRolesControllerFindAllPermissions } from '@/generated/api/roles-permissions/roles-permissions';
import type { RoleResponseDto, PermissionResponseDto } from '@/generated/api/model';

interface RolePermissionsDialogProps {
  role: RoleResponseDto | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const RolePermissionsDialog: React.FC<RolePermissionsDialogProps> = ({
  role,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [selectedCodes, setSelectedCodes] = React.useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = React.useState('');
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const { data: allPermissions = [], isLoading: isLoadingPermissions } =
    useRolesControllerFindAllPermissions();

  React.useEffect(() => {
    if (role && isOpen) {
      setSelectedCodes(new Set(role.permissions.map((p) => p.code)));
      setSearchTerm('');
      setErrorMessage(null);
    }
  }, [role, isOpen]);

  if (!isOpen || !role) return null;

  // Group permissions by module
  const groupedPermissions = allPermissions.reduce<Record<string, PermissionResponseDto[]>>(
    (acc, perm) => {
      const mod = perm.module || 'general';
      if (!acc[mod]) acc[mod] = [];
      acc[mod].push(perm);
      return acc;
    },
    {},
  );

  const filteredGroups = Object.entries(groupedPermissions).reduce<
    Record<string, PermissionResponseDto[]>
  >((acc, [moduleName, perms]) => {
    const term = searchTerm.toLowerCase();
    const matching = perms.filter(
      (p) =>
        p.code.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        moduleName.toLowerCase().includes(term),
    );
    if (matching.length > 0) {
      acc[moduleName] = matching;
    }
    return acc;
  }, {});

  const handleToggleCode = (code: string) => {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const handleToggleModule = (modulePerms: PermissionResponseDto[]) => {
    const allSelected = modulePerms.every((p) => selectedCodes.has(p.code));
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        modulePerms.forEach((p) => next.delete(p.code));
      } else {
        modulePerms.forEach((p) => next.add(p.code));
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedCodes(new Set(allPermissions.map((p) => p.code)));
  };

  const handleClearAll = () => {
    setSelectedCodes(new Set());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await customAxiosInstance({
        url: `/api/v1/roles/${role.id}/permissions`,
        method: 'POST',
        data: {
          permissions: Array.from(selectedCodes),
        },
      });
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        (err instanceof Error ? err.message : 'Failed to update permissions');
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppModalPortal isOpen={isOpen}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="role-permissions-title"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF3E7] text-[#C59B51] border border-[#ECDCC0]">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h2 id="role-permissions-title" className="text-lg font-semibold text-slate-900">
                Manage Permissions: {role.name}
              </h2>
              <p className="text-xs text-slate-500">
                {role.isSystem ? 'System Role' : 'Custom Role'} &bull; {selectedCodes.size} of{' '}
                {allPermissions.length} permissions granted
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search & Actions Bar */}
        <div className="border-b border-slate-100 bg-slate-50/50 px-6 py-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                placeholder="Search permissions by name, code or module..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs focus:border-indigo-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={handleSelectAll}
              >
                Select All
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs text-rose-600 hover:text-rose-700"
                onClick={handleClearAll}
              >
                Clear All
              </Button>
            </div>
          </div>
        </div>

        {/* Content Area */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          {errorMessage && (
            <div className="mx-6 mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-red-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-4">
            {isLoadingPermissions ? (
              <div className="flex h-40 items-center justify-center">
                <p className="text-sm text-slate-400">Loading catalog permissions...</p>
              </div>
            ) : Object.keys(filteredGroups).length === 0 ? (
              <div className="flex h-32 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200">
                <p className="text-xs font-medium text-slate-600">No matching permissions found</p>
                <p className="text-[11px] text-slate-400 mt-1">Try clearing your search query.</p>
              </div>
            ) : (
              Object.entries(filteredGroups).map(([moduleName, perms]) => {
                const allModuleSelected = perms.every((p) => selectedCodes.has(p.code));

                return (
                  <div
                    key={moduleName}
                    className="rounded-lg border border-slate-200 bg-slate-50/40 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-slate-200/80 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                          {moduleName} Module
                        </span>
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {perms.filter((p) => selectedCodes.has(p.code)).length}/{perms.length}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleModule(perms)}
                        className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                      >
                        {allModuleSelected ? 'Deselect Module' : 'Select All in Module'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {perms.map((perm) => {
                        const isSelected = selectedCodes.has(perm.code);
                        return (
                          <label
                            key={perm.id}
                            className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                              isSelected
                                ? 'border-indigo-300 bg-indigo-50/60 shadow-xs'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleCode(perm.code)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {perm.name}
                              </p>
                              <code className="text-[10px] text-slate-500 font-mono block">
                                {perm.code}
                              </code>
                              {typeof perm.description === 'string' && perm.description && (
                                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                  {perm.description}
                                </p>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/50 px-6 py-4">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
            >
              {isSubmitting ? 'Saving Permissions...' : 'Save Permissions'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  </AppModalPortal>
  );
};