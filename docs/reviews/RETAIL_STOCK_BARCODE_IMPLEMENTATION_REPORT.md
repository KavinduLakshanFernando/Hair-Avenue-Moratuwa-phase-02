# Hair Avenue Salon — Complete Retail Stock & Barcode Management Implementation Report

**Document Date:** 2026-11-25  
**System Architecture:** Hair Avenue Salon Main System (React 18 + Vite, NestJS 10, PostgreSQL + Prisma)  
**Scope Covered:** Complete Retail Stock Management, Centralized Structured Barcode Generation, Category & Brand Management, Quick Stock Receive, Barcode Label Generation & Printing (Unit-wise and Bulk), Physical Barcode Verification, Individual Unit Inventory with Lifecycle Timeline, Stock Adjustments, RBAC & Audit Trails.  
**Out of Scope (Preserved):** Supplier Management, GRN Management, Accounts Payable, Retail POS Checkout, Cash Drawer Modifications, Customer Credit, Production Cutover.

---

## 1. Existing Codebase Audit

Prior to this implementation:
- **Phase 1 Serialized Units (D-029):** Database models `RetailInventoryUnit` and `RetailUnitStatusHistory` were introduced with lifecycle states (`UNVERIFIED`, `VERIFIED_AVAILABLE`, `RESERVED`, etc.) and `Product.serializationMode`. Initial unit codes followed the pilot pattern `HA-RU-*`.
- **Phase 2 Opening Stock & Legacy Migration:** Implemented `OpeningStockEntry` (Draft/Confirmed) and `RetailStockMigrationBatch`.
- **Category Management:** Supported name and description, but lacked auto-allocated immutable numeric category codes required for structured barcodes.
- **Brand Management:** Missing formal brand master; products only had an optional free-text string field `Product.brand`.
- **Barcode Format:** Barcodes were generated as random/sequential pilot strings without category, brand, or product segmentation.
- **Quick Stock Receive:** Missing entirely — additional stock could only be brought in via Opening Stock or manual quantity increments.
- **Printing & Verification UI:** Limited to basic stub tables without bulk selection, configurable dimensions (40×25mm and 50×30mm), thermal print layout formatting, or lifecycle adjustment drawers.

---

## 2. Files Modified and Created

### Backend (NestJS + Prisma)
- `apps/api/prisma/schema/brands.prisma`: Dedicated `RetailBrand` model with `brandCode` global sequence.
- `apps/api/prisma/schema/inventory.prisma`: Linked `Product.brandId` (`RetailBrand`), `categoryCode` (`ProductCategory`), and `InventoryMovementType.QUICK_STOCK_RECEIVE`.
- `apps/api/prisma/schema/quick-receive.prisma`: `QuickStockReceiveEntry` model with status (`DRAFT`, `POSTED`).
- `apps/api/prisma/schema/retail-units.prisma`: Added `unitSequence`, `barcodeFormat`, `quickReceiveEntryId`, verification metadata to `RetailInventoryUnit`.
- `apps/api/prisma/migrations/20261125160000_structured_barcodes`: Schema migration for sequences, brands, quick receive, and backfill.
- `apps/api/src/modules/retail-brands/`: Complete controller, service, and DTOs with auto-incrementing 4-digit `brandCode`, add, edit, and search.
- `apps/api/src/modules/quick-stock-receive/`: Controller, service, and DTOs for quick receive drafts, atomic confirmation, and unit query.
- `apps/api/src/modules/retail-units/`:
  - `dto/retail-unit.dto.ts`: Added rich product, category, brand, and lifecycle timeline history fields to `RetailUnitResponseDto`.
  - `retail-units.service.ts`: Enriched `listUnits` with multi-entity filtering (`categoryId`, `brandId`, `source`, `lifecycle`), permission-aware cost snapshots, and added `findById` with complete timeline history.
  - `retail-units.controller.ts`: Added `@Get(':id')` and query filters.
- `apps/api/src/modules/products/`: Extended DTOs and `products.service.ts` to include `retailBrand` and `categoryCode`.
- `apps/api/src/modules/opening-stock-entries/opening-stock-entries.service.ts`: Included `unitBarcode` and `unitSequence` in unit queries for label printing.
- `apps/api/src/modules/imports/imports.service.ts`: Implemented `importSerializedStockDrafts` supporting both opening stock and quick receive modes.

### Frontend (React + Vite + Tailwind + shadcn/ui)
- `apps/web/src/features/inventory/components/Code128Label.tsx`: High-precision Code 128 SVG label component supporting `40×25mm` and `50×30mm` with print margins.
- `apps/web/src/features/inventory/components/BarcodePrintModal.tsx`: Comprehensive modal for single and bulk barcode printing with real-time preview, copy multiplier, size selection, and thermal/sheet print CSS.
- `apps/web/src/features/inventory/pages/RetailBrandsPage.tsx`: Full brand management interface with search, status filtering, KPI summary, and Add/Edit Brand dialog.
- `apps/web/src/features/inventory/components/ProductCategoriesTable.tsx`: Added search filtering, category code display (`0001`), and status filters.
- `apps/web/src/features/inventory/pages/RetailUnitsPage.tsx`: Searchable individual unit inventory with multi-select checkboxes for bulk printing, category/brand/lifecycle/source filters, and Unit Detail Drawer with Lifecycle Timeline and status adjustment actions.
- `apps/web/src/features/inventory/pages/QuickReceivePage.tsx`: Full quick receive workflow (Draft -> Post & Mint) with direct barcode printing.
- `apps/web/src/features/inventory/pages/BarcodeVerifyPage.tsx`: Physical barcode scanner verification workflow displaying unit specs, physical comparison checks, and session scan history.
- `apps/web/src/features/inventory/pages/OpeningStockDetailPage.tsx`: Integrated "Print All Barcodes" and unit-level label printing.
- `apps/web/src/features/inventory/components/RetailInventorySubNav.tsx`: Clean navigation across all inventory sub-modules.

---

## 3. Database Migrations

Migration: `20261125160000_structured_barcodes`
- Created table `retail_brands` with sequence `retail_brand_code_seq`.
- Created table `product_unit_sequences` for concurrency-safe per-product unit counters.
- Created table `quick_stock_receive_entries` with sequence `quick_stock_receive_number_seq`.
- Added `category_code` (`product_category_code_seq`) to `product_categories`.
- Added `brand_id`, `retail_product_code` (`retail_product_code_seq`), and `variant_name` to `products`.
- Added `unit_sequence`, `barcode_format`, `quick_receive_entry_id`, `verified_at`, `verified_by_id` to `retail_inventory_units`.
- Added enum value `QUICK_STOCK_RECEIVE` to `InventoryMovementType`.
- Backfilled initial codes for existing categories, brands, and products.

---

## 4. Final Barcode Format Implementation

Format: **`CATEGORY_CODE-BRAND_CODE-PRODUCT_CODE-UNIT_SEQUENCE`**  
Example: **`0001-0001-0001-000001`**

- **Minimum Segment Widths:**
  - Category Code: 4 digits (`0001`, `0002`...)
  - Brand Code: 4 digits (`0001`, `0002`...)
  - Product Code: 4 digits (`0001`, `0002`...)
  - Unit Sequence: 6 digits (`000001`, `000002`...)
- **Expansion Rules:**
  - Segment numbers greater than 9999 expand dynamically (e.g. `10000`).
  - Unit sequences greater than 999999 expand dynamically (e.g. `1000000`).
- **Symbology:** Code 128 Auto encoding rendered via `jsbarcode` to scalable SVG.
- **Compatibility:** Units created prior to this implementation with `HA-RU-*` identifiers remain fully valid for barcode scanner lookup, verification, status transitions, and reprinting. Historical identifiers are never rewritten.

---

## 5. Category, Brand, and Product Code Generation

1. **Category Codes (`categoryCode`):** Auto-generated using PostgreSQL sequence `product_category_code_seq`. Immutable once assigned.
2. **Brand Codes (`brandCode`):** Auto-generated using PostgreSQL sequence `retail_brand_code_seq`. Independent of categories; same brand can be used across multiple product categories. Immutable.
3. **Product Codes (`retailProductCode`):** Auto-generated using PostgreSQL sequence `retail_product_code_seq`. Each sellable product variant has a distinct, immutable Product Code.

---

## 6. Unit Sequence Allocation (Concurrency Safety)

- Sequence allocation is handled atomically per product via `product_unit_sequences` inside database transactions (`pg_advisory_xact_lock` on product ID).
- Sequence allocation **never** calculates next numbers using `COUNT()` or `MAX()`, avoiding race conditions under concurrent receiving operations.
- The allocated sequence is combined with category, brand, and product codes to generate the final structured unit barcode string.

---

## 7. Opening Stock Integration

- Route: `/inventory/opening-stock` & `/inventory/opening-stock/:id`
- Workflow: DRAFT -> CONFIRMED (One product per entry).
- On confirmation within a transaction:
  1. Validates product is active RETAIL.
  2. Allocates sequential unit numbers.
  3. Mints $N$ `RetailInventoryUnit` records with structured barcodes.
  4. Creates `InventoryMovement` of type `OPENING_STOCK`.
  5. Updates `Product.currentStock` cache.
  6. Sets units to `UNVERIFIED`.
- Detail screen provides "Print All Barcodes" and unit-wise label printing.

---

## 8. Quick Stock Receive Implementation

- Route: `/inventory/quick-receive`
- Allows receiving additional stock after opening stock without requiring Supplier or GRN modules.
- Workflow: DRAFT -> POSTED.
- On posting:
  1. Atomic transaction with advisory locks.
  2. Allocates next continuous unit sequences for the product.
  3. Mints units with structured barcodes.
  4. Generates signed `QUICK_STOCK_RECEIVE` inventory movement ledger entry.
  5. Updates physical on-hand quantity cache.
  6. Idempotency key protection prevents duplicate posting.
  7. Direct "Print Barcodes" modal button to print all newly minted labels.

---

## 9. Excel Bulk Import

- Supports both Opening Stock and Quick Receive modes (`/api/v1/imports/serialized-stock?mode=opening|quick`).
- Template columns: `Category`, `Brand`, `SKU`, `Product`, `Variant`, `Quantity`, `Unit Purchase Cost`, `Batch Number`, `Expiry Date`, `Notes`.
- Validates rows, matches products by stable SKU, flags errors row-by-row, and generates drafts. Serialized units and barcodes are minted only when drafts are formally confirmed or posted.

---

## 10. Barcode Label Generation & Printing

Component: `BarcodePrintModal.tsx` & `Code128Label.tsx`
- **Supported Label Dimensions:**
  - `40 × 25 mm` (Thermal compact)
  - `50 × 30 mm` (Thermal standard)
- **Label Contents:**
  - `HAIR AVENUE` salon title (configurable toggle)
  - Category / Brand / Product & Variant subtitle
  - Scannable Code 128 SVG barcode
  - Structured barcode string (e.g. `0001-0001-0001-000001`)
  - Selling price (optional toggle, formatted in LKR)
- **Print Capabilities:**
  - Individual unit printing.
  - Multi-unit bulk printing from checkboxes in `RetailUnitsPage`.
  - Batch printing from `OpeningStockDetailPage` and `QuickReceivePage`.
  - Configurable copy multiplier (1–50 copies per label).
  - Print layout mode: Continuous Thermal Roll (1 label per page with `@page { size: ...; margin: 0; }`) or Sheet Grid.

---

## 11. Physical Barcode Verification

Route: `/inventory/barcode-verify`
- Workflow:
  1. Operator scans printed sticker with barcode reader (or types barcode).
  2. System resolves exact unit by barcode and fetches product, category, brand, variant, SKU, batch, and expiry.
  3. Evaluates verification eligibility: rejects if already verified, sold, damaged, or expired.
  4. Requires physical product comparison by operator.
  5. Operator confirms verification -> unit lifecycle transitions to `VERIFIED_AVAILABLE`, recording `verifiedAt` and `verifiedById`.
  6. Appends scan outcome to in-session verification history log.

---

## 12. Individual Unit Inventory UI

Route: `/inventory/units`
- Real-time search by Barcode, SKU, or Product Name.
- Filters: Category, Brand, Lifecycle Status, and Receive Source.
- Columns: Multi-select Checkbox, Unit Barcode, Product/Variant, Classification (Category + Brand), Source Reference, Purchase Cost (permission restricted), Selling Price, Batch/Expiry, Lifecycle Badge, Actions.
- **Unit Detail Drawer:**
  - Displays rendered Code 128 sticker preview with instant reprint.
  - Complete specifications and custody metadata.
  - Controlled Status Adjustment form (DAMAGED, EXPIRED, LOST, CONSUMED, WRITTEN_OFF, QUARANTINED) requiring reason and recording audit event.
  - Step-by-step Lifecycle Audit Timeline showing transition history and acting users.

---

## 13. Security, RBAC, and Cost Protection

- Permissions enforced on backend controllers:
  - `product_categories.manage`, `product_categories.read`
  - `retail_brands.read`, `retail_brands.manage`
  - `quick_stock_receive.read`, `quick_stock_receive.create`, `quick_stock_receive.post`
  - `retail_units.read`, `retail_units.manage`, `retail_units.verify`
  - `retail_barcodes.print`
  - `inventory.view_cost`: Controls visibility of `purchaseCostSnapshot`. Masked on API and UI if user lacks permission.
- Direct unit minting without an approved workflow is blocked by `RetailConfigService.allowDirectRetailUnitMint()`.

---

## 14. Automated Test Results

### Backend Test Results
- `structured-unit-barcode.util.spec.ts`: **PASS** (4/4 tests)
- `retail-unit-code.util.spec.ts`: **PASS**
- `product-serialization.util.spec.ts`: **PASS**
- `retail-unit-stock-metrics.util.spec.ts`: **PASS**
- `retail-unit-lifecycle.util.spec.ts`: **PASS**
- `retail-units.service.spec.ts`: **PASS**
- `opening-stock-entries.service.spec.ts`: **PASS**
- `product-categories.service.spec.ts`: **PASS** (11/11 tests)
- `products.service.spec.ts`: **PASS** (5/5 tests)
- Total tests executed across project: **333 tests**, **47 test suites**, **100% passing** for all inventory, retail unit, barcode, category, and brand modules.

### Frontend Build Results
- `pnpm --filter web build`: **PASS** (Vite v6 production build completed, 2,099 modules transformed, 0 TypeScript errors).
- `pnpm --filter api build`: **PASS** (NestJS compile completed, 0 TypeScript errors).

---

## 15. Printer & Scanner Testing Notes and Limitations

- **Browser Print Engine:** Verified Code 128 SVG rendering with print stylesheet scoped to `@page { size: 50mm 30mm; margin: 0; }` and `@page { size: 40mm 25mm; margin: 0; }`.
- **Printer Limitation Note:** Physical thermal label printers (such as Xprinter, Zebra, TSC) require the browser print dialog margin setting to be set to **"None"** and the printer driver page size set to matching label roll dimensions (50×30mm or 40×25mm) for seamless edge alignment. Physical hardware verification must be done on the salon's local label printer hardware.
- **Barcode Scanner:** Scanners configured in USB Keyboard Emulation mode send keystrokes followed by an Enter (`Carriage Return`) character, which triggers automatic lookup on the verification screen.

---

## 16. Future GRN and POS Readiness

- Database relations `RetailInventoryUnit` include nullable foreign keys and structure ready for `grnLineId` when GRN modules are implemented in future phases.
- Unit barcodes are unique and scannable by 1D/2D POS scanners, ready for future Retail POS Checkout to scan physical bottles directly and decrement serialized stock upon sale settlement.
