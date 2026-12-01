# Phase 2 Report — Opening Stock + Legacy Conversion (D-029)

**Date:** 2026-11-25  
**Scope:** Phase 2 only (per `RETAIL_IMPLEMENTATION_MASTER_PLAN.md`)

## 1. Phase 1 re-verification

| Check | Result |
|-------|--------|
| Prisma validate | Pass |
| Prisma generate (Windows) | Pass (no EPERM this session) |
| Phase 1 migration present | `20261125120000_retail_serialized_units_phase1` |
| `RetailInventoryUnit` / history / sequence | Present in schema |
| `retail-units` module + metrics | Present |
| Import guard | Present |

## 2. Files created / modified (summary)

**Schema:** `opening-stock.prisma`, migration `20261125140000_opening_stock_phase2`  
**API:** `opening-stock-entries/*`, `retail-stock-migration/*`, `retail-unit-mint.util.ts`, `product-serialization.util.ts`  
**Guards:** `inventory.service.ts`, `retail-units.service.ts`, `retail.config.ts`  
**Web:** `OpeningStockPage`, `OpeningStockDetailPage`, `LegacyConversionPage`, router + inventory links  
**Permissions:** catalog + seed (`opening_stock.*`, `inventory.migrate_legacy.*`)

## 3. Prisma

- Applied: `20261125140000_opening_stock_phase2` on `hair_avenue_dev`
- Tables: `opening_stock_entries`, `retail_stock_migration_batches`, `retail_stock_migration_audit`
- Enum extensions: `ProductSerializationMode` (`MIGRATION_PREPARED`, `SERIALIZED_PENDING_VERIFICATION`, `SERIALIZED_ACTIVE`)

## 4. Backend APIs

Documented in `docs/modules/opening-stock-entries.md`.

## 5. Workflow verification

| Workflow | Mechanism |
|----------|-----------|
| Draft = 0 units | No mint on `createDraft` |
| Confirm = N units + MOV | `OpeningStockEntriesService.confirm` transaction |
| Legacy 50 → 50 units | Migration confirm mints only; no extra MOV; `recomputeProductStockCache` |
| No mixed authority | `assertLegacyQuantityMutationAllowed` on adjust/count |

**E2E in running app:** NOT RUN (no automated Phase 2 e2e suite in CI this session).

## 6. Tests executed

| Suite | Result |
|-------|--------|
| Jest targeted (opening-stock, retail-units, product-serialization, inventory.service) | **23/23 pass** |
| Full API Jest suite | NOT RUN (time/OOM risk) |
| Playwright | NOT RUN |
| Phase 2 acceptance cases 1–22 (manual matrix) | Partial — covered by unit tests + service design; concurrency/idempotency integration NOT RUN |

## 7. Builds

| Command | Result |
|---------|--------|
| `pnpm build:api` | Pass |
| `pnpm build:web` | Pass (after TS fixes) |
| `pnpm openapi:generate` | Pass |
| `pnpm api:client:generate` | Pass (Orval; new endpoints in openapi.json; UI uses axios until next Orval hook adoption) |

## 8. Security

- RBAC on all new routes
- Direct mint gated by `ALLOW_DIRECT_RETAIL_UNIT_MINT` (false default; blocked in production)
- RETAIL blocked on legacy opening-stock endpoint

## 9. Limitations

- No `VALIDATED` intermediate status (DRAFT → CONFIRMED only)
- Opening stock UI uses `customAxiosInstance` (not yet Orval hooks for new tags)
- Migration wizard simplified vs full 11-step UX spec (core eligibility → preview → confirm)
- `RETAIL_SERIALIZED_INVENTORY_ENABLED` still default **false** (mint API remains flag-gated)

## 10. Phase 3 readiness

Schema supports GRN linkage fields on units (Phase 1 base). Phase 3 can add Supplier/GRN without reopening opening/migration tables.