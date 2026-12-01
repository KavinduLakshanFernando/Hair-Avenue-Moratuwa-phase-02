# Expenses & Operational Costs Module

## Overview
The Expenses module handles daily operational costs, salon supplies, refreshments, utilities, and petty cash payouts at Hair Avenue Salon. It integrates directly with the physical counter's Cash Drawer shift system and allows categorized bookkeeping with role-based access.

## Key Features & Invariants
1. **Expense Categories (`ExpenseCategory`)**:
   - Categorizes costs (e.g. `SALON_SUPPLIES`, `TEA_COFFEE`, `UTILITIES`, `REPAIRS_MAINTENANCE`).
   - Managed by both Cashiers and Administrators with permission `expenses.categories.manage`.
   - Categories can be deactivated without breaking historical ledger records.
2. **Authoritative Expense Ledger (`Expense`)**:
   - Atomic sequence `EXP-XXXXX`.
   - Records Amount (decimal-safe), Description, Cost Center Section (optional / shared), Payment Method (`CASH`), and Created By user.
3. **Cash Drawer Linkage (Single Register Architecture)**:
   - In Hair Avenue Salon, all sections (Ladies, Gents, Weddings, Retail) share **one physical cash drawer register**.
   - When an expense is recorded, it operates directly as a petty cash payout from the counter register:
     - The modal `RecordExpenseDialog` defaults and locks the payout to `CASH` without needing redundant payment-method or section selectors.
     - The backend validates that an active open `CashDrawerSession` exists; if not open, it rejects the payout with an actionable message.
     - It creates a corresponding `CashDrawerMovement` of type `CASH_OUT`, ensuring shift closing counts and reconciliation perfectly balance.
4. **Admin & Cashier Access Points**:
   - **Admin Sidebar**: Dedicated `Expenses` navigation item located under Financials (`/expenses`).
   - **Cashier POS Dashboard**: Quick-action `Expenses` navigates to `/expenses` (ledger history + **Record Expense**), using cashier terminal layout (no admin sidebar).

## Endpoints
- `GET /api/v1/expenses/categories`: List categories with spend totals.
- `POST /api/v1/expenses/categories`: Create category.
- `PATCH /api/v1/expenses/categories/:id`: Update category or active status.
- `GET /api/v1/expenses`: Filter and list expenses with pagination.
- `POST /api/v1/expenses`: Record an expense with cash drawer linkage.
- `GET /api/v1/expenses/:id`: Single expense detail.
