# Supplier Master & Accounts Payable Module

## 1. Module Overview

The **Supplier Master & Accounts Payable (AP)** module manages supplier identities, vendor invoices, outstanding liabilities, and disbursement settlements for the Hair Avenue Salon Management System.

In Hair Avenue, procurement and supplier liabilities are tracked strictly in accordance with:
- **SRS References:** §4.12 (`FR-PRC-001`), §4.13 (`FR-SUP-001` to `FR-SUP-006`), §4.14 (`FR-EXP-005`)
- **Business Rules:** Business Rules 23 & 25
- **Architecture Decisions:** Decision D-016 (Supplier liability recorded separately from stock receiving; strict single disbursement integration with Cash Drawer and Bank Account; never double-counted as operational expenses)

### Core Scope Boundaries & Invariants

1. **Separation from Stock Receiving:** Supplier bills/invoices are recorded independently from purchase orders and stock receiving notes.
2. **Deterministic Sequence Codes:** Monotonic business reference codes are generated atomically via dedicated PostgreSQL sequences:
   - `SUP-00001` for Suppliers (`supplier_code_seq`)
   - `SINV-00001` for Supplier Invoices (`supplier_invoice_code_seq`)
   - `SPAY-00001` for Supplier Payments (`supplier_payment_code_seq`)
3. **Vendor Invoice Uniqueness:** A composite uniqueness index `[supplierId, invoiceNumber]` prevents recording duplicate vendor invoice numbers for the same supplier.
4. **Authoritative Decimal Arithmetic:** All financial balances (`totalAmount`, `paidAmount`, `outstandingAmount`, `allocatedAmount`) use PostgreSQL `@db.Decimal(12, 2)` and safe decimal calculations, avoiding JavaScript IEEE 754 floating-point inaccuracies.
5. **Strict Payment Allocation Integrity:**
   - Exact match: $\sum \text{allocatedAmount} = \text{payment.amount}$
   - Over-allocation guard: For each invoice, $\text{allocatedAmount} \le \text{invoice.outstandingAmount}$
6. **Multi-Tender Disbursements:**
   - `CASH`: Verifies an open `CashDrawerSession`, prevents overdrawing available cash, and posts an atomic, immutable `CASH_OUT` cash movement (`CDM-XXXXX`) with source reference `SPAY-XXXXX`.
   - `BANK_TRANSFER`: Validates the active salon `BankAccount` and records an auditable bank ledger debit.
   - `CHEQUE`: Enforces the cheque lifecycle. Starts in `PENDING_CLEARANCE` without immediate bank debit; upon clearance (`CONFIRMED`), debits the bank account; upon `BOUNCED`, atomically reverses all invoice payment allocations and restores invoice outstanding balances.
7. **P&L / Expense Integrity:** Supplier settlements discharge balance-sheet accounts payable liabilities; they are never posted or counted as operating expenses (`FR-EXP-005`).

---

## 2. Architecture & Data Model

The data layer is defined in `apps/api/prisma/schema/suppliers-ap.prisma` and applied via migration `20261125180000_supplier_master_and_accounts_payable`.

### 2.1 Entity Relationship Diagram

```mermaid
erDiagram
    Supplier ||--o{ SupplierInvoice : "billed by"
    Supplier ||--o{ SupplierPayment : "settled with"
    SupplierInvoice ||--o{ SupplierPaymentAllocation : "receives credit from"
    SupplierPayment ||--o{ SupplierPaymentAllocation : "distributes into"
    UserAccount ||--o{ Supplier : "created/updated by"
    UserAccount ||--o{ SupplierInvoice : "created by"
    UserAccount ||--o{ SupplierPayment : "created by"
    CashDrawerSession ||--o{ SupplierPayment : "funds cash payment"
    BankAccount ||--o{ SupplierPayment : "funds bank/cheque payment"

    Supplier {
        uuid id PK
        string code UK "SUP-00001"
        string name
        string tradeName
        string contactPerson
        string contactDesignation
        string phone
        string alternatePhone
        string email
        string address
        string taxNumber
        int creditPeriodDays
        decimal creditLimit "DECIMAL(12,2)"
        string bankName
        string bankBranch
        string bankAccountNumber
        string bankAccountName
        enum status "ACTIVE, INACTIVE"
        string notes
        timestamp createdAt
        timestamp updatedAt
    }

    SupplierInvoice {
        uuid id PK
        string code UK "SINV-00001"
        uuid supplierId FK
        string invoiceNumber "Vendor Bill #"
        date invoiceDate
        date dueDate
        decimal totalAmount "DECIMAL(12,2)"
        decimal paidAmount "DECIMAL(12,2)"
        decimal outstandingAmount "DECIMAL(12,2)"
        enum status "UNPAID, PARTIALLY_PAID, PAID, CANCELLED"
        string notes
        uuid createdById FK
        timestamp createdAt
        timestamp updatedAt
    }

    SupplierPayment {
        uuid id PK
        string paymentNumber UK "SPAY-00001"
        uuid supplierId FK
        date paymentDate
        enum paymentMethod "CASH, BANK_TRANSFER, CHEQUE"
        decimal amount "DECIMAL(12,2)"
        enum status "PENDING_CLEARANCE, CONFIRMED, BOUNCED, CANCELLED"
        uuid cashDrawerSessionId FK
        uuid bankAccountId FK
        string chequeNumber
        date chequeDate
        date chequeClearedDate
        string bankReference
        string notes
        uuid createdById FK
        timestamp createdAt
        timestamp updatedAt
    }

    SupplierPaymentAllocation {
        uuid id PK
        uuid paymentId FK
        uuid invoiceId FK
        decimal allocatedAmount "DECIMAL(12,2)"
        timestamp createdAt
    }
```

### 2.2 Database Indexes & Constraints

1. **Vendor Invoice Uniqueness Index:**
   ```sql
   CREATE UNIQUE INDEX "supplier_invoices_supplier_id_invoice_number_key" 
   ON "supplier_invoices" ("supplier_id", "invoice_number");
   ```
2. **Allocation Uniqueness Index:**
   ```sql
   CREATE UNIQUE INDEX "supplier_payment_allocations_payment_id_invoice_id_key" 
   ON "supplier_payment_allocations" ("payment_id", "invoice_id");
   ```
3. **Dedicated Atomic PostgreSQL Sequences:**
   - `supplier_code_seq`: Formats codes as `SUP-00001`
   - `supplier_invoice_code_seq`: Formats codes as `SINV-00001`
   - `supplier_payment_code_seq`: Formats codes as `SPAY-00001`

---

## 3. Core Business Logic & State Machines

### 3.1 Invoice Lifecycle & AP Aging

```mermaid
stateDiagram-v2
    [*] --> UNPAID: Bill Recorded (SINV-XXXXX)
    UNPAID --> PARTIALLY_PAID: Partial Payment Allocated
    PARTIALLY_PAID --> PAID: Remaining Balance Settled
    UNPAID --> PAID: Full Payment Allocated
    UNPAID --> CANCELLED: Invoice Cancelled (No Payments)
    PARTIALLY_PAID --> UNPAID: Cheque Bounced (Allocation Reverted)
    PAID --> PARTIALLY_PAID: Cheque Bounced (Allocation Reverted)
```

Aging classification dynamically compares `dueDate` with the evaluation date:
- **Current:** `dueDate >= today`
- **1–30 Days Overdue:** `1 <= daysOverdue <= 30`
- **31–60 Days Overdue:** `31 <= daysOverdue <= 60`
- **60+ Days Overdue:** `daysOverdue > 60`

### 3.2 Cheque Settlement & Bounce Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING_CLEARANCE: Cheque Issued (Allocations Applied)
    PENDING_CLEARANCE --> CONFIRMED: Manager Clears Cheque (Bank Account Debited)
    PENDING_CLEARANCE --> BOUNCED: Cheque Bounces
    BOUNCED --> [*]: Allocations Subtracted, Invoice Balances Restored
```

When a cheque bounces:
1. Payment status transitions to `BOUNCED`.
2. All `SupplierPaymentAllocation` records for this payment are fetched.
3. For each invoice:
   - $\text{paidAmount} \leftarrow \max(0, \text{paidAmount} - \text{allocatedAmount})$
   - $\text{outstandingAmount} \leftarrow \text{outstandingAmount} + \text{allocatedAmount}$
   - Status transitions back to `UNPAID` or `PARTIALLY_PAID`.
4. Bank account is **not** debited (since uncleared cheques do not debit bank funds prematurely).

---

## 4. Dynamic RBAC Permissions

Registered in `apps/api/src/common/constants/permissions.catalog.ts` under the `'Supplier Management'` module:

| Permission Code | Description | Admin | Manager | Stock Keeper |
|---|---|:---:|:---:|:---:|
| `suppliers.read` | View supplier master profiles and directory | ✅ | ✅ | ✅ |
| `suppliers.create` | Register new suppliers in the system | ✅ | ✅ | ❌ |
| `suppliers.update` | Edit supplier profiles, credit terms, and banking | ✅ | ✅ | ❌ |
| `suppliers.manage_status` | Activate or deactivate suppliers | ✅ | ✅ | ❌ |
| `suppliers.statement` | View and export supplier 360 statements of account | ✅ | ✅ | ❌ |
| `supplier_invoices.read` | View supplier bills, payables, and aging reports | ✅ | ✅ | ✅ |
| `supplier_invoices.create` | Record supplier bills and liabilities | ✅ | ✅ | ✅ |
| `supplier_invoices.cancel` | Cancel unpaid supplier invoices | ✅ | ✅ | ❌ |
| `supplier_payments.read` | View supplier payment vouchers and settlement history | ✅ | ✅ | ❌ |
| `supplier_payments.create` | Settle supplier liabilities and disburse payments | ✅ | ✅ | ❌ |
| `supplier_payments.manage_cheque` | Mark cheques as cleared or bounced | ✅ | ✅ | ❌ |

---

## 5. API Endpoints

### 5.1 Supplier Master (`/api/v1/suppliers`)
- `POST /api/v1/suppliers` — Create a new supplier (generates `SUP-XXXXX`)
- `GET /api/v1/suppliers` — List suppliers with pagination, search, status filter, and outstanding balance summary
- `GET /api/v1/suppliers/:id` — Get single supplier profile
- `PATCH /api/v1/suppliers/:id` — Update supplier details
- `PATCH /api/v1/suppliers/:id/status` — Toggle status (`ACTIVE` / `INACTIVE`)
- `GET /api/v1/suppliers/:id/statement` — 360-degree chronological ledger statement with running balance

### 5.2 Supplier Invoices (`/api/v1/supplier-invoices`)
- `POST /api/v1/supplier-invoices` — Record supplier bill (generates `SINV-XXXXX`)
- `GET /api/v1/supplier-invoices` — List bills with filters (supplier, status, search, overdue)
- `GET /api/v1/supplier-invoices/aging` — Accounts Payable aging summary and breakdown
- `GET /api/v1/supplier-invoices/:id` — Get single invoice with payment allocations
- `POST /api/v1/supplier-invoices/:id/cancel` — Cancel unpaid invoice

### 5.3 Supplier Payments (`/api/v1/supplier-payments`)
- `POST /api/v1/supplier-payments` — Disburse payment and allocate against open invoices (generates `SPAY-XXXXX`)
- `GET /api/v1/supplier-payments` — List payments with filters
- `GET /api/v1/supplier-payments/:id` — Get single payment voucher with allocation details
- `POST /api/v1/supplier-payments/:id/cheque-status` — Update cheque status (`CONFIRMED` / `BOUNCED`)

---

## 6. Frontend Architecture (`apps/web/src/features/suppliers/`)

- **Main Hub:** `pages/SuppliersPage.tsx` protected by `AuthGuard requiredPermission="suppliers.read"`.
- **Tabs:**
  1. `SuppliersListTab.tsx`: Supplier directory with quick actions (+ Bill, + Pay, Statement, Edit, Toggle Status).
  2. `SupplierInvoicesTab.tsx`: Vendor bills register with overdue indicators and cancellation support.
  3. `SupplierPaymentsTab.tsx`: Payment vouchers with tender indicators and cheque status management.
  4. `SupplierAgingTab.tsx`: AP Aging breakdown with 6 metric KPI cards and supplier-wise aging table.
- **Dialogs:**
  - `SupplierFormDialog.tsx`: Create / edit supplier modal with contact, credit terms, and bank details.
  - `RecordSupplierInvoiceDialog.tsx`: Record vendor bill with dynamic due date computation from credit period.
  - `RecordSupplierPaymentDialog.tsx`: Multi-tender payment settlement with live outstanding balance calculation and smart **"Auto-Allocate (Oldest First)"** button.
  - `SupplierStatementDialog.tsx`: Printable/filterable 360 ledger statement with running balance.
  - `ManageChequeDialog.tsx`: Cheque clearing and bouncing workflow.

---

## 7. Verification & Test Evidence

### 7.1 Backend Unit Tests
- `apps/api/src/modules/suppliers/suppliers.service.spec.ts` (6 tests)
- `apps/api/src/modules/supplier-invoices/supplier-invoices.service.spec.ts` (6 tests)
- `apps/api/src/modules/supplier-payments/supplier-payments.service.spec.ts` (6 tests)
- **Total Backend Test Suite:** **50/50 test suites passed, 353/353 tests passed**.

### 7.2 Frontend Tests
- `apps/web/test/suppliers.test.tsx` (3 tests covering dashboard rendering, tabs, and modals).
- **Frontend Test Suite:** **Passed cleanly**.

### 7.3 Production Builds
- Backend: `pnpm --filter api build` — **PASS** (`tsc` compile 0 errors).
- Frontend: `pnpm --filter web build` — **PASS** (`vite v6.4.5` production bundle 0 errors).
