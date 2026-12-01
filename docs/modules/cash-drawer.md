# Shared Cash Drawer & Cash Session Management Module

## 1. Module Overview

The **Shared Cash Drawer & Cash Session Management** module manages the physical cash counter operations for the Hair Avenue Salon Management System.

In Hair Avenue, exactly **ONE shared physical cash drawer** counter (`MAIN`) exists in the salon, serving all four canonical business sections:
1. `GENTS`
2. `LADIES`
3. `WEDDINGS`
4. `RETAIL`

This module manages daily cashier drawer sessions, tracks append-only physical cash movements (Cash In, Cash Out, Cash Drops to safe), enforces strict single-active session constraints at the database level, guarantees cashier ownership with manager override capabilities, and produces transparent closing reconciliation statements without artificial adjustments.

> **Strict Scope Boundary Invariants:**
> - Strictly manages physical drawer cash sessions and movements.
> - Excludes invoice generation, POS cart checkouts, or sales receipts (reserved for future POS module).
> - Excludes bank deposits, card payments, and terminal automation (strictly managed by the Banking module).
> - Pure cash ledger: bank and card payments never enter the cash drawer ledger.
> - Never automatically carries forward previous session closing cash into new session opening floats.
> - Never automatically closes active sessions on cashier logout or browser shutdown.

---

## 2. Architecture & Data Model

The data layer is defined in `apps/api/prisma/schema/cash-drawer.prisma` and applied via migration `20261106073307_shared_cash_drawer_and_sessions`.

### 2.1 Entity Relationship Diagram

```mermaid
erDiagram
    CashDrawer ||--o{ CashDrawerSession : "hosts"
    UserAccount ||--o{ CashDrawerSession : "opened by"
    UserAccount ||--o{ CashDrawerSession : "closed by"
    UserAccount ||--o{ CashDrawerSession : "manager override by"
    UserAccount ||--o{ CashDrawerMovement : "recorded by"
    CashDrawerSession ||--o{ CashDrawerMovement : "contains ledger entries"

    CashDrawer {
        uuid id PK
        string code UK "MAIN"
        string name
        string description
        boolean isActive
        timestamp createdAt
        timestamp updatedAt
    }

    CashDrawerSession {
        uuid id PK
        string sessionNumber UK "CDS-00001"
        uuid drawerId FK
        enum status "OPEN, CLOSED"
        decimal openingCash "DECIMAL(12,2)"
        timestamp openedAt
        uuid openedById FK
        timestamp closedAt
        uuid closedById FK
        decimal expectedClosingCash "DECIMAL(12,2)"
        decimal actualCountedCash "DECIMAL(12,2)"
        decimal cashVariance "DECIMAL(12,2)"
        string closingNotes
        boolean isManagerOverride
        uuid overrideManagerId FK
        string overrideReason
        timestamp createdAt
        timestamp updatedAt
    }

    CashDrawerMovement {
        uuid id PK
        string movementNumber UK "CDM-00001"
        uuid sessionId FK
        enum type "CASH_IN, CASH_OUT, CASH_DROP"
        decimal amount "DECIMAL(12,2)"
        decimal signedAmount "DECIMAL(12,2)"
        uuid operatorId FK
        string reason
        string reference
        string idempotencyKey UK
        string sourceType "MANUAL"
        string sourceReference
        timestamp createdAt
    }
```

### 2.2 Database Concurrency & Invariants

1. **PostgreSQL Partial Unique Index:**
   ```sql
   CREATE UNIQUE INDEX "cash_drawer_sessions_single_active_idx" 
   ON "cash_drawer_sessions" ("drawer_id") 
   WHERE "status" = 'OPEN';
   ```
   Ensures that PostgreSQL natively blocks any concurrent or accidental opening of a second `OPEN` session globally, regardless of application load.

2. **Atomic Sequence Code Generation:**
   - Sessions: `cash_drawer_session_number_seq` generates sequential codes: `CDS-00001`, `CDS-00002`.
   - Movements: `cash_drawer_movement_number_seq` generates sequential codes: `CDM-00001`, `CDM-00002`.

3. **Transaction-Level Advisory Locks:**
   - Session Opening: `SELECT pg_advisory_xact_lock(hashtext('cash_drawer_session_open'))`
   - Cash Movements: `SELECT pg_advisory_xact_lock(hashtext('cash_drawer_movement'))`
   - Session Closing: `SELECT pg_advisory_xact_lock(hashtext('cash_drawer_session_close'))`

---

## 3. Financial Calculation & Reconciliation Engine

### 3.1 Real-Time Expected Balance

The expected physical cash in the drawer at any point during an open session is computed as:

$$\text{Expected Cash} = \text{Opening Cash Float} + \sum \text{Cash In} - \sum \text{Cash Out} - \sum \text{Safe Drops}$$

Where:
- $\text{Opening Cash Float} \ge 0$ (manually counted by cashier at session open).
- $\text{Cash In}$ records authorized manual cash additions (signed effect: $+A$).
- $\text{Cash Out}$ records authorized petty cash payouts (signed effect: $-A$).
- $\text{Safe Drop}$ records mid-shift transfers to the salon secure safe (signed effect: $-A$).

All financial math uses PostgreSQL `DECIMAL(12, 2)` and Prisma Decimal logic. Floating-point arithmetic is strictly prohibited.

### 3.2 Overdraw Protection

When a cashier records `CASH_OUT` or `CASH_DROP`, the service calculates currently available cash:

$$\text{Available Cash} = \text{Opening Cash} + \sum \text{Signed Amounts of Existing Movements}$$

If $\text{Requested Amount} > \text{Available Cash}$, the transaction is rejected with `400 Bad Request`, preventing the drawer from reaching a negative cash state.

### 3.3 Closing Reconciliation & Variance Classification

At session close, the cashier or manager enters the physical cash count ($\text{Actual Counted Cash} \ge 0$). The discrepancy is calculated as:

$$\text{Cash Variance} = \text{Actual Counted Cash} - \text{Expected Cash}$$

- $\text{Variance} = 0$: `BALANCED` (Count matches register ledger).
- $\text{Variance} < 0$: `SHORTAGE` (Physical cash is missing; recorded permanently).
- $\text{Variance} > 0$: `OVERAGE` (Unaccounted excess physical cash present; recorded permanently).

No artificial balancing adjustments are permitted. The record is immutable once closed.

---

## 4. Cashier Ownership & Manager Override Rules

1. **Standard Close:**
   - Only the user whose identity matches `activeSession.openedById` may execute `POST /cash-drawer/close`.
   - Any other user attempting standard closing receives `403 Forbidden`.

2. **Emergency Manager Override:**
   - If the opening cashier is unavailable, taken ill, or has departed, a user with the `cash_drawer.manager_override` permission may execute `POST /cash-drawer/manager-close`.
   - Requires a mandatory justification reason ($\ge 5$ characters).
   - Preserves `openedById` as the original cashier.
   - Sets `isManagerOverride = true`, records `overrideManagerId`, and stores `overrideReason`.
   - Logs `CASH_DRAWER_MANAGER_OVERRIDE_CLOSED` in security audit trails.

---

## 5. Dynamic RBAC Permissions

| Permission Code | Permission Name | Description | Default Roles |
| :--- | :--- | :--- | :--- |
| `cash_drawer.read` | View Cash Drawer | View active session status, drawer register balance, and current ledger | ADMIN, MANAGER, CASHIER |
| `cash_drawer.open` | Open Cash Drawer | Open daily cash drawer session with manual counted float | ADMIN, MANAGER, CASHIER |
| `cash_drawer.close` | Close Cash Drawer | Perform standard closing and reconciliation of owned active session | ADMIN, MANAGER, CASHIER |
| `cash_drawer.record_cash_in` | Record Cash In | Record authorized physical cash additions to drawer register | ADMIN, MANAGER, CASHIER |
| `cash_drawer.record_cash_out` | Record Cash Out | Record authorized petty cash removals from drawer register | ADMIN, MANAGER, CASHIER |
| `cash_drawer.cash_drop` | Record Cash Drop | Record mid-shift cash drops from drawer to salon safe | ADMIN, MANAGER, CASHIER |
| `cash_drawer.view_history` | View Drawer History | View historical cash drawer sessions and append-only movement logs | ADMIN, MANAGER, CASHIER |
| `cash_drawer.view_reconciliation` | View Reconciliation | View formal closing reconciliation statements and discrepancy reports | ADMIN, MANAGER, CASHIER |
| `cash_drawer.manager_override` | Manager Drawer Override | Emergency takeover and close another cashier's active session | ADMIN, MANAGER |

---

## 6. REST API Endpoints

All endpoints are hosted under `/api/v1/cash-drawer` and require Bearer authentication.

| Method | Endpoint | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/cash-drawer/current` | `cash_drawer.read` | Returns active session status or `{ hasActiveSession: false, session: null }` |
| `POST` | `/cash-drawer/open` | `cash_drawer.open` | Opens a new daily session with manually counted float (`openingCash >= 0`) |
| `GET` | `/cash-drawer/balance` | `cash_drawer.read` | Returns real-time computed balance breakdown of active session |
| `POST` | `/cash-drawer/movements` | Dynamic per type | Records append-only `CASH_IN`, `CASH_OUT`, or `CASH_DROP` with idempotency |
| `POST` | `/cash-drawer/close` | `cash_drawer.close` | Standard close of the active shared session (any authorized cashier; `closedBy` records who counted) |
| `POST` | `/cash-drawer/manager-close` | `cash_drawer.manager_override` | Emergency manager override close with mandatory justification |
| `GET` | `/cash-drawer/sessions` | `cash_drawer.view_history` | Paginated list of sessions with status, date, and cashier filters |
| `GET` | `/cash-drawer/sessions/:id` | `cash_drawer.view_history` | Full profile of specific cash drawer session |
| `GET` | `/cash-drawer/sessions/:id/movements` | `cash_drawer.view_history` | All movements recorded for a specific session |
| `GET` | `/cash-drawer/sessions/:id/reconciliation` | `cash_drawer.view_reconciliation` | Formal reconciliation audit statement for a session |
| `GET` | `/cash-drawer/config` | `cash_drawer.read` | Expected opening float (env default), currency, timezone, LKR denominations |
| `GET` | `/cash-drawer/sessions/:id/summary` | `cash_drawer.read` | Section sales revenue vs payment collections & cash movement breakdown |
| `GET` | `/cash-drawer/sessions/:id/movements/ledger` | `cash_drawer.view_history` | Paginated movements with running balance and POS category tags |
| `POST` | `/cash-drawer/counts` | `cash_drawer.read` | Mid-session physical count (audit-only; does not adjust ledger) |

**Policy env (expected float only, not ledger cash):** `CASH_DRAWER_DEFAULT_OPENING_AMOUNT=50000`, `CASH_DRAWER_CURRENCY=LKR`, `CASH_DRAWER_TIMEZONE=Asia/Colombo`, optional `CASH_DRAWER_DENOMINATIONS`.

---

## 7. Frontend User Interface

The React frontend is accessible at `/cash-drawer` and contains two main tabs:

1. **Active Register & Live Ledger (`CashDrawerDashboard`):**
   - **Closed Register View:** Explains single-drawer salon structure and provides "Open Daily Cash Drawer Session" CTA.
   - **Active Register View:** Compact session header with session number, live `OPEN` badge, opening cashier, start time, and close/reconcile action. The redundant `MAIN` drawer code is omitted because the salon has one shared physical drawer. Four KPI cards show:
     - Opening Cash Float
     - Total Cash In ($+A$)
     - Total Cash Out ($-A$)
     - Total Safe Drops ($-A$)
     - Expected Cash In Drawer ($E$)
   - Quick action bar: "Record Cash In (+)", "Record Cash Out (-)", "Safe Cash Drop (-)", "Close & Reconcile Drawer".
   - Live Session Movement Ledger table with signed impact tags.

2. **Modals & Dialogs:**
   - `OpenDrawerDialog`: Cash float input, notes, and opening cashier preview.
   - `CashMovementDialog`: Type selector, available cash display, overdraw warning, reason, reference.
   - `CloseDrawerDialog`: Luxury closing modal featuring:
     - Header with salon drawer badge and session identification.
     - 10-stat Closing Preview grid covering Opening Float, POS Cash in Drawer, Other Cash In, Cash Expenses, Staff Advances, Refunds, Safe Drops, Card Collections, Section Sales Total, and Movement Count.
     - Dual highlight cards for Opening Float and Expected In Drawer.
     - Two-column split: physical note denomination counter table (LKR 5000 down to LKR 20 + Other manual fallback) and real-time Reconciliation Summary (Total Counted card, Variance / Difference card, status indicator, explanation, and manager emergency override close).
   - `SessionReconciliationDialog`: Formal printable financial statement with organizational header, metadata, itemized calculation, variance, notes, and dual-signature compliance lines.
   - `SessionMovementsDialog`: Comprehensive audit ledger of all movements for any session.

3. **Historical Sessions & Reconciliation (`SessionsHistoryTab`):**
   - Multi-criteria filter bar: status, date range, pagination.
   - Interactive table with variance badges, cashier indicators, and one-click action buttons to view reconciliation or movements.

