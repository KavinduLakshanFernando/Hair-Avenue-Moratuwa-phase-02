# TASK-007 — Banking, Card Terminals & Section Payment Routing

**Status:** DONE_VERIFIED  
**Depends on:** TASK-002, TASK-003, TASK-004, TASK-005, TASK-006  
**Goal:** Implement database-driven Bank Account Master, Card Terminal Master, Section-Based Payment Routing, and Retail Parent Section Routing, providing the authoritative payment configuration and routing service for future POS billing and payment processing without processing actual payments.

## 1. In Scope
- **Bank Account Master (`BankAccount`):**
  - CRUD operations for salon bank accounts (display alias, bank name, account holder, account number, branch, LKR currency, active status, notes).
  - Masking sensitive account numbers in responses (`•••• •••• 5678`).
  - Safe deletion checks (prevents deleting accounts assigned to sections or linked to card terminals).
  - Audit logging of account creation, updates, and status toggles.
- **Card Terminal Master (`CardTerminal`):**
  - Physical card terminal registry (terminal code, name, acquirer/provider, model, serial number, TID, optional linked settlement bank account, active status, notes).
  - Safe deletion checks (prevents deleting terminals assigned to sections).
  - Audit logging of terminal configuration changes.
- **Section Bank Account Assignments (`SectionBankAccountAssignment`):**
  - Assign multiple bank accounts to salon sections (`GENTS`, `LADIES`, `WEDDINGS`).
  - Support designated default bank account per section (atomic default toggle).
  - Strictly prohibit direct assignment to `RETAIL` section.
- **Section Card Terminal Assignments (`SectionCardTerminalAssignment`):**
  - Assign physical card terminals to salon sections (`GENTS`, `LADIES`, `WEDDINGS`).
  - Support designated default card terminal per section.
  - Strictly prohibit direct assignment to `RETAIL` section.
- **Retail Parent Section Routing (`RetailPaymentRoutingSetting` & `RetailPaymentRoutingHistory`):**
  - Administrator-configurable Retail parent routing (`RETAIL -> GENTS | LADIES | WEDDINGS`).
  - Retail sales remain classified as Retail for sales/reporting, while payment routing uses the parent section's accounts and terminals.
  - Validates parent section, prohibits self-routing (`RETAIL -> RETAIL`), and rejects circular/invalid mappings.
  - Immutable audit history capturing previous parent, new parent, changed by, timestamp, and justification reason.
- **Reusable Payment Routing Engine (`PaymentRoutingService`):**
  - Resolves effective payment destination (`resolvePaymentConfiguration(sectionId, paymentMethod)`).
  - Separates original sale section from effective routing section.
  - Returns active bank accounts, card terminals, and identified default instruments.
  - Returns descriptive configuration errors when destinations are unconfigured or disabled.
  - Documents open decision D-015 / TBD-004 regarding mixed-section invoices.
- **Dynamic RBAC Catalog:**
  - 10 permissions: `bank_accounts.read`, `bank_accounts.create`, `bank_accounts.update`, `bank_accounts.manage_status`, `card_terminals.read`, `card_terminals.create`, `card_terminals.update`, `card_terminals.manage_status`, `payment_routing.read`, `payment_routing.update`.
- **Full-Stack REST & React Application:**
  - REST endpoints under `/api/v1/bank-accounts`, `/api/v1/card-terminals`, and `/api/v1/payment-routing`.
  - Administration UI under `/banking` with 4 responsive tabs: Bank Accounts, Card Terminals, Section Routing, and Retail Routing.

## 2. Out of Scope (Strict Boundaries)
- Actual payment transactions, card charges, or bank-transfer deposits.
- POS checkout, cart finalization, and invoice generation.
- Customer bank-transfer verification, manager approval PINs, or automatic transfer approvals.
- Physical card terminal SDK/ECR hardware protocol integrations.
- Per-section cash drawers or shared cash drawer session management (TASK-008).
- Payroll, commissions, or retail inventory stock movements.

## 3. Acceptance Criteria
- [x] Bank accounts can be created, updated, searched, and activated/deactivated with masked account numbers in UI responses.
- [x] Card terminals can be registered, edited, and linked to settlement bank accounts.
- [x] Sections Gents, Ladies, and Weddings can have independent bank accounts and terminals assigned with default designation.
- [x] Retail section cannot have direct assignments and routes payments to exactly one configured parent section.
- [x] Retail parent routing changes are audited in durable history with justification reasons.
- [x] PaymentRoutingService correctly resolves effective routing for Gents, Ladies, Weddings, and Retail.
- [x] Dynamic RBAC guards protect all endpoints and UI affordances.
- [x] Automated tests cover backend unit (21 passing), PostgreSQL integration (25 passing), Vitest UI components (5 passing), and Playwright browser smoke test (1 passing).
