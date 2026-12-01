# Retail UI / UX Plan (Document H)

**Date:** 2026-11-25  
**Design system:** Existing Tailwind + shadcn/ui (inventory + POS patterns)  
**Primary viewport:** 1366×768 laptop POS; responsive down to tablet

---

## 1. Navigation map

| Route (proposed) | Permission | Feature area |
|------------------|------------|--------------|
| `/inventory` (existing) | `products.read` | Catalog + link to units |
| `/inventory/products/:id/units` | `retail_units.read` | Unit list |
| `/inventory/opening-stock/new` | `inventory.opening_stock` | Opening entry |
| `/inventory/grn` | `grn.create` | GRN list |
| `/inventory/grn/:id` | `grn.create` | GRN editor |
| `/inventory/import` | `imports.retail` | Excel preview |
| `/inventory/labels` | `retail_labels.print` | Print manager |
| `/inventory/verify` | `retail_units.verify` | Verification station |
| `/pos` (existing) | `pos.access` | Retail tab scan checkout |

Sidebar: extend **Retail Inventory** group — no duplicate POS app.

---

## 2. Screen specifications

### 2.1 Product master + units (`/inventory/products/:id/units`)

**Layout:** Header (SKU, name, SKU barcode); KPI chips: On-hand, Available, Reserved, Quarantine.  
**Table:** Unit code, barcode, lifecycle badge, batch, expiry, cost (if permitted), last event.  
**Actions:** Filter by lifecycle; export CSV; jump to print unverified.  
**States:** Loading skeleton; empty “no units — create opening stock”.  
**Mobile:** Horizontal scroll table.

### 2.2 Opening stock entry

**Layout:** Single column form (product picker locked after save), qty, unit cost, selling price (read-only from product), expiry optional, reason.  
**Flow:** Save draft → Confirm (destructive confirm dialog) → success shows unit mint summary + **Print labels** CTA.  
**Validation:** qty ≥1; product RETAIL; idempotency client UUID.  
**Errors:** Duplicate opening toast with link to existing entry.

### 2.3 Multi-product GRN

**Layout:** Header (supplier, date, notes, status badge); lines DataTable (product, qty, cost, batch, expiry); sticky **Post GRN** (disabled if draft invalid).  
**Interactions:** Add line; duplicate line for same product; remove line in draft only.  
**Post:** Progress modal; on failure show rollback message (no partial).  
**Print:** Post-success → group labels by product.

### 2.4 Excel import preview

**Layout:** Upload zone → column mapping (if needed) → preview table with row status icon.  
**Actions:** Download template; Confirm valid rows; Download error report.  
**Modes:** Toggle Opening vs GRN grouping field.

### 2.5 Barcode print manager

**Layout:** Filters: source (Opening/GRN), product, batch; selected count; template size dropdown.  
**Preview:** Label grid (CSS mm-accurate); browser print dialog.  
**Reprint:** Requires reason + `retail_labels.reprint`.  
**Audit:** Table of print jobs.

### 2.6 Barcode verification

**Layout:** Large scan input; last scan result card (product, unit, status transition).  
**Audio/haptic:** Optional success beep (web).  
**Bulk mode:** Scan until batch complete.  
**Wrong product:** Red banner with recovery link.

### 2.6.1 Label recovery (RD-010)

**Reprint label:** Search unit or scan when identity proven → print job (same barcode).  
**Missing/damaged + unknown identity:** Quarantine queue → physical recon form (no “replace unit” shortcut).

### 2.7 Retail POS (extend `POSPage`)

**Layout:** Keep Gents/Ladies/Weddings/Retail tabs; Retail shows product search + **scan bar** priority.  
**Cart:** Grouped by SKU display; expand to show unit codes; remove single unit.  
**Stock hint:** Show **available** not on-hand.  
**Checkout:** Existing `POSCheckoutPaymentDialog`; pass retail line payload with `unitIds`.  
**Banner removal:** Remove “not billable” when Phase 5 complete.

### 2.8 Retail checkout payment

Reuse existing mixed tender UI; add retail section routing hint.  
Bank transfer: same pending UX; show “units held until approval”.

### 2.9 Sales history / unit detail

From invoice detail: link to each `InvoiceRetailLine` → unit history timeline (`RetailUnitStatusHistory`).

### 2.10 Return / exchange

**Layout:** Invoice search → line pick → scan unit → condition form → submit.  
**Exchange:** Second panel to scan replacement units; live price diff.  
**Refund:** Disabled UI section until TASK-009D/MVP with tooltip.

### 2.11 Reports (Phase 7)

Retail sales by unit, batch profitability, expired/damaged stock — table + CSV export.

---

## 3. Component reuse

| Existing | Reuse |
|----------|-------|
| `ProductFormDialog.tsx` | Product master |
| `OpeningStockDialog.tsx` | Evolve to wizard entry or redirect to new page |
| `BarcodeScannerBar.tsx` | Verification + POS scan |
| `POSCatalogBrowser.tsx` | Product browse; deprioritize click-add for retail |
| `DataTable` patterns from inventory | Units, GRN lines |

---

## 4. Accessibility & POS ergonomics

- Scan input always focused on POS retail tab
- Min tap target 44px
- High contrast lifecycle badges
- Keyboard: F2 focus scan, F9 pay

---

## 5. Permissions (UI gating)

Mirror API — hide actions with `usePermissions()` hook; never rely on hidden buttons alone (server enforces).