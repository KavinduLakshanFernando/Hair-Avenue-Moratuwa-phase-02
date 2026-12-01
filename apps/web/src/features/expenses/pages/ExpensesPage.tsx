import * as React from 'react';
import {
  Receipt,
  Plus,
  RefreshCw,
  Search,
  Coins,
  CreditCard,
  Building2,
  Tag,
  ChevronLeft,
  ChevronRight,
  Edit2,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { useAnyPermission } from '@/features/access-control/hooks/useAnyPermission';
import { useCashierTerminalLayout } from '@/features/access-control/hooks/useCashierTerminalLayout';
import { CashierPortalBackButton } from '@/features/pos/components/CashierPortalBackButton';
import { CASHIER_PORTAL_PAGE_PADDING_CLASS } from '@/features/pos/types/posTerminal';
import { cn } from '@/lib/utils';
import {
  expensesApi,
  type ExpenseItem,
  type ExpenseCategory,
  type ExpenseFilterParams,
} from '../api/expenses.api';
import { RecordExpenseDialog } from '../components/RecordExpenseDialog';
import { ExpenseCategoryDialog } from '../components/ExpenseCategoryDialog';
import { useSectionsControllerFindAll } from '@/generated/api/sections/sections';

type ActiveTab = 'expenses' | 'categories';

export const ExpensesPage: React.FC = () => {
  const isCashierTerminal = useCashierTerminalLayout();
  const canCreateExpense = useAnyPermission([
    'expenses.create',
    'pos:operate',
    'pos.access',
    'cash_drawer.record_cash_out',
  ]);
  const canManageCategories = usePermission('expenses.categories.manage');

  const [activeTab, setActiveTab] = React.useState<ActiveTab>('expenses');
  const [expenses, setExpenses] = React.useState<ExpenseItem[]>([]);
  const [categories, setCategories] = React.useState<ExpenseCategory[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [totalCount, setTotalCount] = React.useState(0);
  const [currentPage, setCurrentPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);

  // Filters
  const [search, setSearch] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('ALL');
  const [selectedSection, setSelectedSection] = React.useState('ALL');
  const [selectedMethod, setSelectedMethod] = React.useState('ALL');

  // Dialog states
  const [isRecordOpen, setIsRecordOpen] = React.useState(false);
  const [isCategoryOpen, setIsCategoryOpen] = React.useState(false);
  const [editingCategory, setEditingCategory] = React.useState<ExpenseCategory | null>(null);

  // Sections
  const { data: sectionsData } = useSectionsControllerFindAll();
  const sections = React.useMemo(() => {
    if (!sectionsData) return [];
    if (Array.isArray(sectionsData)) return sectionsData as any[];
    if ((sectionsData as any)?.data && Array.isArray((sectionsData as any).data)) {
      return (sectionsData as any).data;
    }
    return [];
  }, [sectionsData]);

  const loadData = React.useCallback(async () => {
    try {
      setIsLoading(true);

      // Load categories
      const catRes = await expensesApi.getCategories();
      const catList = Array.isArray(catRes) ? catRes : (catRes as any)?.data || [];
      setCategories(catList);

      // Load expenses
      const filterParams: ExpenseFilterParams = {
        page: currentPage,
        limit: 15,
        search: search.trim() || undefined,
        categoryId: selectedCategory !== 'ALL' ? selectedCategory : undefined,
        sectionId: selectedSection !== 'ALL' ? selectedSection : undefined,
        paymentMethod: selectedMethod !== 'ALL' ? selectedMethod : undefined,
      };

      const expRes = await expensesApi.getExpenses(filterParams);
      const items = expRes?.items || (expRes as any)?.data?.items || [];
      const meta = expRes?.meta || (expRes as any)?.data?.meta || {
        total: items.length,
        totalPages: 1,
        page: 1,
      };

      setExpenses(items);
      setTotalCount(meta.total);
      setTotalPages(meta.totalPages);
    } catch (err) {
      console.error('Failed to load expenses data', err);
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, search, selectedCategory, selectedSection, selectedMethod]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  // Financial aggregates
  const totals = React.useMemo(() => {
    let totalAll = 0;
    let totalCash = 0;
    let totalBank = 0;
    let totalCard = 0;

    for (const exp of expenses) {
      const amt = Number(exp.amount) || 0;
      totalAll += amt;
      if (exp.paymentMethod === 'CASH') totalCash += amt;
      else if (exp.paymentMethod === 'BANK_TRANSFER') totalBank += amt;
      else if (exp.paymentMethod === 'CARD') totalCard += amt;
    }

    return { totalAll, totalCash, totalBank, totalCard };
  }, [expenses]);

  const formatLkr = (num: number) => {
    return `LKR ${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const handleClearFilters = () => {
    setSearch('');
    setSelectedCategory('ALL');
    setSelectedSection('ALL');
    setSelectedMethod('ALL');
    setCurrentPage(1);
  };

  return (
    <div className={cn('space-y-6', isCashierTerminal && CASHIER_PORTAL_PAGE_PADDING_CLASS)}>
      {isCashierTerminal ? <CashierPortalBackButton /> : null}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div className="flex items-start gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#70204F] text-white shadow-xs shrink-0 mt-0.5">
            <Receipt className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[#281B2A]">
                {isCashierTerminal ? 'Salon expenses' : 'Expenses & Operational Costs'}
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF2F7] border border-[#EBDDE8] px-3 py-0.5 text-xs font-semibold text-[#70204F]">
                <Coins size={13} className="text-[#70204F]" />
                Cash Drawer Linked
              </span>
            </div>
            <p className="text-sm text-[#85778A] mt-1">
              {isCashierTerminal
                ? 'Record payouts and review expense history for this shift.'
                : 'Record salon expenses, track petty cash drawer payouts, and manage expense categories.'}
            </p>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => loadData()}
            className="rounded-xl border-[#EBDDE8] bg-white hover:bg-slate-50 text-[#85778A] text-xs font-medium h-9 px-3.5 shadow-2xs gap-1.5"
          >
            <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            Refresh
          </Button>

          {canManageCategories && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingCategory(null);
                setIsCategoryOpen(true);
              }}
              className="rounded-xl border-[#70204F]/30 bg-[#FAF0F5] hover:bg-[#F6EAF2] text-[#70204F] text-xs font-semibold h-9 px-3.5 shadow-2xs gap-1.5"
            >
              <Tag size={14} />
              + New Category
            </Button>
          )}

          {canCreateExpense && (
            <Button
              size="sm"
              onClick={() => setIsRecordOpen(true)}
              className="rounded-xl bg-[#70204F] hover:bg-[#5C1A41] text-white text-xs font-bold h-9 px-4 shadow-xs gap-1.5"
            >
              <Plus size={15} />
              Record Expense
            </Button>
          )}
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Expenses */}
        <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#85778A]">
              Total Page Expenses
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F]">
              <Receipt size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-extrabold text-[#281B2A]">{formatLkr(totals.totalAll)}</p>
            <p className="text-[11px] text-[#85778A] mt-0.5">{totalCount} total recorded entries</p>
          </div>
        </div>

        {/* Card 2: Cash Payouts */}
        <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#85778A]">
              Cash Drawer Payouts
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Coins size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-extrabold text-[#281B2A]">{formatLkr(totals.totalCash)}</p>
            <p className="text-[11px] text-amber-700 font-medium mt-0.5">Petty cash drawn from shifts</p>
          </div>
        </div>

        {/* Card 3: Bank / Card Expenses */}
        <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#85778A]">
              Bank & Card Payments
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <Building2 size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-extrabold text-[#281B2A]">{formatLkr(totals.totalBank + totals.totalCard)}</p>
            <p className="text-[11px] text-[#85778A] mt-0.5">Direct transfers & company cards</p>
          </div>
        </div>

        {/* Card 4: Categories */}
        <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#85778A]">
              Expense Categories
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FAF0F5] text-[#70204F]">
              <Tag size={16} />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xl font-extrabold text-[#281B2A]">{categories.length}</p>
            <p className="text-[11px] text-[#85778A] mt-0.5">
              {categories.filter((c) => c.isActive !== false).length} active operational categories
            </p>
          </div>
        </div>
      </div>

      {/* Tabs navigation */}
      <div className="flex border-b border-[#EBDDE8] gap-6 text-sm font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('expenses')}
          className={`pb-3 px-1 transition-all flex items-center gap-2 border-b-2 -mb-px ${
            activeTab === 'expenses'
              ? 'border-[#70204F] text-[#70204F]'
              : 'border-transparent text-[#85778A] hover:text-[#281B2A]'
          }`}
        >
          <Receipt size={16} />
          Expenses Ledger ({totalCount})
        </button>
        {(canManageCategories || !isCashierTerminal) && (
          <button
            type="button"
            onClick={() => setActiveTab('categories')}
            className={`pb-3 px-1 transition-all flex items-center gap-2 border-b-2 -mb-px ${
              activeTab === 'categories'
                ? 'border-[#70204F] text-[#70204F]'
                : 'border-transparent text-[#85778A] hover:text-[#281B2A]'
            }`}
          >
            <Tag size={16} />
            Expense Categories ({categories.length})
          </button>
        )}
      </div>

      {/* TAB 1: Expenses Ledger */}
      {activeTab === 'expenses' && (
        <div className="space-y-4">
          {/* Search and Filters Bar */}
          <div className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs space-y-3">
            {/* Search Input */}
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#85778A]"
              />
              <input
                type="text"
                placeholder="Search expense ref, description, or receipt reference..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-[#EBDDE8] bg-[#FAF8FA] text-xs font-medium text-[#281B2A] placeholder:text-[#85778A] focus:outline-none focus:border-[#70204F] focus:bg-white"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-3">
              {/* Category Filter */}
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F]"
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              {/* Section Filter */}
              <select
                value={selectedSection}
                onChange={(e) => {
                  setSelectedSection(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F]"
              >
                <option value="ALL">All Sections</option>
                {sections.map((sec: any) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>

              {/* Payment Method */}
              <select
                value={selectedMethod}
                onChange={(e) => {
                  setSelectedMethod(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F]"
              >
                <option value="ALL">All Payment Methods</option>
                <option value="CASH">Cash Register</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CARD">Company Card</option>
              </select>

              {(search || selectedCategory !== 'ALL' || selectedSection !== 'ALL' || selectedMethod !== 'ALL') && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="text-xs font-semibold text-[#70204F] hover:underline px-2"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="rounded-2xl border border-[#F3E8EE] bg-white overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F3E8EE] bg-[#FAF8FA] text-[11px] font-bold uppercase tracking-wider text-[#85778A]">
                    <th className="py-3 px-4">Expense Ref</th>
                    <th className="py-3 px-4">Date / Time</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4">Cost Center</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Recorded By</th>
                    <th className="py-3 px-4">Receipt Ref</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E8EE]">
                  {isLoading ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-xs text-[#85778A]">
                        <RefreshCw className="animate-spin w-5 h-5 mx-auto mb-2 text-[#70204F]" />
                        Loading expenses...
                      </td>
                    </tr>
                  ) : expenses.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-xs text-[#85778A]">
                        <Receipt className="w-8 h-8 mx-auto mb-2 text-[#EBDDE8]" />
                        No expenses found for the selected filters.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-[#FAF8FA] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[#70204F]">
                          {exp.expenseNumber}
                        </td>
                        <td className="py-3.5 px-4 text-[#85778A] whitespace-nowrap">
                          {new Date(exp.expenseDate).toLocaleDateString('en-GB')}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF0F5] border border-[#F3E8EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#70204F]">
                            {exp.category?.name || 'General'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs font-medium text-[#281B2A]">
                          <p className="truncate">{exp.description}</p>
                          {exp.notes && (
                            <p className="text-[10px] text-[#85778A] truncate">{exp.notes}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-[#85778A]">
                          {exp.section?.name || 'Shared Salon'}
                        </td>
                        <td className="py-3.5 px-4">
                          {exp.paymentMethod === 'CASH' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                              <Coins size={11} /> Cash
                            </span>
                          )}
                          {exp.paymentMethod === 'BANK_TRANSFER' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                              <Building2 size={11} /> Bank
                            </span>
                          )}
                          {exp.paymentMethod === 'CARD' && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                              <CreditCard size={11} /> Card
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-[#281B2A]">
                          {formatLkr(Number(exp.amount))}
                        </td>
                        <td className="py-3.5 px-4 text-[#85778A]">
                          {exp.createdBy
                            ? `${exp.createdBy.firstName} ${exp.createdBy.lastName}`
                            : 'System'}
                        </td>
                        <td className="py-3.5 px-4 text-[#85778A] font-mono text-[11px]">
                          {exp.receiptReference || '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          {exp.status === 'PAID' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle2 size={10} /> PAID
                            </span>
                          )}
                          {exp.status === 'VOID' && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                              <XCircle size={10} /> VOID
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-[#F3E8EE] px-4 py-3 text-xs text-[#85778A]">
                <span>
                  Showing page {currentPage} of {totalPages} ({totalCount} total)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="h-8 w-8 p-0 rounded-lg border-[#EBDDE8]"
                  >
                    <ChevronLeft size={14} />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="h-8 w-8 p-0 rounded-lg border-[#EBDDE8]"
                  >
                    <ChevronRight size={14} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Categories */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-[#85778A]">
              Define and categorize salon operational expenses. Both cashiers and administrators can select from active categories.
            </p>
            {canManageCategories && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingCategory(null);
                  setIsCategoryOpen(true);
                }}
                className="rounded-xl bg-[#70204F] hover:bg-[#5C1A41] text-white text-xs font-bold h-9 px-4 gap-1.5"
              >
                <Plus size={14} />
                New Category
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl border border-[#F3E8EE] bg-white p-4 shadow-2xs flex flex-col justify-between hover:border-[#70204F]/30 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-[#70204F] bg-[#FAF0F5] px-2 py-0.5 rounded-md border border-[#F3E8EE]">
                      {cat.code}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        cat.isActive !== false
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {cat.isActive !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#281B2A] mt-2.5">{cat.name}</h3>
                  <p className="text-xs text-[#85778A] mt-1 line-clamp-2">
                    {cat.description || 'No description provided.'}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#F3E8EE] flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-[#85778A] block">Total Spend</span>
                    <span className="text-xs font-bold text-[#281B2A]">
                      {formatLkr(Number(cat.totalExpenses || 0))}
                    </span>
                  </div>
                  {canManageCategories && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingCategory(cat);
                        setIsCategoryOpen(true);
                      }}
                      className="h-8 px-2.5 text-xs text-[#70204F] hover:bg-[#FAF0F5] rounded-lg gap-1"
                    >
                      <Edit2 size={12} />
                      Edit
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Record Expense Dialog */}
      <RecordExpenseDialog
        open={isRecordOpen}
        onOpenChange={setIsRecordOpen}
        onSuccess={() => loadData()}
        onOpenNewCategory={
          canManageCategories
            ? () => {
                setEditingCategory(null);
                setIsCategoryOpen(true);
              }
            : undefined
        }
      />

      {/* Expense Category Dialog */}
      <ExpenseCategoryDialog
        open={isCategoryOpen}
        onOpenChange={setIsCategoryOpen}
        categoryToEdit={editingCategory}
        onSuccess={() => loadData()}
      />
    </div>
  );
};
