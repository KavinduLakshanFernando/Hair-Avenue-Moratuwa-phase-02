# Testing Checklist

## General
- Unit tests for pure rules and permission decisions.
- Integration tests against test PostgreSQL for transactional invariants.
- Playwright E2E for the complete high-value user path.
- Test authenticated, unauthorized, duplicate-request, validation-failure and concurrency paths.
- Avoid fragile fixed sleeps; use stable selectors and isolated deterministic fixtures.

## Critical Hair Avenue scenarios
1. A cashier logs in, manually enters opening cash, sells service, collects cash and closes their own drawer with the correct expected balance.
2. Second cashier cannot close someone else's active drawer; logout does not close it.
3. Cash/card/transfer/mixed payment totals reconcile; a bank transfer is pending until independently manager-approved.
4. Unauthorized/non-manager PIN attempt is rejected; approver identity is auditable.
5. Retail is reported as Retail even when funds go to Gents/Ladies/Weddings mapped account.
6. Product barcode resolves a SKU; purchasing adds stock quantity, sale subtracts quantity, and concurrent sales never create negative stock.
7. Partial PO receipt via GRN updates unreceived quantity; retry cannot double-post.
8. Supplier credit invoice and partial settlement leave accurate outstanding amount.
9. Customers can be found by phone or registered inline; employee service history records the actual hairdresser.
10. P&L excludes internal bank transfers and duplicate supplier/expense recognition.

## Completion evidence
Record exact test command, exit code and test file paths in `docs/PROGRESS.md`. If test infrastructure is missing, record as a blocker—not as passed.
