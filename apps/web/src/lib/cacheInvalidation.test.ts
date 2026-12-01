import { describe, it, expect, vi, beforeEach } from 'vitest';
import { invalidateQueriesByDomain, invalidateByMutationUrl } from './cacheInvalidation';
import { queryClient } from './queryClient';

describe('Cache Invalidation Architecture', () => {
  beforeEach(() => {
    vi.spyOn(queryClient, 'invalidateQueries').mockImplementation(() => Promise.resolve());
  });

  it('invalidates product and inventory queries on product creation/update', () => {
    invalidateQueriesByDomain({ products: true, inventory: true });

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/products'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['products'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/inventory'],
    });
  });

  it('invalidates supplier invoices and supplier summaries on supplier payment', () => {
    invalidateQueriesByDomain({
      supplierPayments: true,
      supplierInvoices: true,
      suppliers: true,
    });

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/supplier-payments'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/supplier-invoices'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/suppliers'],
    });
  });

  it('invalidates cash drawer and expense views on expense recording', () => {
    invalidateQueriesByDomain({ expenses: true, cashDrawer: true });

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/expenses'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/cash-drawer'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/cash-drawer/current'],
    });
  });

  it('invalidates invoices, payments, cash drawer, and products on POS invoice settlement', () => {
    invalidateQueriesByDomain({
      invoices: true,
      payments: true,
      cashDrawer: true,
      products: true,
    });

    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/invoices'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/payments'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/cash-drawer'],
    });
    expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/api/v1/products'],
    });
  });

  describe('invalidateByMutationUrl', () => {
    it('automatically triggers supplier and invoice invalidation for POST /api/v1/supplier-invoices', () => {
      invalidateByMutationUrl('/api/v1/supplier-invoices', 'POST');
      expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/api/v1/supplier-invoices'],
      });
      expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/api/v1/suppliers'],
      });
    });

    it('ignores GET requests to prevent unnecessary refetch loops', () => {
      vi.clearAllMocks();
      invalidateByMutationUrl('/api/v1/products?limit=20', 'GET');
      expect(queryClient.invalidateQueries).not.toHaveBeenCalled();
    });

    it('automatically invalidates GRN, products and suppliers on GRN confirmation', () => {
      invalidateByMutationUrl('/api/v1/grns/grn-123/confirm', 'POST');
      expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/api/v1/grns'],
      });
      expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/api/v1/products'],
      });
      expect(queryClient.invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/api/v1/suppliers'],
      });
    });
  });
});
