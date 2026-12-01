import { queryClient } from './queryClient';

export interface InvalidationTargets {
  products?: boolean;
  categories?: boolean;
  suppliers?: boolean;
  supplierInvoices?: boolean;
  supplierPayments?: boolean;
  grns?: boolean;
  cashDrawer?: boolean;
  customers?: boolean;
  appointments?: boolean;
  invoices?: boolean;
  payments?: boolean;
  vouchers?: boolean;
  expenses?: boolean;
  inventory?: boolean;
}

/**
 * Centrally invalidates query keys for specified domain models.
 * Matches both Orval URL query keys and manual string keys across all active views.
 */
export const invalidateQueriesByDomain = (targets: InvalidationTargets): void => {
  if (targets.products) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/products'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/retail-inventory'] });
  }

  if (targets.categories) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/product-categories'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/service-categories'] });
    queryClient.invalidateQueries({ queryKey: ['categories'] });
  }

  if (targets.suppliers) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
  }

  if (targets.supplierInvoices) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/supplier-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['supplier-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
  }

  if (targets.supplierPayments) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/supplier-payments'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/supplier-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['supplier-payments'] });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
  }

  if (targets.grns) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/grns'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/products'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/suppliers'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/supplier-invoices'] });
    queryClient.invalidateQueries({ queryKey: ['grns'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['suppliers'] });
  }

  if (targets.cashDrawer) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer/current'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer/balance'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer/sessions'] });
  }

  if (targets.customers) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/customers'] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
  }

  if (targets.appointments) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/appointments'] });
    queryClient.invalidateQueries({ queryKey: ['appointments'] });
  }

  if (targets.invoices) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/invoices'] });
    queryClient.invalidateQueries({ queryKey: ['invoices'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/payments'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/products'] });
    queryClient.invalidateQueries({ queryKey: ['cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
  }

  if (targets.payments) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/payments'] });
    queryClient.invalidateQueries({ queryKey: ['payments'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/invoices'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['cash-drawer'] });
  }

  if (targets.vouchers) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/vouchers'] });
    queryClient.invalidateQueries({ queryKey: ['vouchers'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/invoices'] });
  }

  if (targets.expenses) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/expenses'] });
    queryClient.invalidateQueries({ queryKey: ['expenses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/cash-drawer'] });
    queryClient.invalidateQueries({ queryKey: ['cash-drawer'] });
  }

  if (targets.inventory) {
    queryClient.invalidateQueries({ queryKey: ['/api/v1/inventory'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/opening-stock-entries'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/quick-stock-receive'] });
    queryClient.invalidateQueries({ queryKey: ['/api/v1/products'] });
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
  }
};

/**
 * Automatically evaluates a mutating request URL and executes the appropriate invalidations.
 */
export const invalidateByMutationUrl = (url?: string, method?: string): void => {
  if (!url) return;
  const upperMethod = (method || 'GET').toUpperCase();
  if (upperMethod === 'GET' || upperMethod === 'HEAD' || upperMethod === 'OPTIONS') {
    return;
  }

  const path = url.toLowerCase();

  // Mapping mutations to affected domains
  const targets: InvalidationTargets = {};

  if (path.includes('/products')) {
    targets.products = true;
    targets.inventory = true;
  }
  if (path.includes('/product-categories') || path.includes('/service-categories') || path.includes('/categories')) {
    targets.categories = true;
    targets.products = true;
  }
  if (path.includes('/opening-stock') || path.includes('/quick-stock-receive') || path.includes('/retail-inventory')) {
    targets.inventory = true;
    targets.products = true;
  }
  if (path.includes('/grns') || path.includes('/goods-received-notes')) {
    targets.grns = true;
    targets.products = true;
    targets.suppliers = true;
    targets.supplierInvoices = true;
  }
  if (path.includes('/supplier-payments')) {
    targets.supplierPayments = true;
    targets.supplierInvoices = true;
    targets.suppliers = true;
  } else if (path.includes('/supplier-invoices')) {
    targets.supplierInvoices = true;
    targets.suppliers = true;
  } else if (path.includes('/suppliers')) {
    targets.suppliers = true;
  }
  if (path.includes('/cash-drawer')) {
    targets.cashDrawer = true;
  }
  if (path.includes('/customers')) {
    targets.customers = true;
  }
  if (path.includes('/appointments')) {
    targets.appointments = true;
  }
  if (path.includes('/invoices')) {
    targets.invoices = true;
    targets.cashDrawer = true;
    targets.products = true;
  }
  if (path.includes('/payments')) {
    targets.payments = true;
    targets.invoices = true;
    targets.cashDrawer = true;
  }
  if (path.includes('/vouchers')) {
    targets.vouchers = true;
    targets.cashDrawer = true;
    targets.invoices = true;
  }
  if (path.includes('/expenses')) {
    targets.expenses = true;
    targets.cashDrawer = true;
  }

  if (Object.keys(targets).length > 0) {
    invalidateQueriesByDomain(targets);
  }
};
