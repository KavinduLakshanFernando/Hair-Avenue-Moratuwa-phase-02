import { customAxiosInstance } from '@/lib/axios';
import {
  Supplier,
  SupplierInvoice,
  SupplierPayment,
  SupplierStatement,
  SupplierApAgingReport,
} from '../types/supplier.types';

export const suppliersApi = {
  // Suppliers Master
  async getSuppliers(params?: { search?: string; status?: string }): Promise<Supplier[]> {
    return customAxiosInstance<Supplier[]>({
      url: '/api/v1/suppliers',
      method: 'GET',
      params,
    });
  },

  async getSupplierById(id: string): Promise<Supplier> {
    return customAxiosInstance<Supplier>({
      url: `/api/v1/suppliers/${id}`,
      method: 'GET',
    });
  },

  async createSupplier(data: any): Promise<Supplier> {
    return customAxiosInstance<Supplier>({
      url: '/api/v1/suppliers',
      method: 'POST',
      data,
    });
  },

  async updateSupplier(id: string, data: any): Promise<Supplier> {
    return customAxiosInstance<Supplier>({
      url: `/api/v1/suppliers/${id}`,
      method: 'PATCH',
      data,
    });
  },

  async toggleSupplierStatus(id: string): Promise<Supplier> {
    return customAxiosInstance<Supplier>({
      url: `/api/v1/suppliers/${id}/status`,
      method: 'PATCH',
    });
  },

  async deleteSupplier(id: string): Promise<{ success: boolean; message: string }> {
    return customAxiosInstance<{ success: boolean; message: string }>({
      url: `/api/v1/suppliers/${id}`,
      method: 'DELETE',
    });
  },

  async getSupplierStatement(id: string, fromDate?: string, toDate?: string): Promise<SupplierStatement> {
    return customAxiosInstance<SupplierStatement>({
      url: `/api/v1/suppliers/${id}/statement`,
      method: 'GET',
      params: { fromDate, toDate },
    });
  },

  // Supplier Invoices
  async getInvoices(params?: {
    supplierId?: string;
    status?: string;
    search?: string;
    fromDate?: string;
    toDate?: string;
    overdueOnly?: boolean;
  }): Promise<SupplierInvoice[]> {
    return customAxiosInstance<SupplierInvoice[]>({
      url: '/api/v1/supplier-invoices',
      method: 'GET',
      params,
    });
  },

  async getInvoiceById(id: string): Promise<SupplierInvoice> {
    return customAxiosInstance<SupplierInvoice>({
      url: `/api/v1/supplier-invoices/${id}`,
      method: 'GET',
    });
  },

  async createInvoice(data: any): Promise<SupplierInvoice> {
    return customAxiosInstance<SupplierInvoice>({
      url: '/api/v1/supplier-invoices',
      method: 'POST',
      data,
    });
  },

  async cancelInvoice(id: string, data: { cancellationReason: string }): Promise<SupplierInvoice> {
    return customAxiosInstance<SupplierInvoice>({
      url: `/api/v1/supplier-invoices/${id}/cancel`,
      method: 'PATCH',
      data,
    });
  },

  async getAgingReport(): Promise<SupplierApAgingReport> {
    return customAxiosInstance<SupplierApAgingReport>({
      url: '/api/v1/supplier-invoices/aging-report',
      method: 'GET',
    });
  },

  // Supplier Payments
  async getPayments(params?: {
    supplierId?: string;
    paymentMethod?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<SupplierPayment[]> {
    return customAxiosInstance<SupplierPayment[]>({
      url: '/api/v1/supplier-payments',
      method: 'GET',
      params,
    });
  },

  async getPaymentById(id: string): Promise<SupplierPayment> {
    return customAxiosInstance<SupplierPayment>({
      url: `/api/v1/supplier-payments/${id}`,
      method: 'GET',
    });
  },

  async createPayment(data: any): Promise<SupplierPayment> {
    return customAxiosInstance<SupplierPayment>({
      url: '/api/v1/supplier-payments',
      method: 'POST',
      data,
    });
  },

  async manageCheque(id: string, data: { action: 'CLEAR' | 'BOUNCE'; bounceReason?: string }): Promise<SupplierPayment> {
    return customAxiosInstance<SupplierPayment>({
      url: `/api/v1/supplier-payments/${id}/cheque-lifecycle`,
      method: 'PATCH',
      data,
    });
  },
};
