# Approved customer SRS

The current authoritative, customer-approved specification is present in this directory:
- **`HAIR_AVENUE_SRS.md`** (Version 2.0 - Consolidated Working Baseline).

All implementation tasks, acceptance criteria, and system behaviors must strictly align with this document.

Known superseding requirements:
- Retail must use SKU/product + quantity-based stock and product-level barcode, NOT stable item-per-unit identifiers.
- Sales Quotations are excluded.
- Gents/Ladies/Weddings have separate financial account/terminal assignments; Retail maps to one parent section.

If an older PDF still says 'one unique physical inventory item per bottle', treat it as obsolete and request an updated approved SRS. Never silently restore that behavior.
