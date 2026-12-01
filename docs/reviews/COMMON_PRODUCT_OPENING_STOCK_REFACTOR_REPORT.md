# Hair Avenue — Common Product Master & Opening Stock Refactor Report

## Executive Summary
This document reports the implementation and verification of the architectural refactoring for the Hair Avenue Inventory System:
1. **Common Product Master**: A product is created once in the catalog without being locked into a single permanent inventory type.
2. **Three Inventory Allocations**: Stock is allocated across `RETAIL`, `DAY_TO_DAY`, and `COLOR_LAB` during stock registration (Opening Stock, Quick Stock Receive, or Transfers).
3. **Dedicated Balance Tracking**: Product balances are tracked per inventory type (`retailStock`, `dayToDayStock`, `colorLabStock`) alongside total physical on-hand (`currentStock`).
4. **Strict Valuation Integrity**: Inventory acquisition cost is determined strictly by `unitCost * quantity`. Selling price is informational in opening stock, read-only by default, and updateable only via manager authorization (`PATCH /api/v1/products/:id/price`).
5. **Continuous Monotonic Barcodes**: Structured unit barcodes strictly adhere to `CATEGORY_CODE-BRAND_CODE-PRODUCT_CODE-UNIT_SEQUENCE` (`0001-0001-0001-000001`), maintaining uninterrupted unit sequencing across inventory types.

---

## 1. Database & Prisma Schema Changes

### Schema File: `apps/api/prisma/schema/inventory.prisma`
- Added Enum `InventoryType`:
  ```prisma
  enum InventoryType {
    RETAIL
    DAY_TO_DAY
    COLOR_LAB
  }
  ```
- Enhanced `Product` model with allocation balance fields:
  ```prisma
  retailStock     Int           @default(0)
  dayToDayStock   Int           @default(0)
  colorLabStock   Int           @default(0)
  ```
- Added `inventoryType` to `InventoryMovement`:
  ```prisma
  inventoryType   InventoryType @default(RETAIL)
  ```

### Schema File: `apps/api/prisma/schema/opening-stock.prisma`
- Added `inventoryType InventoryType @default(RETAIL)` to `OpeningStockEntry`.
- Added composite index:
  ```prisma
  @@index([productId, inventoryType, status])
  ```

### Schema File: `apps/api/prisma/schema/retail-units.prisma`
- Added `inventoryType InventoryType @default(RETAIL)` to `RetailInventoryUnit`.
- Added composite index:
  ```prisma
  @@index([productId, inventoryType, lifecycle])
  ```

### Schema File: `apps/api/prisma/schema/quick-receive.prisma`
- Added `inventoryType InventoryType @default(RETAIL)` to `QuickStockReceiveEntry`.

### Migration Execution
- Migration created: `apps/api/prisma/migrations/20261125170000_common_product_inventory_types/migration.sql`
- Successfully deployed using `npx prisma migrate deploy` (all 29 migrations applied with zero data loss).

---

## 2. Backend Services Implementation

### A. Retail Units Minting & Stock Recomputation
- **File**: `apps/api/src/modules/retail-units/utils/retail-unit-mint.util.ts`
  - Accepts `inventoryType` parameter during unit minting.
  - Attaches `inventoryType` to all `RetailInventoryUnit` rows created.
- **File**: `apps/api/src/modules/retail-units/retail-units.service.ts`
  - `recomputeProductStockCache`: Computes active units in physical custody grouped by `inventoryType`:
    - `retailStock = count(inventoryType == RETAIL)`
    - `dayToDayStock = count(inventoryType == DAY_TO_DAY)`
    - `colorLabStock = count(inventoryType == COLOR_LAB)`
    - `currentStock = physicalOnHand` (total active physical units)
  - Atomically writes balances to `Product`.

### B. Opening Stock Entries Service
- **File**: `apps/api/src/modules/opening-stock-entries/opening-stock-entries.service.ts`
  - Allowed opening stock registration across all three inventory types (`RETAIL`, `DAY_TO_DAY`, `COLOR_LAB`).
  - Added duplicate check scoped per `(productId, inventoryType)`: Prevents multiple confirmed opening stocks for the same type while allowing separate opening stocks for different allocations of the same product.
  - Propagates `inventoryType` to ledger movements, unit minting, and cache recomputation.

### C. Products Service & DTOs
- **File**: `apps/api/src/modules/products/dto/product-response.dto.ts` & `products.service.ts`
  - Added `retailStock`, `dayToDayStock`, and `colorLabStock` to `ProductResponseDto` and `mapToResponse`.
  - Defaulted DB `productType` to `RETAIL` when not specified, maintaining backward compatibility while removing it from the user-facing product creation flow.

---

## 3. Frontend UI Refactoring

### A. Add Product Dialog (`ProductFormDialog.tsx`)
- **Inventory Type Dropdown Removed**: Products are created purely as catalog items.
- Form fields organized cleanly:
  - SKU (read-only auto-preview)
  - Product Display Name (required)
  - Category (required)
  - Brand (required, with "+ Add Brand" inline trigger)
  - Variant / Shade (optional)
  - Unit of Measure (required, e.g. BOTTLE, TUBE, PIECE)
  - Selling Price in LKR (required, reference selling price)
  - Cost Price in LKR (optional default reference cost)
  - Reorder Threshold (optional min stock)
  - Description / Notes (optional)
  - Real-time Barcode Card Preview with live Category/Brand/Product code segments.

### B. Add Opening Stock Dialog (`AddStockDialog.tsx`)
Redesigned into 3 distinct sections adhering strictly to requirements:
- **Section A: Product Details**
  - Read-only Product Name, SKU, Category (with code), Brand (with code), Product Code.
  - Selling Price is clearly displayed and read-only by default.
  - An authorized **"Update Selling Price"** button allows updating the catalog price directly via a dedicated manager modal (`PATCH /api/v1/products/:id/price`), enforcing authorization and preventing accidental valuation overrides.
- **Section B: Physical Stock Details**
  - Inventory Type selector: `RETAIL`, `DAY_TO_DAY`, `COLOR_LAB`.
  - Physical Quantity (required whole number).
  - Unit Cost Price (LKR) for authoritative stock valuation.
  - Batch / Lot Number (optional).
  - Expiry Date (conditional).
  - Opening Date and Storage Location.
  - Notes / Justification.
- **Section C: Summary & Continuous Sequence Preview**
  - Total Acquisition Cost (`quantity * unitCost`) highlighted as authoritative balance.
  - Estimated Selling Value (`quantity * sellingPrice`) shown as informational.
  - Monotonic continuous barcode sequence preview (e.g. `0001-0001-0001-000001 ... 0001-0001-0001-000100`).
  - Actions: "Save as Draft", "Confirm & Generate Barcodes", and post-confirmation Print Barcode Labels modal.

---

## 4. Verification and Test Results

### Build Verification
- **API Build**: `pnpm --filter api build` — **SUCCESS (0 errors)**
- **Web Build**: `pnpm --filter web build` — **SUCCESS (0 errors, 2103 modules transformed)**
- **OpenAPI / Orval Code Generation**: Cleanly synchronized with all updated DTOs.

### Automated Test Suites
- **Full Backend Test Run**: `pnpm --filter api test`
  - **47 Test Suites Passed (47 total, 100%)**
  - **335 Tests Passed (335 total, 100%)**
  - Zero failing tests, zero regressions.
- Specifically verified:
  - `products.service.spec.ts`: Creation without inventory type, selling price updates, and response mapping.
  - `opening-stock-entries.service.spec.ts`: Draft creation, confirmation, inventory type validation, duplicate prevention per type, and atomic unit minting.
  - `retail-units.service.spec.ts`: Allocation calculation (`retailStock`, `dayToDayStock`, `colorLabStock`, `currentStock`).
  - `structured-unit-barcode.util.spec.ts`: 4-digit category, 4-digit brand, 4-digit product, 6-digit continuous unit sequence.

---

## 5. Next Steps & Recommendations
- Ensure warehouse staff are briefed on selecting the appropriate **Inventory Type** during stock arrival.
- Proceed with end-to-end POS and internal salon usage testing for retail checkout and Day to Day internal consumption.

