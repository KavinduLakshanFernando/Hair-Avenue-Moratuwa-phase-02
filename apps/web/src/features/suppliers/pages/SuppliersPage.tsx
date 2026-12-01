import * as React from 'react';
import {
  Building2,
  FileText,
  CreditCard,
  BarChart3,
  Plus,
  ShieldCheck,
  TrendingDown,
  AlertTriangle,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePermission } from '@/features/access-control/hooks/usePermission';
import { suppliersApi } from '../api/suppliers.api';
import {
  Supplier,
  SupplierInvoice,
  SupplierPayment,
  SupplierApAgingReport,
} from '../types/supplier.types';
import { SuppliersListTab } from '../components/SuppliersListTab';
import { SupplierInvoicesTab } from '../components/SupplierInvoicesTab';
import { SupplierPaymentsTab } from '../components/SupplierPaymentsTab';
import { SupplierAgingTab } from '../components/SupplierAgingTab';
import { SupplierFormDialog } from '../components/SupplierFormDialog';
import { RecordSupplierInvoiceDialog } from '../components/RecordSupplierInvoiceDialog';
import { RecordSupplierPaymentDialog } from '../components/RecordSupplierPaymentDialog';
import { SupplierStatementDialog } from '../components/SupplierStatementDialog';
import { ManageChequeDialog } from '../components/ManageChequeDialog';

type ActiveTab = 'suppliers' | 'invoices' | 'payments' | 'aging';

export const SuppliersPage: React.FC = () => {
  const canCreateSuppliers = usePermission('suppliers.create');
  const canCreateInvoices = usePermission('supplier_invoices.create');
  const canCreatePayments = usePermission('supplier_payments.create');

  const [activeTab, setActiveTab] = React.useState<ActiveTab>('suppliers');

  // Master Data
  const [suppliers, setSuppliers] = React.useState<Supplier[]>([]);
  const [invoices, setInvoices] = React.useState<SupplierInvoice[]>([]);
  const [payments, setPayments] = React.useState<SupplierPayment[]>([]);
  const [agingReport, setAgingReport] = React.useState<SupplierApAgingReport | null>(null);

  const [isLoadingSuppliers, setIsLoadingSuppliers] = React.useState(false);
  const [isLoadingInvoices, setIsLoadingInvoices] = React.useState(false);
  const [isLoadingPayments, setIsLoadingPayments] = React.useState(false);
  const [isLoadingAging, setIsLoadingAging] = React.useState(false);

  // Filters
  const [supplierSearch, setSupplierSearch] = React.useState('');
  const [supplierStatusFilter, setSupplierStatusFilter] = React.useState('ALL');

  const [invoiceSearch, setInvoiceSearch] = React.useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = React.useState('ALL');
  const [invoiceOverdueOnly, setInvoiceOverdueOnly] = React.useState(false);

  const [paymentSearch, setPaymentSearch] = React.useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = React.useState('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = React.useState('ALL');

  // Dialog State
  const [isSupplierFormOpen, setIsSupplierFormOpen] = React.useState(false);
  const [editingSupplier, setEditingSupplier] = React.useState<Supplier | null>(null);

  const [isInvoiceDialogOpen, setIsInvoiceDialogOpen] = React.useState(false);
  const [selectedSupplierForBill, setSelectedSupplierForBill] = React.useState<string | undefined>();

  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = React.useState(false);
  const [selectedSupplierForPayment, setSelectedSupplierForPayment] = React.useState<string | undefined>();

  const [isStatementDialogOpen, setIsStatementDialogOpen] = React.useState(false);
  const [statementSupplier, setStatementSupplier] = React.useState<Supplier | null>(null);

  const [isManageChequeOpen, setIsManageChequeOpen] = React.useState(false);
  const [selectedChequePayment, setSelectedChequePayment] = React.useState<SupplierPayment | null>(null);

  // Load Data
  const loadSuppliers = React.useCallback(() => {
    setIsLoadingSuppliers(true);
    suppliersApi
      .getSuppliers({
        search: supplierSearch || undefined,
        status: supplierStatusFilter === 'ALL' ? undefined : supplierStatusFilter,
      })
      .then((data) => setSuppliers(Array.isArray(data) ? data : (data as any)?.data || []))
      .catch(() => {})
      .finally(() => setIsLoadingSuppliers(false));
  }, [supplierSearch, supplierStatusFilter]);

  const loadInvoices = React.useCallback(() => {
    setIsLoadingInvoices(true);
    suppliersApi
      .getInvoices({
        search: invoiceSearch || undefined,
        status: invoiceStatusFilter === 'ALL' ? undefined : invoiceStatusFilter,
        overdueOnly: invoiceOverdueOnly,
      })
      .then((data) => setInvoices(Array.isArray(data) ? data : (data as any)?.data || []))
      .catch(() => {})
      .finally(() => setIsLoadingInvoices(false));
  }, [invoiceSearch, invoiceStatusFilter, invoiceOverdueOnly]);

  const loadPayments = React.useCallback(() => {
    setIsLoadingPayments(true);
    suppliersApi
      .getPayments({
        paymentMethod: paymentMethodFilter === 'ALL' ? undefined : paymentMethodFilter,
        status: paymentStatusFilter === 'ALL' ? undefined : paymentStatusFilter,
      })
      .then((data) => {
        const rawList = Array.isArray(data) ? data : (data as any)?.data || [];
        let filtered = rawList;
        if (paymentSearch.trim()) {
          const q = paymentSearch.toLowerCase();
          filtered = rawList.filter(
            (p: SupplierPayment) =>
              p.paymentCode.toLowerCase().includes(q) ||
              p.supplierName.toLowerCase().includes(q) ||
              (p.referenceNumber && p.referenceNumber.toLowerCase().includes(q)) ||
              (p.chequeNumber && p.chequeNumber.toLowerCase().includes(q)),
          );
        }
        setPayments(filtered);
      })
      .catch(() => {})
      .finally(() => setIsLoadingPayments(false));
  }, [paymentMethodFilter, paymentStatusFilter, paymentSearch]);

  const loadAging = React.useCallback(() => {
    setIsLoadingAging(true);
    suppliersApi
      .getAgingReport()
      .then((data) => setAgingReport(data))
      .catch(() => {})
      .finally(() => setIsLoadingAging(false));
  }, []);

  // Initial & Filter Triggers
  React.useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  React.useEffect(() => {
    if (activeTab === 'invoices') loadInvoices();
  }, [activeTab, loadInvoices]);

  React.useEffect(() => {
    if (activeTab === 'payments') loadPayments();
  }, [activeTab, loadPayments]);

  React.useEffect(() => {
    if (activeTab === 'aging') loadAging();
  }, [activeTab, loadAging]);

  // Overall summary metrics
  const totalOutstanding = React.useMemo(() => {
    return (suppliers || []).reduce((sum, s) => sum + (s?.totalOutstandingAmount || 0), 0);
  }, [suppliers]);

  const activeCount = React.useMemo(() => {
    return (suppliers || []).filter((s) => s?.status === 'ACTIVE').length;
  }, [suppliers]);

  // Actions
  const handleToggleStatus = async (supplier: Supplier) => {
    try {
      await suppliersApi.toggleSupplierStatus(supplier.id);
      loadSuppliers();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Failed to update supplier status');
    }
  };

  const handleDeleteSupplier = async (supplier: Supplier) => {
    if (!window.confirm(`Are you sure you want to delete supplier "${supplier.name}"?`)) return;
    try {
      await suppliersApi.deleteSupplier(supplier.id);
      loadSuppliers();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Cannot delete supplier');
    }
  };

  const handleCancelInvoice = async (inv: SupplierInvoice) => {
    const reason = window.prompt(
      `Enter cancellation reason for invoice "${inv.referenceCode}" (${inv.invoiceNumber}):`,
    );
    if (!reason || !reason.trim()) return;
    try {
      await suppliersApi.cancelInvoice(inv.id, { cancellationReason: reason.trim() });
      loadInvoices();
      loadSuppliers();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Failed to cancel invoice');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 items-start sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Suppliers &amp; Accounts Payable
            </h1>
            <span className="flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              <ShieldCheck size={12} className="text-emerald-600" />
              Verified Financials
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Maintain supplier master directories, track bills, manage real-time AP aging liabilities, and disburse bank/cash settlements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {canCreateInvoices && (
            <Button
              variant="outline"
              onClick={() => {
                setSelectedSupplierForBill(undefined);
                setIsInvoiceDialogOpen(true);
              }}
              className="gap-1.5 text-xs border-pink-200 text-pink-700 hover:bg-pink-50"
            >
              <FileText size={15} /> Record Bill
            </Button>
          )}

          {canCreatePayments && (
            <Button
              variant="outline"
              onClick={() => {
                setSelectedSupplierForPayment(undefined);
                setIsPaymentDialogOpen(true);
              }}
              className="gap-1.5 text-xs border-emerald-300 text-emerald-800 hover:bg-emerald-50"
            >
              <CreditCard size={15} /> Disburse Payment
            </Button>
          )}

          {canCreateSuppliers && (
            <Button
              onClick={() => {
                setEditingSupplier(null);
                setIsSupplierFormOpen(true);
              }}
              className="gap-1.5 text-xs bg-pink-700 hover:bg-pink-800 text-white"
            >
              <Plus size={15} /> New Supplier
            </Button>
          )}
        </div>
      </div>

      {/* 4 High-Level Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Total Suppliers</span>
            <Building2 size={18} className="text-pink-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{suppliers.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">{activeCount} active in directory</p>
        </div>

        <div className="rounded-xl border border-pink-200 bg-pink-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-pink-700">
            <span className="text-xs font-bold uppercase tracking-wider">Total Outstanding (AP)</span>
            <TrendingDown size={18} className="text-pink-700" />
          </div>
          <p className="text-2xl font-bold text-pink-800 mt-2">
            LKR {totalOutstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-pink-600/70 mt-0.5">Authoritative unpaid liability</p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-xs font-bold uppercase tracking-wider">Overdue Payables</span>
            <AlertTriangle size={18} className="text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-800 mt-2">
            LKR {(agingReport?.grandTotal.totalOverdueAmount ?? 0).toLocaleString('en-US', {
              minimumFractionDigits: 2,
            })}
          </p>
          <p className="text-xs text-rose-600/70 mt-0.5">Past credit maturity dates</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-bold uppercase tracking-wider">Payment Vouchers</span>
            <Receipt size={18} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2">{payments.length}</p>
          <p className="text-xs text-slate-400 mt-0.5">Disbursements executed</p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200">
        <nav className="flex space-x-6">
          {[
            { id: 'suppliers', label: 'Suppliers Directory', icon: Building2 },
            { id: 'invoices', label: 'Bills & Invoices', icon: FileText },
            { id: 'payments', label: 'Payment Vouchers', icon: CreditCard },
            { id: 'aging', label: 'Accounts Payable Aging', icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ActiveTab)}
                className={`flex items-center gap-2 border-b-2 py-3 px-1 text-xs font-bold transition-all ${
                  isSelected
                    ? 'border-pink-600 text-pink-700'
                    : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Tab Views */}
      {activeTab === 'suppliers' && (
        <SuppliersListTab
          suppliers={suppliers}
          isLoading={isLoadingSuppliers}
          searchQuery={supplierSearch}
          onSearchChange={setSupplierSearch}
          statusFilter={supplierStatusFilter}
          onStatusFilterChange={setSupplierStatusFilter}
          onEditSupplier={(s) => {
            setEditingSupplier(s);
            setIsSupplierFormOpen(true);
          }}
          onToggleStatus={handleToggleStatus}
          onDeleteSupplier={handleDeleteSupplier}
          onRecordBill={(s) => {
            setSelectedSupplierForBill(s.id);
            setIsInvoiceDialogOpen(true);
          }}
          onDisbursePayment={(s) => {
            setSelectedSupplierForPayment(s.id);
            setIsPaymentDialogOpen(true);
          }}
          onViewStatement={(s) => {
            setStatementSupplier(s);
            setIsStatementDialogOpen(true);
          }}
        />
      )}

      {activeTab === 'invoices' && (
        <SupplierInvoicesTab
          invoices={invoices}
          isLoading={isLoadingInvoices}
          searchQuery={invoiceSearch}
          onSearchChange={setInvoiceSearch}
          statusFilter={invoiceStatusFilter}
          onStatusFilterChange={setInvoiceStatusFilter}
          overdueOnly={invoiceOverdueOnly}
          onOverdueOnlyChange={setInvoiceOverdueOnly}
          onPayInvoice={(inv) => {
            setSelectedSupplierForPayment(inv.supplierId);
            setIsPaymentDialogOpen(true);
          }}
          onCancelInvoice={handleCancelInvoice}
        />
      )}

      {activeTab === 'payments' && (
        <SupplierPaymentsTab
          payments={payments}
          isLoading={isLoadingPayments}
          searchQuery={paymentSearch}
          onSearchChange={setPaymentSearch}
          methodFilter={paymentMethodFilter}
          onMethodFilterChange={setPaymentMethodFilter}
          statusFilter={paymentStatusFilter}
          onStatusFilterChange={setPaymentStatusFilter}
          onManageCheque={(pay) => {
            setSelectedChequePayment(pay);
            setIsManageChequeOpen(true);
          }}
        />
      )}

      {activeTab === 'aging' && (
        <SupplierAgingTab
          report={agingReport}
          isLoading={isLoadingAging}
          onPaySupplier={(supId) => {
            setSelectedSupplierForPayment(supId);
            setIsPaymentDialogOpen(true);
          }}
        />
      )}

      {/* Dialogs */}
      <SupplierFormDialog
        isOpen={isSupplierFormOpen}
        supplier={editingSupplier}
        existingSuppliers={suppliers}
        onClose={() => {
          setIsSupplierFormOpen(false);
          setEditingSupplier(null);
        }}
        onSuccess={() => {
          loadSuppliers();
        }}
      />

      <RecordSupplierInvoiceDialog
        isOpen={isInvoiceDialogOpen}
        suppliers={suppliers}
        preselectedSupplierId={selectedSupplierForBill}
        onClose={() => {
          setIsInvoiceDialogOpen(false);
          setSelectedSupplierForBill(undefined);
        }}
        onSuccess={() => {
          loadInvoices();
          loadSuppliers();
        }}
      />

      <RecordSupplierPaymentDialog
        isOpen={isPaymentDialogOpen}
        suppliers={suppliers}
        preselectedSupplierId={selectedSupplierForPayment}
        onClose={() => {
          setIsPaymentDialogOpen(false);
          setSelectedSupplierForPayment(undefined);
        }}
        onSuccess={() => {
          loadPayments();
          loadInvoices();
          loadSuppliers();
        }}
      />

      <SupplierStatementDialog
        isOpen={isStatementDialogOpen}
        supplier={statementSupplier}
        onClose={() => {
          setIsStatementDialogOpen(false);
          setStatementSupplier(null);
        }}
      />

      <ManageChequeDialog
        isOpen={isManageChequeOpen}
        payment={selectedChequePayment}
        onClose={() => {
          setIsManageChequeOpen(false);
          setSelectedChequePayment(null);
        }}
        onSuccess={() => {
          loadPayments();
          loadInvoices();
          loadSuppliers();
        }}
      />
    </div>
  );
};
