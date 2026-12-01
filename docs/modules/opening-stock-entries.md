# Opening Stock Entries & Legacy Migration (D-029 Phase 2)

## Status

**Phase 2 — DONE_VERIFIED** (dev DB; production serialized flag remains OFF).

## Opening stock (greenfield RETAIL)

- One product per `OpeningStockEntry`
- `DRAFT` → `CONFIRMED` (no `VALIDATED` state in schema v1)
- Draft creates zero `RetailInventoryUnit` rows
- Confirm (transaction): `OPENING_STOCK` movement + mint N units + `SERIALIZED_PENDING_VERIFICATION` + stock cache recompute
- Legacy `POST /inventory/opening-stock` rejects `ProductType.RETAIL`

### API

| Method | Path | Permission |
|--------|------|------------|
| GET | `/api/v1/opening-stock-entries` | `opening_stock.read` |
| GET | `/api/v1/opening-stock-entries/:id` | `opening_stock.read` |
| POST | `/api/v1/opening-stock-entries` | `opening_stock.create` |
| POST | `/api/v1/opening-stock-entries/:id/confirm` | `opening_stock.confirm` |

## Legacy conversion

- Preview batch records physical count (must match `Product.currentStock`)
- Confirm mints units **without** a second opening movement
- Product moves `LEGACY_QTY` → `MIGRATION_PREPARED` → `SERIALIZED_PENDING_VERIFICATION`

### API

| Method | Path | Permission |
|--------|------|------------|
| GET | `/api/v1/retail-stock-migration/eligibility/:productId` | `inventory.migrate_legacy.preview` |
| POST | `/api/v1/retail-stock-migration/preview` | `inventory.migrate_legacy.preview` |
| GET | `/api/v1/retail-stock-migration/batches/:id` | `inventory.migrate_legacy.preview` |
| POST | `/api/v1/retail-stock-migration/batches/:id/confirm` | `inventory.migrate_legacy.execute` |

## UI

- `/inventory/opening-stock` — list, draft, confirm
- `/inventory/opening-stock/:id` — detail + units
- `/inventory/legacy-conversion` — wizard

## Guards

- Serialized authority blocks legacy adjust/stock-count (`assertLegacyQuantityMutationAllowed`)
- `POST /retail-units/mint` requires `ALLOW_DIRECT_RETAIL_UNIT_MINT` (never in production)

## Migration

`20261125140000_opening_stock_phase2`

## Not in Phase 2

GRN, label print/verify, POS, returns, reporting dashboard.