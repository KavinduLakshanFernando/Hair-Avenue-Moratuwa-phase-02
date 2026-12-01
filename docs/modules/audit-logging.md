# Audit logging — system-wide policy

**Status:** Active (2026-11-30)

Hair Avenue uses **two complementary audit layers**:

| Layer | Store | Purpose |
|-------|--------|---------|
| **Domain audit** | `security_audit_events` via `AuditService.logEvent()` | Rich business actions (payment confirmed, invoice voided, drawer opened) with structured `details`. |
| **Domain-specific ledgers** | e.g. `voucher_audit_events`, `retail_stock_migration_audit`, inventory movement rows | Entity lifecycle history optimized for that module’s UI. |
| **HTTP mutation audit** | `security_audit_events` via `HttpMutationAuditInterceptor` | Safety net: every authenticated `POST`/`PUT`/`PATCH`/`DELETE` is logged with route + actor (no request body; secrets never stored). |

## Viewing audit trail

- **Admin API:** `GET /api/v1/audit/security-events` — requires `audit.read` (alias `audit:read`).
- Module UIs may also show scoped history (invoices, vouchers, cash drawer movements).

## Implementation rules for new features

1. **Financial / stock / identity changes** — always call `AuditService.logEvent()` in the domain service **inside the same transaction** when the business record is committed (or immediately after successful commit).
2. **Never log** passwords, PINs, refresh tokens, card PAN/CVV, or full bank account numbers (`AuditService` redacts common sensitive keys).
3. **Failures** — log `status: 'FAILURE'` for security-sensitive flows (auth, manager PIN, payment confirmation) where already implemented.
4. **Idempotent retries** — audit once per successful outcome, not per HTTP retry.
5. Opt out of HTTP layer only with `@SkipMutationAudit()` on health/high-volume read-only probes.

## Module coverage (domain `logEvent`)

| Area | Service audit | Notes |
|------|---------------|--------|
| Auth, users, roles | Yes | Login, lockout, role changes |
| POS / invoices / payments | Yes | Issue, void, card/bank/cash |
| Cash drawer | Yes | Open, close, movements, card reconciliation |
| Customers, appointments | Yes | CRUD + lookup events |
| Employees, sections, services | Yes | Master data |
| Retail / GRN / suppliers | Yes | Stock and purchasing |
| Vouchers | Yes | `VoucherAuditEvent` + security events |
| Expenses | Yes | Category + expense created (2026-11-30) |
| Retail units (serialized) | Partial | Lifecycle via unit history tables; add `logEvent` on status adjustments as needed |
| Imports, SMS, dashboard, customer-display | HTTP layer only | Add domain events when mutations become business-critical |

## HTTP interceptor

- Registered globally in `AppModule` (`HttpMutationAuditInterceptor`).
- Skips: `GET`, public routes, `/health`, `/api/docs`.
- Action format: `API_POST_CASH_DRAWER_OPEN` (method + normalized path; UUIDs → `:id`).

## Remaining work (optional)

- Admin UI filters: domain vs `API_*` actions.
- Retail unit status adjustment explicit `logEvent` parity with inventory.
- Retention/archival policy for `security_audit_events` (operations).