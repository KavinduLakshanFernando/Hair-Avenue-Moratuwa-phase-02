# Retail POS — Business Owner Sign-Off Checklist

**Date:** 2026-11-25 (revised after architecture corrections)  
**D-029 status:** **Confirmed** 2026-11-25 (owner approval recorded in `docs/DECISIONS.md`).

---

## 1. Architecture decisions ready for approval

These align with stated business direction and corrected planning docs (A–I). Owner signature confirms authorization to **plan implementation**; Phase 1 still requires §4 blockers cleared.

| # | Decision | Document reference |
|---|----------|-------------------|
| A1 | Hybrid Product SKU master + **100% serialized RETAIL units** (Code 128) | D-029 |
| A2 | Unit rows are **inventory authority**; `Product.currentStock` = **physical custody cache** | RETAIL_TARGET_ARCHITECTURE §2 |
| A3 | **Available** (sellable) is separate from physical on-hand; POS uses available only | RETAIL_TARGET_ARCHITECTURE §2.3 |
| A4 | **Per-unit `purchaseCostSnapshot`** at intake for COGS | D-029, Doc F |
| A5 | **Mandatory verification** before sell | RD-005 |
| A6 | Opening Stock: **one product per entry**; GRN: **multi-product, all-or-nothing post** | Doc C §3–4 |
| A7 | Reuse existing **POS, payments, drawer, vouchers, RBAC** — no parallel checkout | Doc D |
| A8 | **No customer credit** in Retail v1 | RD-008 |
| A9 | **Label damage ≠ write-off**: reprint same unit identity when verified; quarantine if identity unknown | RD-010 |
| A10 | **Two reservation modes**: cart TTL vs payment-in-progress hold until terminal outcome | RD-011 |
| A11 | **Pilot-first cutover** per product; no mixed authority on same SKU | RD-012 |
| A12 | **Retail refunds** in scope (Phase 6); not exchange-only | RD-007 |

**Owner approval (D-029):**  
Name: _______________  Signature: _______________  Date: _______________

---

## 2. Remaining business policy decisions (owner)

| ID | Topic | Proposed default (requires sign-off) |
|----|--------|--------------------------------------|
| RD-002 | SRS Amendment D-029 | Approve amendment pack |
| RD-004 | TBD-011 vs unit snapshot | **Unit receipt cost** is v1 COGS; aggregate TBD-011 disclaimer until finance policy |
| RD-006 | Return window | **14 days** — **configurable** system setting; default until owner sets |
| RD-009 | Unit `SOLD` timing | **Only when invoice `PAID`**; pending bank/card holds **payment reservation** |
| RD-012 pilot | Which SKUs first | Owner supplies pilot list after staging rehearsal |

---

## 3. Technical implementation details (no owner approval required)

Implemented per docs by engineering after §1–2 gates:

- Prisma additive schema, `retail_unit_code_seq`, feature flags default OFF
- Advisory locks, idempotency keys (opening, GRN, settle, finalize)
- `RetailUnitReservation` with `kind = CART | PAYMENT_IN_PROGRESS`
- Payment-unknown reconciliation queue (card/bank)
- Nightly `INVENTORY_DRIFT` job
- `POST /imports/retail-stock` 403 guard when serialized mode
- OpenAPI/Orval regen per phase

---

## 4. Phase 1 blockers (must be clear before coding)

| Blocker | Owner action |
|---------|----------------|
| D-029 not **Confirmed** in `DECISIONS.md` | Sign §1 |
| SRS amendment not approved | Sign RD-002 |
| `importRetailStock` remediation acknowledged | Ops: no prod import until guard |

---

## 5. Later-phase blockers

| Phase | Blocker |
|-------|---------|
| 2 | Legacy recon sign-off (Doc E) |
| 3 | Supplier master scope; TASK-011 brief |
| 5 | RD-009 signed; reservation/payment spec |
| 6 | Return window config value; refund tender rules |
| 7 | Pilot SKU list; physical count sign-off; production cutover window |

---

## 6. Phase 1 — exact scope and acceptance criteria

**Scope (in):**

1. Additive migration: `RetailInventoryUnit`, `RetailUnitStatusHistory`, lifecycle enum (full set per Doc C §2.2), `retail_unit_code_seq`.
2. Feature flag `retail.serializedInventoryEnabled` default **false**.
3. `retail-units` module: test/mint API (flag-gated), `GET /retail-units/lookup?barcode=`, lifecycle transitions with **custody/on-hand cache** rules.
4. Product DTO: `physicalOnHand`, `availableStock` (computed).
5. Adapt `GET /products/:id/stock-lifecycle`; **retain** `POST .../generate-barcode`.
6. Permissions: `retail_units.read`, `retail_units.manage` (+ seed).
7. Tests: lifecycle, custody counts, lookup, concurrent transition, cache reconcile.
8. OpenAPI + Orval.
9. **Spec-only in checklist:** `importRetailStock` guard (may ship in 1.1 after D-029).

**Scope (out):** Opening/GRN, reservations, POS, invoices, refunds, migration wizard, cutover.

**Acceptance criteria:**

- [ ] Mint units in **dev/test** only with flag ON; `currentStock` = custody count per Doc C.
- [ ] `availableStock` excludes UNVERIFIED, RESERVED, quarantine, damaged, expired.
- [ ] Unique `unitBarcode` enforced.
- [ ] Jest unit + e2e lookup green; builds pass.
- [ ] No production flag ON; D-007 behavior unchanged in prod.

**Do not start Phase 1 automatically** — confirm §4 first.