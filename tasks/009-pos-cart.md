# Task Brief: TASK-009A — Service POS Cart, Customer Billing, Appointment-to-Invoice Conversion and Invoice Management

- Status: `DONE_VERIFIED`
- Assigned: Full-Stack Engineer / Database & Financial Systems Architect
- Technology: React + Vite + TypeScript, NestJS, PostgreSQL + Prisma, OpenAPI + Orval, TanStack Query, shadcn/ui.

## Business Invariants & Rules
1. **One Centralized POS:** Single physical POS station shared across all sections; no separate per-section POS applications.
2. **Canonical Sections & Service Catalog:** Service billing operates under `GENTS`, `LADIES`, and `WEDDINGS`. Selection hierarchy: Section -> Category -> Service. Retail selling remains disabled until Inventory module is delivered.
3. **Multi-Section Cart Support:** An invoice can contain service lines from different salon sections. Each line retains its own Section ID. Mixed-section payment allocation policy remains an open decision (TBD-004 / D-015); invoices may be issued without immediate payment collection.
4. **Customer Lookup & Walk-Ins:** Supports mobile number, name, and customer code lookup via Customer Master, shared family phone disambiguation, inline registration, and walk-in/anonymous customers (customer reference is optional).
5. **Hairdresser Attribution & Eligibility:** Each service line snapshots the performing employee. Stylist must be active, have `EmployeeDesignation.canPerformServices = true`, and have an active `EmployeeSectionAssignment` for the service's section.
6. **Immutable Historical Snapshots:** Line items snapshot `serviceCode`, `serviceName`, `unitPrice`, `quantity`, and `lineTotal`. Future price changes or employee designation edits do not alter issued invoices.
7. **Concurrency-Safe Invoice Numbering:** Dedicated PostgreSQL sequence (`invoice_number_seq`) generating sequential numbers (`INV-00001`).
8. **Controlled Invoice Lifecycle:** `DRAFT` -> `ISSUED` (or `VOID`). Invoices are created as `UNPAID`. ISSUED does NOT mean PAID; invoices remain unpaid until payments are posted in future phases. No cash drawer movements are posted during invoice creation/issuance.
9. **Decimal-Safe Calculations:** PostgreSQL `DECIMAL(12, 2)` / Prisma Decimal arithmetic for all financial amounts.
10. **Appointment-to-Invoice Conversion:** Idempotent conversion from eligible appointments into draft invoices without premature appointment completion or double invoicing.
11. **Dynamic RBAC:** 8 permissions registered in permissions catalog under 'POS & Billing' (`pos.access`, `invoices.read`, `invoices.create`, `invoices.update_draft`, `invoices.issue`, `invoices.void`, `invoices.view_history`, `invoices.print`).

## Acceptance Criteria
- [x] Prisma schema created at `apps/api/prisma/schema/invoicing.prisma` with `Invoice`, `InvoiceLine`, and `InvoiceHistory`.
- [x] PostgreSQL migration generated and applied with `invoice_number_seq`.
- [x] 8 RBAC permissions registered in `permissions.catalog.ts` and seeded in `seed.ts`.
- [x] Authoritative NestJS `InvoicesService` and `InvoicesController` implementing draft management, pricing validation, stylist eligibility verification, issuance, voiding with reason, and appointment conversion.
- [x] Comprehensive backend Jest unit (15/15 passed) and PostgreSQL E2E (21/21 passed) test suites passing.
- [x] OpenAPI schema exported and Orval client generated for frontend.
- [x] Frontend React POS workspace (`/pos`) with catalog browser, service cards, active cart, stylist selector, customer lookup, and draft/issue actions.
- [x] Frontend Invoice management (`/invoices`) with searchable table, status filters, printable invoice dialog, void dialog, and audit history.
- [x] Frontend Vitest (7/7 passed) and Playwright smoke tests (1 passed in 4.8s).
- [x] Documentation updated in `docs/modules/pos-invoicing.md`, `docs/PROGRESS.md`, and `docs/reviews/TASK_009A_POS_INVOICING_IMPLEMENTATION_REPORT.md`.
