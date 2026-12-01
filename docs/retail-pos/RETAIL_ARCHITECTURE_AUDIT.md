# Retail POS — Architecture Audit (Document A)

**Status:** Verified against repository  
**Date:** 2026-11-25  
**Scope:** Pre-serialization baseline; contrast with proposed D-029 target in sibling documents.

---

## 1. Executive summary

Hair Avenue operates a **NestJS + React + PostgreSQL (Prisma)** modular monolith with **SKU-level quantity retail inventory** (D-007, TASK-010). Service POS, mixed payments, cash drawer, vouchers, and RBAC are **production-grade**. Retail checkout, GRN, unit serialization, and retail refunds are **not complete**. Phase 1 SKU barcode APIs (`retail_product_barcode_seq`, EAN-13 per product) are **retained** under D-029 for catalog/manufacturer lookup—not for unit-level POS sale.

**Target (accepted for planning, not implemented):** Hybrid **Product SKU master + 100% serialized RETAIL physical units** (Code 128 `HA-RU-*`). See [D-029-SERIALIZED-RETAIL-INVENTORY.md](./D-029-SERIALIZED-RETAIL-INVENTORY.md) (PROPOSED).

---

## 2. Technology stack

| Layer | Evidence |
|-------|----------|
| API | `apps/api` — NestJS modules, Swagger/OpenAPI |
| Web | `apps/web` — Vite, React, TanStack Query, Orval clients |
| DB | `apps/api/prisma/schema/*.prisma`, migrations under `apps/api/prisma/migrations/` |
| Concurrency | `pg_advisory_xact_lock` in `apps/api/src/modules/inventory/inventory.service.ts` |

---

## 3. Backend module classification

| Module | Classification | Paths / notes |
|--------|----------------|---------------|
| Product master | **Reusable** | `apps/api/src/modules/products/`, `Product` in `inventory.prisma` |
| Product categories | **Reusable** | `product-categories` module |
| Inventory (qty) | **Extend** | `inventory.service.ts` — opening stock, adjustments, MOV ledger |
| SKU barcode / lifecycle | **Adapt** | `products.service.ts` `generate-barcode`, `product-stock-lifecycle.util.ts` — keep for SKU; extend lifecycle with unit metrics |
| Suppliers / GRN | **Missing** | `GRN_RECEIPT` enum only; no `Supplier` / `Grn` models |
| Invoices | **Extend** | `invoicing.prisma` — `InvoiceLine` requires `serviceId` |
| Payments | **Reusable** | `payments.service.ts` `settlePosMixedTender`, idempotency keys on tenders |
| Cash drawer | **Reusable** | TASK-008, `cash-drawer.service.ts` |
| Vouchers | **Reusable** | D-028, `vouchers.service.ts` |
| Customers | **Reusable** | TASK-005 |
| Returns / refunds | **Missing (Phase 6 planned)** | `SALE_RETURN` enum; `payments.service.ts` refunds=0; drawer `refundOut` reason-only — retail refunds + reversal in Phase 6 (RD-007) |
| Imports | **Conflicts** | `imports.service.ts` `importRetailStock` — direct `currentStock` update |
| Auth / RBAC | **Extend** | `permissions.catalog.ts` — retail permissions exist; unit/GRN permissions missing |
| Audit | **Reusable** | `audit.service.ts` |
| SALON_USE stock | **Untouched** | `ProductType.SALON_USE`, `StockConsumption`, salon import paths |

---

## 4. Frontend classification

| Area | Classification | Paths |
|------|----------------|-------|
| Retail inventory UI | **Extend** | `apps/web/src/features/inventory/` |
| POS catalog (retail) | **Extend** | `POSCatalogBrowser.tsx`, `POSPage.tsx` — qty cart |
| POS cart / checkout block | **Extend** | `POSCart.tsx` lines ~571–573 — retail not billable |
| Payments UI | **Reusable** | `POSCheckoutPaymentDialog.tsx` |
| Cash drawer | **Reusable** | `apps/web/src/features/cash-drawer/` |
| GRN / unit / label screens | **Missing** | — |
| Barcode scanner (inventory) | **Partial** | `BarcodeScannerBar.tsx` — SKU lookup |

---

## 5. Database (verified)

### 5.1 Retail-relevant models today

- `Product`: `sku`, `barcode`, `currentStock`, `productType` (`RETAIL` | `SALON_USE`)
- `InventoryMovement`: aggregate `quantityDelta`, types include `OPENING_STOCK`, `GRN_RECEIPT`, `RETAIL_SALE`, `SALE_RETURN`
- Sequences: `inventory_movement_number_seq`, `stock_adjustment_number_seq`, `retail_product_barcode_seq`

### 5.2 Absent models (per TDD, not in Prisma)

- `suppliers`, `grns`, `grn_lines`, `purchase_orders`
- Per-unit retail entity (forbidden by current docs)
- `InvoiceRetailLine` / product on invoice

### 5.3 Integrity mechanisms in use

- Opening stock: blocked if `movementCount > 0` (`inventory.service.ts` ~95–100)
- Idempotency: `InventoryMovement.idempotencyKey`, payment DTOs (`settle-pos-mixed-tender.dto.ts` requires `idempotencyKey`)
- Invoice: rejects RETAIL **service** lines (`invoices.service.ts` ~108)

---

## 6. Policy and documentation conflicts

| Source | Current rule | D-029 target |
|--------|--------------|--------------|
| D-007 | No per-unit IDs | Serialized units (PROPOSED supersession) |
| SRS FR-INV-002/003 | Quantity stock | Unit stock |
| `docs/modules/retail-inventory.md` §1 | No `PhysicalInventoryItem` | `RetailInventoryUnit` (new name) |
| AGENTS.md retail correction | SKU qty | Unit traceability for RETAIL only |
| `PHASE_0_AUDIT_AND_INTEGRATION.md` | Documents conflict | Superseded by this audit + D-029 |

**D-007 remains Confirmed** in `docs/DECISIONS.md` until business approves D-029.

---

## 7. SKU barcode Phase 1 endpoints — disposition

| Endpoint | Decision | Rationale |
|----------|----------|-----------|
| `POST /products/:id/generate-barcode` | **Retain** | Internal/manufacturer SKU-level EAN-13; catalog & optional quick lookup |
| `GET /products/:id/stock-lifecycle` | **Adapt** | Add `unitMetrics` (available, reserved); `posSellable` based on verified units |
| `GET /products/lookup?code=` | **Retain** | Resolve SKU/manufacturer barcode; **not** primary retail POS scan after cutover |
| `retail_product_barcode_seq` | **Retain** | Separate from `retail_unit_code_seq` (planned) |
| `retail-barcode.util.ts` Code 128 comment | **Retain** | Validation supports Code 128 strings; unit service will own HA-RU encoding |

---

## 8. Risky legacy behaviors (must address before/go-live)

1. **`importRetailStock`** (`imports.controller.ts` `POST /imports/retail-stock`): sets `currentStock` without `InventoryMovement` — see [RETAIL_DATABASE_MIGRATION_PLAN.md](./RETAIL_DATABASE_MIGRATION_PLAN.md).
2. **POS qty caps** (`POSPage.tsx` `handleAddProduct`): incompatible with per-unit scanning.
3. **Dual stock truth** if both `currentStock` and units updated independently — resolved in [RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md) § Stock metrics.

---

## 9. Dependencies on other tasks

| Dependency | Status |
|------------|--------|
| TASK-010 inventory | DONE_VERIFIED |
| TASK-009B/C payments | DONE_VERIFIED |
| TASK-011 GRN brief | **Not in repo** — create with Phase 3 |
| TASK-009D refunds | **Not implemented** — blocks full retail returns cash impact |
| TBD-011 valuation | Open — unit `purchaseCostSnapshot` still required at receipt |

---

## 10. Audit acceptance

This audit is **complete for Phase 0** when:

- [x] All retail-touching modules classified
- [x] File paths cited from repository
- [x] Conflicts with D-029 listed without modifying D-007
- [x] SKU barcode Phase 1 disposition documented

**Next:** Business review of D-029; implementation blocked until approved.