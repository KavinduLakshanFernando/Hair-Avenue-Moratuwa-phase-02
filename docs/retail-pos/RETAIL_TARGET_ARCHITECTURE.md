# Retail Target Architecture (Document C)

**Status:** PROPOSED (depends on D-029 approval)  
**Date:** 2026-11-25

---

## 1. System context

```mermaid
flowchart TB
  subgraph intake [Intake]
    OS[OpeningStockEntry]
    GRN[GrnHeader Lines]
    XLS[StockImportBatch]
  end
  subgraph core [Core]
    PM[Product SKU Master]
    RU[RetailInventoryUnit]
    MOV[InventoryMovement aggregate]
  end
  subgraph sell [Sell]
    POS[Retail POS scan]
    INV[Invoice + InvoiceRetailLine]
    PAY[settlePosMixedTender]
    DR[CashDrawer]
  end
  OS --> RU
  GRN --> RU
  XLS --> OS
  XLS --> GRN
  PM --> RU
  RU --> MOV
  POS --> INV --> PAY
  PAY --> DR
  INV --> RU
```

---

## 2. Proposed domain model (RETAIL only)

### 2.1 Core entities

| Entity | Purpose |
|--------|---------|
| `RetailInventoryUnit` | One physical bottle/item |
| `RetailUnitStatusHistory` | Append-only lifecycle audit |
| `OpeningStockEntry` | One product, draft → confirmed |
| `Supplier` | Vendor master |
| `GrnHeader` | Multi-product document, draft → posted |
| `GrnLine` | Product, qty, batch, cost, expiry |
| `InvoiceRetailLine` | Sold unit snapshot on invoice |
| `RetailUnitReservation` | Checkout hold (TTL) |
| `BarcodePrintJob` / `BarcodePrintLine` | Print audit |
| `StockImportBatch` | Excel import metadata |
| `SystemConfig` or settings row | Feature flags |

### 2.2 Unit lifecycle — custody, sellability, valuation

Three parallel dimensions (do not conflate):

| Dimension | Meaning |
|-----------|---------|
| **Physical custody** | Unit is physically at Hair Avenue (salon floor, stock room, quarantine cage). |
| **Sale eligibility** | May be reserved/scanned for retail POS. |
| **Inventory valuation** | Unit still contributes to stock asset at `purchaseCostSnapshot` (until sold or removed per accounting event). |

**Lifecycle statuses (authoritative enum):**

| Status | Staff label | In physical custody? | Sellable? | Valued in inventory? |
|--------|-------------|----------------------|-----------|----------------------|
| `UNVERIFIED` | Unverified | Yes | No | Yes |
| `VERIFIED_AVAILABLE` | Available | Yes | Yes* | Yes |
| `RESERVED` | Reserved | Yes | No | Yes |
| `QUARANTINED` | Quarantined | Yes | No | Yes |
| `DAMAGED` | Damaged | Yes | No | Yes (until write-off) |
| `EXPIRED` | Expired | Yes | No | Yes (until write-off/disposal) |
| `SOLD` | Sold | **No** (customer) | No | No (COGS recognized at sale) |
| `LOST` | Lost | **No** (missing) | No | No after write-off MOV |
| `CONSUMED` | Internal use | **No** | No | No after consumption MOV |
| `WRITTEN_OFF` | Written off | **No** | No | No |
| `TRANSFERRED_OUT` | Transferred out | **No** | No | No |

`UNVERIFIED` subsumes mint/label states: `CREATED`, `LABEL_PRINTED`, `PENDING_VERIFICATION`, `LEGACY_MIGRATED` (stored as `lifecycle` + optional `unverifiedReason`).

`QUARANTINED` subsumes `RETURNED_AWAITING_INSPECTION`, identity-unknown label recovery, failed inspection.

\*Sellable only if `product.isActive` and not past `expiryDate`.

### 2.3 Stock metrics (authoritative definitions)

**Physical on-hand (custody)** — `Product.currentStock` cache:

```
physical_on_hand =
  COUNT(units WHERE lifecycle IN (
    UNVERIFIED, VERIFIED_AVAILABLE, RESERVED,
    QUARANTINED, DAMAGED, EXPIRED
  ))
```

**Not** in physical custody (excluded from on-hand): `SOLD`, `LOST`, `CONSUMED`, `WRITTEN_OFF`, `TRANSFERRED_OUT`.

| Metric | Definition | Used by |
|--------|------------|---------|
| **Available stock** | `lifecycle = VERIFIED_AVAILABLE` AND active product AND not past expiry | POS, catalog |
| **Reserved (cart)** | `RESERVED` AND reservation `kind = CART` | Diagnostics |
| **Reserved (payment)** | `RESERVED` AND reservation `kind = PAYMENT_IN_PROGRESS` | Payment hold |
| **Unverified** | `UNVERIFIED` | Label/verify queues |
| **Quarantined** | `QUARANTINED` | Returns / investigation |
| **Damaged / expired** | respective lifecycle | Reports |

**Accounting stock value (ops snapshot):** Sum of `purchaseCostSnapshot` for units **in physical custody** and valued (above table minus disposed states). Financial period policy still subject to TBD-011; unit snapshot is source for retail COGS at sale.

**`Product.currentStock` meaning (post D-029):**  
**Physical on-hand cache** — updated **only** inside the same DB transaction as unit lifecycle changes (never user-edited).  
**POS and sell rules use `availableStock`** (computed or materialized view), not `currentStock`.

### 2.4 Reconciliation strategy (single authority)

1. **Authoritative:** `RetailInventoryUnit` rows for `productType = RETAIL`.
2. **Cache:** `Product.currentStock` = physical on-hand count (recomputed in txn).
3. **Ledger:** `InventoryMovement` records **economic events** (batch receive +N, retail sale −N units aggregate, return +N, write-off −N).  
   - **Never** derive on-hand by summing MOV for RETAIL after cutover (historical drift + legacy import).
4. **SALON_USE:** unchanged — `currentStock` + MOV deltas only (no unit table).

**Anti double-count rules:**

- Opening Stock confirm: mint N units + **one** `OPENING_STOCK` MOV `+N` (if not legacy-linked).
- GRN post: mint Σ line qty + **one MOV per line** (or per header — pick **per line** for batch COGS).
- Retail sale: each unit → `SOLD`; **one** `RETAIL_SALE` MOV `−k` per invoice (k = lines) in same txn.
- **Forbidden:** `importRetailStock` style direct `currentStock` writes in serialized mode.
- Reconciliation job (nightly): if `currentStock <> COUNT(on-hand)` → alert `INVENTORY_DRIFT`.

```mermaid
stateDiagram-v2
  [*] --> UNVERIFIED: mint OS or GRN
  UNVERIFIED --> VERIFIED_AVAILABLE: scan verify
  VERIFIED_AVAILABLE --> RESERVED: cart or payment reserve
  RESERVED --> VERIFIED_AVAILABLE: cart TTL or payment failure or cancel
  RESERVED --> SOLD: paid finalize
  SOLD --> QUARANTINED: return
  QUARANTINED --> VERIFIED_AVAILABLE: restock
  QUARANTINED --> DAMAGED: fail inspection
  DAMAGED --> WRITTEN_OFF: approve loss
  VERIFIED_AVAILABLE --> EXPIRED: expiry job
  VERIFIED_AVAILABLE --> QUARANTINED: identity unknown label
  UNVERIFIED --> QUARANTINED: identity unknown
  ANY_CUSTODY --> LOST: loss report
  ANY_CUSTODY --> CONSUMED: authorized internal use
  ANY_CUSTODY --> WRITTEN_OFF: approved write-off
```

---

## 3. Opening Stock — atomic posting

**Rule:** One product per `OpeningStockEntry`.

**Lifecycle:** `DRAFT` → `CONFIRMED` (terminal); no partial confirm.

**Transaction (all-or-nothing):**

1. Advisory lock `product_stock_{productId}`.
2. Validate: `productType === RETAIL`, qty > 0, idempotency key unique.
3. If serialized mode: reject if legacy “opening already recorded” **unless** migration path (separate API).
4. Insert `OpeningStockEntry` confirmed.
5. Loop qty: insert units `CREATED` with `purchaseCostSnapshot`, optional `expiryDate`.
6. Insert `InventoryMovement` `OPENING_STOCK` `+qty` with `sourceReference = openingStockEntryId` (skip if migration links to existing MOV).
7. Recompute `Product.currentStock` from unit counts.
8. Commit.

**Idempotency:** `OpeningStockEntry.idempotencyKey` unique — replay returns existing entry + unit ids.

**Retry:** Client retries same key → 200 with same result; no duplicate units.

**Failure recovery:** Tx rollback → no units, no MOV, no cache change.

---

## 4. GRN — atomic multi-product posting

**Rule:** One `GrnHeader`, many `GrnLine` (same product allowed on multiple lines for batch/cost/expiry).

**Post transition:** `DRAFT` → `POSTED` only.

**Transaction (all-or-nothing across entire GRN):**

1. Lock `grn_post_{grnHeaderId}`.
2. Validate supplier, lines, qty > 0, products RETAIL.
3. Idempotency: `GrnHeader.postIdempotencyKey` unique.
4. For each line: mint `line.quantity` units with line cost/batch/expiry, `sourceType = GRN`, `grnLineId`.
5. For each line: `InventoryMovement` `GRN_RECEIPT` `+quantity`, `unitCost` from line.
6. Recompute each affected product cache.
7. Set header `POSTED`, `postedAt`, `postedById`.
8. Commit.

**Partial posting:** **Not allowed.** Failed line validation rejects entire GRN.

**Draft:** No units, no MOV, no stock impact.

---

## 5. Barcode: generate vs print vs verify

| Stage | System action | Stock impact |
|-------|---------------|--------------|
| **Generation** | Assign `unitCode` + `unitBarcode` at mint | None beyond unit `CREATED` |
| **Printing** | `BarcodePrintJob` records operator, template, reprint flag | Optional → `LABEL_PRINTED` |
| **Physical attachment** | Out of system | — |
| **Verification** | Scan unit barcode → `VERIFIED_AVAILABLE` | Enables `availableStock` |
| **Reprint** | New print audit; **same** unit identity unless recovery workflow | — |

**Label recovery (RD-010 — architecture locked):**

- **Damaged or missing label does not imply product destruction.**
- If identity is **reliably verified** (secondary evidence: batch, GRN line, serial audit, manager witness scan of unit metadata): **reprint same `unitBarcode`**, append `BarcodePrintJob`, preserve unit row, cost snapshot, and full history. Optional return to `UNVERIFIED` until re-verify scan.
- If identity **cannot** be established safely: transition to `QUARANTINED`, **no sale**, **no new unit mint** for label convenience. Authorized stock count / investigation reconciles to correct unit or approved `LOST` / `WRITTEN_OFF`.
- **Wrong label on correct bottle:** quarantine → verify true `productId` → reprint correct label for **same unit id**.
- **Never** mint a replacement unit solely to replace a damaged label.

Only `VERIFIED_AVAILABLE` (not expired) may enter **reservation/sale** flows.

---

## 6. POS checkout and payment state machine

### 6.1 Phases

```mermaid
stateDiagram-v2
  [*] --> CartBuilding: scan units
  CartBuilding --> Reserved: reserve units TTL
  Reserved --> InvoiceDraft: create retail invoice draft
  InvoiceDraft --> PaymentPending: issue invoice optional
  PaymentPending --> Settling: mixed-settle idempotency key
  Settling --> Paid: all tenders confirmed
  Settling --> PartialFailed: card decline etc
  PartialFailed --> Reserved: PAYMENT_IN_PROGRESS or reconcile
  Paid --> Finalized: units SOLD MOV cash drawer
  Finalized --> [*]
  Reserved --> Released: cancel timeout
  Released --> [*]
```

### 6.2 Unit reservation (RD-011 — two behaviors)

**Entity:** `RetailUnitReservation` with `kind`, `invoiceId`, `paymentAttemptId?`, `expiresAt?`.

| Kind | Purpose | Release rule |
|------|---------|----------------|
| `CART` | Cart / pre-checkout | `expiresAt` configurable (default **120s**); job releases to `VERIFIED_AVAILABLE` if unpaid and no payment attempt |
| `PAYMENT_IN_PROGRESS` | Active or ambiguous external tender | **No automatic TTL release.** Hold until: (a) invoice `PAID` → finalize `SOLD`, (b) **confirmed** decline/cancel on all pending tenders → release, (c) **authorized** reconciliation outcome (manager assigns release or complete sale) |

**Rules:**

- Never release `PAYMENT_IN_PROGRESS` merely because HTTP timed out.
- Card: reuse `PaymentStatus.PENDING` → confirm/decline/cancel (`payments.service.ts`); on confirm, finalize; on decline/cancel, release only if no other pending tenders/vouchers cover invoice.
- Bank: pending until approval (D-006); unit stays payment-reserved.
- **Unknown outcome:** create `PaymentReconciliationCase` (invoice + units + idempotency keys); units stay payment-reserved until resolved — **do not** return to available for other cashiers.
- Abandoned checkout: operator **Cancel checkout** explicitly releases CART reserves; payment reserves require cancel payment attempts or reconciliation.
- **Two cashiers:** second reserve fails `409` while unit `RESERVED`.

**Config:** `retail.cartReservationTtlSeconds` (not a substitute for payment holds).

### 6.3 Invoice and payment (reuse existing)

| Step | Local DB transaction | External |
|------|----------------------|----------|
| Create draft invoice + retail lines | Yes | — |
| Issue invoice | Yes | — |
| `settlePosMixedTender` | Yes, idempotent on `idempotencyKey` | Card terminal / bank evidence |
| Cash drawer CASH_IN | Same txn as cash tender success | — |
| Bank transfer | Pending → manager approve | Human verification |

**Duplicate checkout prevention:**

- Client **required** `idempotencyKey` on mixed settle (already in DTO).
- Server: unique on `Payment.idempotencyKey` + invoice `+` retail finalize idempotency table `RetailSaleFinalization.idempotencyKey`.
- Finalization txn: units `SOLD` only if invoice `paymentStatus` → `PAID` (or policy TBD-014 for partial — **default: no retail release until PAID**).

### 6.4 Payment outcomes

| Outcome | Unit state | Invoice | Drawer |
|---------|------------|---------|--------|
| Cash success | SOLD | PAID | CASH_IN |
| Card declined | RESERVED or VERIFIED | UNPAID/ISSUED | No cash |
| Card timeout | `PAYMENT_IN_PROGRESS` reservation + reconciliation case | UNPAID | No cash; **no auto-release** |
| Bank pending | `PAYMENT_IN_PROGRESS` reservation | UNPAID / partial paid | No cash; hold until approve/reject |
| Bank approved | SOLD | PAID | No cash |
| Mixed: card OK cash OK | SOLD | PAID | CASH portion only |
| Voucher covers full | SOLD | PAID | Zero per D-028 |
| Network retry same idempotency | Replay response | No duplicate | No duplicate |

**External vs DB:** Card/bank confirmation may arrive after HTTP timeout — state machine uses `PaymentAttempt` (existing card flows) + idempotent finalize; **never** double-SOLD on retry.

### 6.5 Cancellation

- Before pay: release reservations, void draft invoice.
- After pay: void blocked if payments confirmed (existing invoice rule) — requires return/refund workflow.

---

## 7. Returns and exchanges (target)

See [RETAIL_BUSINESS_RULES.md](./RETAIL_BUSINESS_RULES.md) §6. Summary:

- Return requires scan of **original** `unitId` linked to issued invoice line.
- Accept → `QUARANTINED`; **physical custody +1**, **available +0**.
- Restock approve → `UNVERIFIED` or `VERIFIED_AVAILABLE` (re-scan policy).
- **Refunds (in scope, Phase 6):** Retail return may post **approved refund** to original tender where supported; cash → drawer **CASH_OUT** with idempotency; card/bank per reversal policy. **No customer credit ledger in v1.**
- **Repo audit:** `payments.service.ts` refunds summary = 0; paid invoice void blocked; drawer classifies `refundOut` by reason string only — **implement** `RetailReturn` + `PaymentReversal` / TASK-009D alignment in Phase 6.
- Exchange: return unit + reserve replacement unit(s); price delta via settlement; refund portion when replacement cheaper.

---

## 8. Inventory and financial integrity controls

| Control | Requirement |
|---------|-------------|
| Duplicate opening | One confirm per product path; idempotent `OpeningStockEntry`; block legacy API when serialized |
| GRN atomicity | Single txn entire header; no partial post |
| Qty → unit migration | No second OPENING_STOCK MOV; idempotent `ProductMigrationBatch`; no duplicate mint |
| Unit cost | `purchaseCostSnapshot` at mint from line/entry cost |
| Exact unit sale | `InvoiceRetailLine.retailInventoryUnitId` unique per sale |
| Drawer idempotency | Reuse payment `idempotencyKey` on cash tenders; refund CASH_OUT linked to return idempotency key |
| Vouchers | D-028 locks; redemption before finalize rules unchanged |
| Unknown payment | `PAYMENT_IN_PROGRESS` hold + reconciliation queue |
| Aggregate MOV | One intake MOV per opening/GRN line; one `RETAIL_SALE` per invoice sale batch |
| On-hand cache | Recompute `currentStock` from custody rule §2.3 in same txn as lifecycle change |
| Excel import | `importRetailStock` blocked in serialized mode; validated import → draft only until confirm |

---

## 8. Integration map (existing code)

| Concern | Integration point |
|---------|-------------------|
| Permissions | `permissions.catalog.ts` + guards |
| Decimal money | Prisma `Decimal` in invoice/payment services |
| Retail section routing | `invoice-billing-section.util.ts`, TASK-007 |
| Vouchers | `vouchers.service.ts` in `settlePosMixedTender` |
| Drawer | `cash-drawer.service.ts` on CASH tender only |
| SKU barcode | `products.service.ts` generate-barcode — parallel to unit service |

---

## 9. Performance

- Index: `RetailInventoryUnit(unitBarcode)` unique, `(productId, lifecycle)`, `(lifecycle, expiresAt)`.
- Barcode lookup: single-row read, no join required for POS.
- Bulk mint: batched INSERT in GRN txn (chunks of 500 if needed).
- Paginate unit lists in UI (50/page).

---

## 10. Feature flags

| Flag | Meaning |
|------|---------|
| `retail.serializedInventoryEnabled` | Global cutover |
| `retail.serializedProductIds[]` | Pilot products (optional) |
| `retail.blockLegacyQtyPos` | Reject qty add in POS |

Store in `SystemSetting` or env + DB mirror for runtime toggle.