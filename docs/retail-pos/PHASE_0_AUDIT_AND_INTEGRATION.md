# Retail POS — Phase 0 Codebase Audit & Integration Design

**Date:** 2026-11-25  
**Status:** Verified against repository (not aspirational).

## Executive summary

Hair Avenue already has a **quantity-based retail foundation** (TASK-010) and full **service POS + payments** (TASK-009A/B/C). Your brief describes **per-physical-unit barcodes**; the **approved SRS, D-007, and TASK-010** explicitly forbid that model. Phase 1 in this repo extends **one barcode per SKU** and **SKU lifecycle** readiness for retail checkout — not `PhysicalInventoryItem` or per-bottle IDs.

Stakeholder re-approval is required before implementing per-unit serialization.

## Architecture (verified)

| Layer | Stack |
|------|--------|
| Frontend | React, Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query, Orval clients |
| Backend | NestJS modular monolith, REST + Swagger |
| Database | PostgreSQL, Prisma multi-file schema under `apps/api/prisma/schema/` |

## Module inventory

| Area | Status | Evidence |
|------|--------|----------|
| Product master | **DONE** | `Product`, `ProductCategory`, `apps/api/src/modules/products` |
| SKU inventory ledger | **DONE** | `InventoryMovement`, `inventory.service.ts`, advisory locks |
| Opening stock | **DONE** | One-time per SKU via `POST /inventory/opening-stock` |
| GRN / suppliers | **NOT_STARTED** | `PROGRESS.md`; movement enum has `GRN_RECEIPT` placeholder |
| POS service billing | **DONE** | `invoices`, `payments`, mixed tender |
| Retail POS checkout | **PARTIAL** | Catalog + cart UI; invoice API rejects retail as service lines |
| Cash drawer | **DONE** | TASK-008 |
| Payments / bank approval | **DONE** | TASK-009B/C |
| Vouchers | **DONE** | TASK vouchers module |
| Customers | **DONE** | TASK-005 |
| Returns / exchanges (retail) | **NOT_STARTED** | `SALE_RETURN` movement type only |
| RBAC | **DONE** | `permissions.catalog.ts` — Retail Inventory permissions |

## Retail POS integration points (planned phases)

```mermaid
flowchart LR
  subgraph stock [Stock intake]
    OM[Opening stock]
    GRN[GRN TASK-011]
  end
  subgraph catalog [Catalog]
    PM[Product master]
    BC[SKU barcode service]
  end
  subgraph sell [Checkout]
    POS[Retail POS cart]
    INV[Invoice lines RETAIL]
    PAY[Mixed tender]
    MOV[RETAIL_SALE movement]
  end
  PM --> BC
  OM --> PM
  GRN --> PM
  BC --> POS
  PM --> POS
  POS --> INV --> PAY --> MOV
```

## POS retail state (code)

- `POSCatalogBrowser.tsx` — product tab for `RETAIL` section; banner: checkout not enabled on service invoices.
- `POSPage.tsx` — `handleAddProduct`, `lineKind: 'RETAIL'`, stock-aware quantity caps.
- `POSCart.tsx` — blocks Pay Now when retail lines present.
- `invoices.service.ts` — rejects retail **services**; product lines not yet modeled on invoice schema.

## Payment & drawer reuse

Retail checkout (Phase 5) must call existing `POST /payments/mixed-settle`, respect retail parent routing (TASK-007), and post cash to active drawer session only for CASH tenders — same as service POS.

## Phase 1 scope delivered (SKU model)

1. Central **retail barcode** validation + internal EAN-13 assignment (`retail_product_barcode_seq`).
2. **Product type** exposure (`RETAIL` | `SALON_USE`) on API + inventory form.
3. **Stock lifecycle** API for POS readiness (opening stock, barcode, sellable flag).
4. No per-unit table or migrations.

## Next: Phase 2

- Opening stock UX hardening for retail-only SKUs (already API-complete).
- Legacy stock conversion policy document if historical quantities exist outside ledger.

## Next: Phase 3

- Supplier master + multi-line GRN posting to `GRN_RECEIPT` movements (TASK-011 brief).

## Policy conflict log

| Your requirement | Approved rule |
|-----------------|---------------|
| Unique barcode per physical unit | One barcode per SKU; quantity decremented on sale |
| Unit verification before sale | Barcode identifies SKU; qty validated against `currentStock` |
| Per-unit label printing | SKU label copies (Phase 4), not unique unit serials |

Record in `docs/DECISIONS.md` as **D-029 OPEN** only after client sign-off to change D-007.

## Phase 0 deliverables (2026-11-25)

Full planning pack (Documents A–I) — see `docs/retail-pos/`:

- `RETAIL_ARCHITECTURE_AUDIT.md`
- `D-029-SERIALIZED-RETAIL-INVENTORY.md` (PROPOSED)
- `RETAIL_TARGET_ARCHITECTURE.md`
- `RETAIL_IMPLEMENTATION_MASTER_PLAN.md`
- `RETAIL_DATABASE_MIGRATION_PLAN.md`
- `RETAIL_BUSINESS_RULES.md`
- `RETAIL_TEST_AND_ACCEPTANCE_PLAN.md`
- `RETAIL_UI_UX_PLAN.md`
- `RETAIL_DECISIONS_AND_RISKS.md`
- `RETAIL_BUSINESS_SIGNOFF_CHECKLIST.md` (owner gate + Phase 1 scope)