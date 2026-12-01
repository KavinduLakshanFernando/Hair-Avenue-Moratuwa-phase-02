# Retail Implementation Master Plan (Document D)

**Status:** PROPOSED  
**Date:** 2026-11-25  
**Depends on:** [D-029](./D-029-SERIALIZED-RETAIL-INVENTORY.md) approval

---

## Phase 0 — Architecture and policy approval

| Item | Detail |
|------|--------|
| **Objective** | Lock target architecture; no code/schema |
| **Scope** | Docs A–I, business sign-off |
| **Modules** | None |
| **DB / API / UI** | None |
| **Business decisions** | D-029, SRS delta, verification strictness, refund MVP |
| **Dependencies** | None |
| **Risks** | Proceeding without approval → rework |
| **Tests** | Doc review checklist |
| **Acceptance** | Owner initials D-029 checklist |
| **DoD** | All docs in `docs/retail-pos/`, D-007 untouched |
| **Rollback** | N/A |
| **Complexity** | 1 week |

**Deliverables:** Documents A–I (this set).

---

## Phase 1 — Serialized inventory foundation (IMPLEMENTED 2026-11-25)

Report: `docs/reviews/PHASE1_RETAIL_SERIALIZED_UNITS_REPORT.md`.

| Item | Detail |
|------|--------|
| **Objective** | Additive schema + unit lifecycle service |
| **Scope** | `RetailInventoryUnit`, history, sequences, feature flags; **no POS** |
| **Affected modules** | New `retail-units`, extend `products`, `inventory` |
| **DB changes** | `apps/api/prisma/schema/inventory.prisma` (+ new file `retail-units.prisma`), migration, `retail_unit_code_seq` |
| **API changes** | `GET /retail-units/lookup`, `POST /retail-units/:id/transition`, metrics on product |
| **UI** | None (API only) |
| **Permissions** | `retail_units.read`, `retail_units.manage` |
| **Tests** | Unit lifecycle spec; e2e lookup; concurrent reserve attempt |
| **Failures** | Duplicate barcode insert → unique violation |
| **Acceptance** | Mint unit in test DB; reconcile cache |
| **DoD** | Jest green; OpenAPI regen; flag default OFF |
| **Dependencies** | Phase 0 approval |
| **Parallel** | Permission seed updates |
| **Rollback** | Flag off; tables unused |

**Adapt existing:**

- `GET /products/:id/stock-lifecycle` — add unit counts (**retain** endpoint).
- `POST /products/:id/generate-barcode` — **retain** (SKU).

---

## Phase 2 — Opening stock and legacy conversion

| Item | Detail |
|------|--------|
| **Objective** | One-product opening + migration wizard |
| **Scope** | `OpeningStockEntry`, confirm mint, legacy wizard |
| **Files** | `inventory.service.ts` refactor; new `opening-stock-entries.service.ts`; web `OpeningStockEntryPage` / extend `OpeningStockDialog.tsx` |
| **DB** | `opening_stock_entries`, link on units |
| **API** | `POST/GET/PATCH opening-stock-entries`, `POST confirm`, `POST migration/mint-legacy` |
| **Rules** | Atomic confirm ([RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md) §3) |
| **Permissions** | `inventory.opening_stock`, `inventory.migrate_legacy` |
| **Tests** | Idempotent confirm; block second opening; migration no duplicate MOV |
| **Acceptance** | 20 units from opening entry; legacy SKU with existing MOV |
| **DoD** | Playwright opening flow smoke |
| **Dependencies** | Phase 1 |
| **Rollback** | Disable confirm API via flag |

---

## Phase 3 — Suppliers, GRN, Excel import

| Item | Detail |
|------|--------|
| **Objective** | Multi-line GRN + safe Excel |
| **Scope** | Supplier master, GRN draft/post, import batch |
| **Files** | New `suppliers`, `grn` modules; rewrite `imports.service.ts` retail paths; `tasks/011-supplier-grn.md` |
| **DB** | `suppliers`, `grn_headers`, `grn_lines`, `stock_import_batches` |
| **API** | CRUD supplier; GRN draft/post with `postIdempotencyKey` |
| **UI** | `GrnEditorPage`, `ExcelImportPreviewPage` |
| **Rules** | All-or-nothing post ([RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md) §4) |
| **Permissions** | `suppliers.*`, `grn.create`, `grn.post`, `imports.retail` |
| **Tests** | 3-line GRN; duplicate post idempotent; failed validation no partial units |
| **Acceptance** | GRN-0025 style 18 units |
| **DoD** | Deprecate raw `importRetailStock` when flag on |
| **Dependencies** | Phase 1 |
| **Parallel** | Supplier UI with Phase 4 |

**TASK-011:** Create `tasks/011-supplier-grn.md` from this phase spec.

---

## Phase 4 — Barcode labels and verification

| Item | Detail |
|------|--------|
| **Objective** | Print + verify gate |
| **Scope** | Print jobs, thermal preview, verify API |
| **Files** | `retail-barcode-print.service.ts`, web `BarcodePrintManager`, `BarcodeVerificationPage` |
| **API** | `POST print-jobs`, `POST verify-scan`, `POST reprint` |
| **UI** | Group by product/batch; 40×25 and 50×30 templates |
| **Permissions** | `retail_labels.print`, `retail_labels.reprint`, `retail_units.verify` |
| **Tests** | Unverified not reservable; reprint audit |
| **Acceptance** | Opening 20 labels + verify all |
| **DoD** | Print CSS tested on 80mm/label printer |
| **Dependencies** | Phase 2 or 3 (units exist) |
| **Rollback** | Verification optional via setting (not recommended prod) |

---

## Phase 5 — Retail POS and checkout

| Item | Detail |
|------|--------|
| **Objective** | Unit scan → invoice → payment → SOLD |
| **Scope** | `InvoiceRetailLine`, reservations, finalize txn |
| **Files** | `invoicing.prisma`, `invoices.service.ts`, `payments` hook `finalizeRetailUnits`, `POSPage.tsx`, `POSCart.tsx`, remove retail block |
| **DB** | `invoice_retail_lines`, `retail_unit_reservations` (`kind` CART \| PAYMENT_IN_PROGRESS), `payment_reconciliation_cases`, `retail_sale_finalizations` |
| **API** | Extend invoice DTOs; reservation endpoints; reconciliation admin |
| **Rules** | Payment state machine §6 — **no auto-release on payment timeout** (RD-011) |
| **Permissions** | `retail_pos.sell`, `payments.reconcile`, existing payment permissions |
| **Tests** | Two-cashier conflict; idempotent settle; RETAIL_SALE MOV; timeout leaves payment reserve |
| **Acceptance** | 3 shampoo units = 3 distinct lines |
| **DoD** | Mixed tender retail invoice paid; drawer cash |
| **Dependencies** | Phase 4 |
| **Rollback** | `blockLegacyQtyPos` + disable retail section pay |

---

## Phase 6 — Returns, exchanges, refunds, adjustments

| Item | Detail |
|------|--------|
| **Objective** | Unit-level return/exchange **with approved refunds** (RD-007) |
| **Scope** | `retail-returns` module; quarantine/restock; **payment reversal** + cash drawer CASH_OUT (idempotent); align TASK-009D where shared |
| **Files** | `retail-returns`, extend `payments.service.ts`, `cash-drawer.service.ts`, inventory unit transitions (`LOST`, `CONSUMED`, `WRITTEN_OFF`) |
| **Rules** | Configurable return window; no customer credit v1 |
| **Tests** | Return + cash refund drawer; exchange cheaper → refund delta; label recovery does not write off |
| **Acceptance** | Doc G UAT 13–14 + refund scenarios |
| **DoD** | SALE_RETURN on restock only; refund audit trail |
| **Dependencies** | Phase 5 |

---

## Phase 7 — Reporting, pilot cutover, hardening

| Item | Detail |
|------|--------|
| **Objective** | Reports, **pilot production cutover** (RD-012), load, security audit |
| **Scope** | Retail dashboards, drift job, staging rehearsal checklist (Doc E §3.1), concurrency e2e |
| **Tests** | 10k units pagination; 50 concurrent lookups |
| **Acceptance** | Production readiness checklist in Doc G |
| **Dependencies** | Phase 6 |

---

## Dependency graph

```mermaid
flowchart TD
  P0[Phase0] --> P1[Phase1]
  P1 --> P2[Phase2]
  P1 --> P3[Phase3]
  P2 --> P4[Phase4]
  P3 --> P4
  P4 --> P5[Phase5]
  P5 --> P6[Phase6]
  P6 --> P7[Phase7]
```

---

## First implementation task (after Phase 0 sign-off)

1. Add `tasks/011-supplier-grn.md` stub (can parallel).
2. **Phase 1:** Prisma additive migration + `RetailInventoryUnit` CRUD/lookup + lifecycle unit tests + feature flag OFF.
3. Gate `importRetailStock` with warning doc (config) until Phase 3 rewrite.

---

## SKU barcode endpoints — summary

| Endpoint | Action |
|----------|--------|
| `POST /products/:id/generate-barcode` | **Retain** |
| `GET /products/:id/stock-lifecycle` | **Adapt** |
| `GET /products/lookup` | **Retain** for SKU; document POS uses unit lookup |