import * as React from 'react';
import {
  X,
  Receipt,
  AlertCircle,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  expensesApi,
  type ExpenseCategory,
  type CreateExpensePayload,
} from '../api/expenses.api';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';

interface RecordExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  onOpenNewCategory?: () => void;
}

export const RecordExpenseDialog: React.FC<RecordExpenseDialogProps> = ({
  open,
  onOpenChange,
  onSuccess,
  onOpenNewCategory,
}) => {
  const [categories, setCategories] = React.useState<ExpenseCategory[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = React.useState(false);
  const [categoriesLoadError, setCategoriesLoadError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Form fields
  const [categoryId, setCategoryId] = React.useState<string>('');
  const [amount, setAmount] = React.useState<string>('');
  const [description, setDescription] = React.useState<string>('');
  const [expenseDate, setExpenseDate] = React.useState<string>(
    new Date().toISOString().split('T')[0]
  );

  // Load categories on open
  React.useEffect(() => {
    if (open) {
      loadCategories();
      setErrorMessage(null);
    }
  }, [open]);

  const loadCategories = async () => {
    try {
      setIsLoadingCategories(true);
      setCategoriesLoadError(null);
      const res = await expensesApi.getCategories();
      const list = Array.isArray(res) ? res : (res as { data?: ExpenseCategory[] })?.data || [];
      const activeOnly = list.filter((c: ExpenseCategory) => c.isActive !== false);
      setCategories(activeOnly);
      if (activeOnly.length > 0) {
        setCategoryId((prev) => prev || activeOnly[0].id);
        setCategoriesLoadError(null);
      } else {
        setCategoryId('');
        setCategoriesLoadError(
          'No expense categories are set up yet. Use “Add New Category” or ask a manager to add categories.',
        );
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number; data?: { message?: string | string[] } } };
      const status = axiosErr.response?.status;
      const rawMsg = axiosErr.response?.data?.message;
      const msg = Array.isArray(rawMsg) ? rawMsg.join(', ') : rawMsg;
      setCategories([]);
      setCategoryId('');
      if (status === 403) {
        setCategoriesLoadError(
          msg ||
            'You do not have permission to load expense categories. Log out and back in after your role is updated, or contact a manager.',
        );
      } else {
        setCategoriesLoadError(msg || 'Could not load expense categories. Check your connection and try again.');
      }
    } finally {
      setIsLoadingCategories(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const parsedAmount = parseFloat(amount);
    if (!categoryId) {
      setErrorMessage('Please select an expense category.');
      return;
    }
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Please enter a valid amount greater than 0.');
      return;
    }
    if (!description.trim()) {
      setErrorMessage('Please provide a brief description / purpose for the expense.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload: CreateExpensePayload = {
        categoryId,
        amount: parsedAmount,
        paymentMethod: 'CASH', // Always cash payout from the shared cash drawer
        description: description.trim(),
        expenseDate: expenseDate ? new Date(expenseDate).toISOString() : undefined,
      };

      await expensesApi.createExpense(payload);
      invalidateQueriesByDomain({ expenses: true, cashDrawer: true });
      // Reset form
      setAmount('');
      setDescription('');
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to record expense. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden rounded-2xl border border-[#F3E8EE] bg-white shadow-xl">
        {/* Header matching Salon Plum Brand */}
        <div className="bg-[#70204F] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Receipt className="h-5 w-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-white tracking-wide">
                Record Salon Expense
              </DialogTitle>
              <p className="text-xs text-white/80 mt-0.5">
                Record operational costs, petty cash payouts and salon bills
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="text-white/70 hover:text-white rounded-lg p-1 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Category Select + Add Category Button */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#281B2A]">
                Expense Category <span className="text-red-500">*</span>
              </label>
              {onOpenNewCategory && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenNewCategory();
                  }}
                  className="text-[11px] font-semibold text-[#70204F] hover:underline inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  Add New Category
                </button>
              )}
            </div>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={isLoadingCategories || isSubmitting || categories.length === 0}
              className="w-full h-10 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
            >
              <option value="" disabled>
                {isLoadingCategories ? 'Loading categories...' : '-- Select Category --'}
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.code})
                </option>
              ))}
            </select>
            {categoriesLoadError && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                {categoriesLoadError}
              </p>
            )}
          </div>

          {/* Amount & Date Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#281B2A]">
                Amount (LKR) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-[#85778A]">
                  Rs.
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-bold text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#281B2A]">
                Expense Date <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full h-10 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
                />
              </div>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#281B2A]">
              Description / Purpose <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Refreshments for staff, Cleaning liquids, Minor repair..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              className="w-full h-10 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F3E8EE]">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
              className="rounded-xl border-[#EBDDE8] text-xs font-semibold text-[#85778A] hover:bg-slate-50 h-10 px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="rounded-xl bg-[#70204F] hover:bg-[#5C1A41] text-white text-xs font-bold h-10 px-6 shadow-sm gap-2"
            >
              <Receipt size={14} />
              {isSubmitting ? 'Recording...' : 'Record Expense'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
