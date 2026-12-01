# SRS Amendment D-029 — Serialized RETAIL Inventory

| Field | Value |
|-------|-------|
| **Status** | **Approved** |
| **Approved by** | Business owner |
| **Approval date** | 2026-11-25 |
| **Authority** | Supersedes SRS §4.11 / FR-INV-002–003 and related POS/GRN clauses for **RETAIL** only |

---

## Approved business rules (owner sign-off)

- Hybrid SKU Product Master + 100% serialized **RETAIL** physical units.
- One unique Code 128 barcode per physical retail unit (`HA-RU-*`).
- Opening Stock: one product per entry; GRN: multiple products and batches.
- Unit-level receiving cost snapshot for v1 COGS.
- Mandatory physical verification before sale.
- Physical on-hand and available stock tracked separately.
- Unit `SOLD` only after confirmed successful settlement; payment-in-progress holds until resolved.
- Damaged labels: reprint same unit barcode when identity verified.
- Pilot-first migration with reconciliation.
- Configurable return window (default 14 days).
- Authorized retail refunds in Phase 6; **no customer credit** in Retail v1.
- Legacy `importRetailStock` restricted until safe replacement.

---

## Amended requirements (summary)

See planning gate document `docs/retail-pos/RETAIL_BUSINESS_SIGNOFF_CHECKLIST.md` and `D-029-SERIALIZED-RETAIL-INVENTORY.md`.

| ID | Amended intent |
|----|----------------|
| FR-INV-002 | RETAIL: serialized units; SALON_USE: quantity |
| FR-INV-003 | POS scans resolve one unit per scan |
| FR-INV-009 | Unique Code 128 labels per unit |
| FR-INV-010 | Batch/expiry per unit or intake line |
| FR-INV-011 | Verification before sellable |
| FR-INV-012 | Purchase cost snapshot per unit |
| FR-POS-002 / FR-POS-010 | One invoice line per serialized unit sold |
| FR-PRC-006 | GRN creates one unit per qty; all-or-nothing post |

§1.3 exclusion for per-unit retail identifiers is **withdrawn for RETAIL** upon this amendment.

---

## Historical baseline

Prior SRS v2.0 quantity-only retail text remains in git history. Implementation follows this amendment + D-029.