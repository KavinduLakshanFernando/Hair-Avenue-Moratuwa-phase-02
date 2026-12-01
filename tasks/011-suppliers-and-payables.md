# TASK-011 — Supplier Master & Accounts Payable (Supplier Outstanding & Settlements)

**Status:** DONE_VERIFIED  
**Depends on:** TASK-002 (Auth & Dynamic RBAC), TASK-007 (Banking & Payment Routing), TASK-008 (Cash Drawer)  
**SRS Reference:** §4.12 (`FR-PRC-001`), §4.13 (`FR-SUP-001` to `FR-SUP-006`), §4.14 (`FR-EXP-005`), Business Rules 23 & 25, Decision D-016  
**Goal:** Implement the authoritative Supplier Master directory and Accounts Payable engine to maintain supplier identities, credit terms, and banking profiles, record supplier bills/invoices, track real-time aging outstanding liabilities, and execute full or partial payment settlements with single-posting cash drawer or bank ledger disbursements.

---

## 1. In Scope

### 1.1 Supplier Master Directory (`Supplier`)
- **Identity & Identification:**
  - Monotonic business reference code `SUP-00001` generated atomically via PostgreSQL sequence `supplier_code_seq`.
  - Registered business name, trade name/alias, contact person name, and designations.
  - Normalized phone numbers (Sri Lankan local `07XXXXXXXX` or international E.164) and email address.
  - Physical office/factory address, tax identification / Business Registration Number (BRN) / VAT number.
- **Credit & Financial Configuration:**
  - Configurable credit period terms in days (e.g. 0/Cash On Delivery, 15 days, 30 days, 60 days).
  - Optional credit limit in LKR (`@db.Decimal(12, 2)`).
  - Supplier disbursement bank details for EFT settlements: Bank Name, Branch Name, Account Number, and Account Name.
- **Lifecycle & Auditing:**
  - Status toggle: `ACTIVE` or `INACTIVE`.
  - Delete protection: Safe deletion prevents deleting suppliers linked to existing purchase invoices, payments, or purchase orders.
  - Audit logs for supplier creation, updates, and status toggles.

### 1.2 Supplier Invoices & Liability Ledger (`SupplierInvoice`)
- **Liability Recording (`FR-SUP-001`):**
  - Record supplier bills/invoices separately from purchase orders and stock receiving.
  - Uniqueness constraint: `[supplierId, invoiceNumber]` composite uniqueness prevents registering the same vendor invoice number twice for the same supplier.
  - Internal traceable reference code `SINV-00001` generated via sequence `supplier_invoice_code_seq`.
  - Captures: `invoiceDate`, `dueDate` (calculated from credit period or manually set), `totalAmount` (`Decimal(12, 2)`), `paidAmount` (`Decimal(12, 2)`), and `outstandingAmount` (`Decimal(12, 2)`).
  - Lifecycle state machine: `UNPAID` -> `PARTIALLY_PAID` -> `PAID` (or `CANCELLED` if zero allocations exist).
- **Accounts Payable Aging & Analytics (`FR-SUP-003`):**
  - Authoritative calculation of overdue status and aging buckets:
    - Current (Not yet due)
    - 1–30 days overdue
    - 31–60 days overdue
    - 60+ days overdue
  - Summary metrics: Total Outstanding Payables, Overdue Payables, Due in Next 7 Days, and Supplier-wise Breakdown.

### 1.3 Supplier Payments & Allocation Engine (`SupplierPayment` & `SupplierPaymentAllocation`)
- **Payment Recording & Numbering:**
  - Sequential payment reference code `SPAY-00001` generated via `supplier_payment_code_seq`.
  - Captures payment date, payment method (`BANK_TRANSFER`, `CHEQUE`, `CASH`), total payment amount, and external bank reference or cheque number.
- **Strict Financial Allocation (`FR-SUP-002`, `FR-SUP-005`):**
  - Payments can be allocated across one or multiple open invoices of the supplier.
  - Validation: Total allocated amounts across all allocations must exactly equal the payment amount: $\sum \text{allocatedAmount} = \text{payment.amount}$.
  - Validation: Over-allocation is strictly prohibited. For each invoice: $\text{allocatedAmount} \le \text{invoice.outstandingAmount}$.
  - Atomically updates each allocated invoice: $\text{paidAmount} \leftarrow \text{paidAmount} + \text{allocatedAmount}$, and updates status to `PAID` or `PARTIALLY_PAID`.
- **Atomic Financial Disbursement (`FR-SUP-004`, `FR-EXP-005`):**
  - `CASH`: Must link to the active open `CashDrawerSession` and create an immutable `CASH_OUT` cash movement with reason `SUPPLIER_PAYMENT`.
  - `BANK_TRANSFER` / `CHEQUE`: Must link to an active salon `BankAccount` and create an auditable bank ledger debit movement.
  - Idempotency & Transactionality: Payment creation, allocation lines, invoice balance updates, and cash/bank disbursements execute in a single atomic PostgreSQL transaction.
  - Avoid Expense Double-Counting (`FR-EXP-005`): Supplier settlements are liability discharges, not operational expenses.

### 1.4 Supplier 360 History & Statement of Account (`FR-SUP-006`)
- Chronological statement showing:
  - Invoices / Bills debited to account (increasing liability).
  - Payments credited to account (reducing liability).
  - Running outstanding liability balance.
  - Filterable by date range with exportable summary.

### 1.5 Dynamic RBAC Catalog
- Register 8 permissions under module `'Supplier Management'`:
  - `suppliers.read`: View supplier master profiles, contact info, and directory.
  - `suppliers.create`: Register new suppliers in the system.
  - `suppliers.update`: Edit supplier profiles, credit terms, and banking info.
  - `suppliers.manage_status`: Activate, deactivate, or archive suppliers.
  - `supplier_invoices.read`: View supplier bills, payables, and aging reports.
  - `supplier_invoices.create`: Record supplier bills and liabilities.
  - `supplier_invoices.cancel`: Cancel unpaid supplier invoices with audit justification.
  - `supplier_payments.create`: Settle supplier liabilities and allocate payments.

### 1.6 Frontend User Interface (`apps/web/src/features/suppliers/`)
- **Pages:**
  - `SuppliersPage.tsx`: Supplier directory with KPI cards (Total Suppliers, Total Outstanding, Overdue Amount, Due this Week), search/filters, and action buttons.
  - `SupplierDetailsPage.tsx`: Supplier profile summary, credit terms, bank details, and 3 interactive tabs:
    1. *Invoices & Bills*: Table of all bills with status badges, paid/outstanding amounts, and "+ Record Bill" button.
    2. *Payments*: History of payments, payment methods, bank references, and allocation details.
    3. *Statement of Account*: Chronological running balance ledger.
  - `SupplierOutstandingPage.tsx`: Dedicated Accounts Payable Aging & Payables dashboard with quick "Pay Supplier" workflow.
- **Dialogs & Forms:**
  - `SupplierFormDialog.tsx`: Modal for registering/editing suppliers with full validation (Zod + React Hook Form).
  - `RecordSupplierInvoiceDialog.tsx`: Modal to enter a supplier bill with invoice number, date, due date, and amount.
  - `RecordSupplierPaymentDialog.tsx`: Modal with auto-allocation (oldest due date first) and manual allocation grid, selecting Cash Drawer or Bank Account for disbursement.
- **Navigation:**
  - Add "Suppliers" link with Lucide icon (`Truck` or `Building2`) to `Sidebar.tsx` and register routes in `router.tsx`.

---

## 2. Out of Scope (Strict Boundaries)
- Purchase Orders (PO) workflow, RFQ, and purchase order approval thresholds (to be added in Task 012 / PO module).
- Goods Received Note (GRN) warehouse receiving, inspection, and stock unit minting (to be linked in Task 012).
- Operational salon expenses (Task 013: rent, utilities, tea/refreshments).
- Customer sales invoices, customer credit, or POS billing.
- Employee payroll and commission advances.

---

## 3. Acceptance Criteria

### Scenario 1: Supplier Registration & Directory
- **Given** an authorized user with `suppliers.create` permission,
- **When** they submit a valid supplier profile (Name, Phone, Credit Days, Settlement Bank Details),
- **Then** a new supplier is created with an atomic sequential code `SUP-XXXXX` and appears in the active supplier directory.

### Scenario 2: Duplicate Vendor Invoice Number Guard
- **Given** an existing invoice `BILL-9821` for supplier `SUP-00001`,
- **When** a user attempts to record another invoice with the same number `BILL-9821` for `SUP-00001`,
- **Then** the request is rejected with a 409 Conflict error (`Duplicate supplier invoice number for this supplier`).

### Scenario 3: Real-Time Outstanding Balance & Aging
- **Given** an invoice of LKR 100,000 recorded with due date 15 days ago,
- **When** the supplier details or aging report is viewed,
- **Then** the invoice is classified under `1–30 Days Overdue` and the supplier's total outstanding balance shows LKR 100,000.

### Scenario 4: Partial Payment & Over-Allocation Guard
- **Given** an open invoice of LKR 50,000,
- **When** a payment of LKR 20,000 is allocated to it,
- **Then** the invoice `paidAmount` becomes LKR 20,000, `outstandingAmount` becomes LKR 30,000, status becomes `PARTIALLY_PAID`, and attempting to allocate LKR 35,000 in a subsequent payment is rejected with a 400 Bad Request.

### Scenario 5: Single Financial Disbursement
- **Given** a supplier payment of LKR 50,000 paid via `CASH`,
- **When** the payment transaction commits,
- **Then** the active cash drawer records exactly one `CASH_OUT` movement of LKR 50,000 referencing the payment code `SPAY-XXXXX`.
- **When** paid via `BANK_TRANSFER`,
- **Then** the selected `BankAccount` records exactly one debit ledger movement.

---

## 4. Implementation Checklist
- [x] Multi-file Prisma schema `apps/api/prisma/schema/suppliers-ap.prisma` with models `Supplier`, `SupplierInvoice`, `SupplierPayment`, `SupplierPaymentAllocation`.
- [x] Database migration with PostgreSQL sequences (`supplier_code_seq`, `supplier_invoice_code_seq`, `supplier_payment_code_seq`).
- [x] Seed default dynamic RBAC permissions and role assignments in `permissions.catalog.ts` and `seed.ts`.
- [x] NestJS modules:
  - [x] `SuppliersModule`: Service, controller, DTOs, unit tests.
  - [x] `SupplierInvoicesModule`: Service, controller, DTOs, aging computation, unit tests.
  - [x] `SupplierPaymentsModule`: Service, controller, DTOs, allocation logic, cash/bank integration, unit tests.
- [x] OpenAPI documentation annotations updated and regenerated in `openapi.json`.
- [x] Orval frontend client generation (`pnpm --filter web generate:api`).
- [x] React frontend feature `apps/web/src/features/suppliers/`:
  - [x] `SuppliersPage.tsx` with KPI overview cards and directory table.
  - [x] Invoices, Payments, and Statement dialogs/tabs.
  - [x] Accounts Payable aging analytics tab with 6 KPI metrics.
  - [x] Dialog components (`SupplierFormDialog`, `RecordSupplierInvoiceDialog`, `RecordSupplierPaymentDialog`, `SupplierStatementDialog`, `ManageChequeDialog`).
- [x] Navigation updates in `router.tsx` and `Sidebar.tsx`.
- [x] Automated tests:
  - [x] Backend Jest unit tests covering services, over-allocation guards, and aging logic (18 new tests; 50/50 suites, 353/353 tests passing).
  - [x] Frontend Vitest component tests (`apps/web/test/suppliers.test.tsx` 3/3 passing).
- [x] Documentation updates:
  - [x] Create `docs/modules/suppliers-payables.md`.
  - [x] Update `docs/PROGRESS.md`.
