# Serialized Retail Units (D-029 Phase 1)

## Status

**Phase 1 — DONE**; **Phase 2** opening/migration in `docs/modules/opening-stock-entries.md` (feature flag default OFF).

## Scope

- `RetailInventoryUnit` + `RetailUnitStatusHistory`
- Lifecycle enum per `docs/retail-pos/RETAIL_TARGET_ARCHITECTURE.md`
- `Product.serializationMode`: `LEGACY_QTY` | `SERIALIZED`
- APIs under `/api/v1/retail-units`
- Permissions: `retail_units.read`, `retail_units.manage`

## Configuration

| Env | Default | Meaning |
|-----|---------|---------|
| `RETAIL_SERIALIZED_INVENTORY_ENABLED` | `false` | Allows `POST /retail-units/mint` |
| `ALLOW_LEGACY_RETAIL_STOCK_IMPORT` | `false` | Blocks `POST /imports/retail-stock` |
| `ALLOW_DIRECT_RETAIL_UNIT_MINT` | `false` | Blocks bypass mint; use opening/migration |

## Endpoints

- `GET /retail-units/lookup?barcode=`
- `GET /retail-units/products/:productId/metrics`
- `POST /retail-units/mint` (flag + permission)
- `POST /retail-units/:id/transition`

## Phase 2 (see opening-stock-entries module)

Opening stock entries API, legacy migration API, UI pages.

## Not yet implemented

GRN, reservations, POS unit scan, refunds, label verification.