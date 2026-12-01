# TASK-008 — Shared Cash Drawer & Cash Session Management

**Status:** DONE_VERIFIED  
**Depends on:** TASK-002, TASK-003, TASK-004, TASK-005, TASK-006, TASK-007  
**Goal:** Implement a centralized physical cash drawer management system for the single shared salon cash drawer across all sections (Gents, Ladies, Weddings, Retail), with strict single-active-session constraints, append-only cash movement ledger (Cash In, Cash Out, Cash Drop), same-cashier ownership and manager emergency override, and transparent closing reconciliation without automatic balance carry-forward.

## 1. In Scope
- **Physical Cash Drawer Master (`CashDrawer`):**
  - Singleton physical cash drawer record (`MAIN`) shared across all 4 sections.
- **Cash Drawer Sessions (`CashDrawerSession`):**
  - Database-enforced single active session globally via PostgreSQL partial unique index on `(drawer_id) WHERE status = 'OPEN'`.
  - Atomic sequence-generated session code (`CDS-00001`) via PostgreSQL sequence `cash_drawer_session_number_seq`.
  - Manually entered opening cash (>= 0, zero allowed, never negative, no automatic carry-forward, no preset mandatory float).
  - Opening cashier identity resolved securely from authenticated backend context.
  - Session state machine: `OPEN` -> `CLOSED`.
  - Same-cashier closing rule: ordinary close restricted to the opening cashier.
  - Manager emergency override: dedicated permission `cash_drawer.manager_override` allowing manager closing with mandatory justification and full audit logging.
  - Closing reconciliation: calculates `Expected Cash` vs `Actual Counted Cash` and records transparent `Cash Variance` (0, shortage < 0, overage > 0).
  - Closed session immutability: no movements or edits allowed after closing.
- **Append-Only Cash Movement Ledger (`CashDrawerMovement`):**
  - Atomic sequence code (`CDM-00001`) via sequence `cash_drawer_movement_number_seq`.
  - Movement types: `CASH_IN` (+signed effect), `CASH_OUT` (-signed effect), `CASH_DROP` (-signed effect).
  - Cash drops transfer money to safe and reduce drawer balance.
  - Mandatory reason for every movement.
  - Operator identity from auth context.
  - Idempotency key support to prevent duplicate entries on retry.
  - Overdraw protection: prevents cash-out or cash-drop exceeding currently available cash.
  - Pure cash ledger: bank and card transactions strictly excluded.
- **Expected Cash Balance Calculation Engine:**
  - `Expected Cash = Opening Cash + Cash In - Cash Out - Cash Drops`
  - Safe decimal math via PostgreSQL `DECIMAL(12, 2)` / Prisma Decimal.
- **Dynamic RBAC Catalog:**
  - 9 permissions: `cash_drawer.read`, `cash_drawer.open`, `cash_drawer.close`, `cash_drawer.record_cash_in`, `cash_drawer.record_cash_out`, `cash_drawer.cash_drop`, `cash_drawer.view_history`, `cash_drawer.view_reconciliation`, `cash_drawer.manager_override`.
- **Full-Stack REST & React Application:**
  - REST endpoints under `/api/v1/cash-drawer`.
  - React UI under `/cash-drawer` with active dashboard, KPI cards, Open Drawer, Movement, Close Drawer (with live variance preview), Session History, and Movement Ledger modals.

## 2. Out of Scope (Strict Boundaries)
- Multiple physical cash registers or per-section drawers (all sections share the single physical drawer).
- Automated POS billing, invoice generation, cart checkouts, or sales receipts (future POS task).
- Automatic creation of revenue or expense records from cash movements.
- Card terminal charges or bank transfer approval PINs.
- Automatic session closure on logout or browser shutdown.
- Payroll, commissions, or stock inventory movements.

## 3. Acceptance Criteria
- [x] Database schema enforces exactly one active cash drawer session via PostgreSQL partial unique index.
- [x] Opening cash is manually entered for each session without automatic carry-forward.
- [x] Opening cashier is derived from authenticated context and owns ordinary session closing.
- [x] Manager emergency override allows authorized closing with mandatory reason and audit logging.
- [x] Append-only cash movements (Cash In, Cash Out, Cash Drop) derive signed financial effect on the backend.
- [x] Expected balance accurately reflects opening cash and movements with overdraw protection.
- [x] Closing transparently computes and persists variance without artificial adjustments.
- [x] Dynamic RBAC guards protect all endpoints and UI affordances.
- [x] Comprehensive automated tests verify unit logic, concurrency/race safety against PostgreSQL, Vitest UI components, and Playwright browser smoke flows.
