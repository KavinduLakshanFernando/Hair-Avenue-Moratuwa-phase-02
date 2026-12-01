# Hair Avenue — Business Rules (Agent Quick Reference)

This is a concise implementation guide. The approved client SRS governs scope; resolve conflicting requirements before coding.

## Core salon
1. Business sections: Gents, Ladies, Weddings, Retail.
2. Service hierarchy: Section -> Category -> Service; Gents Hair Cut and Ladies Hair Cut are independent service records and can have different prices.
3. Employees can work across multiple sections; Hairdresser is an Employee designation, not a separate Employee Master.
4. Customer lookup by normalized phone at POS; allow inline new-customer registration without unintended duplicates.

## POS and cashier
5. One physical cashier point and one cash drawer at initial deployment.
6. Only one active daily drawer session; opening cashier owns the session and must normally close it.
7. Opening cash is **manual** and may vary per day; do not enforce fixed float or automatic previous close carry-forward.
8. Cash movements change expected drawer balance; card and bank-transfer sales do not.
9. Cashier logout does not silently close the drawer.
10. Emergency close/override requires explicit high-level permission, reason and audit record.
11. Mixed payments are supported; invoice isn't fully paid while required bank transfers remain unverified.

## Section banking/card
12. Gents, Ladies and Weddings have their own configurable bank accounts and card terminals.
13. Retail reports separately; financial collection is mapped to one selected parent section's account/terminal.
14. Store actual destination bank/terminal used on each transaction; changing mapping must not rewrite historic references.
15. Card terminal auto-integration is conditional on confirmed provider compatibility. Don't fabricate terminal SDKs or payment success.
16. Mixed-section invoice settlement strategy is an **open decision**; do not silently pick a policy.

## Bank-transfer approval
17. Bank-transfer entry alone is pending/unverified, NOT proof of bank credit.
18. An authorized manager must independently verify credit and approve/reject using their personal PIN.
19. Multiple managers can have distinct PINs; record approver identity, time, outcome and remarks.
20. Store PIN hashes; rate-limit attempts; never log PINs.

## Retail and purchasing
21. Inventory is **SKU/product + quantity**, not per-physical-item IDs.
22. Product-level barcode identifies the SKU; POS sells a quantity and decrements its available stock safely.
23. Suppliers, Purchase Orders, partial Goods Received Notes and supplier payments/credit are in scope.
24. Confirmed GRN increments product quantities exactly once; retries must not double receive stock.
25. Supplier liabilities, payments and bank/cash movements are distinct events; avoid expense double-counting.
26. Sales Quotations are excluded.

## Future payroll
27. Payroll uses Employee records (not duplicate Hairdresser records).
28. Future scope: commissions, salary runs, advances, employee loans and payslips.
29. Approved payroll history and adjustments must remain auditable. Commission calculation policy remains to be confirmed.

## Security/correctness
30. Server checks permissions; frontend-only access checks are insufficient.
31. Every monetary/stock movement and sensitive approval is traceable.
32. Don't overwrite finalized financial records invisibly; use controlled reversals/corrections.
