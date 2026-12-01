# SRS / D-029 Addendum — Structured Unit Barcode Format

**Date:** 2026-11-25  
**Status:** Approved business requirement (extends D-029; does not replace decision record)

## Format

Physical retail unit barcodes (Code 128 payload) use:

`CATEGORY_CODE-BRAND_CODE-PRODUCT_CODE-UNIT_SEQUENCE`

Example: `0001-0001-0001-000001`

Minimum segment widths: category 4, brand 4, product 4, unit 6. Segments expand as needed (`9999` → `10000`, `999999` → `1000000`).

## Compatibility

- Existing `HA-RU-*` unit identities remain valid for lookup, reprint, and audit.
- New minting uses structured format when category, brand, and product codes are assigned.
- Historical barcodes are never rewritten; classification changes use relational references only.

## Sequences

- Category, brand, and product codes: global PostgreSQL sequences (immutable once assigned).
- Unit sequence: per-product `product_unit_sequences` counter (atomic increment; no COUNT/MAX).

## Related implementation

Migration `20261125160000_structured_barcodes`; `RetailBarcodeIdentityService`; opening stock, quick receive, legacy migration.