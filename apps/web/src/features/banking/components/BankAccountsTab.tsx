import * as React from 'react';
import {
  Building2,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PermissionGate } from '@/features/access-control/components/PermissionGate';
import { customAxiosInstance } from '@/lib/axios';
import { BankAccountFormDialog } from './BankAccountFormDialog';
import { BankAccountStatusDialog } from './BankAccountStatusDialog';
import type { BankAccountResponseDto } from '@/generated/api/model';

export const BankAccountsTab: React.FC = () => {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'true' | 'false'>('all');
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 10;

  const [bankAccounts, setBankAccounts] = React.useState<BankAccountResponseDto[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Dialog states
  const [isFormOpen, setIsFormOpen] = React.useState(false);
  const [editingAccount, setEditingAccount] = React.useState<BankAccountResponseDto | null>(null);
  const [isStatusDialogOpen, setIsStatusDialogOpen] = React.useState(false);
  const [statusAccount, setStatusAccount] = React.useState<BankAccountResponseDto | null>(null);

  React.useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const fetchAccounts = React.useCallback(async () => {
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
        data: BankAccountResponseDto[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      }>({
        url: '/api/v1/bank-accounts',
        method: 'GET',
        params,
      });

      setBankAccounts(res.data || []);
      setTotalCount(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err: any) {
      setErrorMessage(err?.response?.data?.message || 'Failed to load bank accounts');
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, statusFilter]);

  React.useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleDelete = async (account: BankAccountResponseDto) => {
    if (
      !window.confirm(
        `Are you sure you want to delete bank account "${account.accountAlias}"? This action cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      await customAxiosInstance({
        url: `/api/v1/bank-accounts/${account.id}`,
        method: 'DELETE',
      });
      fetchAccounts();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Cannot delete bank account. It may be assigned to a salon section or linked to card terminals.';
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
              placeholder="Search by alias, bank, holder..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setCurrentPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Statuses</option>
            <option value="true">Active Only</option>
            <option value="false">Inactive Only</option>
          </select>
        </div>

        <PermissionGate permission="bank_accounts.create">
          <Button
            onClick={() => {
              setEditingAccount(null);
              setIsFormOpen(true);
            }}
            className="flex items-center gap-2 bg-[#70204F] hover:bg-[#5C1B42] text-white rounded-xl shadow-xs"
          >
            <Plus size={16} />
            <span>Add Bank Account</span>
          </Button>
        </PermissionGate>
      </div>

      {errorMessage && (
        <div className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {errorMessage}
        </div>
      )}

      {/* Accounts Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3.5">Account Alias</th>
                <th className="px-6 py-3.5">Bank &amp; Branch</th>
                <th className="px-6 py-3.5">Account Number</th>
                <th className="px-6 py-3.5">Account Holder</th>
                <th className="px-6 py-3.5">Assigned Sections</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    Loading bank accounts...
                  </td>
                </tr>
              ) : bankAccounts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    No bank accounts found matching the criteria.
                  </td>
                </tr>
              ) : (
                bankAccounts.map((account) => (
                  <tr key={account.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="rounded-md bg-blue-50 p-2 text-blue-600">
                          <Building2 size={16} />
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">{account.accountAlias}</div>
                          {account.notes && (
                            <div className="text-xs text-slate-400 max-w-xs truncate">
                              {typeof account.notes === 'string' ? account.notes : ''}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-800 font-medium">{account.bankName}</div>
                      <div className="text-xs text-slate-400">
                        {typeof account.branch === 'string' ? account.branch : '—'}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-1 rounded w-fit">
                        <ShieldCheck size={12} className="text-slate-400" />
                        <span>{account.accountNumberMasked}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{account.accountHolderName}</td>
                    <td className="px-6 py-4">
                      {account.assignedSections && account.assignedSections.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {account.assignedSections.map((sec) => (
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
                        variant={account.isActive ? 'default' : 'secondary'}
                        className={
                          account.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }
                      >
                        {account.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <PermissionGate permission="bank_accounts.update">
                          <button
                            title="Edit Account"
                            onClick={() => {
                              setEditingAccount(account);
                              setIsFormOpen(true);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors"
                          >
                            <Edit2 size={16} />
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="bank_accounts.manage_status">
                          <button
                            title={account.isActive ? 'Deactivate' : 'Activate'}
                            onClick={() => {
                              setStatusAccount(account);
                              setIsStatusDialogOpen(true);
                            }}
                            className={`rounded p-1 transition-colors ${
                              account.isActive
                                ? 'text-amber-600 hover:bg-amber-50'
                                : 'text-emerald-600 hover:bg-emerald-50'
                            }`}
                          >
                            {account.isActive ? <XCircle size={16} /> : <CheckCircle2 size={16} />}
                          </button>
                        </PermissionGate>

                        <PermissionGate permission="bank_accounts.manage_status">
                          <button
                            title="Delete Account"
                            onClick={() => handleDelete(account)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </PermissionGate>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3 text-xs text-slate-500">
            <div>
              Showing page {currentPage} of {totalPages} ({totalCount} total accounts)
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

      <BankAccountFormDialog
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSuccess={fetchAccounts}
        bankAccount={editingAccount}
      />

      <BankAccountStatusDialog
        isOpen={isStatusDialogOpen}
        onClose={() => setIsStatusDialogOpen(false)}
        onSuccess={fetchAccounts}
        bankAccount={statusAccount}
      />
    </div>
  );
};
