import * as React from 'react';
import { X, Tag, AlertCircle, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  expensesApi,
  type ExpenseCategory,
  type CreateCategoryPayload,
  type UpdateCategoryPayload,
} from '../api/expenses.api';
import { invalidateQueriesByDomain } from '@/lib/cacheInvalidation';

interface ExpenseCategoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryToEdit?: ExpenseCategory | null;
  onSuccess: () => void;
}

export const ExpenseCategoryDialog: React.FC<ExpenseCategoryDialogProps> = ({
  open,
  onOpenChange,
  categoryToEdit,
  onSuccess,
}) => {
  const [code, setCode] = React.useState('');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [isActive, setIsActive] = React.useState(true);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (categoryToEdit) {
      setCode(categoryToEdit.code || '');
      setName(categoryToEdit.name || '');
      setDescription(categoryToEdit.description || '');
      setIsActive(categoryToEdit.isActive !== false);
    } else {
      setCode('');
      setName('');
      setDescription('');
      setIsActive(true);
    }
    setErrorMessage(null);
  }, [categoryToEdit, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Please enter a category name.');
      return;
    }

    try {
      setIsSubmitting(true);
      if (categoryToEdit) {
        const payload: UpdateCategoryPayload = {
          name: name.trim(),
          description: description.trim() || undefined,
          isActive,
        };
        await expensesApi.updateCategory(categoryToEdit.id, payload);
      } else {
        if (!code.trim()) {
          setErrorMessage('Please enter a category code (e.g. SALON_SUPPLIES, TEA_COFFEE).');
          return;
        }
        const payload: CreateCategoryPayload = {
          code: code.trim().toUpperCase().replace(/\s+/g, '_'),
          name: name.trim(),
          description: description.trim() || undefined,
        };
        await expensesApi.createCategory(payload);
      }

      invalidateQueriesByDomain({ expenses: true });
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save category. Please check your inputs.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-2xl border border-[#F3E8EE] bg-white shadow-xl">
        <div className="bg-[#70204F] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center">
              <Tag className="h-5 w-5 text-white" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold text-white tracking-wide">
                {categoryToEdit ? 'Edit Expense Category' : 'New Expense Category'}
              </DialogTitle>
              <p className="text-xs text-white/80 mt-0.5">
                {categoryToEdit ? 'Update details or status' : 'Define a category for salon expense categorization'}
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

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#281B2A]">
              Category Code <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. CLEANING_SUPPLIES"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
              disabled={!!categoryToEdit || isSubmitting}
              className={`w-full h-10 px-3 rounded-xl border border-[#EBDDE8] text-xs font-mono font-medium focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F] ${
                categoryToEdit ? 'bg-slate-100 text-slate-500 cursor-not-allowed' : 'bg-white text-[#281B2A]'
              }`}
            />
            {categoryToEdit && (
              <p className="text-[10px] text-[#85778A]">Category codes cannot be changed once created.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#281B2A]">
              Category Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Salon Cleaning & Sanitization"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isSubmitting}
              className="w-full h-10 px-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#281B2A]">
              Description (Optional)
            </label>
            <textarea
              placeholder="Brief description of what this category covers..."
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
              className="w-full p-3 rounded-xl border border-[#EBDDE8] bg-white text-xs font-medium text-[#281B2A] focus:outline-none focus:border-[#70204F] focus:ring-1 focus:ring-[#70204F]"
            />
          </div>

          {categoryToEdit && (
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#FAF0F5] border border-[#F3E8EE]">
              <div>
                <p className="text-xs font-bold text-[#281B2A]">Active Status</p>
                <p className="text-[11px] text-[#85778A]">
                  Inactive categories are hidden from new expense entry dropdowns.
                </p>
              </div>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#70204F] cursor-pointer"
              />
            </div>
          )}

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
              <Check size={14} />
              {isSubmitting ? 'Saving...' : categoryToEdit ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
