# Retail Business Rules & Edge Cases (Document F)

**Status:** PROPOSED (D-029)  
**Date:** 2026-11-25  
**Companion:** [RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md)

---

## 1. Scope

Rules apply to `productType = RETAIL` after serialized cutover unless noted. **SALON_USE** keeps TASK-010 quantity rules.

---

## 2. Stock metrics (operational)

See [RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md) §2.2–2.3 for full custody vs sellable vs valuation.

| Metric | Definition | Staff-facing label |
|--------|------------|-------------------|
| Physical on-hand (custody) | `UNVERIFIED`, `VERIFIED_AVAILABLE`, `RESERVED`, `QUARANTINED`, `DAMAGED`, `EXPIRED` | “Units in salon” |
| Available | `VERIFIED_AVAILABLE`, not expired, active product | “Ready to sell” |
| Reserved | `RESERVED` (cart or payment-in-progress) | “Held” |
| Unverified | `UNVERIFIED` | “Awaiting verify” |
| Quarantined | `QUARANTINED` | “Quarantine” |

**Excluded from physical custody:** `SOLD`, `LOST`, `CONSUMED`, `WRITTEN_OFF`, `TRANSFERRED_OUT`.

**`Product.currentStock`:** physical custody cache — never authorizes POS alone.

**Edge:** Expiry job: `VERIFIED_AVAILABLE` with past `expiryDate` → `EXPIRED` (still in custody until disposed).

---

## 3. Opening Stock

1. **One product per entry** — no multi-SKU opening document.
2. Draft may be saved with qty, cost, optional expiry, reason.
3. **Confirm** mints N units, one `OPENING_STOCK` MOV +N (unless migration link).
4. Units start `CREATED` → print → `PENDING_VERIFICATION` → verify → `VERIFIED_AVAILABLE`.
5. **Duplicate opening:** For greenfield SKU with `movementCount > 0`, block (existing rule). For migration, use **Legacy Conversion Wizard** only.
6. **Idempotency:** Same `idempotencyKey` returns same entry; no duplicate units.

**Excel import (opening mode):** Each row → separate opening entry; preview errors per row; confirm per batch or per file policy (default: **confirm entire validated batch** in one txn per entry, not one txn for whole file).

---

## 4. GRN

1. Draft GRN: supplier required, ≥1 line, qty integers > 0.
2. Same product on multiple lines: allowed (batch, cost, expiry differ).
3. **Post** is all-or-nothing; partial post **forbidden**.
4. Posted GRN immutable; reversal via supplier return / adjustment workflow (future).
5. Units inherit line `unitCost`, `batchCode`, `expiryDate`.
6. **Duplicate GRN post:** second call with same `postIdempotencyKey` → idempotent replay.

---

## 5. Barcodes

| Type | Format | Assignment |
|------|--------|------------|
| SKU / manufacturer | EAN-13 or printable ASCII on `Product.barcode` | `POST generate-barcode` or manual |
| Unit internal | `HA-RU-{8d}` | `retail_unit_code_seq` at mint |
| Code 128 payload | Unit code or prefixed string | Encode in print service |

**Rules:**

- Unit barcode globally unique.
- Reprint does **not** change identity or cost snapshot.
- **Label verification** mandatory before sell (default **ON**).
- **Damaged/missing label:** reprint same barcode when identity verified; if identity unknown → `QUARANTINED` + physical stock recon — **do not write off or mint replacement unit for label only** (RD-010).
- Wrong label on product: quarantine, investigate, reprint for **same unit id**.

**Label content (40×25 or 50×30 mm):** Hair Avenue, product name, unit barcode, human unit code, selling price (optional).

---

## 6. Retail POS selling

1. Cashier scans **unit** barcode (not SKU) for each physical item.
2. Duplicate scan same unit in cart: reject.
3. Cannot sell: `SOLD`, unverified, `EXPIRED`, `DAMAGED`, `QUARANTINE`, other cashier’s `RESERVED`.
4. Cart may **display** grouped SKU lines but backend stores `unitIds[]` per group.
5. Discount/tax: follow existing invoice rules when extended to retail lines.
6. Customer phone lookup: optional, same as services.

---

## 7. Payments

- Reuse `POST /payments/mixed-settle` with required `idempotencyKey`.
- Retail bills route to Retail parent section (TASK-007).
- Cash hits active drawer session only.
- Bank transfer: pending until manager PIN; units remain **`PAYMENT_IN_PROGRESS` reservation** until approve/reject (RD-011).
- Card/network timeout: **no automatic release**; reconciliation required.
- Vouchers: D-028 — multiple vouchers, forfeiture, no partial voucher balance.
- **TBD-014 default for retail:** Stock/units finalize to `SOLD` only when `invoice.paymentStatus = PAID`.

---

## 8. Returns and exchanges

### 8.1 Return eligibility

- Invoice must be `ISSUED`/`PAID`, within return window (**configurable**; **14 days proposed default** — owner sets `retail.returnWindowDays`).
- Scanned unit must match `InvoiceRetailLine.retailInventoryUnitId`.
- Reason required.

### 8.2 Physical and available stock on return

| Action | Physical on-hand | Available |
|--------|------------------|-----------|
| Return accepted (inspection pending) | +1 | 0 |
| Restock approved | unchanged | +1 |
| Damaged / write-off | −1 at write-off | 0 |

### 8.3 Refunds (in scope — Phase 6)

**Current repo:** No dedicated refund API; `payments.service.ts` refunds summary = 0; paid invoice void blocked (`invoices.service.ts`).

**Target (RD-007):**

- Retail return with refund eligibility posts **`RetailReturn`** linked to unit + invoice line.
- Refund to **original tender** where supported (cash → idempotent drawer CASH_OUT; card/bank per reversal/workflow).
- Align with or extend **TASK-009D** (payment reversal) — not exchange-only restriction.
- **Customer credit:** excluded v1 (RD-008).
- Partial refund for exchange price delta when replacement is cheaper.

**Implementation phase:** 6 (see `RETAIL_IMPLEMENTATION_MASTER_PLAN.md`).

### 8.4 Exchanges

| Scenario | Handling |
|----------|----------|
| Equal value | Return unit + sell replacement unit(s), zero settlement |
| Replacement more expensive | Customer pays delta via mixed settle |
| Replacement cheaper | Refund delta per MVP refund policy |
| Partial exchange | Some lines return, some new sales — multiple unit ops |

### 8.5 `SALE_RETURN` movement

- Emit aggregate `+1` MOV when unit restocked to `VERIFIED_AVAILABLE`, not when merely quarantined.
- Do not use `SALE_RETURN` for quarantine intake only.

---

## 9. Stock adjustments (retail)

- **Missing stock:** Unit `WRITTEN_OFF` + `ADJUSTMENT_OUT` MOV.
- **Damaged:** `DAMAGED` → approve `WRITTEN_OFF`.
- **Salon consumption (RETAIL product sold internally):** Prefer `SALON_CONSUMPTION` or internal issue workflow — **default:** prohibit RETAIL serialized units for backbar; use SALON_USE products.
- **Count reconciliation:** Compare physical count to unit list; variance resolves per-unit status adjustments, not arbitrary `currentStock` edit.

---

## 10. Excel import

**Template columns (recommended):**

`SKU`, `ProductName`, `CategoryName`, `ImportMode`, `Quantity`, `PurchaseCost`, `SellingPrice`, `SupplierCode`, `BatchCode`, `ExpiryDate`, `ManufacturerBarcode`, `GrnReference`, `Reason`

**Behaviors:**

| Case | Rule |
|------|------|
| Duplicate SKU in file | Row error unless same GRN batch merge rule |
| Unknown SKU | Error or `products.create` if permitted |
| Duplicate file hash | Warn; require manager override |
| Partial validation failure | No confirm; fix file |
| OPENING_STOCK mode | One entry per row |
| GRN mode | Group rows by `GrnReference` |

**Legacy endpoint:** `POST /imports/retail-stock` **disabled** in serialized mode (see migration plan).

---

## 11. Accounting assumptions (need approval)

- COGS per unit = `purchaseCostSnapshot` at sale time.
- Invoice line price snapshot unchanged by later price lists.
- Discounts reduce revenue; unit cost unchanged.
- Tax: existing invoice tax fields apply when implemented for retail.