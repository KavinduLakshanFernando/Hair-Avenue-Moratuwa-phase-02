import { customAxiosInstance } from '@/lib/axios';

export interface ExpenseCategory {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  totalExpenses?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExpenseItem {
  id: string;
  expenseNumber: string;
  categoryId: string;
  category?: {
    id: string;
    code: string;
    name: string;
  };
  sectionId?: string | null;
  section?: {
    id: string;
    name: string;
  } | null;
  description: string;
  amount: number;
  paymentMethod: 'CASH' | 'CARD' | 'BANK_TRANSFER';
  status: 'PENDING' | 'PAID' | 'VOID';
  receiptReference?: string | null;
  notes?: string | null;
  expenseDate: string;
  createdById?: string;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
    username: string;
  };
  cashDrawerSessionId?: string | null;
  cashDrawerMovementId?: string | null;
  createdAt: string;
}

export interface ExpensesListResponse {
  items: ExpenseItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ExpenseFilterParams {
  categoryId?: string;
  sectionId?: string;
  paymentMethod?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateExpensePayload {
  categoryId: string;
  amount: number;
  paymentMethod: 'CASH' | 'CARD' | 'BANK_TRANSFER';
  description: string;
  receiptReference?: string;
  sectionId?: string;
  notes?: string;
  expenseDate?: string;
}

export interface CreateCategoryPayload {
  code: string;
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
  isActive?: boolean;
}

export const expensesApi = {
  // Categories
  async getCategories(): Promise<ExpenseCategory[]> {
    const res = await customAxiosInstance<ExpenseCategory[]>({
      url: '/api/v1/expenses/categories',
      method: 'GET',
    });
    return (res as any)?.data || res;
  },

  async createCategory(payload: CreateCategoryPayload): Promise<ExpenseCategory> {
    const res = await customAxiosInstance<ExpenseCategory>({
      url: '/api/v1/expenses/categories',
      method: 'POST',
      data: payload,
    });
    return (res as any)?.data || res;
  },

  async updateCategory(id: string, payload: UpdateCategoryPayload): Promise<ExpenseCategory> {
    const res = await customAxiosInstance<ExpenseCategory>({
      url: `/api/v1/expenses/categories/${id}`,
      method: 'PATCH',
      data: payload,
    });
    return (res as any)?.data || res;
  },

  // Expenses
  async getExpenses(params?: ExpenseFilterParams): Promise<ExpensesListResponse> {
    const res = await customAxiosInstance<ExpensesListResponse>({
      url: '/api/v1/expenses',
      method: 'GET',
      params,
    });
    return (res as any)?.data || res;
  },

  async getExpenseById(id: string): Promise<ExpenseItem> {
    const res = await customAxiosInstance<ExpenseItem>({
      url: `/api/v1/expenses/${id}`,
      method: 'GET',
    });
    return (res as any)?.data || res;
  },

  async createExpense(payload: CreateExpensePayload): Promise<ExpenseItem> {
    const res = await customAxiosInstance<ExpenseItem>({
      url: '/api/v1/expenses',
      method: 'POST',
      data: payload,
    });
    return (res as any)?.data || res;
  },
};
