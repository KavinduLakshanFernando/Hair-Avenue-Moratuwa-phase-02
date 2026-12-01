# Task Brief: TASK-009B — Cash, Card & Multi-Tender Payment Settlement

- Status: `DONE_VERIFIED`
- Assigned: Senior Full-Stack Engineer, Financial Systems Architect, Database Engineer & Security Engineer
- Technology: React + Vite + TypeScript, NestJS, PostgreSQL + Prisma, OpenAPI + Orval, TanStack Query, shadcn/ui.

## Business Invariants & Rules
1. **Authoritative Financial Calculations:** PostgreSQL `DECIMAL(12, 2)` / Prisma Decimal arithmetic for all financial amounts (paid amount, remaining balance, change returned). No floating point arithmetic.
2. **Payment Allocation Invariant:** Total confirmed payments must not exceed total invoice bill: $\text{Paid} = \sum \text{Confirmed Payments}$, $\text{Outstanding} = \text{Invoice Total} - \text{Paid}$.
3. **Multi-Tender Settlement:** Supports partial payments and split tenders (`CASH` and `CARD`). `BANK_TRANSFER` is strictly rejected (reserved for TASK-009C with Manager Approval).
4. **Physical Cash Drawer Integration:**
   - Cash payments require an active session on the singleton physical cash drawer (`MAIN`).
   - Change calculation: When customer tenders more than the applied cash amount, the applied amount is recorded as transactional `CASH_IN` movement with `sourceType: 'POS_RECEIPT'`. Tendered amount and change are snapshotted on the payment record for audit and receipt printing.
5. **Card Terminal Attestation & Decoupling:**
   - Card payments require an active terminal assigned to the invoice's canonical section.
   - Decoupled from cash drawer: Card payments do not create cash movements or modify drawer balances.
   - Cashier enters terminal machine slip reference (`terminalTxnRef`) and optional authorization code upon slip verification.
   - PENDING -> CONFIRMED / CANCELLED lifecycle: Unconfirmed pending card payments can be cancelled to unblock the invoice.
6. **Zero-Trust Cardholder Security:** Never store PAN, CVV, or card PIN. Only optional safe masked last 4 digits are accepted for customer receipt printing.
7. **Mixed-Section Handling (TBD-004 / D-015):** Checkout settlement for multi-section invoices is blocked with an explanatory warning banner and `422 Unprocessable Entity` pending human business decision sign-off.
8. **Sequential Official Receipts:** Sequential numbering (`REC-00001`) via PostgreSQL sequence `receipt_number_seq` with immutable JSON line snapshots, customer attribution, payment breakdown, and print-ready format.
9. **Concurrency & Race Condition Protection:** Transactional advisory locking (`pg_advisory_xact_lock`) on invoice ID during settlement to eliminate concurrent payment over-allocation races.
10. **Void Protection:** Invoices with confirmed payments (`paidAmount > 0`) cannot be voided directly; refund workflow is required.
11. **Dynamic RBAC:** 7 permissions registered in permissions catalog under `'Payments & Settlement'` (`payments.read`, `payments.collect_cash`, `payments.initiate_card`, `payments.confirm_card`, `payments.view_receipts`, `payments.print_receipts`, `payments.view_history`).

## Acceptance Criteria
- [x] Prisma schema created at `apps/api/prisma/schema/payments.prisma` with `Payment` and `PaymentReceipt` models and `PaymentMethod`, `PaymentStatus` enums.
- [x] Reciprocal relations configured in `invoicing.prisma`, `cash-drawer.prisma`, `banking-payment-routing.prisma`, `auth.prisma`, and `sections-services.prisma`.
- [x] PostgreSQL migration generated and applied with sequences `payment_number_seq` and `receipt_number_seq`.
- [x] 7 RBAC permissions registered in `permissions.catalog.ts` and seeded in `seed.ts`.
- [x] Authoritative NestJS `PaymentsService` and `PaymentsController` implementing cash collection, card initiation/confirmation/cancellation, balance calculation, receipt generation, and transactional advisory locking.
- [x] Integration with `CashDrawerService` posting transactional `CASH_IN` movements.
- [x] Protection in `InvoicesService.voidInvoice` rejecting voiding of invoices with payments.
- [x] OpenAPI schema exported and Orval client generated.
- [x] Frontend React components in `apps/web/src/features/payments/`:
  - `PaymentModal.tsx` (Cash tender with change calculation, Card tender with terminal selector and slip ref entry, Split tender breakdown table, Mixed-section warning banner).
  - `PaymentReceiptDialog.tsx` (Print-ready official receipt slip).
- [x] Integration in `InvoicesPage.tsx` and `POSPage.tsx`.
- [x] Comprehensive backend Jest unit (184/184 passed) and PostgreSQL E2E (153/153 passed) tests.
- [x] Frontend Vitest (60/60 passed) and Playwright browser smoke tests (10/10 passed).
- [x] Documentation updated in `docs/modules/payments.md`, `docs/reviews/TASK_009B_PAYMENTS_IMPLEMENTATION_REPORT.md`, `docs/PROGRESS.md`, and `tasks/009b-payments.md`.

