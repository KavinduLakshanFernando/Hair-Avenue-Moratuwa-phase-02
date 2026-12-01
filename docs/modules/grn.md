# Goods Received Note (GRN) & Serialized Barcode Module

**Status:** DONE_VERIFIED  
**SRS Reference:** §4.12 (`FR-PRC-004`, `FR-PRC-006`, `FR-PRC-007`), Amendment D-029 (`CCCC-BBBB-PPPP-UUUUUU`), Business Rules 23 & 25  
**Domain:** Purchasing, Warehouse Stock Inward, Inventory Allocations & Unit Serialization

---

## 1. Overview & Business Requirements

A **Goods Received Note (GRN)** represents an official vendor delivery shipment to Hair Avenue. It provides:
1. **Multi-Product Receiving:** Receives multiple products, allocations, batches, costs, and expiry dates from a registered Supplier in a single physical receipt.
2. **Common Product Master & Dynamic Inventory Allocations:**
   - Products are drawn from the single central Product Master.
   - Allocation type (`RETAIL`, `DAY_TO_DAY`, `COLOR_LAB`) is selected **per line item**, preserving exact stock levels for each allocation (`retailStock`, `dayToDayStock`, `colorLabStock`) as well as overall salon physical custody (`currentStock`).
3. **Structured Physical Unit Barcodes (D-029 Addendum):**
   - For all `RETAIL` lines: Confirmed GRN receipt atomically mints physical units in `RetailInventoryUnit` with `UNVERIFIED` lifecycle and Code 128 structured barcode payload:
     `CATEGORY_CODE-BRAND_CODE-PRODUCT_CODE-UNIT_SEQUENCE` (e.g. `0001-0001-0001-000001`).
   - Unit sequence continues monotonically per product across all receiving events without restarting.
4. **Salon-Use Quantity Stock (DAY_TO_DAY & COLOR_LAB):**
   - Salon consumption allocations strictly increment quantity-level balances and record `InventoryMovement` (`GRN_RECEIPT`) without generating per-unit barcodes, adhering to D-007/D-029.
5. **Double-Receipt and Concurrency Prevention:**
   - PostgreSQL advisory locks (`pg_advisory_xact_lock`) on all affected products during confirmation.
   - Idempotency key protection prevents duplicate posting upon retry or network double-clicks.
6. **Accounts Payable Separation (Rules 23 & 25):**
   - Receiving goods and registering financial liability are distinct business events.
   - GRN confirmation does NOT automatically create a supplier liability bill by default. An explicitly authorized option (`createSupplierInvoice: true`) is provided when confirmed by an authorized user.
7. **1-Click Barcode Printing Center:**
   - Post-confirmation screen presents full inventory breakdown and provides 1-click label printing via `BarcodePrintModal` supporting continuous thermal rolls (`50×30mm`, `40×25mm`) and sheets.

---

## 2. Database Schema & Migration

### Migration: `20261125200000_goods_received_notes`

- Sequence: `grn_number_seq START WITH 1 INCREMENT BY 1`
- Table: `goods_received_notes`
  - `id`: UUID (PK)
  - `grn_number`: Text (Unique, format `GRN-00001`)
  - `supplier_id`: UUID (FK `suppliers.id`, Restrict)
  - `supplier_invoice_number`: VarChar(100) (Vendor bill / delivery note)
  - `received_date`: Date
  - `status`: `GrnStatus` (`DRAFT`, `CONFIRMED`, `CANCELLED`)
  - `branch_id`: Text (Default `'MAIN'`)
  - `total_amount`: Decimal(12, 2)
  - `notes`: Text
  - `idempotency_key`: Text (Unique)
  - `created_by_id`: UUID (FK `user_accounts.id`)
  - `confirmed_by_id`: UUID (FK `user_accounts.id`)
  - `confirmed_at`: Timestamp
- Table: `grn_items`
  - `id`: UUID (PK)
  - `grn_id`: UUID (FK `goods_received_notes.id`, Cascade)
  - `product_id`: UUID (FK `products.id`, Restrict)
  - `inventory_type`: `InventoryType` (`RETAIL`, `DAY_TO_DAY`, `COLOR_LAB`)
  - `quantity_received`: Integer (> 0)
  - `unit_cost`: Decimal(12, 2)
  - `total_cost`: Decimal(12, 2)
  - `batch_code`: VarChar(50)
  - `expiry_date`: Date
  - `notes`: VarChar(255)
- Relations extended:
  - `retail_inventory_units`: added `grn_id` and `grn_item_id`
  - `inventory_movements`: added `grn_id`
  - `supplier_invoices`: added `grn_id`

---

## 3. Dynamic RBAC Permissions

Registered under module `'Purchasing & GRN'`:
- `grn.read`: View goods received notes, line items, and received unit barcodes.
- `grn.create`: Draft and edit goods received notes with multi-product lines.
- `grn.confirm`: Authorize and post GRNs, update inventory, and mint retail unit barcodes.
- `grn.cancel`: Cancel draft goods received notes with audit justification.

---

## 4. API Endpoints

| Method | Endpoint | Description | Permission |
|---|---|---|---|
| `POST` | `/api/v1/grns` | Create new Draft GRN with multi-product line items | `grn.create` |
| `GET` | `/api/v1/grns` | List GRNs with pagination, search, and date filters | `grn.read` |
| `GET` | `/api/v1/grns/:id` | Get GRN detail, line items, and generated unit barcodes | `grn.read` |
| `PATCH` | `/api/v1/grns/:id` | Update draft GRN header and line items | `grn.create` |
| `POST` | `/api/v1/grns/:id/confirm` | Atomically post stock movements, mint retail unit barcodes | `grn.confirm` |
| `POST` | `/api/v1/grns/:id/cancel` | Cancel draft GRN with documented reason | `grn.cancel` |

---

## 5. Frontend User Interface

Located at `apps/web/src/features/grn/`:
- **`GrnListPage.tsx`** (`/inventory/grn`):
  - KPI metric cards (Total Receipts, Received Valuation LKR, Confirmed, Drafts).
  - Searchable, filterable table by GRN #, Supplier, Bill #, Status, and Date Range.
  - "+ New GRN Receipt" modal trigger.
- **`GrnCreateDialog.tsx`**:
  - Searchable supplier picker.
  - Bill/DO reference and date inputs.
  - Multi-line dynamic receiving grid (`GrnItemRow.tsx`) with product search, inventory allocation toggle, quantity, unit cost, live subtotal, batch code, and expiry date.
  - Optional checkbox for Accounts Payable Supplier Invoice creation.
  - "Save Draft" vs "Confirm & Receive Stock".
- **`GrnDetailPage.tsx`** (`/inventory/grn/:id`):
  - Status header, supplier profile, and delivery metrics.
  - Line items breakdown with costs, batches, and expiries.
  - Barcode Generation & Printing Center:
    - Summary banner showing total serialized retail units.
    - "Print All Labels", line-level printing, and individual label printing.
    - Integration with `BarcodePrintModal` supporting 50×30mm and 40×25mm thermal labels with Code 128.
- **Navigation Integration:**
  - Added "Goods Received (GRN)" to `RetailInventorySubNav.tsx` and in `InventoryPage.tsx` More menu.
  - Registered protected routes in `router.tsx`.

---

## 6. Verification & Test Evidence

- **Unit Tests:** `apps/api/src/modules/grn/grn.service.spec.ts` (9/9 passed)
- **E2E Integration Tests:** `apps/api/test/grn.e2e-spec.ts` (4/4 passed against live database)
  1. Draft creation with multi-product lines & inventory untouched.
  2. Confirmation posting stock, minting structured barcodes for RETAIL, updating quantities for DAY_TO_DAY without physical barcodes, and idempotency replay safety.
  3. Accounts Payable separation & optional Supplier Invoice generation.
  4. Draft cancellation with audit reason.
- **Regression Tests:** `opening-stock-entries.service.spec.ts` (4/4 passed).
- **Build Verifications:**
  - API TypeScript typecheck: PASS (`tsc --noEmit`, 0 errors).
  - API NestJS build: PASS (`nest build`).
  - Web Vite build: PASS (`tsc -p tsconfig.app.json && vite build`, 0 errors).
