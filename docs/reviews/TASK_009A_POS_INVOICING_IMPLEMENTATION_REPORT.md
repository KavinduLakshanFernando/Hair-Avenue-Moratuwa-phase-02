# Hair Avenue — TASK-009A: POS Cart, Service Billing & Invoice Management Implementation & Verification Report

**Date:** November 6, 2026  
**Status:** COMPLETE & VERIFIED  
**Task Code:** TASK-009A  
**Branch / Migration:** `20261106083029_pos_cart_and_service_invoicing`  
**Author:** Senior Full-Stack Engineer, Database Architect & Financial Systems Engineer  

---

## 1. Executive Summary

TASK-009A implements the centralized **Service POS Cart, Customer Billing, Appointment-to-Invoice Conversion, and Invoice Management** subsystem for the Hair Avenue Salon Management System.

This feature establishes the authoritative billing, customer attribution, performing hairdresser assignment, sequential numbering, and audit trail foundation across the salon's primary service sections (`GENTS`, `LADIES`, `WEDDINGS`), while adhering strictly to approved business rules, decimal monetary precision, and dynamic role-based access control.

### Scope Boundaries Enforced:
1. **Single Physical Counter**: Exactly ONE centralized POS checkout workspace serves the entire salon.
2. **Retail Product Selling Disabled**: Retail products are strictly locked out from POS checkout until the SKU Product Master, Inventory, and Goods Receiving (GRN) modules are introduced. The POS browser renders an explicit informational banner.
3. **Billing Decoupled from Payment Collection**: Invoices transition to `ISSUED` with `paymentStatus = UNPAID`. Issuance generates authoritative billing records and printable slips, but does **NOT** post cash drawer movements or trigger payment routing. Actual cash, card, and split-tender payment settlement is deferred to TASK-009B.
4. **Authoritative Decimal Arithmetic**: All line totals, subtotal, and invoice total calculations utilize PostgreSQL `DECIMAL(12, 2)` and Prisma Decimal arithmetic without floating-point hazards.
5. **Hairdresser Snapshotting**: Active hairdresser verification (`canPerformServices = true` and section assignment) is enforced for every line item prior to issuance.
6. **Appointment Double-Invoicing Protection**: Idempotent conversion from booked appointments with `409 Conflict` prevention if an invoice has already been issued.

---

## 2. Database & Data Model Verification

### 2.1 Prisma Schema & PostgreSQL Migration
- Schema file created: `apps/api/prisma/schema/invoicing.prisma`
- Reverse relations added to `customers.prisma`, `appointments.prisma`, `auth.prisma`, `employee.prisma`, and `sections-services.prisma`.
- PostgreSQL Sequence: `invoice_number_seq` created (`START WITH 1 INCREMENT BY 1`) and integrated into migration `20261106083029_pos_cart_and_service_invoicing`.
- Concurrency control: Transactional PostgreSQL advisory locks (`pg_advisory_xact_lock(hashtext('invoice_issue_' || invoiceId))`) protect draft issuance against race conditions.

### 2.2 Table Structures
- **`Invoice`**:
  - `invoiceNumber`: Unique, indexed, formatted `INV-XXXXX`
  - `status`: `DRAFT`, `ISSUED`, `VOID`
  - `paymentStatus`: `UNPAID`, `PARTIALLY_PAID`, `PAID`
  - Customer attribution: `customerId` (optional for walk-ins), snapshotted `customerName`, `customerMobile`, `customerCode`
  - Appointment reference: `appointmentId`, snapshotted `appointmentNumber`
  - Financials: `currency` (`LKR`), `subtotal`, `discountAmount`, `taxAmount`, `totalAmount`, `paidAmount`, `balanceAmount` (`DECIMAL(12, 2)`)
  - Audit metadata: `createdById`, `issuedAt`, `voidedAt`, `voidedById`, `voidReason`
- **`InvoiceLine`**:
  - Service snapshot: `serviceId`, `serviceCode`, `serviceName`, `sectionId`, `sectionCode`, `sectionName`
  - Financial snapshot: `unitPrice`, `quantity`, `lineTotal` (`DECIMAL(12, 2)`)
  - Performer attribution: `performerId`, snapshotted `performerName`, `performerNumber`
  - Appointment line reference: `appointmentServiceId` (nullable)
- **`InvoiceHistory`**:
  - Audit timeline: `action`, `fromStatus`, `toStatus`, `details`, `metadata` (JSON), `performedById`, `createdAt`

---

## 3. RBAC Permissions Catalog & Role Mappings

Registered in `apps/api/src/common/constants/permissions.catalog.ts` under group `'POS & Billing'`:

| Permission Code | Display Name | Admin | Manager | Cashier | Hairdresser |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `pos.access` | Access POS Billing Counter | Yes | Yes | Yes | No |
| `invoices.read` | View Invoices & History | Yes | Yes | Yes | No |
| `invoices.create` | Create Invoices & Drafts | Yes | Yes | Yes | No |
| `invoices.update_draft` | Modify Draft Invoices | Yes | Yes | Yes | No |
| `invoices.issue` | Finalize & Issue Invoices | Yes | Yes | Yes | No |
| `invoices.void` | Void Invoices | Yes | Yes | No | No |
| `invoices.view_history` | View Invoice Audit History | Yes | Yes | Yes | No |
| `invoices.print` | Print Customer Invoices | Yes | Yes | Yes | No |

Seed script executed and verified in PostgreSQL via `pnpm --filter api run prisma:seed`.

---

## 4. REST API Endpoints & Verification

Implemented in `apps/api/src/modules/invoices/`:
- `POST /api/v1/invoices` (`invoices.create`): Create draft with validated lines and sequence allocation
- `GET /api/v1/invoices` (`invoices.read`): Searchable, filterable, paginated invoice directory
- `GET /api/v1/invoices/:id` (`invoices.read`): Full invoice details with lines and audit timeline
- `PATCH /api/v1/invoices/:id/draft` (`invoices.update_draft`): Update draft lines, performers, and customer
- `POST /api/v1/invoices/:id/issue` (`invoices.issue`, HTTP 200): Issues draft with advisory lock
- `POST /api/v1/invoices/:id/void` (`invoices.void`, HTTP 200): Voids draft or issued invoice with reason ($\ge 5$ chars)
- `GET /api/v1/invoices/:id/printable` (`invoices.print`): Official print-ready invoice document
- `POST /api/v1/invoices/from-appointment/:appointmentId` (`invoices.create`): Converts appointment idempotently

---

## 5. Verification & Test Metrics

### 5.1 Backend Unit Tests
- Suite: `apps/api/src/modules/invoices/invoices.service.spec.ts`
- **Result:** **15/15 passed** (100%) in 7.2s.
- Tested:
  - Sequence-backed `INV-XXXXX` generation
  - Decimal monetary accuracy and subtotal calculations
  - Rejecting inactive employees or designations without service privileges
  - Rejecting employees unassigned to the line's section
  - Draft updating rules (disallowing updates once issued)
  - Issuance rules (requiring at least 1 line item and all performers assigned)
  - Voiding rules (requiring $\ge 5$ characters reason)
  - Idempotent appointment conversion and 409 double-invoicing protection

### 5.2 Backend PostgreSQL E2E Tests
- Suite: `apps/api/test/invoices.e2e-spec.ts`
- **Result:** **21/21 passed** (100%) against live PostgreSQL `hair_avenue_dev`.
- Tested:
  - Draft creation with walk-in client
  - Draft creation with registered customer
  - Stylist section assignment validation (rejecting GENTS stylists on LADIES lines)
  - Updating draft lines and quantities
  - Advisory lock draft issuance transitioning to `ISSUED` and `UNPAID`
  - Rejection of double issuance (409 Conflict)
  - Voiding issued invoice by manager with audit record
  - Rejection of voiding by cashier without `invoices.void` permission (403 Forbidden)
  - Printable invoice data retrieval
  - Appointment-to-invoice conversion and duplicate prevention

### 5.3 Frontend Unit & Component Tests
- Suite: `apps/web/test/pos.test.tsx`
- **Result:** **7/7 passed** in Vitest.
- Tested:
  - Section tabs and service catalog rendering
  - Retail locked hero banner
  - Decimal price calculation and quantity multiplier
  - Multi-section cart warning banner
  - Performer attribution requirement disabling checkout
  - Official printable tax invoice template with statutory notices
  - Invoices directory page with status filter pills

### 5.4 Playwright E2E Smoke Test
- Suite: `apps/web/e2e/pos.smoke.spec.ts`
- **Result:** **1 passed** in 4.8s.
- Complete user flow verified in Chromium:
  1. Cashier authentication (`kasun.p`)
  2. Sidebar navigation to `/pos`
  3. Retail tab inspection (`Retail Sales Disabled` banner)
  4. Adding services from Gents Saloon catalog
  5. Assigning performing stylist (`Kamal Silva`)
  6. Customer lookup and association (`Roshan Fernando`)
  7. Saving draft invoice (`INV-00001`)
  8. Finalizing and issuing invoice
  9. Printable tax invoice modal preview and close
  10. Navigation to `/invoices` directory verifying row with `ISSUED` and `UNPAID` badges

### 5.5 Full Regression Results
- **API Unit Tests:** 19 suites, 172 tests passed (100%).
- **API E2E Tests:** 9 suites, 141 tests passed (100%).
- **Web Unit Tests:** 10 suites, 52 tests passed (100%).
- **Production Build:** `pnpm build` succeeded (1836 modules compiled, API + Web 0 errors).
- **TypeScript Typecheck:** `tsc --noEmit` 0 errors across API and Web.
- **ESLint:** `pnpm lint` 0 errors.

---

## 6. Files Created and Modified

### Created:
- `apps/api/prisma/schema/invoicing.prisma`
- `apps/api/prisma/migrations/20261106083029_pos_cart_and_service_invoicing/migration.sql`
- `apps/api/src/modules/invoices/dto/*` (12 DTOs)
- `apps/api/src/modules/invoices/invoices.service.ts`
- `apps/api/src/modules/invoices/invoices.controller.ts`
- `apps/api/src/modules/invoices/invoices.module.ts`
- `apps/api/src/modules/invoices/invoices.service.spec.ts`
- `apps/api/test/invoices.e2e-spec.ts`
- `apps/web/src/features/pos/components/POSCatalogBrowser.tsx`
- `apps/web/src/features/pos/components/POSCart.tsx`
- `apps/web/src/features/pos/components/InvoicePrintDialog.tsx`
- `apps/web/src/features/pos/components/VoidInvoiceDialog.tsx`
- `apps/web/src/features/pos/components/InvoiceHistoryDialog.tsx`
- `apps/web/src/features/pos/pages/POSPage.tsx`
- `apps/web/src/features/pos/pages/InvoicesPage.tsx`
- `apps/web/test/pos.test.tsx`
- `apps/web/e2e/pos.smoke.spec.ts`
- `docs/modules/pos-invoicing.md`
- `docs/reviews/TASK_009A_POS_INVOICING_IMPLEMENTATION_REPORT.md`
- `tasks/009-pos-cart.md`

### Modified:
- `apps/api/prisma/schema/appointments.prisma`
- `apps/api/prisma/schema/customers.prisma`
- `apps/api/prisma/schema/auth.prisma`
- `apps/api/prisma/schema/employee.prisma`
- `apps/api/prisma/schema/sections-services.prisma`
- `apps/api/prisma/seed.ts`
- `apps/api/src/common/constants/permissions.catalog.ts`
- `apps/api/src/app.module.ts`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/router.tsx`
- `apps/web/src/features/appointments/components/AppointmentDetailsDialog.tsx`
- `apps/web/src/features/customers/components/CustomerDetailsDialog.tsx`
- `docs/PROGRESS.md`

---

## 7. Next Feature Recommendation

With TASK-009A service billing and invoice foundation verified and complete, the logical next small task is:

**TASK-009B: Multi-Tender Payment Settlement & Payment Routing Execution**
- Implementing cash collection posting to the shared cash drawer (`MAIN`)
- Card terminal settlement routed by section bank routing rules (`SectionBankRoutingRule`)
- Bank transfer settlements requiring manager PIN approval
- Split tender transactions across cash, card, and bank transfers
- Transitioning invoice payment status to `PARTIALLY_PAID` / `PAID`
- Formal payment receipt generation

