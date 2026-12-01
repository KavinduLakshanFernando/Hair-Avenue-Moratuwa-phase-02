# Task 010: Retail Product Master, SKU Inventory & Stock Management

## Status: DONE_VERIFIED

## Implementation Summary
- **Data Model**:
  - Multi-file Prisma schema `packages/database/prisma/schema/inventory.prisma`.
  - Models: `ProductCategory`, `Product`, `InventoryMovement`, `StockAdjustment`.
  - Enums: `InventoryMovementType`, `StockAdjustmentType`.
  - Applied migration `20261109031112_retail_product_master_and_inventory_movements` with PostgreSQL sequences `inventory_movement_number_seq` and `stock_adjustment_number_seq`.
  - Invariant: SKU-level quantity inventory strictly; no `PhysicalInventoryItem` model and no per-unit physical tracking.
  - Invariant: Zero tolerance for negative inventory balances enforced by transactional advisory locks and constraint validations.
  - Invariant: TBD-011 valuation method (FIFO/WAC/Standard) unconfirmed; physical units tracked independently with explicit disclaimer banner.
- **Dynamic RBAC & Permissions**:
  - Registered 12 permissions under `'Retail Inventory'`.
  - Seeded default assignments for `ADMIN`, `MANAGER`, `STOCK_KEEPER`, and `CASHIER`.
- **Backend Modules**:
  - `ProductCategoriesModule`: Unique category names, product count tracking, deletion protection when products exist.
  - `ProductsModule`: Uppercased SKU normalization, barcode uniqueness check, fast lookup endpoint `/api/v1/products/lookup?code=`, price updates requiring mandatory justification reason.
  - `InventoryModule`:
    - One-time opening stock entry (locked if prior movements exist).
    - Manual stock adjustments (`INCREASE`, `DECREASE` with negative stock rejection).
    - Physical count reconciliation with automatic variance calculation.
    - Append-only movement ledger with sequential `MOV-XXXXX` and `ADJ-XXXXX` codes.
    - Concurrency protection via `pg_advisory_xact_lock`.
- **Frontend**:
  - Feature module at `apps/web/src/features/inventory/`.
  - `InventoryPage.tsx`: KPI cards (SKUs, units, low stock alerts, out of stock), search/filters, tabs for Catalog, Categories, Movements, Alerts.
  - `BarcodeScannerBar.tsx`: Barcode / SKU scanner input with instant preview and stock action shortcut.
  - Dialogs: `ProductFormDialog`, `ProductCategoryFormDialog`, `ProductPriceDialog` (with variance preview and justification), `OpeningStockDialog`, `StockAdjustmentDialog`, `StockCountDialog`, `ProductMovementsDialog`.
  - Navigation: Added `/inventory` route in `router.tsx` and "Retail Inventory" nav item in `Sidebar.tsx`.
- **Automated Verification**:
  - API Unit Tests: 238 passed (25 suites, including 21 in inventory/products/categories)
  - API E2E Tests: 197 passed (12 suites, including 18 in `inventory.e2e-spec.ts`)
  - Web Unit Tests: 74 passed (13 files, including 7 in `inventory.test.tsx`)
  - Web Playwright Smoke: 12 passed (including `inventory.smoke.spec.ts`)
  - Typecheck, Lint, and Production Build: Clean (0 errors across monorepo)

