# Retail Database Migration Plan (Document E)

**Status:** PROPOSED — no migrations to run until D-029 approved  
**Date:** 2026-11-25

---

## 1. Objectives

- Introduce serialized units **without** double-counting stock or inventory value.
- Preserve all `InventoryMovement` history.
- Fix unsafe legacy data (`importRetailStock`).
- Support rollback **only** before cutover sales; post-sale rollback is business/legal process.

---

## 2. Preconditions

1. Full PostgreSQL backup + verify restore.
2. D-029 business approval recorded.
3. Inventory reconciliation report exported:
   - Per SKU: `currentStock`, sum of MOV deltas, count of movements.
4. Identify SKUs with **stock but no MOV** (import anomaly).
5. Freeze `POST /imports/retail-stock` in production config.

---

## 3. Schema rollout (additive)

**Phase 1 migration (additive only)** — see `RETAIL_IMPLEMENTATION_MASTER_PLAN.md`:

- Enums: `RetailUnitLifecycle` (full custody model §Doc C)
- Tables: `retail_inventory_units`, `retail_unit_status_history` only
- Sequence: `retail_unit_code_seq`
- Feature flag defaults OFF

**Phase 2+:** `opening_stock_entries`, migration batches.  
**Phase 3+:** suppliers, GRN tables.

**No drops** of `Product.currentStock` in v1.

## 3.1 Controlled pilot-first cutover (RD-012)

**Default:** **not** big-bang all RETAIL SKUs.

| Step | Action |
|------|--------|
| 1 | **Staging:** full migration rehearsal on DB clone |
| 2 | **Reconciliation report** before mint (per SKU: `currentStock`, MOV net, import anomalies) |
| 3 | **Physical count** sign-off for pilot SKUs |
| 4 | **Mint units** for pilot SKUs only; `products.serializationStatus = SERIALIZED` |
| 5 | **Block mixed authority:** serialized SKU cannot accept qty-only opening/adjust/import |
| 6 | Label verify 100% on pilot before POS pilot |
| 7 | Expand pilot list; non-pilot remain legacy qty until migrated **or** frozen |
| 8 | Production: enable flag per product; monitor drift job |

**Recovery:** Disable product serialization flag → stop new unit sales; already-SOLD irreversible. Unsold pilot units can be corrected via authorized recon (not DB reset).

**Rollback (pre-sales):** Delete minted units for product in controlled script after backup; restore `serializationStatus = LEGACY_QTY`.

---

## 4. Legacy data remediation

### 4.1 `importRetailStock` problem

**Evidence:** `apps/api/src/modules/imports/imports.service.ts` lines ~210–236 update/create `currentStock` **without** `InventoryMovement`.

**Remediation playbook:**

| Condition | Action |
|-----------|--------|
| `currentStock > 0` AND `movementCount = 0` | **Anomaly** — manager picks: (a) backfill single `OPENING_STOCK` MOV with reason `Legacy import reconciliation`, then migrate units, or (b) set stock to 0 after physical count |
| `currentStock` matches MOV net | Standard migration mint |
| `currentStock` ≠ MOV net | Physical count wins; adjustment MOV before unit mint |

**Do not** run unit mint until anomalies resolved — prevents duplicate value.

### 4.2 Existing OPENING_STOCK

- Products with prior `OPENING_STOCK` MOV: mint `qty = currentStock` units with status `LEGACY_MIGRATED`, link `migrationSourceMovementId`.
- **Do not** insert second OPENING_STOCK MOV.

### 4.3 Unit mint algorithm (per RETAIL product)

```
physicalQty = reconciled_on_hand_count
FOR i IN 1..physicalQty:
  INSERT RetailInventoryUnit(
    lifecycle = LEGACY_MIGRATED,
    purchaseCostSnapshot = product.costPrice OR last known unit cost from MOV,
    ...
  )
UPDATE product.currentStock = COUNT(units on-hand) // should equal physicalQty
```

**Idempotency:** `ProductMigrationBatch` with unique `productId` — rerun safe.

---

## 5. Physical verification gate

1. Print labels for all `LEGACY_MIGRATED` units.
2. Physical salon count must match system on-hand.
3. Scan verification → `VERIFIED_AVAILABLE`.
4. Unscanned units remain unsellable.

---

## 6. Cutover activation (pilot-first)

1. Enable `retail.serializedInventoryEnabled` **globally** only after pilot success, OR keep global OFF and use **per-product** `serializationStatus = SERIALIZED`.
2. **Never** mixed: same product must not have both qty-only intake and unit mint.
3. Enable `retail.blockLegacyQtyPos` for serialized SKUs.
4. Disable qty-only opening for serialized RETAIL products.
5. Monitor `INVENTORY_DRIFT` 7 days per pilot wave.

---

## 7. Double-count prevention checklist

- [ ] No path updates `currentStock` without unit txn (except SALON_USE)
- [ ] Each mint paired with at most one intake MOV category per event
- [ ] Sales: units SOLD + optional one RETAIL_SALE MOV per invoice
- [ ] importRetailStock disabled or rewritten to opening-entry draft only
- [ ] Nightly job: `currentStock` vs unit count

---

## 8. Partially migrated products

- Flag `products.serializationStatus`: `LEGACY_QTY`, `MIGRATING`, `SERIALIZED`.
- POS: only `SERIALIZED` products accept unit scan; mixed cart blocked during pilot.

---

## 9. Rollback

| Stage | Rollback |
|-------|----------|
| Schema deployed, flag OFF | Safe — ignore unit tables |
| Units minted, not sold | Delete units (dev only); prod requires approved script + backup |
| Units sold | **Irreversible** — forward-only via returns |

**Never:** reset production DB, delete applied migrations, or rewrite historical invoices.

---

## 10. Production migration test plan

1. Clone prod snapshot to staging.
2. Run remediation + mint.
3. Physical mock verify 10% sample SKUs.
4. Simulate POS sale on pilot SKU.
5. Reconcile MOV, units, `currentStock`, drawer.

---

## 11. Irreversible operations

- Assigning `HA-RU-*` codes to real bottles
- Issuing retail invoices with unit links
- `SOLD` transitions
- Posted GRN with supplier liabilities (when AP exists)