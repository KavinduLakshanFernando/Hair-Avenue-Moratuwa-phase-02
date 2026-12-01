# Phase 1 — Serialized Retail Units Implementation Report

**Date:** 2026-11-25  
**Decision:** D-029 **Confirmed** (owner approval recorded)  
**Migration:** `20261125120000_retail_serialized_units_phase1` (additive)

---

## Scope delivered

| Item | Status |
|------|--------|
| `RetailInventoryUnit`, `RetailUnitStatusHistory` | Done |
| `RetailUnitLifecycle` + `ProductSerializationMode` enums | Done |
| `retail_unit_code_seq` (HA-RU-XXXXXXXX) | Done |
| `RETAIL_SERIALIZED_INVENTORY_ENABLED` default false | Done |
| `retail-units` module (lookup, metrics, mint, transition) | Done |
| Custody vs available metrics | Done |
| `serializationMode` on Product + DTOs | Done |
| Stock lifecycle API extended | Done |
| Permissions `retail_units.read/manage` + seed | Done |
| Legacy `importRetailStock` guard | Done |
| SRS amendment doc + D-007 partial supersession note | Done |

---

## Verification

| Check | Result |
|-------|--------|
| `npx prisma validate` | Pass |
| `npx prisma migrate deploy` (dev) | Applied migration 20261125120000 |
| `npm run build` (apps/api) | Pass |
| Jest (Phase 1 specs, 5 suites) | **20/20 passed** |
| `npm run openapi:generate` | Pass |
| `npm run api:client:generate` (web) | Run in session (see PROGRESS) |
| Prisma `generate` | EPERM on Windows DLL rename (client may already exist); migrate applied OK |

---

## API surface (new)

- `GET /api/v1/retail-units/lookup?barcode=`
- `GET /api/v1/retail-units/products/:productId/metrics`
- `POST /api/v1/retail-units/mint` (flag + permission)
- `POST /api/v1/retail-units/:id/transition`

---

## Limitations (Phase 2+)

- No Opening Stock entry, GRN, reservations, POS, refunds, migration wizard
- Mint gated by env flag (pilot only)
- Production must keep `RETAIL_SERIALIZED_INVENTORY_ENABLED=false` until pilot cutover
- Legacy qty products unchanged until units minted