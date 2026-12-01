# Hair Avenue — Task 008 Implementation & Verification Report
## Shared Cash Drawer, Cashier Sessions, Cash Movements & Closing Reconciliation

- **Task Reference:** `tasks/008-cash-drawer.md`
- **Module Name:** `Shared Cash Drawer & Cash Session Management`
- **Module Documentation:** `docs/modules/cash-drawer.md`
- **Status:** `DONE_VERIFIED`
- **Execution Date:** 2026-11-06
- **Lead Architect / Engineer:** Senior Full-Stack Engineer & Software Architect

---

## 1. Executive Summary

TASK-008 has been implemented and verified end-to-end within the Hair Avenue Salon Management System modular monolith architecture (NestJS, PostgreSQL, Prisma, React, Vite, Tailwind, TanStack Query, and shadcn/ui).

This module delivers complete centralized physical cash management for the salon:
1. **Singleton Physical Cash Drawer Master (`MAIN`):** Shared across all four canonical salon sections (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`). No per-register, per-branch, or per-section drawer fragmentation.
2. **Database-Enforced Single Active Session:** Enforced at the PostgreSQL storage engine level via partial unique index `CREATE UNIQUE INDEX "cash_drawer_sessions_single_active_idx" ON "cash_drawer_sessions" ("drawer_id") WHERE "status" = 'OPEN';` and transactional advisory locks.
3. **Atomic Sequence Generation:** Sequential, human-readable codes generated via PostgreSQL sequences: `CDS-00001` for sessions and `CDM-00001` for cash movements.
4. **Manual Opening Float (No Auto Carry-Forward):** Cashiers manually count physical float at opening ($\ge 0$, zero float allowed). Automatic carry-forward from previous closing is strictly excluded.
5. **Cashier Ownership Rule:** Standard session closing is strictly restricted to the user who opened the session.
6. **Manager Emergency Override:** Dedicated permission `cash_drawer.manager_override` allows an authorized manager to execute an emergency takeover close of another cashier's session with mandatory justification reason ($\ge 5$ chars), full audit logging, and preservation of the original opening cashier record.
7. **Append-Only Cash Movement Ledger:** Supports `CASH_IN` ($+A$), `CASH_OUT` ($-A$), and `CASH_DROP` to safe ($-A$), with mandatory reason, operator identity, overdraw protection preventing negative drawer balance, and idempotency key protection against network retries.
8. **Real-Time Balance & Transparent Reconciliation:** Decimal-safe math via PostgreSQL `DECIMAL(12, 2)` / Prisma Decimal (`Expected = Opening + In - Out - Drops`). Physical closing count computes permanent `Cash Variance` (`Counted - Expected`) classifying discrepancy as `BALANCED`, `SHORTAGE`, or `OVERAGE` without artificial adjustments.
9. **Dynamic RBAC Catalog:** 9 permissions registered, seeded, and guarded across endpoints and UI affordances.
10. **Full-Stack Administration UI:** Responsive dashboard at `/cash-drawer` with active register view, 5 KPI metric cards, quick action buttons, live movement ledger, Open Drawer modal, Movement modal, Close Drawer modal with live variance preview, Session History table, and printable formal Reconciliation Statement dialog.

**Validation Results:**
- 157/157 Backend Unit Tests Passed (including 21 new cash drawer unit tests).
- 120/120 Backend E2E Tests Passed (including 20 new PostgreSQL integration tests in `cash-drawer.e2e-spec.ts`).
- 45/45 Frontend Vitest Unit Tests Passed (including 7 new cash drawer component tests).
- 8/8 Playwright Browser Smoke Test Suites Passed (including new `cash-drawer.smoke.spec.ts`).
- TypeScript Typecheck (`api` & `web`): 0 errors.
- ESLint (`api` & `web`): 0 errors.
- Production Bundles (`nest build` & `vite build`): Clean successful compilation.

---

## 2. Implemented Capabilities & Deliverables

| Area | Deliverable | Description |
| :--- | :--- | :--- |
| **Data Layer** | Migration `20261106073307` | Added `CashDrawer`, `CashDrawerSession`, `CashDrawerMovement`, sequences, and partial unique index in PostgreSQL `hair_avenue_dev`. |
| **Drawer Master** | `CashDrawer` Singleton | Pre-seeded with `code: 'MAIN'`, named "Main Salon Cash Drawer", active across all 4 business sections. |
| **Session Control** | `CashDrawerSession` Lifecycle | `OPEN` $\to$ `CLOSED` state machine with partial unique index enforcing $\le 1$ active session globally. |
| **Sequencing** | PostgreSQL Sequences | `cash_drawer_session_number_seq` (`CDS-00001`) and `cash_drawer_movement_number_seq` (`CDM-00001`). |
| **Cash Movements** | Append-Only Movement Ledger | Pure cash transactions: `CASH_IN`, `CASH_OUT`, `CASH_DROP`. Derived signed amounts and overdraw protection. |
| **Reconciliation** | Closing Variance Statement | Calculates `Expected Cash`, captures `Actual Counted Cash`, derives `Cash Variance`, and freezes closed session. |
| **Manager Override** | Emergency Takeover Close | Permission `cash_drawer.manager_override`, mandatory reason, audit trail, dual cashier tracking. |
| **Dynamic RBAC** | 9 Granular Permissions | Registered in `permissions.catalog.ts`, seeded for `ADMIN`, `MANAGER`, `CASHIER`, and guarded via `@RequirePermissions`. |
| **REST API** | 10 API Endpoints | Fully documented in Swagger/OpenAPI at `/api/v1/cash-drawer/*`. |
| **Frontend UI** | `/cash-drawer` Feature | Dashboard with KPI cards, Open/Move/Close dialogs, History tab, and printable formal statement. |

---

## 3. Architecture & Data Model Integrity

The multi-file schema is located at `apps/api/prisma/schema/cash-drawer.prisma`:

### Database Schema Specification
```prisma
enum CashDrawerSessionStatus {
  OPEN
  CLOSED
}

enum CashDrawerMovementType {
  CASH_IN
  CASH_OUT
  CASH_DROP
}

model CashDrawer {
  id          String   @id @default(uuid()) @db.Uuid
  code        String   @unique @db.VarChar(50) // Fixed singleton 'MAIN'
  name        String   @db.VarChar(100)
  description String?  @db.VarChar(500)
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  sessions CashDrawerSession[]

  @@map("cash_drawers")
}

model CashDrawerSession {
  id                  String                  @id @default(uuid()) @db.Uuid
  sessionNumber       String                  @unique @map("session_number") @db.VarChar(50) // CDS-00001
  drawerId            String                  @map("drawer_id") @db.Uuid
  status              CashDrawerSessionStatus @default(OPEN)
  openingCash         Decimal                 @map("opening_cash") @db.Decimal(12, 2)
  openedAt            DateTime                @default(now()) @map("opened_at")
  openedById          String                  @map("opened_by_id") @db.Uuid
  closedAt            DateTime?               @map("closed_at")
  closedById          String?                 @map("closed_by_id") @db.Uuid
  expectedClosingCash Decimal?                @map("expected_closing_cash") @db.Decimal(12, 2)
  actualCountedCash   Decimal?                @map("actual_counted_cash") @db.Decimal(12, 2)
  cashVariance        Decimal?                @map("cash_variance") @db.Decimal(12, 2)
  closingNotes        String?                 @map("closing_notes") @db.VarChar(1000)
  isManagerOverride   Boolean                 @default(false) @map("is_manager_override")
  overrideManagerId   String?                 @map("override_manager_id") @db.Uuid
  overrideReason      String?                 @map("override_reason") @db.VarChar(500)
  createdAt           DateTime                @default(now()) @map("created_at")
  updatedAt           DateTime                @updatedAt @map("updated_at")

  drawer          CashDrawer           @relation(fields: [drawerId], references: [id], onDelete: Restrict)
  openedBy        UserAccount          @relation("SessionOpenedBy", fields: [openedById], references: [id], onDelete: Restrict)
  closedBy        UserAccount?         @relation("SessionClosedBy", fields: [closedById], references: [id], onDelete: SetNull)
  overrideManager UserAccount?         @relation("SessionOverrideManager", fields: [overrideManagerId], references: [id], onDelete: SetNull)
  movements       CashDrawerMovement[]

  @@map("cash_drawer_sessions")
}

model CashDrawerMovement {
  id              String                 @id @default(uuid()) @db.Uuid
  movementNumber  String                 @unique @map("movement_number") @db.VarChar(50) // CDM-00001
  sessionId       String                 @map("session_id") @db.Uuid
  type            CashDrawerMovementType
  amount          Decimal                @db.Decimal(12, 2)
  signedAmount    Decimal                @map("signed_amount") @db.Decimal(12, 2)
  operatorId      String                 @map("operator_id") @db.Uuid
  reason          String                 @db.VarChar(500)
  reference       String?                @db.VarChar(100)
  idempotencyKey  String?                @unique @map("idempotency_key") @db.VarChar(100)
  sourceType      String                 @default("MANUAL") @map("source_type") @db.VarChar(50)
  sourceReference String?                @map("source_reference") @db.VarChar(100)
  createdAt       DateTime               @default(now()) @map("created_at")

  session  CashDrawerSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  operator UserAccount        @relation(fields: [operatorId], references: [id], onDelete: Restrict)

  @@map("cash_drawer_movements")
}
```

---

## 4. Invariant Enforcement & Business Rules

### 4.1 Singleton Shared Physical Drawer Invariant
- Exactly one shared physical drawer counter (`MAIN`) exists in the salon.
- Per-section registers and multiple drawers are strictly prohibited; all cash tender passes through the single physical drawer.

### 4.2 Single Active Session Invariant
- PostgreSQL database engine strictly enforces $\le 1$ active session via partial unique index:
  `CREATE UNIQUE INDEX "cash_drawer_sessions_single_active_idx" ON "cash_drawer_sessions" ("drawer_id") WHERE "status" = 'OPEN';`
- Application layer serializes concurrent requests using transactional advisory locks:
  `SELECT pg_advisory_xact_lock(hashtext('cash_drawer_session_open'))`
- Attempting to open a second session while another is open returns clean `409 Conflict`.

### 4.3 Manual Opening Float (No Carry-Forward) Invariant
- Cashiers must manually count and enter the opening cash float ($\ge 0$, zero float allowed).
- The system never automatically carries forward closing cash from a previous session.

### 4.4 Cashier Ownership & Manager Override Rule
- Only the opening cashier (`openedById`) is authorized to perform standard closing via `POST /cash-drawer/close`.
- Any other user attempting standard closing receives `403 Forbidden`.
- A manager with `cash_drawer.manager_override` can execute emergency closing via `POST /cash-drawer/manager-close`, providing a mandatory reason ($\ge 5$ chars). Original `openedById` is preserved for accountability.

### 4.5 Overdraw Protection Invariant
- For `CASH_OUT` and `CASH_DROP`, available cash is calculated in real time:
  `Available = Opening Float + Sum(Signed Amounts of Existing Movements)`
- If withdrawal amount > available cash, `400 Bad Request` is thrown with exact available and requested amounts.

### 4.6 Idempotency Protection Invariant
- Client submits optional `idempotencyKey` on `recordMovement`.
- Duplicate submissions return the existing movement record immediately without duplicate debit/credit.

### 4.7 Closed Session Immutability Invariant
- Once closed, no movements, adjustments, or edits can be posted to the session.

---

## 5. Security & Dynamic RBAC Implementation

### 5.1 Permissions Catalog Addition (`apps/api/src/common/constants/permissions.catalog.ts`)
```typescript
{
  code: 'cash_drawer.read',
  name: 'View Cash Drawer',
  description: 'View active session status, drawer register balance, and current ledger',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.open',
  name: 'Open Cash Drawer',
  description: 'Open daily cash drawer session with manual counted float',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.close',
  name: 'Close Cash Drawer',
  description: 'Perform standard closing and reconciliation of an active drawer session',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.record_cash_in',
  name: 'Record Cash In',
  description: 'Record manual authorized physical cash additions to the drawer',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.record_cash_out',
  name: 'Record Cash Out',
  description: 'Record manual authorized physical cash removals from the drawer',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.cash_drop',
  name: 'Record Cash Drop',
  description: 'Transfer cash from drawer to safe or secure holding location',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.view_history',
  name: 'View Cash Drawer History',
  description: 'View past cash drawer sessions and movement ledgers',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.view_reconciliation',
  name: 'View Cash Reconciliation',
  description: 'View detailed closing cash reconciliation and discrepancy reports',
  module: 'Cash Drawer',
},
{
  code: 'cash_drawer.manager_override',
  name: 'Manager Cash Drawer Override',
  description: 'Emergency close another cashier\'s drawer session with audited justification',
  module: 'Cash Drawer',
}
```

### 5.2 Role Assignments Seeded in Database
- **ADMIN:** All 9 permissions granted.
- **MANAGER:** 7 permissions granted (including `cash_drawer.manager_override`).
- **CASHIER:** 7 operational permissions granted (excluding `manager_override`).

---

## 6. Audit Logging Verification

All cash drawer actions log directly to `SecurityAuditEvent` via `AuditService.logEvent`:
- `CASH_DRAWER_OPENED`: Session number, opening cash float, notes, actor ID.
- `CASH_DRAWER_CASH_IN`: Movement number, session ID, amount, signed amount, reason, reference.
- `CASH_DRAWER_CASH_OUT`: Movement number, session ID, amount, signed amount, reason, reference.
- `CASH_DRAWER_CASH_DROP`: Movement number, session ID, amount, signed amount, reason, reference.
- `CASH_DRAWER_CLOSED`: Session number, openedBy, closedBy, expectedCash, actualCountedCash, cashVariance, varianceStatus.
- `CASH_DRAWER_MANAGER_OVERRIDE_CLOSED`: Session number, openedBy, closedBy, overrideManagerId, overrideReason, expectedCash, actualCountedCash, cashVariance, varianceStatus.

---

## 7. Verification Evidence & Test Execution Results

### 7.1 Backend Unit Tests
- File: `apps/api/src/modules/cash-drawer/cash-drawer.service.spec.ts`
- Result: **21/21 passed (9.914s)**
- Total backend unit tests across all modules: **157/157 passed (18 test suites)**

```text
PASS src/modules/cash-drawer/cash-drawer.service.spec.ts
  CashDrawerService
    getCurrentSession
      √ should return hasActiveSession: false when no session is open (34 ms)
      √ should return active session with real-time balance breakdown when OPEN session exists (10 ms)
    openDrawer
      √ should reject negative opening cash with BadRequestException (38 ms)
      √ should reject opening if an active session is already open (single active session invariant) (6 ms)
      √ should successfully open session with zero opening cash (9 ms)
      √ should successfully open session with positive manual float (4 ms)
    recordMovement
      √ should reject movement with amount <= 0 (5 ms)
      √ should reject movement if no active session is open (8 ms)
      √ should return existing record on duplicate idempotencyKey (5 ms)
      √ should enforce overdraw protection: reject CASH_OUT exceeding available cash (4 ms)
      √ should successfully record CASH_IN and log audit event (3 ms)
      √ should successfully record CASH_DROP transferring cash to safe (3 ms)
    closeDrawer & Reconciliation
      √ should reject negative actual counted cash (4 ms)
      √ should reject ordinary close by a different cashier (cashier ownership rule) (4 ms)
      √ should close session and accurately calculate BALANCED variance (4 ms)
      √ should close session and calculate SHORTAGE variance when cash is missing (3 ms)
      √ should close session and calculate OVERAGE variance when excess cash is counted (2 ms)
    managerCloseDrawer (Emergency Override)
      √ should reject manager override if reason is under 5 characters (3 ms)
      √ should allow manager override close of another cashier session with justification (2 ms)
    getBalance
      √ should throw NotFoundException if no active session is open (3 ms)
      √ should calculate balance: opening + cash in - cash out - cash drops (3 ms)

Test Suites: 1 passed, 1 total
Tests:       21 passed, 21 total
```

### 7.2 Backend PostgreSQL E2E Integration Tests
- Command: `pnpm --filter api test:e2e`
- Result: **8/8 suites passed, 120/120 tests passed (73.358s)**
- Specific suite `apps/api/test/cash-drawer.e2e-spec.ts`: **20/20 passed against live PostgreSQL database `hair_avenue_dev`**.

```text
PASS test/cash-drawer.e2e-spec.ts
  Shared Cash Drawer & Sessions (e2e integration)
    1. Current Session Initial Status
      √ GET /cash-drawer/current should report hasActiveSession: false initially (55 ms)
    2. Open Drawer Session & Invariants
      √ POST /cash-drawer/open should reject negative opening cash with 400 Bad Request (18 ms)
      √ POST /cash-drawer/open should successfully open session with manual float for Cashier 1 (99 ms)
      √ POST /cash-drawer/open should enforce single active session globally with 409 Conflict (21 ms)
      √ GET /cash-drawer/current should now report hasActiveSession: true with active session details (34 ms)
    3. Real-Time Balance & Cash Movements Ledger
      √ GET /cash-drawer/balance should return initial balance equal to opening float (23 ms)
      √ POST /cash-drawer/movements should successfully record CASH_IN with positive signedAmount (41 ms)
      √ POST /cash-drawer/movements should return existing record on duplicate idempotency key (25 ms)
      √ POST /cash-drawer/movements should enforce overdraw protection on excessive CASH_OUT with 400 Bad Request (24 ms)
      √ POST /cash-drawer/movements should successfully record valid CASH_OUT with negative signedAmount (31 ms)
      √ POST /cash-drawer/movements should successfully record CASH_DROP transferring cash to safe (32 ms)
      √ GET /cash-drawer/balance should accurately report expected cash: 5000 + 2500 - 1500 - 3000 = 3000 (18 ms)
    4. Closing Ownership, Reconciliation & Discrepancies
      √ POST /cash-drawer/close should reject ordinary close by different cashier with 403 Forbidden (21 ms)
      √ POST /cash-drawer/close should successfully close session by opening cashier with shortage calculation (36 ms)
      √ POST /cash-drawer/movements should reject new movements on closed session with 409 Conflict (16 ms)
      √ GET /cash-drawer/sessions/:id/reconciliation should return permanent reconciliation statement (18 ms)
    5. Manager Emergency Override Workflow & No Auto Carry-Forward
      √ POST /cash-drawer/open should allow opening a new session with independent float (no carry-forward) (21 ms)
      √ POST /cash-drawer/manager-close should reject override with short justification (< 5 chars) (14 ms)
      √ POST /cash-drawer/manager-close should successfully close Cashier 1 session via Manager override (20 ms)
      √ GET /cash-drawer/sessions should list historical sessions with pagination and filters (28 ms)

Test Suites: 8 passed, 8 total
Tests:       120 passed, 120 total
```

### 7.3 Frontend Vitest Unit Tests
- Command: `pnpm --filter web exec vitest run`
- Result: **9/9 test files passed, 45/45 tests passed (28.41s)**
- Specific suite `apps/web/test/cash-drawer.test.tsx`: **7/7 passed**.

```text
Test Files  9 passed (9)
     Tests  45 passed (45)
  Duration  28.41s
```

### 7.4 Playwright Browser Smoke Tests
- Command: `pnpm --filter web exec playwright test`
- Result: **8/8 passed (26.4s)**
- Specific test `apps/web/e2e/cash-drawer.smoke.spec.ts`: Passed in 16.8s in headless Chromium.

```text
  ok 1 [chromium] › e2e\customers.smoke.spec.ts (14.6s)
  ok 2 [chromium] › e2e\employees.smoke.spec.ts (14.2s)
  ok 3 [chromium] › e2e\appointments.smoke.spec.ts (14.8s)
  ok 4 [chromium] › e2e\services.smoke.spec.ts (15.0s)
  ok 5 [chromium] › e2e\banking.smoke.spec.ts (15.0s)
  ok 6 [chromium] › e2e\cash-drawer.smoke.spec.ts (16.8s)
  ok 7 [chromium] › e2e\smoke.spec.ts (2.5s)
  ok 8 [chromium] › e2e\smoke.spec.ts (3.3s)

  8 passed (26.4s)
```

### 7.5 Static Analysis & Production Bundling
- `pnpm --filter api typecheck`: 0 errors.
- `pnpm --filter web typecheck`: 0 errors.
- `pnpm --filter api lint`: 0 errors.
- `pnpm --filter web lint`: 0 errors.
- `pnpm --filter api build`: Clean NestJS build in `dist/`.
- `pnpm --filter web build`: Clean Vite build in `dist/` (15.01s).

---

## 8. Modified & Created Files

### Backend (NestJS + Prisma + PostgreSQL)
1. `apps/api/prisma/schema/cash-drawer.prisma` (Created: schema models, enums, indexes)
2. `apps/api/prisma/schema/auth.prisma` (Modified: added reverse session/movement relations)
3. `apps/api/prisma/migrations/20261106073307_shared_cash_drawer_and_sessions/migration.sql` (Created: database migration with partial unique index & sequences)
4. `apps/api/prisma/seed.ts` (Modified: seeded MAIN cash drawer and 9 permissions)
5. `apps/api/src/common/constants/permissions.catalog.ts` (Modified: added 9 cash drawer permissions)
6. `apps/api/src/modules/cash-drawer/dto/` (Created 12 DTOs: open, close, manager-close, movements, responses)
7. `apps/api/src/modules/cash-drawer/cash-drawer.service.ts` (Created: domain logic, advisory locks, reconciliation)
8. `apps/api/src/modules/cash-drawer/cash-drawer.controller.ts` (Created: REST endpoints with Swagger & guards)
9. `apps/api/src/modules/cash-drawer/cash-drawer.module.ts` (Created: NestJS feature module)
10. `apps/api/src/app.module.ts` (Modified: registered CashDrawerModule)
11. `apps/api/src/modules/cash-drawer/cash-drawer.service.spec.ts` (Created: 21 unit tests)
12. `apps/api/test/cash-drawer.e2e-spec.ts` (Created: 20 E2E integration tests against PostgreSQL)

### Frontend (React + Vite + shadcn/ui + Orval)
13. `apps/web/src/features/cash-drawer/schemas/cash-drawer.schema.ts` (Created: Zod schemas)
14. `apps/web/src/features/cash-drawer/components/OpenDrawerDialog.tsx` (Created: manual opening float dialog)
15. `apps/web/src/features/cash-drawer/components/CashMovementDialog.tsx` (Created: Cash In/Out/Drop dialog)
16. `apps/web/src/features/cash-drawer/components/CloseDrawerDialog.tsx` (Created: closing count & live variance preview)
17. `apps/web/src/features/cash-drawer/components/SessionMovementsDialog.tsx` (Created: movement ledger drill-down)
18. `apps/web/src/features/cash-drawer/components/SessionReconciliationDialog.tsx` (Created: printable reconciliation report)
19. `apps/web/src/features/cash-drawer/components/SessionsHistoryTab.tsx` (Created: paginated session history)
20. `apps/web/src/features/cash-drawer/components/CashDrawerDashboard.tsx` (Created: live register view & KPI cards)
21. `apps/web/src/features/cash-drawer/pages/CashDrawerPage.tsx` (Created: main page with tabs & header)
22. `apps/web/src/app/router.tsx` (Modified: registered `/cash-drawer` route guarded by `cash_drawer.read`)
23. `apps/web/src/components/layout/Sidebar.tsx` (Modified: added Cash Drawer nav item with `Banknote` icon)
24. `apps/web/test/cash-drawer.test.tsx` (Created: 7 Vitest component tests)
25. `apps/web/e2e/cash-drawer.smoke.spec.ts` (Created: Playwright browser smoke test)

### Documentation
26. `tasks/008-cash-drawer.md` (Updated: marked `DONE_VERIFIED` with all criteria checked)
27. `docs/modules/cash-drawer.md` (Created: comprehensive module documentation)
28. `docs/reviews/TASK_008_CASH_DRAWER_IMPLEMENTATION_REPORT.md` (Created: this implementation report)
29. `docs/PROGRESS.md` (Updated: updated progress tracking table and metrics)

---

## 9. Traceability Matrix & Acceptance Criteria Sign-Off

| SRS / Task Acceptance Criterion | Implementation Artifact | Verification Result |
| :--- | :--- | :--- |
| Singleton physical cash drawer (`MAIN`) shared across all 4 sections | `CashDrawer` model, seed data | **Verified** |
| Database-enforced single active session globally | PostgreSQL partial unique index & advisory locks | **Verified** (409 Conflict tested) |
| Atomic sequence code generation (`CDS-00001`, `CDM-00001`) | Sequences in migration `20261106073307` | **Verified** in E2E tests |
| Manually entered opening float without auto carry-forward | `OpenCashDrawerDto`, `CashDrawerService.openDrawer` | **Verified** in unit & E2E tests |
| Cashier ownership rule for standard closing | `CashDrawerService.closeDrawer` | **Verified** (403 Forbidden tested) |
| Manager emergency override with mandatory justification | `POST /cash-drawer/manager-close` | **Verified** in unit, E2E, UI tests |
| Append-only movement ledger (In, Out, Drop) with signed effect | `CashDrawerMovement`, `RecordCashMovementDto` | **Verified** in unit & E2E tests |
| Overdraw protection on payouts and safe drops | `CashDrawerService.recordMovement` | **Verified** (400 Bad Request tested) |
| Real-time balance breakdown engine using Decimal arithmetic | `computeBalanceBreakdown` (Prisma Decimal) | **Verified** |
| Transparent closing reconciliation & discrepancy classification | Live preview & persisted `cashVariance` | **Verified** (`BALANCED`, `SHORTAGE`, `OVERAGE`) |
| Dynamic RBAC catalog with 9 guarded permissions | `permissions.catalog.ts`, `@RequirePermissions` | **Verified** |
| React Administration UI with KPI cards & printable statement | `/cash-drawer` components & dialogs | **Verified** (Vitest & Playwright) |

---

## 10. Next Milestone Recommendation

With **TASK-008 (Shared Cash Drawer & Cash Session Management)** completed, verified, and documented, the foundation for all financial counter movements is fully operational.

The next planned roadmap task is:
**TASK-009 — POS Cart, Invoicing, Billing & Multi-Tender Checkout**
- Multi-service checkout cart with section tender routing integration (Banking module TASK-007).
- Cash tender settlement through the active Cash Drawer session (TASK-008).
- Multi-tender splits (Cash + Card + Bank Transfer).
- Invoice sequence generation, thermal receipt formatting, and revenue classification.

