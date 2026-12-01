import * as React from 'react';
import {
  CreditCard,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Landmark,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import { CardTerminalFormDialog } from './CardTerminalFormDialog';
import { CardTerminalStatusDialog } from './CardTerminalStatusDialog';
import type { CardTerminalResponseDto } from '@/generated/api/model';

export const CardTerminalsTab: React.FC = () => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'true' | 'false'>('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 10;

  const [terminals, setTerminals] = React.useState<CardTerminalResponseDto[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingTerminal, setEditingTerminal] = React.useState<CardTerminalResponseDto | null>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = React.useState(false);
  const [statusTerminal, setStatusTerminal] = React.useState<CardTerminalResponseDto | null>(null);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchTerminals = React.useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const params: Record<string, any> = {
        page: currentPage,
        limit: pageSize,
      };
      if (debouncedSearch) params.search = debouncedSearch;
      if (statusFilter !== 'all') params.isActive = statusFilter;

      const res = await customAxiosInstance<{
        data: CardTerminalResponseDto[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>({
        url: '/api/v1/card-terminals',
        method: 'GET',
        params,
      });

      setTerminals(res.data || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || 'Failed to load card terminals');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, statusFilter]);

  React.useEffect(() => {
    fetchTerminals();
  }, [fetchTerminals]);

  const handleDelete = async (terminal: CardTerminalResponseDto) => {
    if (
      !window.confirm(
        `Are you sure you want to delete terminal "${terminal.terminalCode}" (${terminal.terminalName})? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await customAxiosInstance({
        url: `/api/v1/card-terminals/${terminal.id}`,
        method: 'DELETE',
      });
      fetchTerminals();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Cannot delete card terminal. It may be assigned to a salon section or referenced in historical logs.';
      alert(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div className="flex flex-1 flex-wrap gap-3 items-center w-full sm:w-auto">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search code, name, provider, TID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <PermissionGate permission="card_terminals.create">
          <Button
            onClick={() => {
              setEditingTerminal(null);
              setIsFormOpen(true);
            }}
            className="flex items-center gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
          >
            <Plus size={16} />
            <span>Register Terminal</span>
          </Button>
        </PermissionGate>
      </div>

      {errorMessage && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Terminals Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3.5">Terminal Code &amp; Name</th>
                <th className="px-6 py-3.5">Provider &amp; Model</th>
                <th className="px-6 py-3.5">TID &amp; Serial</th>
                <th className="px-6 py-3.5">Settlement Account</th>
                <th className="px-6 py-3.5">Assigned Sections</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Loading card terminals...
                  </td>
                </tr>
              ) : terminals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    No card terminals found matching the criteria.
                  </td>
                </tr>
              ) : (
                terminals.map((terminal) => {
                  const settlement = terminal.settlementBankAccount as
                    | { accountAlias: string; bankName: string }
                    | undefined
                    | null;

                  return (
                    <tr key={terminal.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="rounded-md bg-indigo-50 p-2 text-indigo-600">
                            <CreditCard size={16} />
                          </div>
                          <div>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {terminal.terminalCode}
                            </div>
                            <div className="font-medium text-slate-700 text-xs">
                              {terminal.terminalName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-slate-800 font-medium">{terminal.provider}</div>
                        <div className="text-xs text-slate-400">
                          {typeof terminal.model === 'string' && terminal.model
                            ? terminal.model
                            : 'Generic POS'}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-mono text-xs text-slate-700">
                          {typeof terminal.tid === 'string' && terminal.tid
                            ? `TID: ${terminal.tid}`
                            : '—'}
                        </div>
                        {typeof terminal.serialNumber === 'string' && terminal.serialNumber && (
                          <div className="font-mono text-[11px] text-slate-400">
                            SN: {terminal.serialNumber}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {settlement ? (
                          <div className="flex items-center gap-1.5 text-xs text-slate-800 font-medium">
                            <Landmark size={14} className="text-slate-400 shrink-0" />
                            <span>{settlement.accountAlias}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Unlinked</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {terminal.assignedSections && terminal.assignedSections.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {terminal.assignedSections.map((sec) => (
                              <Badge
                                key={sec.id}
                                variant="secondary"
                                className="text-[11px] font-normal"
                              >
                                {sec.name}
                                {sec.isDefault && ' ★'}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={terminal.isActive ? 'default' : 'secondary'}
                          className={
                            terminal.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }
                        >
                          {terminal.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <PermissionGate permission="card_terminals.update">
                            <button
                              title="Edit Terminal"
                              onClick={() => {
                                setEditingTerminal(terminal);
                                setIsFormOpen(true);
                              }}
                              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                            >
                              <Edit2 size={16} />
                            </button>
                          </PermissionGate>

                          <PermissionGate permission="card_terminals.manage_status">
                            <button
                              title={terminal.isActive ? 'Deactivate' : 'Activate'}
                              onClick={() => {
                                setStatusTerminal(terminal);
                                setIsStatusDialogOpen(true);
                              }}
                              className={`rounded p-1 transition-colors ${
                                terminal.isActive
                                  ? 'text-amber-600 hover:bg-amber-50'
                                  : 'text-emerald-600 hover:bg-emerald-50'
                              }`}
                            >
                              {terminal.isActive ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
                            </button>
                          </PermissionGate>

                          <PermissionGate permission="card_terminals.manage_status">
                            <button
                              title="Delete Terminal"
                              onClick={() => handleDelete(terminal)}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            >
                              <Trash2 size={16} />
                            </button>
                          </PermissionGate>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3 text-xs text-slate-500">
            <div>
              Showing page {currentPage} of {totalPages} ({totalCount} total terminals)
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft size={14} />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 w-8 p-0"
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        )}
      </div>

      <CardTerminalFormDialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={fetchTerminals}
        terminal={editingTerminal}
      />

      <CardTerminalStatusDialog
        isOpen={isStatusDialogOpen}
        onClose={() => setIsStatusDialogOpen(false)}
        onSuccess={fetchTerminals}
        terminal={statusTerminal}
      />
    </div>
  );
};
