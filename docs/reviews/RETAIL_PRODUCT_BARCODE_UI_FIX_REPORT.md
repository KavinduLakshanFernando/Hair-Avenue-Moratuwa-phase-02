# Hair Avenue — Retail Product List Barcode Integration and UI Redesign Report

**Date:** 2026-11-25  
**Author:** Principal Software Architect & Senior Full-Stack Engineer  
**System:** Hair Avenue Salon Main System  
**Feature:** Retail Product List Barcode Integration, Unit Management & Reference UI Redesign  
**Status:** **DONE_VERIFIED**

---

## 1. Executive Summary & Root Cause Analysis

### Problem Observed in Initial Product List
In the inventory table, product `SHAM-001` ("Addidas Green (TUBE)") was displayed with:
- **Category:** `Shampoos`
- **Brand:** `Unspecified Brand`
- **Current Stock:** `100` (Min: 5)
- **Barcode:** `No Barcode`
- **Missing Capability:** No direct interface existed to view, manage, or print physical unit barcodes for serialized retail stock.

### Root Cause Audit
1. **Barcode Concept Mismatch ("No Barcode"):**
   - The original Product table displayed only the single product-level SKU/manufacturer barcode (`product.barcode`), which was `null`.
   - In a serialized retail inventory system governed by D-029, retail stock is tracked at the **individual physical unit** level (`RetailInventoryUnit`), where every physical bottle carries a unique unit barcode (`CATEGORY-BRAND-PRODUCT-UNIT`).
   - Displaying "No Barcode" was misleading because physical unit barcodes exist in the serialized unit ledger rather than as a single static string on the product master.

2. **Brand Association ("Unspecified Brand"):**
   - The brand master had an auto-generated placeholder `Unspecified Brand` (`brandCode: 1`).
   - The product `SHAM-001` had the text field `brand: "Adidas"` but was relationally linked to the placeholder `Unspecified Brand`.

3. **Stock Authority Audit for the 100 Units (Scenario B Resolution):**
   - An inspection of the database revealed:
     - `products.currentStock`: **100**
     - `inventoryMovement`: **1 record** (`MOV-00001`, `type: OPENING_BALANCE`, `quantity: 100`, `unitCost: 1800`)
     - `retail_inventory_units`: **0 records**
     - `product.serializationMode`: **LEGACY_QTY**
   - **Conclusion:** The stock of 100 consisted of **legacy quantity-based stock (Scenario B)** that had not yet undergone serialized conversion.
   - **Architectural Guard:** Under D-029, the system **must not mint fake physical units merely by loading or rendering the UI**. Physical unit identities must only be minted through authorized actions:
     1. New Stock Receiving / Opening Stock.
     2. Controlled Legacy Stock Conversion via `/inventory/legacy-conversion` (reconciling physical counts and minting 100 units without inflating physical stock from 100 to 200).

---

## 2. Database Corrections & Brand Association

1. **Brand Master Correction:**
   - Renamed brand record `brandCode: 1` from `Unspecified Brand` to `Adidas`.
   - Verified immutable numeric code: `brandCode = 1`.

2. **Category Code Verification:**
   - Category `Shampoos` verified with immutable numeric code: `categoryCode = 1`.

3. **Product Master Code Verification:**
   - Product `SHAM-001` assigned persistent numeric code: `retailProductCode = 1`.
   - Verified structured prefix: `0001-0001-0001`.
   - Physical unit sequence begins at `0001-0001-0001-000001`.

---

## 3. Full UI Redesign Matching User Reference Designs

### 3.1. Reference Image 1: "Add New Retail Product" Modal (`ProductFormDialog.tsx`)
Designed to match the provided reference image:
- **Left Column Form:**
  - `SKU (Stock Keeping Unit)`: editable text input with standard placeholder.
  - `Product Barcode (Auto Generated)`: display of structured unit format with green `Auto` tag.
  - `Product Display Name`: full width text input (e.g., `Addidas Green (TUBE)`).
  - `Category` selector: displays category name and 4-digit code (e.g. `Shampoos (0001)`).
  - `Brand` selector: displays brand name and 4-digit code (e.g. `Adidas (0001)`), plus a convenient `+ Add Brand` link.
  - `Product Type` selector: dropdown supporting `Retail (For Sale)`, `Color Lab (Internal)`, `Day to Day (Salon Use)`.
  - `Selling Price (LKR)` & `Cost Price (LKR)`: side-by-side currency inputs.
  - `Reorder Threshold (Min)`: minimum stock level alert trigger.
  - `Initial Stock Quantity`: integer stepper input.
  - **Dynamic Barcode Banner:** When stock $> 0$, displays live notice:
    > `100 Unique Barcodes will be generated: e.g. 0001-0001-0001-000001 ... 0001-0001-0001-000100`
  - `Description / Notes`: optional textarea.
  - `Print Barcode Labels After Adding`: checkbox at the footer.
- **Right Column Preview:**
  - **Live Code 128 Barcode Preview:**
    - Salon header: `HAIR AVENUE`
    - Product name: `Addidas Green (TUBE)`
    - High-density SVG barcode rendered with standard quiet zones.
    - Human-readable barcode text: `0001-0001-0001-000001`
    - Formatted price: `Rs. 2,800.00`
  - **Auto Barcode Format Pill:** Checkmark pill with description: `Category - Brand - Product - Unit`.
  - **Stock Summary Card:**
    - `Total Units`: dynamic reflection of initial quantity.
    - `Barcodes`: count of barcodes to be generated.
    - `Status`: `Ready to Print`.
- **Primary Action Button:** "Save & Register Stock" with printer icon.

### 3.2. Reference Image 2: "Inventory Management" Page (`InventoryPage.tsx` & `ProductsCatalogTable.tsx`)
Designed to match the provided inventory overview reference:
- **Header Actions:**
  - `Receive Stock` button with inbound arrow icon.
  - `Print Barcodes` button with barcode icon.
  - `Import Excel` button with spreadsheet icon.
  - `... More` dropdown offering shortcuts to `Legacy Conversion`, `Serialized Opening Stock`, and `Setup Guide`.
  - `+ Add Product` primary button.
- **Sub-Navigation Tabs (`RetailInventorySubNav.tsx`):**
  - `Overview` (grid icon)
  - `Products` (box icon)
  - `Categories` (tag icon)
  - `Brands` (award icon)
  - `Stock Movements` (arrow exchange icon)
  - `Units & Barcodes` (barcode icon)
  - `Verify Stock` (checkmark circle icon)
  - `Legacy` (history rotate icon)
- **5 KPI Summary Cards:**
  1. **Registered SKUs:** Active variant count.
  2. **Physical Units in Stock:** Total stock across all inventory types.
  3. **Serialized Units:** Total serialized units with green percentage badge (`100%` or current progress).
  4. **Low Stock Alerts:** Items at or below reorder threshold with amber warning icon.
  5. **Out of Stock SKUs:** Zero shelf inventory with red box icon.
- **4 Filter Dropdowns:**
  1. `All Inventory Types` (Retail, Color Lab, Day to Day).
  2. `All Categories` (Dynamic list with category codes).
  3. `All Brands` (Dynamic list with brand codes).
  4. `All Stock Status` (All, In Stock, Low Stock, Out of Stock).
- **10-Column Catalog Table Layout:**
  1. **SKU & Barcode:** Product bottle thumbnail with inventory type tint, SKU code in bold font, and structured auto-barcode prefix badge (`0001-0001-0001`).
  2. **PRODUCT:** Product display name, unit of measure (`(TUBE)`), and subtitle.
  3. **CATEGORY:** Category name and 4-digit code (e.g. `Shampoos (0001)`).
  4. **BRAND:** Brand icon/logo, brand name, and 4-digit code (e.g. `Adidas (0001)`).
  5. **INVENTORY TYPE:** Pill badge with custom icon (`Retail`, `Color Lab`, `Day to Day`).
  6. **PRICE (LKR):** Selling price (`Sell: 2,800.00`) and Cost price (`Cost: 1,800.00`).
  7. **STOCK UNITS:** Green pill count with minimum reorder threshold below (`Min: 5`).
  8. **SERIALIZED:**
     - For serialized SKUs: Green checkmark `100 / 100` and verified count (`Verified: 0`).
     - For legacy unconverted SKUs: Amber warning `0 / 100 (Legacy)` with a direct `Convert Legacy` action.
  9. **STATUS:** Active / Inactive pill badge.
  10. **ACTIONS:** Direct `Print Barcode` button with printer icon, plus `...` action dropdown.

---

## 4. Physical Unit Barcodes Drawer (`ProductUnitsDrawer.tsx`)

Clicking the SKU, serialized counter, or "View Unit Barcodes" action opens a dedicated slide-out drawer:
- **Search & Filter:** Search by unit barcode or filter by lifecycle status (`IN_STOCK`, `SOLD`, `TRANSFERRED`, `DAMAGED`, `EXPIRED`).
- **Unit Table:**
  - Checkbox for multi-select bulk printing.
  - **Unit Barcode:** Formatted Code 128 string (`0001-0001-0001-000001`).
  - **Unit Sequence:** Zero-padded sequence number (`#000001`).
  - **Lifecycle Status:** Colored badges (`In Stock`, `Sold`, `Damaged`).
  - **Verification Status:** Green badge if physically scanned and verified; amber badge if pending verification.
  - **Batch & Cost:** Batch reference and cost snapshot.
  - **Individual Print Action:** One-click reprint of individual unit barcode.
- **Bulk Printing:** "Print Selected (X)" button invokes the thermal printer dialog with only selected units.
- **Legacy Stock Callout:** If the product has legacy stock, the drawer warns the operator and provides a 1-click button to launch the Legacy Conversion Wizard.

---

## 5. Verification & Test Results

### Automated Unit & Integration Tests
Executed full backend test suite:
- **Result:** **47 test suites passed, 333 tests passed, 0 failures.**
- Key passing test suites:
  - `products.service.spec.ts` (10/10 PASS)
  - `structured-unit-barcode.util.spec.ts` (PASS)
  - `product-serialization.util.spec.ts` (PASS)
  - `retail-units.service.spec.ts` (PASS)
  - `opening-stock-entries.service.spec.ts` (PASS)
  - `product-categories.service.spec.ts` (PASS)
  - `inventory.service.spec.ts` (PASS)

### Production Build Verification
- **API (`apps/api`):** `nest build` passed with 0 errors.
- **Web Frontend (`apps/web`):** `vite build` completed production bundle with 0 errors (`2,101 modules transformed in 10.74s`).

---

## 6. Files Changed and Artifacts Created

| Path | Change Type | Purpose |
|---|---|---|
| `apps/api/src/modules/products/dto/product-response.dto.ts` | Modified | Added `structuredBarcode`, `serializedUnitCount`, `verifiedUnitCount` |
| `apps/api/src/modules/products/products.service.ts` | Modified | Computed serialized unit metrics and structured barcode lookup regex |
| `apps/api/src/modules/inventory/inventory.service.ts` | Modified | Added `totalSerializedUnits` to dashboard summary |
| `apps/api/src/modules/inventory/dto/inventory-movement-response.dto.ts` | Modified | Added `totalSerializedUnits` to DTO |
| `apps/web/src/features/inventory/components/ProductFormDialog.tsx` | Modified | Redesigned matching Reference Image 1 with live Code 128 preview |
| `apps/web/src/features/inventory/components/ProductsCatalogTable.tsx` | Modified | Redesigned 10-column table matching Reference Image 2 |
| `apps/web/src/features/inventory/components/ProductUnitsDrawer.tsx` | Created | Slide-out drawer to view and print individual physical unit barcodes |
| `apps/web/src/features/inventory/components/RetailInventorySubNav.tsx` | Modified | Sub-navigation tabs matching Reference Image 2 |
| `apps/web/src/features/inventory/pages/InventoryPage.tsx` | Modified | KPI cards, 4 filter dropdowns, and drawer integration |
| `apps/web/src/features/inventory/pages/LegacyConversionPage.tsx` | Modified | Added direct link to view and print barcodes post-migration |
| `docs/reviews/RETAIL_PRODUCT_BARCODE_UI_FIX_REPORT.md` | Created | Comprehensive architectural audit and resolution report |
| `docs/PROGRESS.md` | Modified | Updated progress log with verified status |
