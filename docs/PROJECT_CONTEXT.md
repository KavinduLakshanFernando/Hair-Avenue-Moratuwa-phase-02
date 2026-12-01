# Hair Avenue — Project Context

## Goal
Centralized Salon Management System for Gents, Ladies, Weddings and Retail, including services, appointments, customers, POS, payments, cash drawer, section banking/card terminals, suppliers, PO/GRN, quantity-based inventory, employees, reporting, expenses, and a future payroll/commission phase.

## Confirmed operating model
- One salon location initially, one physical POS counter, one physical cash drawer.
- Multiple named cashier accounts, but the cashier who **opens** a daily drawer session is normally the **same** cashier who operates and closes it.
- The opening cashier manually enters that day's opening cash; do not force a carry-forward float.
- Gents, Ladies, Weddings have separately configured bank accounts and card machines.
- Retail remains its own reporting section but uses the bank account/card terminal belonging to one configured parent section: Gents, Ladies or Weddings.
- Cash, card, bank transfer and mixed payments supported.
- Bank-transfer receipt must be verified and approved by an authorized manager with a personal approval PIN; multiple managers may exist.
- POS can find customers by mobile number and register new customers inline.
- Service hierarchy: Section > Category > Service; same names can exist in distinct sections with separate prices.
- Hairdresser is a designation/capability of an Employee, not a separate independent Employee master. Staff can work across sections.
- Future: payroll, commissions, advances, loans, payslips.

## Scope corrections / non-goals
- **NO individual per-unit item tracking**: retail products have product/SKU barcode and stock quantity, not a barcode per physical unit.
- **NO Sales Quotations**.
- No unapproved additional salon-specific modules just because they are common in other products.

## Approved specification
Place the client-approved SRS in `docs/srs/` and reconcile this summary with it before implementing. This summary is meant to help an AI agent navigate, not replace signed customer requirements.
