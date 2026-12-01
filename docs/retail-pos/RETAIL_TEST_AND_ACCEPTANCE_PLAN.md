# Retail Test & Acceptance Plan (Document G)

**Date:** 2026-11-25  
**Includes:** Production acceptance matrix (§4)

---

## 1. Test layers

| Layer | Tooling | Scope |
|-------|---------|-------|
| Unit | Jest (`apps/api`) | Lifecycle, barcode, reconcile, idempotency |
| Unit | Vitest (`apps/web`) | Cart unit list, scan handlers |
| E2E API | `inventory.e2e-spec.ts` pattern | Opening, GRN, POS finalize |
| E2E Web | Playwright | POS scan checkout smoke |
| Concurrency | Jest parallel / k6 (optional) | Reserve same unit |
| Hardware | Manual checklist | Thermal printer, USB scanner |

---

## 2. Automated test cases (by domain)

### 2.1 Unit lifecycle

| ID | Test | Assertion |
|----|------|-----------|
| UT-001 | Mint 5 units on opening confirm | 5 rows `CREATED`, MOV +5 once |
| UT-002 | Verify scan | → `VERIFIED_AVAILABLE`, available=5 |
| UT-003 | Reserve unit | → `RESERVED`, available=4 |
| UT-004 | TTL expiry | → `VERIFIED_AVAILABLE` |
| UT-005 | Expired date | sell attempt 400 |

### 2.2 GRN

| ID | Test | Assertion |
|----|------|-----------|
| GRN-001 | Post 3-line GRN | All units or none |
| GRN-002 | Duplicate `postIdempotencyKey` | Same result, no extra units |
| GRN-003 | Invalid line blocks post | 0 new units |

### 2.3 POS / payment

| ID | Test | Assertion |
|----|------|-----------|
| POS-001 | Double settle same key | One payment set |
| POS-002 | Two sessions reserve same unit | Second 409 |
| POS-003 | Finalize idempotent | One SOLD transition |
| POS-004 | Card fail | Units not SOLD; payment reserve or CART release per kind |
| POS-005 | Card timeout | Units stay PAYMENT_IN_PROGRESS; no auto-release |
| LBL-001 | Damaged label, identity known | Reprint same barcode; unit id unchanged |
| LBL-002 | Missing label, identity unknown | QUARANTINED; no new unit mint |

### 2.4 Migration

| ID | Test | Assertion |
|----|------|-----------|
| MIG-001 | Legacy mint | No duplicate OPENING_STOCK |
| MIG-002 | import anomaly SKU | Wizard blocks until fixed |
| MIG-003 | Drift job | Alerts when cache wrong |

---

## 3. Acceptance criteria (program)

- [ ] All P0–P5 automated tests green in CI
- [ ] Manual hardware checklist signed
- [ ] Migration dry-run on staging clone
- [ ] D-029 approved and recorded
- [ ] No `importRetailStock` without MOV in serialized mode

---

## 4. Production acceptance matrix

| # | Scenario | Steps | Expected outcome | Test ID |
|---|----------|-------|------------------|---------|
| 1 | Opening stock, one product | Create entry qty=20, confirm, print, verify 20 | 20 `VERIFIED_AVAILABLE`, MOV +20 once, on-hand=20, available=20 | UT-001, UT-002, UAT-01 |
| 2 | GRN multiple products | GRN 10+5+3, post | 18 units, 3 MOV lines, all-or-nothing | GRN-001, UAT-02 |
| 3 | Excel multi-batch | Import 2 batches same SKU, GRN mode | 2 GRN lines, distinct costs | UAT-03 |
| 4 | Duplicate GRN submit | Repeat post idempotency key | Identical response, 18 units total | GRN-002, UAT-04 |
| 5 | Duplicate opening | Same opening idempotency key | One entry, 20 units | UT-001, UAT-05 |
| 6 | Duplicate opening new key | Second opening same SKU greenfield | 409 blocked | UAT-06 |
| 7 | Two cashiers same unit | Both reserve | One success, one 409 | POS-002, UAT-07 |
| 8 | Card payment fail | Decline at terminal | Invoice unpaid, no SOLD; CART released or payment reserve cleared | POS-004, UAT-08 |
| 9 | Network timeout after pay | Retry same idempotency; payment reserve holds | Single PAID/SOLD; no duplicate drawer; no auto-release | POS-005, UAT-09 |
| 10 | Wrong barcode label | Quarantine; reprint same unit id after verify | UAT-10 |
| 11 | Missing label, identity unknown | QUARANTINED + recon; no mint replacement | UAT-11 |
| 17 | Retail cash refund | Return approved | Idempotent CASH_OUT; no customer credit | Phase 6 |
| 18 | Pilot cutover one SKU | Serialize one product | No mixed qty+units authority | RD-012 |
| 12 | Expired unit | Scan expired | Block sale | UT-005, UAT-12 |
| 13 | Return + quarantine | Return sold unit | On-hand+1, available 0, quarantine state | UAT-13 |
| 14 | Exchange price diff | Return + dearer unit | Settlement charges delta | UAT-14 |
| 15 | Cash drawer reconcile | Retail cash sale + close drawer | Expected cash includes sale; one CASH_IN | UAT-15 |
| 16 | Inventory reconcile | After day sales | on-hand = units; MOV net matches intake−sold aggregates | MIG-003, UAT-16 |

---

## 5. Failure scenario drills

| Scenario | Detection | Recovery |
|----------|-----------|----------|
| Partial GRN (bug) | Unit count ≠ line sum | **Forbidden by design** — tx rollback |
| Duplicate invoice | Unique finalize key | Return idempotent response |
| Payment unknown | Attempt status PENDING | Terminal reconcile job |
| Drift cache | Nightly job | Admin reconcile tool |

---

## 6. Hardware tests

- Code 128 scan from thermal label → lookup &lt;200ms p95
- Reprint legible at 203dpi
- Scanner keyboard wedge into POS input

---

## 7. Definition of Done (testing)

- Matrix rows 1–16 executed on staging with sign-off sheet
- Regression: existing service POS Playwright suite still green