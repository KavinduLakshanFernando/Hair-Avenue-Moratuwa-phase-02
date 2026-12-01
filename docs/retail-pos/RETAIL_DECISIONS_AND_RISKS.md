# Retail Decisions and Risk Register (Document I)

**Date:** 2026-11-25 (revised — architecture corrections)

---

## 1. Outstanding decisions

| ID | Topic | Decision / default | Approval |
|----|--------|-------------------|----------|
| RD-001 | Approve D-029 | Hybrid serialization | **Owner** |
| RD-002 | SRS FR-INV update | Amend for units | Owner |
| RD-003 | `currentStock` semantics | **Physical custody cache** (§2.3 Doc C) | Architect ✓ |
| RD-004 | TBD-011 COGS | **`purchaseCostSnapshot` per unit** at intake | Finance |
| RD-005 | Verification strictness | **100% scan before sell** | Owner direction ✓ |
| RD-006 | Return window | **Configurable**; **14 days proposed default** | Owner |
| RD-007 | Retail refunds | **In scope Phase 6** — refunds to tender + drawer; not exchange-only | Owner |
| RD-008 | Customer credit | **Excluded v1** | Owner direction ✓ |
| RD-009 | SOLD vs PAID | **SOLD when PAID**; payment reserves until terminal outcome | Owner |
| RD-010 | Label recovery | **Reprint same unit** if identity verified; quarantine + recon if not; **never mint replacement for label only** | Architect ✓ |
| RD-011 | Reservations | **CART** (TTL) vs **PAYMENT_IN_PROGRESS** (no auto-release on timeout) | Architect ✓ |
| RD-012 | Cutover | **Pilot-first** per product; staging rehearsal; no mixed authority | Owner selects pilot SKUs |
| RD-013 | Cart TTL seconds | Default **120** | Ops |

---

## 2. Blockers

| Blocker | Impact | Mitigation |
|---------|--------|------------|
| D-029 not approved | No schema work | Sign-off checklist |
| Refund engine absent in repo | Phase 6 build | Phase 6 in master plan |
| `importRetailStock` | Bad migration data | Doc E + 403 guard |
| No TASK-011 file | GRN scope drift | Phase 3 kickoff |
| Invoice service-only lines | No retail checkout | Phase 5 |

---

## 3. Risk register (updated highlights)

| # | Risk | Prevention | Recovery |
|---|------|------------|----------|
| 4 | Wrong/damaged label | RD-010 reprint workflow | Quarantine + recon, not write-off |
| 14 | Payment timeout releases unit | RD-011 payment reservation | Reconciliation case |
| 5 | Migration / pilot | RD-012 product-level flag; no mixed mode | Roll back product flag |
| 18 | **Auto-release during pending card** | PAYMENT_IN_PROGRESS kind | Manual reconcile |
| 19 | **Label write-off** | Policy forbid mint replacement | Reprint |

---

## 4. Refund / payment audit (repository)

| Area | Finding |
|------|---------|
| `payments.service.ts` | `refunds` hardcoded `0` in settlement summary |
| `invoices.service.ts` | Void blocked when payments confirmed; no retail return path |
| Cash drawer | `refundOut` in session summary via reason classification — **no structured refund API** |
| Vouchers | D-028 — no refund of voucher value |

**Plan:** Phase 6 — `retail-returns` + payment reversal hooks; cash idempotent CASH_OUT; link to `InvoiceRetailLine`.

---

## 5. Approval requirements summary

**Before Phase 1 code:** RD-001, RD-002.

**Before production cutover:** RD-004, RD-006 (config value), RD-009, RD-012 pilot list, migration sign-off (Doc E), UAT (Doc G).

**Architecture corrections (RD-010, RD-011, RD-012 pilot, lifecycle, refunds scope):** documented — **no owner re-approval** unless marked in §2 checklist.