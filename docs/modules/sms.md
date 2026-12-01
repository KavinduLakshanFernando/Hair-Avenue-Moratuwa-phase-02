# Hair Avenue — SMS Notifications (`sms`)

## Overview

Outbound customer SMS is integrated via **SMSlenz** (`https://smslenz.lk/api/send-sms`). Invoice issuance triggers an optional receipt SMS when the invoice has a linked customer with a valid mobile number.

## Environment

| Variable | Description |
|---|---|
| `SMS_PROVIDER` | `smslenz` or `none` (default) |
| `SMS_INVOICE_ISSUED_ENABLED` | `true` by default; set `false` to disable post-issue SMS |
| `SMSLENZ_BASE_URL` | API host (default `https://smslenz.lk`) |
| `SMSLENZ_USER_ID` | Dashboard user ID |
| `SMSLENZ_API_KEY` | API key (never log) |
| `SMSLENZ_SENDER_ID` | **Exact** approved Sender ID from SMSlenz (no spaces). `Hair Avenue` will fail with `Invalid sender ID`. Use `DARTCODES` or test with `SMSlenzDEMO`. |
| `SMSLENZ_CONNECTION_TIMEOUT_MS` / `SMSLENZ_READ_TIMEOUT_MS` | HTTP timeouts |
| `FRONTEND_URL` | Web origin embedded in SMS (`{FRONTEND_URL}/e-bill/{invoiceId}`); must be reachable on the customer's phone (not `localhost` when testing real SMS) |

SMS is skipped when credentials are missing, provider is not `smslenz`, the invoice is walk-in (no customer mobile), or the number fails normalization.

## Behaviour

1. `POST /invoices/:id/issue` commits invoice status `ISSUED`.
2. If this is a **new** issue (not idempotent retry), `SmsService` sends asynchronously.
3. Failures do **not** roll back the invoice; audit logs `INVOICE_SMS_SENT` or `INVOICE_SMS_FAILED`.
4. **Resend:** `POST /api/v1/invoices/:id/resend-customer-sms` (permission `invoices.issue`) for already-issued bills after fixing gateway config.

## Module layout

- `apps/api/src/modules/sms/smslenz.client.ts` — HTTP client
- `apps/api/src/modules/sms/sms.service.ts` — phone normalization + templates
- `apps/api/src/modules/sms/templates/invoice-issued-sms.ts` — message body