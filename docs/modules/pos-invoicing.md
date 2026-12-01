# POS Cart, Service Billing & Invoice Management Module

## 1. Module Overview

The **POS Cart, Service Billing & Invoice Management** module (`TASK-009A`) establishes the core checkout, customer billing, and invoice lifecycle foundation for the Hair Avenue Salon Management System.

In accordance with approved salon business architecture:
- Exactly **ONE centralized physical POS station** serves the entire salon across all canonical service sections (`GENTS`, `LADIES`, `WEDDINGS`).
- **Retail product selling is strictly disabled** until the SKU Product Master, Inventory, and Goods Receiving (GRN) modules are implemented in subsequent tasks. The POS catalog browser displays an explicit banner when the Retail section is selected.
- **Billing is strictly decoupled from Payment Settlement**: Invoices generated in TASK-009A transition from `DRAFT` to `ISSUED` with `paymentStatus = UNPAID`. Issuance generates authoritative billing records and printable customer slips, but does **NOT** post cash movements to the physical cash drawer or trigger terminal card transactions (deferred to TASK-009B: Multi-Tender Settlement).
- All monetary values utilize decimal-safe logic (`DECIMAL(12, 2)` / Prisma Decimal); JavaScript floating-point arithmetic is never used for authoritative financial totals.
- Every invoice line item snapshots the performing hairdresser, service catalog code, service name, section details, and unit price, preserving historical financial integrity even if catalog pricing changes later.

---

## 2. Architecture & Data Model

The data layer is defined in `apps/api/prisma/schema/invoicing.prisma` and applied via PostgreSQL migration `20261106083029_pos_cart_and_service_invoicing`.

### 2.1 Entity Relationship Diagram

```mermaid
erDiagram
    Customer ||--o{ Invoice : "billed for (optional)"
    Appointment ||--o{ Invoice : "converted to (optional)"
    UserAccount ||--o{ Invoice : "created by"
    UserAccount ||--o{ Invoice : "voided by (optional)"
    Invoice ||--o{ InvoiceLine : "contains line items"
    Invoice ||--o{ InvoiceHistory : "tracks state changes"
    Service ||--o{ InvoiceLine : "references service"
    Section ||--o{ InvoiceLine : "attributed to section"
    Employee ||--o{ InvoiceLine : "performed by"
    AppointmentService ||--o{ InvoiceLine : "links appointment line (optional)"

    Invoice {
        uuid id PK
        string invoiceNumber UK "INV-00001 (via invoice_number_seq)"
        enum status "DRAFT, ISSUED, VOID"
        enum paymentStatus "UNPAID, PARTIALLY_PAID, PAID"
        uuid customerId FK "nullable on legacy/historical rows; required at ISSUED for new POS sales"
        string customerName "snapshot"
        string customerMobile "snapshot"
        string customerCode "snapshot"
        uuid appointmentId FK "nullable"
        string appointmentNumber "snapshot"
        string currency "LKR"
        decimal subtotal "DECIMAL(12,2)"
        decimal discountAmount "DECIMAL(12,2)"
        decimal taxAmount "DECIMAL(12,2)"
        decimal totalAmount "DECIMAL(12,2)"
        decimal paidAmount "DECIMAL(12,2)"
        decimal balanceAmount "DECIMAL(12,2)"
        string notes
        uuid createdById FK
        timestamp issuedAt "nullable"
        timestamp voidedAt "nullable"
        uuid voidedById FK
        string voidReason "min 5 chars"
        timestamp createdAt
        timestamp updatedAt
    }

    InvoiceLine {
        uuid id PK
        uuid invoiceId FK
        uuid serviceId FK
        string serviceCode "snapshot"
        string serviceName "snapshot"
        uuid sectionId FK
        string sectionCode "snapshot"
        string sectionName "snapshot"
        decimal unitPrice "DECIMAL(12,2)"
        int quantity "min 1"
        decimal lineTotal "DECIMAL(12,2)"
        uuid performerId FK "performing stylist"
        string performerName "snapshot"
        string performerNumber "snapshot"
        uuid appointmentServiceId FK "nullable"
        string notes
        timestamp createdAt
        timestamp updatedAt
    }

    InvoiceHistory {
        uuid id PK
        uuid invoiceId FK
        string action "CREATED, UPDATED, ISSUED, VOIDED, LINE_EMPLOYEE_CORRECTED"
        string fromStatus
        string toStatus
        string details "audit description"
        json metadata "audit snapshot"
        uuid performedById FK
        timestamp createdAt
    }
```

---

## 3. Core Business Invariants & Rules

### 3.0 Customer SMS after issue
- On successful **new** `issue` (not idempotent replay), the API sends an SMS via SMSlenz when `SMS_PROVIDER=smslenz` and credentials are set (`docs/modules/sms.md`).
- Requires a linked customer with a valid mobile; walk-in bills without a customer are skipped.

### 3.1 Concurrency-Safe Invoice Number Generation
- Invoice numbers follow the canonical format: `INV-XXXXX` (e.g. `INV-00001`).
- Generation is managed by dedicated PostgreSQL sequence `invoice_number_seq` (created with `START WITH 1 INCREMENT BY 1`).
- Numbers are allocated atomically inside database transactions using `SELECT nextval('invoice_number_seq')`, eliminating race conditions and duplicate invoice numbers during concurrent checkout sessions.

### 3.2 Hairdresser Attribution & Eligibility Rules
- Every invoice line **MUST** snapshot an active hairdresser (`performerId`) before issuance.
- The backend validates that:
  1. The employee exists and has `isActive = true`.
  2. The employee's designation has `canPerformServices = true` (e.g. stylists, barbers, senior hairdressers; receptionists/helpers are rejected).
  3. **Section assignment is not enforced** at billing time: any active `canPerformServices` employee may be selected on any service line (Gents/Ladies/Retail service catalog). Invoice lines still snapshot the service's `sectionId` / `sectionCode` from the catalog item.
- Performer details (`performerName`, `performerNumber`) are snapshotted on the line item to preserve historical commission and audit reporting against future employee record modifications.

### 3.3 Authoritative Decimal Arithmetic
- In accordance with `.agents/rules/financial.md`, all calculations use PostgreSQL `DECIMAL(12, 2)`:
  $$\text{Line Total} = \text{unitPrice} \times \text{quantity}$$
  $$\text{Subtotal} = \sum \text{Line Total}$$
  $$\text{Total Amount} = \text{Subtotal} - \text{discountAmount} + \text{taxAmount}$$
  $$\text{Balance Amount} = \text{Total Amount} - \text{paidAmount}$$
- Server-side validations reject negative amounts, zero quantities, and invalid decimals.

### 3.4 Gents/Ladies combined POS (D-015 confirmed 2026-11-19)

- Gents or Ladies welcome → **Gents + Ladies catalog tabs**, one cart, one invoice.
- `billingSectionId` on draft = default card/bank receiving context; each line keeps its `sectionId` for revenue.
- Confirmed payments write optional `inter_section_payment_clearings` when collection section ≠ line section.
- Retail / other mixes remain blocked at payment time.

### 3.4a Legacy note (superseded TBD-004 block)
- Services from multiple business sections (`GENTS`, `LADIES`, `WEDDINGS`) are permitted on a single POS invoice (e.g. a family visit or bridal package).
- Each invoice line preserves its individual `sectionId` and `sectionCode`.
- The UI surfaces a non-blocking informational banner:
  > *"Mixed-Section Bill: Contains services across GENTS & LADIES. Tender routing policy remains open under TBD-004."*
- Payment routing rules are not evaluated until TASK-009B settlement.

### 3.5 Appointment-to-Invoice Conversion
- Internal staff can convert booked appointments into POS draft invoices directly from the Appointments calendar/details dialog or via POS URL parameter `?appointmentId=<id>`.
- **Idempotency & Double-Invoicing Protection**:
  1. If an active draft invoice already exists for the appointment, the existing draft is returned.
  2. If an invoice for the appointment has already been `ISSUED`, conversion rejects with `409 Conflict` (`"An issued invoice already exists for this appointment"`).
  3. Booked services and performers are copied into draft invoice lines.

### 3.6 Invoice Lifecycle & Immutability
```
[ DRAFT ] ──(Issue)──> [ ISSUED ] ──(Void by Manager)──> [ VOID ]
    │
 (Void)
    ▼
 [ VOID ]
```
- **DRAFT**: Editable (lines, performers, quantities, customer attribution can be modified). Invoice is unbilled.
- **ISSUED**: Finalized billing state with generated invoice number. Immutable. Service lines, quantities, prices, and totals can never be altered. Status remains `UNPAID` until payment collection.
- **VOID**: Cancelled billing state. Requires a mandatory audit reason ($\ge 5$ characters). Can be executed on drafts or issued invoices by managers with `invoices.void` permission.

---

## 4. RBAC Permission Catalog

Registered in `apps/api/src/common/constants/permissions.catalog.ts` under `'POS & Billing'`:

| Permission Code | Display Name | Assigned Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `pos.access` | Access POS Billing Counter | Admin, Manager, Cashier | Opens the `/pos` checkout workspace |
| `invoices.read` | View Invoices & History | Admin, Manager, Cashier | Reads `/invoices` directory and invoice details |
| `invoices.create` | Create Invoices & Drafts | Admin, Manager, Cashier | Creates new POS billing drafts |
| `invoices.update_draft` | Modify Draft Invoices | Admin, Manager, Cashier | Edits items/performers on draft invoices |
| `invoices.issue` | Finalize & Issue Invoices | Admin, Manager, Cashier | Issues invoice, transitions to `ISSUED` |
| `invoices.void` | Void Invoices | Admin, Manager | Voids draft or issued invoices with audit reason |
| `invoices.view_history` | View Invoice Audit History | Admin, Manager, Cashier | Inspects chronological audit history modal |
| `invoices.print` | Print Customer Invoices | Admin, Manager, Cashier | Views and prints official printable invoice slip |
| `invoices.correct_completed_employee` | Correct Completed Sale Employee | Admin, Cashier | Changes performer on one **ISSUED** service line without financial changes |

### 3.7 Completed sale employee correction
- **Endpoint:** `PATCH /api/v1/invoices/:id/lines/:lineId/employee`
- **Permission:** `invoices.correct_completed_employee`
- Updates only `InvoiceLine.performerId`; writes `InvoiceHistory` action `LINE_EMPLOYEE_CORRECTED`.
- Request body requires `employeeId`, `expectedPerformerId` (concurrency guard), and `reason` (≥ 5 chars).
- Rejected for `VOID` or non-`ISSUED` invoices. Payments, totals, and cash drawer are untouched.
- Employee performance aggregates query issued lines by `performerId` (no separate commission ledger yet).

---

## 5. REST API Endpoints

All endpoints are hosted under `/api/v1/invoices` and protected by `JwtAuthGuard` and `PermissionsGuard`.

| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/invoices` | `invoices.create` | Creates new draft invoice with validated lines & performers |
| `GET` | `/api/v1/invoices` | `invoices.read` | Lists invoices with pagination, status, section, customer, search filters |
| `GET` | `/api/v1/invoices/:id` | `invoices.read` | Retrieves full invoice details with lines and audit metadata |
| `PATCH` | `/api/v1/invoices/:id/draft` | `invoices.update_draft` | Updates lines, performers, and notes of an existing draft |
| `POST` | `/api/v1/invoices/:id/issue` | `invoices.issue` | Issues draft with advisory lock; marks `ISSUED`, `UNPAID` |
| `POST` | `/api/v1/invoices/:id/void` | `invoices.void` | Voids draft or issued invoice with mandatory reason |
| `GET` | `/api/v1/invoices/:id/printable` | `invoices.print` | Retrieves official print-ready data with salon header |
| `POST` | `/api/v1/invoices/from-appointment/:appointmentId` | `invoices.create` | Idempotently converts appointment to draft invoice |

---

## 6. Frontend Architecture

Implemented in `apps/web/src/features/pos/`:

1. **`POSCatalogBrowser.tsx`**:
   - Section tabs: Gents Saloon, Ladies Saloon, Weddings & Events, Retail & Merchandise.
   - Retail Locked Hero Banner explaining physical product checkout is disabled until Inventory/GRN.
   - Category filtering pills with counts.
   - Fast keyword search by service code or name.
   - Service cards rendering duration and decimal price in LKR.
2. **`POSCart.tsx`**:
   - **Billing Cart header + customer block** (middle panel only in workspace): walk-in horizontal strip with **Find client**, inline `CustomerSearch` / register actions, customer-display pill; **Same stylist for all services** bulk card with icon-prefixed selects.
   - Client attribution: Walk-in (anonymous billing) or `CustomerSearch` (existing/new inline registration).
   - Mixed-section informational banner when items span multiple sections.
   - Line item cards: service icon, code, **editable unit price**, compact stylist dropdown (amber left rail when unassigned), qty stepper + line total; **all active hairdressers** (`canPerformServices`) in every dropdown—no section filter (`getPosPerformingStylists`).
   - Authoritative decimal financial summary (Subtotal, Discounts, Taxes, Total Amount).
   - Validation enforcement: disables draft/issuance actions until all performing stylists are assigned.
3. **`InvoiceDetailDialog.tsx`** & **`ThermalInvoiceSlip.tsx`** / **`InvoicePrintDialog.tsx`**:
   - **Sales (`InvoicesPage`)**: click an invoice row (or printer icon) to open **Invoice details**; **Print invoice** loads printable data and opens an 80mm thermal-style slip (logo, invoice no/date/operator, line items, payments info, totals, “Thanks… Visit Again!”).
   - Browser print (`@page` 80mm) prints only the slip (`printable-area` CSS in `index.css`).
4. **`VoidInvoiceDialog.tsx`**:
   - Manager void modal enforcing $\ge 5$ character explanation.
5. **`InvoiceHistoryDialog.tsx`**:
   - Chronological audit trail showing actions, status transitions, cashier attributions, and timestamps.
6. **`POSPage.tsx`**:
   - Terminal shell (1366×768 target) with section picker (`POSSectionSelection`) for Gents/Ladies/Retail, then dual-column catalog + cart. Entering a section without a billing customer immediately opens **Enter customer mobile number** (required; back returns to section hub). Handles `?draftId=...` and `?appointmentId=...` (auto-opens catalog section from first line when resuming drafts).
   - **`AppLayout` cashier terminal mode** (users with role `CASHIER`, not `ADMIN`): app sidebar hidden on **`/pos`** and **`/invoices`**; global app header hidden on both routes so content uses full **1366×768** viewport (`POSTerminalShell` `fullBleed`). **POS | Invoices** portal tabs on workspace header. Below **1280px** width, catalog/cart stack with capped cart height; at **1366+** use ~62/38 split (`POS_WORKSPACE_GRID`). Cashier **`InvoicesPage`** uses same shell with sticky table header and internal scroll.
   - **1366×768 salon split layout** (`POSTerminalShell`, `POS_CATALOG_GRID`, `POS_WORKSPACE_GRID`): ~60/40 catalog **Billing Cart**, **Services / Packages / Products** pills, category chips, 3-column horizontal service cards, plum **Pay Now →** footer; draft via **Save as open bill**.
   - **Per-service line discounts (cart UI):** Each salon service row has a line-level **LKR amount** discount field (retail lines unchanged). Cart-wide discount is also LKR only. Line nets feed checkout totals; on issue/draft, per-line discounts are summed with any cart-wide discount into invoice `discountAmount` (line catalog prices unchanged on the invoice). Line discounts are not persisted on individual `InvoiceLine` rows and are not restored when reopening a draft that only stored header discount.
   - **`InvoicesPage` billing history:** section filter (Gents/Ladies/Weddings) via `sectionId` API query; **Sections** column with per-line badges; when filtered, **Section sales** column shows matched line totals plus full bill reference.
   - **`POSCheckoutPaymentDialog`** (Pay Now): wide two-column modal — order summary (customer, lines, stylists, totals, cash drawer status) + payment tender workspace (Cash/Card/Bank/Mixed tabs, quick cash presets, change panel). **Mixed tender:** cash defaults to full invoice; reduce cash (e.g. 3,000 on 5,000) then **Pay remaining balance by card** auto-fills card remainder (2,000) with allocation bar and two-way auto-balance; POS issues invoice then settles cash + card in one flow.
7. **`InvoicesPage.tsx`**:
   - Filterable invoices directory with status pills (`ALL`, `DRAFT`, `ISSUED`, `VOID`), search, row click for invoice detail, and actions (Pay for outstanding, Print via detail, History, Void).
8. **Navigation & Cross-Module Integration**:
   - Sidebar links (all routes except `/pos`): `POS Billing` (`/pos`) with `ShoppingCart` icon; `Invoices` (`/invoices`) with `Receipt` icon.
   - `AppointmentDetailsDialog`: *"Bill in POS"* button linking directly to `/pos?appointmentId=...`.
   - `CustomerDetailsDialog`: real customer invoice history in Visits/Invoices tab.

