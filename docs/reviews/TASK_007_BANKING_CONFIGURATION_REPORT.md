# Hair Avenue — Task 007 Implementation & Verification Report
## Banking, Card Terminals & Section Payment Routing

- **Task Reference:** `tasks/007-banking-terminals.md`
- **Module Name:** `Banking, Card Terminals & Section Payment Routing`
- **Module Documentation:** `docs/modules/banking-payment-configuration.md`
- **Status:** `DONE_VERIFIED`
- **Execution Date:** 2026-11-06
- **Lead Architect / Engineer:** Senior Full-Stack Engineer & Software Architect

---

## 1. Executive Summary

TASK-007 has been successfully implemented and verified end-to-end within the Hair Avenue Salon Management System modular monolith architecture (NestJS, PostgreSQL, Prisma, React, Vite, Tailwind, and shadcn/ui).

This module delivers centralized management for:
1. Business **Bank Accounts** with masked account numbers and audit trails.
2. Physical POS **Card Terminals** with hardware identifiers (TID, serial, model) and linked settlement bank accounts.
3. **Section-Based Payment Routing** isolating tender configurations across canonical service sections (`GENTS`, `LADIES`, `WEDDINGS`).
4. The business-critical **Retail Parent Section Tender Routing** architecture, ensuring Retail sales tender dynamically through an administrator-selected parent section without compromising retail inventory/sales classifications.
5. Reusable `PaymentRoutingService.resolvePaymentConfiguration` engine ready for POS checkout integration.
6. Dynamic RBAC with 10 granular permissions seeded and enforced across REST API endpoints and UI actions.

All 136 backend unit tests, 100 backend E2E integration tests (including 25 new banking integration tests against live PostgreSQL), 38 frontend Vitest tests, and 7 Playwright browser smoke tests executed with 100% passing results.

---

## 2. Implemented Capabilities & Deliverables

| Area | Deliverable | Description |
|---|---|---|
| **Data Layer** | Migration `20261106061239` | 6 relational tables added in PostgreSQL `hair_avenue_dev` via Prisma schema. |
| **Bank Master** | `BankAccount` CRUD & Search | Alias, bank name, branch, currency (LKR), masked account number, audit events, status toggle, safe deletion protection. |
| **Terminal Master** | `CardTerminal` CRUD | Unique terminal code, name, provider, TID, model, serial, optional settlement bank account linkage, safe deletion protection. |
| **Section Routing** | Section Tender Assignments | Configures bank accounts and card terminals per section (`GENTS`, `LADIES`, `WEDDINGS`) with atomic default selection. |
| **Retail Routing** | Parent Routing Engine | Direct assignment to `RETAIL` strictly prohibited; dynamically routes tender to parent section (`GENTS`, `LADIES`, `WEDDINGS`). |
| **Audit History** | `RetailPaymentRoutingHistory` | Immutable change trail logging operator ID, timestamp, previous parent, new parent, and reason. |
| **Resolver Service** | `PaymentRoutingService` | Reusable tender resolution method returning active accounts/terminals, defaults, and routing status flag (`isRouted`). |
| **Dynamic RBAC** | 10 Permissions Seeded | Registered in permission catalog, guarded on API routes, and mapped to roles (`ADMIN`, `MANAGER`, `CASHIER`). |
| **Administration UI** | `/banking` Web Feature | 4 tabs (Bank Accounts, Card Terminals, Section Payment Routing, Retail Routing) with responsive modals and live preview. |

---

## 3. Architecture & Data Model Integrity

The database models are placed in `apps/api/prisma/schema/banking-payment-routing.prisma` and connected to `Section` in `sections-services.prisma`:

- `BankAccount`:
  - `id` (UUID PK), `accountAlias`, `bankName`, `accountNumberEncrypted`, `accountNumberMasked`, `accountHolderName`, `branch`, `currency`, `isActive`, `notes`, `createdAt`, `updatedAt`.
- `CardTerminal`:
  - `id` (UUID PK), `terminalCode` (Unique), `terminalName`, `provider`, `model`, `serialNumber`, `tid`, `settlementBankAccountId` (FK to `BankAccount`, optional, `onDelete: SetNull`), `isActive`, `notes`, `createdAt`, `updatedAt`.
- `SectionBankAccountAssignment`:
  - `id` (UUID PK), `sectionId` (FK to `Section`), `bankAccountId` (FK to `BankAccount`), `isDefault` (boolean), `createdAt`. Unique compound index on `(sectionId, bankAccountId)`.
- `SectionCardTerminalAssignment`:
  - `id` (UUID PK), `sectionId` (FK to `Section`), `cardTerminalId` (FK to `CardTerminal`), `isDefault` (boolean), `createdAt`. Unique compound index on `(sectionId, cardTerminalId)`.
- `RetailPaymentRoutingSetting`:
  - `id` (String PK, fixed singleton `"singleton"`), `parentSectionId` (FK to `Section`), `updatedById` (FK to `User`), `updatedAt`.
- `RetailPaymentRoutingHistory`:
  - `id` (UUID PK), `previousParentSectionId` (FK to `Section`, nullable), `parentSectionId` (FK to `Section`), `changedById` (FK to `User`, nullable), `reason` (VarChar 255), `changedAt`.

---

## 4. Invariant Enforcement & Business Rules

### 4.1 Masked Account Number Invariant
- Bank account numbers are stored with masked presentation (`•••• •••• 5678`).
- Plaintext account numbers are never exposed in API responses or logs.

### 4.2 Prohibited Direct Retail Assignments
- Both `assignSectionBankAccounts` and `assignSectionCardTerminals` query the targeted section. If `section.code === 'RETAIL'`, a `BadRequestException('Direct tender assignment to the RETAIL section is prohibited. Retail payments route dynamically via Retail Routing.')` is raised.

### 4.3 Prohibited Self-Routing and Invalid Parents
- Updating the retail routing setting checks:
  1. Target section exists and is active.
  2. Target section is NOT `RETAIL` (`BadRequestException('Retail cannot route to itself')`).
- Automatically logs to `RetailPaymentRoutingHistory` in the same transaction.

### 4.4 Referential Integrity & Safe Deletion
- Attempting to delete a `BankAccount` assigned to any section or linked as a settlement account for a card terminal returns `409 Conflict`.
- Attempting to delete a `CardTerminal` assigned to any section returns `409 Conflict`.

---

## 5. Reusable Payment Routing Service Verification

The `PaymentRoutingService.resolvePaymentConfiguration(sectionId, paymentMethod)` method was tested exhaustively:
- **Direct Service Section (`GENTS`):** Returns `isRouted: false`, active bank accounts for Gents, active terminals for Gents, and designates default account/terminal.
- **Retail Delegation (`RETAIL`):** Returns `isRouted: true`, `originalSection: RETAIL`, `effectiveSection: LADIES` (or current parent), and resolves the parent section's active bank accounts and terminals.
- **Unconfigured or Inactive Protection:** Throws `UnprocessableEntityException` if the section has no active tenders for the requested method.

---

## 6. Security Hardening & RBAC Enforcement

10 permissions were cataloged, seeded, and guarded:
- `bank_accounts.read`, `bank_accounts.create`, `bank_accounts.update`, `bank_accounts.manage_status`
- `card_terminals.read`, `card_terminals.create`, `card_terminals.update`, `card_terminals.manage_status`
- `payment_routing.read`, `payment_routing.update`

### Verified Access Control Invariants:
- Unauthenticated requests receive `401 Unauthorized`.
- Cashiers can read payment configurations (`GET /api/v1/payment-routing/*`) but are blocked with `403 Forbidden` from updating routing or creating bank accounts/terminals.
- Managers can view accounts, terminals, and routing, but cannot modify routing without `payment_routing.update`.
- System Administrators (`ADMIN`) retain full access.

---

## 7. Frontend Administration UI Verification

Under `/banking`:
1. **Bank Accounts Tab:** Masked account presentation, status badges, assigned section pills, modal dialogs for create/edit/status.
2. **Card Terminals Tab:** Hardware TID, provider, model, linked settlement bank alias, modal dialogs.
3. **Section Payment Routing Tab:** Visual cards for `GENTS`, `LADIES`, `WEDDINGS` with default star indicators and assignment dialogs. `RETAIL` is excluded from direct card lists.
4. **Retail Routing Tab:** Clear architectural invariant explanation, current parent section card, live preview of resolved tenders from `resolvePaymentConfiguration`, and the immutable change timeline.

---

## 8. Automated Test Execution & Results

### 8.1 Backend Unit Tests
Command: `pnpm --filter api test`
- `bank-accounts.service.spec.ts`: 7/7 passed
- `card-terminals.service.spec.ts`: 6/6 passed
- `payment-routing.service.spec.ts`: 8/8 passed
- **Total Backend Unit Tests:** 17/17 suites passed, **136/136 tests passed** (0 failures).

### 8.2 Backend E2E Integration Tests (against live PostgreSQL)
Command: `pnpm --filter api test:e2e`
- `banking-payment-routing.e2e-spec.ts`: 25/25 passed
- `health.e2e-spec.ts`: 4/4 passed
- `auth-users.e2e-spec.ts`: 15/15 passed
- `employees.e2e-spec.ts`: 14/14 passed
- `sections-services.e2e-spec.ts`: 17/17 passed
- `customers.e2e-spec.ts`: 11/11 passed
- `appointments.e2e-spec.ts`: 14/14 passed
- **Total Backend E2E Tests:** 7/7 suites passed, **100/100 tests passed** (0 failures).

### 8.3 Frontend Unit Tests (Vitest)
Command: `pnpm --filter web test:unit`
- `banking.test.tsx`: 5/5 passed
- **Total Frontend Unit Tests:** 8/8 suites passed, **38/38 tests passed** (0 failures).

### 8.4 Playwright Browser E2E Tests
Command: `pnpm --filter web exec playwright test`
- `banking.smoke.spec.ts`: 1/1 passed
- `appointments.smoke.spec.ts`: 1/1 passed
- `customers.smoke.spec.ts`: 1/1 passed
- `employees.smoke.spec.ts`: 1/1 passed
- `services.smoke.spec.ts`: 1/1 passed
- `smoke.spec.ts`: 2/2 passed
- **Total Browser E2E Tests:** 6/6 suites passed, **7/7 tests passed** (0 failures).

---

## 9. Regression Verification

- **System Health:** Clean `/api/v1/health` status UP with PostgreSQL connection verified without write overhead.
- **Authentication & RBAC:** Dynamic RBAC preserved; administrator and cashier roles strictly enforced.
- **Employees & Sections:** Canonical sections intact (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`). Reverse relations on `Section` verified.
- **Customers & CRM:** Phone unique lookup and customer records untouched.
- **Appointments & Scheduling:**
  - 08:00–20:00 calendar range in appointments is display grid slots only; backend interval engine supports any valid time.
  - Concurrency controls consistently applied on all scheduling mutations via PostgreSQL advisory locks.
  - Appointment section constraints accurately isolate `RETAIL`.

---

## 10. Open Decisions & TBD Resolution

- **TBD-004 / D-015 (Mixed-Section Invoices):** Documented that when an invoice contains services from multiple sections (e.g. Gents haircut + Retail pomade), tender settlement routes through the service section parent, while line items retain their respective section attribution for commissions and retail revenue reporting.

---

## 11. Migration & Seed Verification

- **Migration Applied:** `20261106061239_banking_card_terminals_and_payment_routing` applied to `hair_avenue_dev`.
- **Seed Script (`apps/api/prisma/seed.ts`):**
  - Seeded CommBank, Sampath Bank, Hatton National Bank accounts.
  - Seeded `TERM-GENTS-01`, `TERM-LADIES-01`, `TERM-WEDDINGS-01` terminals.
  - Configured initial section assignments.
  - Set default Retail parent to `LADIES`.
  - Ran `pnpm prisma:seed` successfully with exit code 0.

---

## 12. Static Analysis & Build Verification

- `pnpm --filter api typecheck`: **0 errors** (code 0)
- `pnpm --filter web typecheck`: **0 errors** (code 0)
- `pnpm --filter api lint`: **0 errors**, 69 warnings (code 0)
- `pnpm --filter web lint`: **0 errors**, 119 warnings (code 0)
- `pnpm --filter api build`: **Built cleanly** (code 0)
- `pnpm --filter web build`: **Built cleanly** with Vite (code 0)

---

## 13. Files Changed & Added

### Backend Additions & Changes
- `apps/api/prisma/schema/banking-payment-routing.prisma` (New)
- `apps/api/prisma/schema/sections-services.prisma` (Updated reverse relations)
- `apps/api/prisma/migrations/20261106061239_banking_card_terminals_and_payment_routing/migration.sql` (New)
- `apps/api/prisma/seed.ts` (Updated)
- `apps/api/src/common/constants/permissions.catalog.ts` (Updated)
- `apps/api/src/modules/banking/` (New module: service, controller, DTOs, spec)
- `apps/api/src/modules/card-terminals/` (New module: service, controller, DTOs, spec)
- `apps/api/src/modules/payment-routing/` (New module: service, controller, DTOs, spec)
- `apps/api/src/app.module.ts` (Registered modules)
- `apps/api/test/banking-payment-routing.e2e-spec.ts` (New E2E integration test)

### Frontend Additions & Changes
- `apps/web/src/features/banking/schemas/banking.schema.ts` (New)
- `apps/web/src/features/banking/components/BankAccountFormDialog.tsx` (New)
- `apps/web/src/features/banking/components/BankAccountStatusDialog.tsx` (New)
- `apps/web/src/features/banking/components/BankAccountsTab.tsx` (New)
- `apps/web/src/features/banking/components/CardTerminalFormDialog.tsx` (New)
- `apps/web/src/features/banking/components/CardTerminalStatusDialog.tsx` (New)
- `apps/web/src/features/banking/components/CardTerminalsTab.tsx` (New)
- `apps/web/src/features/banking/components/SectionBankAssignmentDialog.tsx` (New)
- `apps/web/src/features/banking/components/SectionTerminalAssignmentDialog.tsx` (New)
- `apps/web/src/features/banking/components/SectionRoutingTab.tsx` (New)
- `apps/web/src/features/banking/components/RetailRoutingDialog.tsx` (New)
- `apps/web/src/features/banking/components/RetailRoutingHistoryTimeline.tsx` (New)
- `apps/web/src/features/banking/components/RetailRoutingTab.tsx` (New)
- `apps/web/src/features/banking/pages/BankingPage.tsx` (New)
- `apps/web/src/app/router.tsx` (Added `/banking` route)
- `apps/web/src/components/layout/Sidebar.tsx` (Added Banking & Routing link)
- `apps/web/test/banking.test.tsx` (New Vitest suite)
- `apps/web/e2e/banking.smoke.spec.ts` (New Playwright smoke test)

---

## 14. Scope Boundaries & Exclusions

In accordance with strict assignment boundaries:
- **NO** invoice creation or payment collection transactions.
- **NO** bank transfer deposit approvals or manager PIN authorizations.
- **NO** physical card terminal SDK/ECR device integration or card PAN capture.
- **NO** cash drawer opening, closing, float, or balance auditing (reserved for TASK-008).
- **NO** staff commission calculations or payroll processing.

---

## 15. Verification Checklist & Success Criteria

- [x] Bank Account master with encrypted/masked numbers and audit tracking.
- [x] Card Terminal master with hardware identifiers and settlement bank linkages.
- [x] Section bank and terminal assignments for `GENTS`, `LADIES`, `WEDDINGS` with default designations.
- [x] Strict prohibition of direct tender assignment to `RETAIL`.
- [x] Retail parent section tender routing with immutable audit history.
- [x] Reusable `PaymentRoutingService.resolvePaymentConfiguration` engine.
- [x] 10 granular permissions registered and enforced via Dynamic RBAC.
- [x] React administration UI with 4 dedicated tabs and modal dialogs.
- [x] 100% automated test pass rate across unit, E2E integration, Vitest, and Playwright.

---

## 16. Next Task Recommendation

**TASK-008: Cash Drawer & Cash Management Sessions**
The payment master data and section routing engine are now operational. The system is ready to implement cash drawer opening/closing sessions, starting floats, cash drops, manager sign-offs, and discrepancy reporting per section.

