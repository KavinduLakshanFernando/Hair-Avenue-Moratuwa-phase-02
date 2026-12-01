---
trigger: model_decision
description: "Apply when changing POS, invoice payments, cash drawer, section bank/card routing, bank transfer manager approval, stock quantities, supplier payables, or payroll financial logic."
---
# Financial and Stock Integrity Rules

- PostgreSQL is authoritative for money, invoice payment state, cash drawer sessions and product stock quantities.
- A bank transfer is PENDING until authorized human manager verification and personal PIN approval.
- One daily drawer session at a time; opening cashier normally closes it; opening float is user-entered.
- Section bank and terminal mapping: Gents/Ladies/Weddings separate, Retail assigned to a chosen parent financial section. Persist the actual destination used for historical payments.
- Never treat internal cash/bank transfers as sales revenue.
- Use product SKU stock quantities only: no unit-per-bottle IDs/barcodes.
- Make stock decrements atomic and reject insufficient availability; confirmed GRN posting must be idempotent.
- Do not guess unresolved allocation rules for invoices containing several payment sections.
- Require audit events and safe correction paths rather than mutating finalized records invisibly.
