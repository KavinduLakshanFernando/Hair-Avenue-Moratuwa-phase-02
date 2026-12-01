# Retail Inventory & Stock Management Module

## 1. Overview & Architectural Boundaries

The **Retail Inventory & Stock Management Module** establishes the core inventory foundation for the Hair Avenue Salon Management System. It governs retail product master catalogs, SKU-level inventory tracking, barcode lookups, initial opening stock intake, manual adjustments, physical count reconciliations, and the immutable append-only stock movement ledger.

### Non-Negotiable Architectural Invariants
1. **SKU / Product-Level Quantity-Based Inventory Only**:
   - Inventory is tracked strictly by SKU and physical quantity balances.
   - Per physical bottle / individual item serialization (unique permanent RFID or per-bottle barcodes) is strictly forbidden.
   - No `PhysicalInventoryItem` model exists or will be created.
   - Products are identified by unique alphanumeric SKU codes (e.g. `SHAM-001`) and optional manufacturer product barcodes (e.g. `8901234567890`).
2. **Domain Separation**:
   - `ProductCategory` is strictly independent of `ServiceCategory`.
   - `Product` is strictly independent of `Service`.
   - Retail products cannot be booked as salon services, and services cannot have physical stock movements.
3. **Strict Negative Stock Prevention**:
   - Stock quantities must never drop below zero.
   - Prevented transactionally using PostgreSQL advisory locks (`pg_advisory_xact_lock`), pre-check balance validations, and database constraints.
4. **Append-Only Movement Ledger**:
   - Current stock on `Product.currentStock` is never updated directly outside of transactional ledger records.
   - Every stock addition, deduction, opening intake, or physical count variance writes an immutable `InventoryMovement` record with sequential code `MOV-XXXXX`, recording `quantityDelta`, `balanceBefore`, and `balanceAfter`.
5. **Authoritative Price Changes**:
   - Changes to `sellingPrice` or `costPrice` require mandatory justification reasons and create field-level audit trail logs.
6. **One-Time Opening Stock Lock**:
   - Opening stock can only be registered once per SKU when no prior inventory movements exist.
7. **TBD-011 Valuation Method Status**:
   - The authoritative financial inventory valuation methodology (FIFO vs Weighted Average vs Standard Cost) remains an unconfirmed business decision (`TBD-011`).
   - Physical unit balances are tracked strictly independently of balance sheet financial valuation.
   - System metrics display total physical units with an explicit disclaimer banner.

---

## 2. Database Schema Design

Implemented in `packages/database/prisma/schema/inventory.prisma` and applied via migration `20261109031112_retail_product_master_and_inventory_movements`.

```mermaid
erDiagram
    ProductCategory ||--o{ Product : "contains"
    Product ||--o{ InventoryMovement : "has movements"
    Product ||--o{ StockAdjustment : "has adjustments"
    StockAdjustment ||--|| InventoryMovement : "creates"
    UserAccount ||--o{ InventoryMovement : "operated by"
    UserAccount ||--o{ StockAdjustment : "performed by"

    ProductCategory {
        uuid id PK
        string name UK
        string description
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Product {
        uuid id PK
        string sku UK
        string barcode UK
        string name
        uuid categoryId FK
        string brand
        string description
        string unitOfMeasure
        decimal sellingPrice
        decimal costPrice
        int currentStock
        int minStockLevel
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    InventoryMovement {
        uuid id PK
        string movementNumber UK "MOV-XXXXX"
        uuid productId FK
        enum movementType "OPENING_STOCK | PURCHASE_RECEIVE | SALES_DISPATCH | ADJUSTMENT_INCREASE | ADJUSTMENT_DECREASE | COUNT_RECONCILIATION | RETURN_RESTOCK"
        int quantity
        int quantityDelta
        int balanceBefore
        int balanceAfter
        uuid referenceId
        string referenceType
        string reason
        uuid performedById FK
        datetime createdAt
    }

    StockAdjustment {
        uuid id PK
        string adjustmentNumber UK "ADJ-XXXXX"
        uuid productId FK
        enum type "INCREASE | DECREASE | COUNT_RECONCILIATION"
        int quantity
        int balanceBefore
        int balanceAfter
        int physicalCount
        int systemCount
        int variance
        string reason
        uuid performedById FK
        datetime createdAt
    }
```

---

## 3. Dynamic RBAC Permissions

Registered under the `'Retail Inventory'` permission module:

| Permission Code | Display Name | Assigned Roles |
|---|---|---|
| `products.read` | View retail products catalog | `ADMIN`, `MANAGER`, `STOCK_KEEPER`, `CASHIER` |
| `products.create` | Register retail products (SKUs) | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `products.update` | Edit retail product details | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `products.manage_status` | Activate or deactivate retail products | `ADMIN`, `MANAGER` |
| `products.manage_prices` | Authorize selling or cost price changes | `ADMIN`, `MANAGER` |
| `products.delete` | Delete unused retail products | `ADMIN` |
| `product_categories.read` | View retail product categories | `ADMIN`, `MANAGER`, `STOCK_KEEPER`, `CASHIER` |
| `product_categories.manage` | Create, edit, and deactivate product categories | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `inventory.read` | View stock balances and dashboard | `ADMIN`, `MANAGER`, `STOCK_KEEPER`, `CASHIER` |
| `inventory.view_movements` | View append-only stock movement ledger | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `inventory.opening_stock` | Record initial one-time opening stock | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `inventory.adjust` | Perform manual stock adjustments | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |
| `inventory.stock_count` | Perform physical count reconciliations | `ADMIN`, `MANAGER`, `STOCK_KEEPER` |

---

## 4. REST API Endpoints

### Product Categories (`/api/v1/product-categories`)
- `GET /` — List product categories (supports `isActive` and `search` filters).
- `POST /` — Create product category (unique name validation).
- `GET /:id` — Get category details.
- `PATCH /:id` — Update category name and description.
- `PATCH /:id/status` — Toggle active status.
- `DELETE /:id` — Delete category (protected: blocked if products are assigned).

### Products Catalog (`/api/v1/products`)
- `GET /` — Paginated catalog with SKU, barcode, category, price, stock balances, low-stock flags (`page`, `limit`, `search`, `categoryId`, `stockStatus`, `isActive`).
- `POST /` — Create retail product (auto-uppercased SKU, optional unique barcode, unit of measure, minimum stock level).
- `GET /lookup?code=` — Fast single-product lookup by exact barcode or SKU (used by barcode scanner and POS checkout).
- `GET /:id/stock-lifecycle` — SKU readiness for retail POS (opening stock recorded, barcode present, `posSellable`).
- `POST /:id/generate-barcode` — Assign one internal EAN-13 style barcode per SKU via `retail_product_barcode_seq` (not per physical unit).
- `GET /:id` — Get product details.
- `PATCH /:id` — Update product details (excluding prices).
- `PATCH /:id/prices` — Authoritative price adjustment requiring mandatory `justificationReason`.
- `PATCH /:id/status` — Toggle active status.
- `DELETE /:id` — Delete product (protected: blocked if inventory movements exist).

### Inventory & Stock Movements (`/api/v1/inventory`)
- `GET /dashboard` — High-level metrics: registered SKUs, physical units in stock, low stock alert count, out of stock count, and TBD-011 disclaimer.
- `POST /opening-stock` — Record initial opening stock balance (strictly blocked if prior movements exist).
- `POST /adjust` & `POST /adjustments` — Manual stock adjustment (`INCREASE` or `DECREASE`, negative balance strictly rejected).
- `POST /reconcile` — Physical count reconciliation with automatic variance calculation.
- `GET /movements` — Paginated append-only movement history ledger with filter options (`productId`, `movementType`, `dateFrom`, `dateTo`).
- `GET /movements/product/:productId` — Product-specific movement audit ledger.

---

## 5. Concurrency & Ledger Integrity Architecture

### Concurrency Advisory Locking
To prevent race conditions during high-concurrency stock deductions and adjustments, transactions lock on the product hash:
```sql
SELECT pg_advisory_xact_lock(hashtext('product_stock_' || productId));
```
This ensures serialized execution for stock movements on any specific SKU while allowing parallel operations across different SKUs.

### Negative Stock Prevention
When an adjustment or dispatch requests a reduction of $Q$ units from a product with balance $B$:
$$\text{If } B - Q < 0 \implies \text{Throw ConflictException (409) / BadRequestException (400)}$$
No transaction is permitted to commit with negative stock.

---

## 6. Frontend Architecture (`apps/web/src/features/inventory/`)

1. **`pages/InventoryPage.tsx`**:
   - 4 KPI metric cards: Registered SKUs, Physical Units In Stock (with TBD-011 disclaimer), Low Stock Alerts, Out of Stock SKUs.
   - Quick action bar: New Category, Add Product (SKU), Barcode Scanner.
   - 4 Tab views: Products Catalog, Product Categories, Movement Ledger, Stock Alerts.
2. **`components/BarcodeScannerBar.tsx`**:
   - Hardware barcode scanner & keyboard input bar.
   - Instant preview card showing SKU, category, price, and current stock with one-click "Manage Stock" action.
3. **`components/ProductsCatalogTable.tsx`**:
   - Rich catalog table with visual stock status badges (green in-stock, amber low-stock, red out-of-stock).
   - Popover actions for Opening Stock, Adjust Stock, Physical Count, Price Change, Edit, and View Movements.
4. **`components/ProductPriceDialog.tsx`**:
   - Authoritative price revision modal with live variance preview and mandatory justification reason input.
5. **`components/OpeningStockDialog.tsx`**:
   - Opening stock intake with warning when stock is already registered.
6. **`components/StockAdjustmentDialog.tsx`**:
   - Increase/decrease modal with live balance calculation and negative stock block.
7. **`components/StockCountDialog.tsx`**:
   - Physical count reconciliation dialog showing system count, entered physical count, and auto-computed variance.
8. **`components/ProductMovementsDialog.tsx`**:
   - Complete audit trail of all movements for a specific SKU with operator attribution.

---

## 7. Verification Summary

- Backend Unit Tests: 21 tests in `inventory.service.spec.ts`, `products.service.spec.ts`, `product-categories.service.spec.ts`.
- Backend Integration (E2E) Tests: 18 tests in `inventory.e2e-spec.ts` covering negative stock rejection, price justification, opening stock lock, count reconciliation, and RBAC permissions.
- Frontend Unit Tests: 7 tests in `apps/web/test/inventory.test.tsx`.
- Playwright E2E Smoke Tests: `apps/web/e2e/inventory.smoke.spec.ts` testing catalog browsing, barcode scanning, category creation dialog, and movement tabs.

