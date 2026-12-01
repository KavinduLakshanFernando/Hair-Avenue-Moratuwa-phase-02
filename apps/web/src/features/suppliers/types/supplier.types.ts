export interface Supplier {
  id: string;
  supplierCode: string;
  name: string;
  contactPerson?: string | null;
  phone: string;
  email?: string | null;
  address?: string | null;
  taxNumber?: string | null;
  creditPeriodDays: number;
  creditLimit?: number | null;
  bankName?: string | null;
  bankBranch?: string | null;
  accountNumber?: string | null;
  accountName?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  notes?: string | null;
  totalInvoicedAmount: number;
  totalPaidAmount: number;
  totalOutstandingAmount: number;
  invoiceCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceAllocation {
  id: string;
  paymentCode: string;
  paymentDate: string;
  paymentMethod: string;
  allocatedAmount: number;
}

export interface SupplierInvoice {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  invoiceNumber: string;
  referenceCode: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  isOverdue: boolean;
  daysOverdue: number;
  notes?: string | null;
  cancellationReason?: string | null;
  cancelledAt?: string | null;
  allocations: InvoiceAllocation[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentAllocation {
  id: string;
  invoiceId: string;
  referenceCode: string;
  invoiceNumber: string;
  allocatedAmount: number;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  paymentCode: string;
  paymentDate: string;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'CHEQUE';
  amount: number;
  status: 'CONFIRMED' | 'PENDING_CLEARANCE' | 'BOUNCED' | 'CANCELLED';
  referenceNumber?: string | null;
  bankAccountId?: string | null;
  bankAccountAlias?: string | null;
  cashDrawerSessionId?: string | null;
  cashDrawerMovementNumber?: string | null;
  chequeNumber?: string | null;
  chequeBankName?: string | null;
  chequeDueDate?: string | null;
  clearedAt?: string | null;
  bouncedAt?: string | null;
  bounceReason?: string | null;
  notes?: string | null;
  allocations: PaymentAllocation[];
  createdAt: string;
  updatedAt: string;
}

export interface StatementItem {
  date: string;
  type: 'INVOICE' | 'PAYMENT';
  referenceCode: string;
  externalReference?: string | null;
  details?: string | null;
  debit: number;
  credit: number;
  runningBalance: number;
}

export interface SupplierStatement {
  supplier: Supplier;
  totalInvoiced: number;
  totalPaid: number;
  currentOutstanding: number;
  items: StatementItem[];
}

export interface AgingBucketSummary {
  currentAmount: number;
  days1To30Amount: number;
  days31To60Amount: number;
  days60PlusAmount: number;
  totalOverdueAmount: number;
  totalOutstandingAmount: number;
}

export interface SupplierAgingBreakdown {
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  creditPeriodDays: number;
  aging: AgingBucketSummary;
}

export interface SupplierApAgingReport {
  grandTotal: AgingBucketSummary;
  suppliers: SupplierAgingBreakdown[];
}
