# D-029 — Individual Unit Serialized Retail Inventory

| Field | Value |
|-------|-------|
| **ID** | D-029 |
| **Status** | **Confirmed** — approved 2026-11-25; Phase 1 foundation in progress |
| **Date** | 2026-11-25 |
| **Supersedes (if approved)** | **Partial** supersession of D-007 retail clauses only; D-007 row in `DECISIONS.md` unchanged until explicit approval |
| **Related** | SRS FR-INV-002–010, TASK-010, [RETAIL_TARGET_ARCHITECTURE.md](./RETAIL_TARGET_ARCHITECTURE.md) |

---

## 1. Context

The business requires **one unique internal barcode per physical retail unit**, Code 128, traceable through receive, verify, reserve, sell, return, exchange, and write-off. **Legacy pilot format:** `HA-RU-00000001`. **Approved structured format (2026-11-25 addendum):** `CCCC-BBBB-PPPP-UUUUUU` — see `docs/srs/HAIR_AVENUE_SRS_AMENDMENT_D029_BARCODE_FORMAT.md`. The implemented system (D-007) tracks **SKU + quantity** only.

---

## 2. Decision (proposed)

Adopt a **hybrid model**:

- **Product** remains the SKU master (manufacturer/EAN/catalog barcode optional on `Product.barcode`).
- **Every RETAIL physical unit** is a row in `RetailInventoryUnit` with unique `unitCode` and `unitBarcode` (Code 128).
- **SALON_USE** products remain **quantity-only** (no unit serialization).
- **InventoryMovement** ledger remains for **aggregate audit** and financial trace; **authoritative on-hand for RETAIL** is derived from unit lifecycle counts (see stock accounting in target architecture).

---

## 3. Options considered

| Option | Verdict |
|--------|---------|
| A. Full unit-only (remove `currentStock`) | Rejected — breaks dashboard/legacy APIs; high churn |
| **B. Hybrid SKU + serialized units** | **Selected** — minimal Product master churn, full traceability |
| C. SKU qty + duplicate printed labels | Rejected — does not meet traceability / anti-fraud |

---

## 4. Consequences

### 4.1 Superseded when approved

- D-007: “NO per-physical-unit identifiers” for **RETAIL**
- SRS FR-INV-002, FR-INV-003 (quantity-only retail)
- TASK-010 invariant forbidding per-unit models
- `docs/modules/retail-inventory.md` §1 “strictly forbidden” per-bottle tracking (RETAIL only)

### 4.2 Remains valid

- Append-only movement ledger principle
- Advisory locks, no negative **sellable** availability
- One POS, one cash drawer, mixed tender, bank approval (D-006)
- Voucher rules (D-028)
- Separate product vs service categories
- Phase 1 **SKU** barcode sequence (distinct from unit sequence)

### 4.3 Product SKU vs unit barcode

| Identifier | Purpose | Example |
|----------|---------|---------|
| `Product.sku` | Human catalog code | `RET-0001` |
| `Product.barcode` | Manufacturer or internal **SKU** EAN-13 | `890000100011` |
| `RetailInventoryUnit.unitCode` | Human unit ID | `HA-RU-00000001` |
| `RetailInventoryUnit.unitBarcode` | Code 128 scan at POS | same payload as unit code or encoded form |

POS retail sale **must scan unit barcode**, not increment SKU quantity.

### 4.4 Stock calculation

**Physical custody (on-hand cache):** units in salon custody per lifecycle set in Doc C §2.3 (excludes SOLD, LOST, CONSUMED, WRITTEN_OFF, TRANSFERRED_OUT).  
**Available (sellable):** `VERIFIED_AVAILABLE` only.  
**Label recovery:** damaged/missing label → reprint same unit when identity verified; never auto write-off or mint replacement for label only (RD-010).

### 4.5 Historical movements

- No deletion of existing `InventoryMovement` rows.
- Legacy OPENING_STOCK / ADJUSTMENT rows remain source references for migration-linked units.
- Post-cutover: intake posts **unit mint + optional one aggregate MOV per batch/line**; sales post **per-unit transition to SOLD** + optional aggregate `RETAIL_SALE` MOV.

### 4.6 Migration

- Mint units for existing on-hand qty **without** duplicating OPENING_STOCK movements.
- Fix `importRetailStock`-only stock before migration (reconciliation playbook).

### 4.7 Sales linkage

- Invoice carries `InvoiceRetailLine` (or equivalent) with **immutable snapshots** + `retailInventoryUnitId`.

### 4.8 Financial consistency

- Unit stores `purchaseCostSnapshot` at receipt; invoice line stores selling price snapshot.
- COGS policy follows TBD-011 once approved; until then report with disclaimer.

### 4.9 Module impact

| Module | Impact |
|--------|--------|
| Products | Extend lifecycle API |
| Inventory | Unit mint, reconcile caches |
| Invoicing | New retail line entity |
| POS Web | Unit cart, scan-first |
| Payments | Same settlement; unit finalize after payment rules |
| GRN | New domain |
| Reports | Unit-level + aggregate |
| SALON_USE | No change |

---

## 5. Approval checklist (business owner)

- [ ] Approve D-029 hybrid serialization for RETAIL only
- [ ] Approve SRS amendment (FR-INV-002/003 and exclusions)
- [ ] Approve **pilot-first** migration (RD-012) and verification policy
- [ ] Approve retail **refunds in Phase 6** (no customer credit v1)
- [ ] Sign off TBD-011 direction for unit cost (recommended: **receipt-line cost**)

Upon approval: add row to `docs/DECISIONS.md` as **Confirmed** D-029 and mark D-007 **Superseded (retail portion)** or add cross-reference note—**do not** delete D-007 history.

---

## 6. Implementation status

- Phase 1 (additive schema, lifecycle API, flag default OFF): in progress
- Production flag ON: **not authorized** until pilot cutover (RD-012)