---
title: "Hair Avenue Salon Management System"
subtitle: "Technical Architecture & Design Document"
version: "1.0 - Proposed Technical Baseline"
date: "2026-11-05"
status: "Engineering proposal; validate against project and approved SRS before implementation"
audience: "Developers, AI implementation agents, technical reviewers and QA"
---

# Hair Avenue Salon Management System — Technical Architecture & Design

**Document ID:** HA-TDD  
**Version:** 1.0 - Proposed Technical Baseline  
**Date:** 05 November 2026  
**Status:** Implementation proposal, not as-built documentation.  
**Companion requirements:** `docs/srs/HAIR_AVENUE_SRS.md`.

> **Reading rule:** The SRS is authoritative for business behavior. This document is a recommended technical implementation, including explicit proposals and unresolved decisions. When requirements, source code and design differ, identify the conflict and request a reviewed decision rather than silently changing the SRS. Every feature must be built vertically (database + API + UI + security + tests + docs), one scope-limited task at a time.

## 1. Architecture summary and decisions

### 1.1 Chosen approach

- **Architecture style:** Modular Monolith, organized by business domain; not microservices.
- **Frontend:** React + Vite + TypeScript, React Router, Tailwind CSS and shadcn/ui.
- **UI data:** TanStack Query for server state, TanStack Table for tables, Zustand for local cross-component UI state, React Hook Form + Zod for forms.
- **Backend:** NestJS + TypeScript with REST endpoints and OpenAPI/Swagger. **No GraphQL**.
- **Client generation:** Orval from checked/published OpenAPI to typed Axios-based TanStack Query clients/hooks.
- **Database:** PostgreSQL + Prisma ORM, domain-separated Prisma schema files, one centralized migration history.
- **Cross-cutting:** Pino structured logging, authentication/authorization, validation, auditable financial mutations, request IDs, secure configuration.
- **Testing:** backend unit/integration with NestJS-compatible Jest, frontend unit with Vitest, browser E2E with Playwright.
- **Deployment:** independent frontend/backend Docker images, CapRover or comparable container hosting; database durable and backed up.
- **Later/conditional:** Redis (cache), BullMQ (background work), SSE/WebSocket (live updates), Sentry/OpenTelemetry (monitoring), terminal hardware adapters.

**Version policy:** Choose and pin compatible major/minor versions at foundation setup time, using current official docs and real installation verification. Do not assume the Prisma migrations/configuration syntax remains identical across major versions; record actual selected versions in `docs/DECISIONS.md` and the lockfile. Do not put guessed version numbers into implementation prompts.

### 1.2 Deployment/communication diagram

```text
                       CLIENT BROWSER
          React + Router + shadcn/ui + Query
                |  Typed Orval API hooks
                v
               HTTPS / JSON REST
                |
          NestJS API (modular monolith)
          | auth / RBAC / API validation |
          | services / POS / finance ... |
                |
             Prisma Client
                |
            PostgreSQL DB
                |
      durable business state + audit trail

Optional / independent:
- Redis / BullMQ worker for non-critical work
- Device integration adapter for supported terminals
- Secure file storage for exports/attachments, when needed
```

No cross-module HTTP calls inside the monolith: feature services collaborate through NestJS dependency injection and carefully scoped domain APIs.

## 2. Repository and application structure

### 2.1 pnpm workspace

```text
hair-avenue/
├── AGENTS.md                       # Agent rules and guardrails
├── package.json                    # Workspace scripts
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── .gitignore
├── .env.example                    # Safe workspace examples, never credentials
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/                # Router, providers, bootstrap
│   │   │   ├── components/
│   │   │   │   ├── ui/             # Installed shadcn components
│   │   │   │   ├── shared/         # Genuine shared business-neutral UI
│   │   │   │   └── layout/
│   │   │   ├── features/           # Domain features (see below)
│   │   │   ├── generated/api/      # Orval output; never edit manually
│   │   │   ├── hooks/              # Cross-cutting hooks only
│   │   │   ├── lib/                # HTTP, query client, formatting, utilities
│   │   │   ├── stores/             # Global UI preferences, NOT server caches
│   │   │   └── main.tsx
│   │   ├── orval.config.ts
│   │   ├── playwright.config.ts
│   │   └── package.json
│   └── api/
│       ├── src/
│       │   ├── main.ts
│       │   ├── app.module.ts
│       │   ├── config/             # Environment validation
│       │   ├── common/             # Guards, decorators, filters, pipes
│       │   ├── database/           # Prisma provider and transaction guidance
│       │   └── modules/            # Domain modules
│       ├── prisma/
│       │   ├── schema.prisma        # Generator / datasource in chosen version
│       │   ├── models/             # Separate domain *.prisma files
│       │   ├── migrations/         # ONE ordered migration history
│       │   └── seed.ts             # Safe, idempotent baseline reference seed
│       ├── prisma.config.ts        # Version-compatible schema location/config
│       ├── test/
│       └── package.json
├── packages/
│   └── config/                     # Optional shared lint/TS config; add only if useful
├── docs/
│   ├── srs/HAIR_AVENUE_SRS.md
│   ├── architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md
│   ├── DECISIONS.md
│   ├── PROGRESS.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── modules/                   # Incremental as-built module notes
├── tasks/                          # One approved scope per file
└── infrastructure/
    ├── docker/
    └── compose.yaml               # Local dev (production layout separate)
```

The `packages/` folder is optional. Avoid forced complex shared packages before two real consumers exist. The frontend and backend must be independently buildable/deployable and share only code/contracts that are genuinely appropriate. OpenAPI is the frontend/backend API source, so avoid duplicating DTOs manually in a TS "contracts" package unless another use case exists.

### 2.2 Frontend feature structure

```text
apps/web/src/features/
├── auth/
├── dashboard/
├── employees/
├── customers/
├── sections/
├── services/
├── appointments/
├── pos/
├── invoices/
├── payments/
├── cash-drawer/
├── banking/
├── card-terminals/
├── inventory/
├── purchasing/
├── suppliers/
├── expenses/
├── reports/
└── payroll/                     # Only when later phase begins

# Example inside employees/
employees/
├── pages/EmployeesPage.tsx
├── pages/EmployeeDetailsPage.tsx
├── components/EmployeeForm.tsx
├── components/EmployeesTable.tsx
├── schemas/employee-form.schema.ts
├── hooks/useEmployeeFilters.ts
└── index.ts
```

**Principles:** Feature-local by default. Do not put business components into `components/shared` until at least two unrelated features truly use the same behavior. Use shared `PageHeader`, `AppDataTable`, `FormDialog`, `ConfirmDialog`, `CurrencyInput`, `SearchToolbar`, `StatusBadge` and layout shells sparingly. Components in `components/ui` are the installed/adapted shadcn primitives.

### 2.3 Backend module structure

```text
apps/api/src/modules/
├── auth/
├── users/
├── employees/
├── customers/
├── sections/
├── services/
├── appointments/
├── pos/                          # Checkout orchestration, not all finance logic
├── invoices/
├── payments/
├── cash-drawer/
├── banking/
├── card-terminals/
├── inventory/
├── purchasing/
├── suppliers/
├── expenses/
├── reports/
└── payroll/                      # Later, not implemented in foundation

# Example:
employees/
├── dto/
│   ├── create-employee.dto.ts
│   ├── update-employee.dto.ts
│   └── list-employees.dto.ts
├── employees.controller.ts
├── employees.service.ts
├── employees.module.ts
└── employees.service.spec.ts
```

A feature module owns its business logic, REST controllers and DTOs. Export only explicit service methods needed by other modules. Avoid `@Global()` business modules, circular dependencies and "God services". Use domain/orchestration services for multi-module transactions. A database model file is NOT a NestJS module; the DB is centrally shared.

## 3. Global vs feature-specific code

### 3.1 Global frontend facilities

| Facility | Owner and rule |
|---|---|
| AppProviders | Configure TanStack Query, routing/auth context, theme and toast once. |
| API client | Central HTTPS base URL, timeout/cancellation, credentials, auth expiry/error mapping, correlation headers. |
| Generated Orval hooks | Read-only generated output; regenerate whenever OpenAPI changes. |
| Auth state | Current user and permissions; never rely on the browser as authorization source. |
| Query cache | Server source data, tagged keys and mutation invalidation by domain. |
| Zustand | Local POS draft/cart/session-screen preferences where appropriate; no financial source of truth. |
| Shared UI | Generic form controls/tables/dialogs/layout; responsive and accessible. |
| Formatters | LKR money display, timezone-aware dates, labels; do not perform money arithmetic in JS floats for authoritative billing. |
| Permission helpers | Hide inaccessible UI affordances only; backend is enforcement point. |

### 3.2 Global backend infrastructure

| Facility | Rule |
|---|---|
| Config/environment validation | Validate required secrets and URLs at startup; environment example file has no real credentials. |
| Request validation | NestJS ValidationPipe; DTO annotations and expected error contracts. |
| Authentication | Central strategy/guard; publicly exempt only approved routes. |
| Authorization | Fine-grained permissions and resource-level policies. |
| Exception handling | Consistent safe error format and non-leaking production responses. |
| Logging | Pino structured logs with request/correlation ID, user ID and sanitized metadata. |
| Prisma | One database connectivity module/provider; feature-specific services retain ownership of their mutations. |
| Transactions | Reusable transaction patterns; money and stock paths explicitly designed for concurrency. |
| Time/money helpers | UTC timestamps; LKR currency, exact Decimal, consistent rounding. |
| Audit trail | Explicit durable audit records in database for sensitive business actions. |
| OpenAPI | DocumentBuilder/SwaggerModule in API bootstrap; endpoint/DTO annotations maintained with code. |

`AuthModule`, `DatabaseModule` and `ConfigModule` may be broadly imported/exported as needed; **do not automatically make PaymentsService, EmployeesService or other domain logic globally injectable**.

## 4. Domain boundaries and dependencies

| Domain | Owns | Reads/calls |
|---|---|---|
| Identity | Accounts, roles, sessions, access authorization | Employee optional mapping |
| Employees | Employee Master, designation/history | Identity link; read by Sales/Payroll |
| Services | Sections, service categories, service prices/codes | Sales and Appointments |
| CRM | Customer profiles, history/search | POS, appointments, reporting |
| Appointments | Booking/status/history | CRM, services, employee reference |
| POS/Checkout | Cart validation and coordinated finalization | Sales, Payments, Inventory, Drawer |
| Invoices | Immutable posted invoice lines and lifecycle | CRM, services, inventory reference |
| Payments | Tender collection/approval state and allocations | Banking, drawer and terminals |
| Cash Drawer | Opening/closing ownership and cash movement ledger | Auth, confirmed cash transactions |
| Banking | Accounts, section routing, bank ledger and transfer verification | Payments, expenses, supplier payment |
| Card Terminals | Terminal registry and safe vendor-result lifecycle | Payments and section assignment |
| Inventory | Product/SKU, barcode, quantity stock movement/adjustments | POS, Purchasing |
| Purchasing | PO, GRN, receiving and supplier bill linkage | Suppliers and Inventory |
| Suppliers/AP | Supplier identity, liabilities, credit and payments | Purchasing, Finance |
| Expenses | Operating costs/categories/payment references | Cash Drawer / Banking |
| Reports | Query projections and reconciliation | Read-only aggregate access from source domains |
| Later Payroll | Salary terms, commission rules/earnings, payroll runs, advances, loans, payslips | Employees and posted invoice service lines |

**Cross-module rule:** One owner per business write. Other modules call the owner's published service/application method, or a narrowly defined orchestration service coordinates them inside a single PostgreSQL transaction. Avoid scattered cross-module writes directly into foreign tables. Circular imports mean the boundary should be redesigned.

### 4.1 Future payroll integration (design now; implement later)

- In early phases, create one stable Employee record and separate UserAccount association.
- Posted service invoice lines should snapshot `performedByEmployeeId` where applicable, service code, section, net eligible amount and timestamps. Cashier user ID is distinct.
- Early invoice modules **do not compute commission or salary**; only save trustworthy source data.
- Later Payroll adds salary structures, commission rule versions, commission entries, payroll runs/lines, advances, loan installments and payslips using Employee IDs.
- Commission calculation must have a defined effective-date, eligible amount and refund adjustment policy; no retroactive earnings invented by migration.
- Historical invoices remain immutable; payroll records reference them, never recalculate/edit old invoice amounts.

This is a **migration-friendly boundary**, not a promise of zero future schema changes. Additive migrations, backfills and compatibility work will still be necessary as the business policies are approved.

## 5. PostgreSQL and Prisma data design

### 5.1 Multi-file schema policy

```text
apps/api/prisma/
├── schema.prisma                 # Main Prisma blocks, exact syntax per pinned version
├── models/
│   ├── auth.prisma
│   ├── employees.prisma
│   ├── customers.prisma
│   ├── sections-services.prisma
│   ├── appointments.prisma
│   ├── invoices.prisma
│   ├── payments.prisma
│   ├── cash-drawer.prisma
│   ├── banking-terminals.prisma
│   ├── inventory.prisma
│   ├── purchasing.prisma
│   ├── suppliers-ap.prisma
│   ├── expenses.prisma
│   └── payroll.prisma            # Add only in later phase
└── migrations/                   # ONE history for whole PostgreSQL DB
```

Prisma supports multi-file schema projects when the schema directory is configured correctly. Configure `prisma.config.ts`/schema location and migration placement for the **installed Prisma major version**, not a guessed legacy example. Migration SQL may need custom constraints (e.g. partial unique indexes) that Prisma modeling alone cannot express. Migrations should be created/reviewed per feature and applied to a disposable database in CI before production rollout.

### 5.2 Proposed logical relational model

The following names are **design proposals**, not finalized schema or promised table names. Field types, constraints, indexes and unique keys must be finalized per feature.

| Domain | Candidate tables/models | Key relationships |
|---|---|---|
| Identity | users, roles, permissions, user_roles, role_permissions, refresh_sessions, audit_events | user optionally references employee |
| Employees | employees, employee_status_history, employee_designation_history, employee_section_eligibility | service invoice line performer → employee |
| Service master | sections, service_categories, services | category → section; service → category |
| CRM | customers, appointments, appointment_services, appointment_history | appointment → customer/section/services/optional employee |
| Invoicing | invoices, invoice_lines, invoice_adjustments, invoice_reversals | invoice line → service/product and business section |
| Payments | payments, payment_allocations, bank_transfer_approvals, payment_reversals | allocation → invoice/line-section destination/payment |
| Drawer | drawer_sessions, cash_movements, drawer_overrides | movements → owner session and source payment/expense |
| Banking | bank_accounts, section_financial_assignments, bank_ledger_entries | payment → historical bank account and terminal |
| Terminals | card_terminals, card_payment_attempts | attempt → payment, terminal, provider result |
| Inventory | product_categories, products, stock_movements, stock_adjustments, stock_counts | movement → product and GRN/sale/source |
| Purchasing | purchase_orders, purchase_order_lines, grns, grn_lines | GRN line → product and optionally PO line |
| Supplier/AP | suppliers, supplier_invoices, supplier_payments, supplier_payment_allocations | payment allocations → unpaid liability |
| Expenses | expense_categories, expenses | confirmed expense source → cash/bank movement |
| Payroll (later) | salary_terms, commission_rules, commission_entries, payroll_runs, payroll_lines, employee_advances, employee_loans, loan_installments, payslips | all refer to same employee and posted sale source |

**No** `PhysicalInventoryItem`, per-bottle/item barcode or individual retail unit status entity. Product is the barcode target; stock is quantity-based.

### 5.3 Identity, codes, audit and status

- Use opaque DB primary keys (UUID or suitably generated stable IDs) and separately unique, user-readable business references (`EMP-...`, `INV-...`, `GRN-...`) if required.
- Reference uniqueness must be guaranteed with DB constraints, not a `MAX(number)+1` query without locking.
- Foreign keys and uniqueness belong in PostgreSQL. Use restrictive/delete-safe policy for finalized financial entities; generally archive/deactivate master data rather than cascade-delete history.
- Standardize `createdAt`, `updatedAt`, `createdBy`, `status` and audit metadata where meaningful. Do not add irrelevant fields to every table blindly.
- Use PostgreSQL exact numeric/Prisma Decimal for money; never authoritative JS floating-point totaling.
- Store times in UTC and render appropriate local time; the salon operates in Sri Lanka initially, so display conventions should use the business timezone as configured (default Asia/Colombo).
- Avoid a generic EAV "everything table" and avoid huge speculative models for later payroll.

### 5.4 Stock semantics and cost

- Stock movements: accepted GRN `+qty`, completed retail sale `-qty`, authorized customer return `+qty` if restockable, adjustment `+/-qty` with reason.
- At checkout, use atomic conditional quantity updates or appropriate row locking/isolation to avoid overselling. Preserve a movement and finalization reference in the same transaction.
- Barcode is a unique product identifier at product/SKU level. Multiple units of identical SKU share this barcode and are represented by quantity.
- Unit cost / cost-of-goods accounting must follow an approved costing policy (e.g., weighted average or FIFO **to be decided**) rather than guessed numbers. If cost cannot be accurately derived, management P&L must clearly mark unavailable/incomplete cost components.
- PO approval does not increase stock; confirmed accepted GRN does. Supplier payment alone does not increase stock.

### 5.5 Money and ledger semantics

- Sales revenue, customer tender payment, internal cash/bank movement, supplier liability, expense and payroll cost are different economic events. Do not collapse all into a single untyped "transaction" table.
- Cash drawer expected close = manually counted opening amount + confirmed cash ins − confirmed cash outs. Record counted close and variance.
- Bank transfers initially pending do not increase confirmed paid amount. Manager approval after checking actual bank evidence is required.
- Section label on each invoice line remains immutable; section financial routing is snapshotted to payment/allocation when posted. Retail retains section = Retail even when routed via Ladies, Gents or Weddings.
- Bank/card payment routing for mixed-section invoices requires a clearly defined allocation strategy and UI, confirmed by the owner (see SRS `TBD-004`). Do not silently route entire mixed invoice to one section's bank machine.
- Refunds, expense payments, supplier settlements and deposit/withdrawals must produce auditable signed ledger movements and original-source links. Cross-ledger movement is not fresh revenue.
- Management P&L must use reviewed recognition/cost rules. Do not claim full financial accounting compliance solely from these operational ledgers.

### 5.6 Transaction and concurrency patterns

| Operation | Minimum database integrity rule |
|---|---|
| Open cash drawer | Database-enforced invariant: max one `OPEN` session (e.g. PostgreSQL partial unique index) plus permission check. |
| Close cash drawer | Atomic status transition using owner check/manager override, and counted/expected/variance snapshot. |
| Post invoice/retail sale | Validate invoice totals, prevent duplicate finalization, decrement quantity atomically, create invoice/cash entries in one transaction where possible. |
| Post GRN | Idempotency or unique posting reference; atomically append stock movements and update received quantities. |
| Apply supplier payment | Ensure liability open balance and idempotency, create payment allocation and cash/bank movement once. |
| Approve bank transfer | Lock/read pending attempt, check approver/PIN/verification, transition exactly once and post recognition. |
| Reverse/refund | Link reversal to original business entry, limit totals and prevent repeated refund. |

For external card terminals, database transactions cannot span the bank network. Use an explicit **payment attempt state machine**, unique idempotency reference, provider reconciliation and separate confirmed posting. An HTTP timeout is **not** proof of failure.

### 5.7 Prisma migrations and safe delivery

1. Agent inspects schema, current migrations and dependency graph.
2. Add/change only current feature's domain schema models and referenced existing relations.
3. Generate a reviewed migration; inspect SQL for destructive operations, locks, data loss and indexes.
4. Test against a disposable/dev database; never reset real data to make migration pass.
5. Apply safely through deployment migration job/controlled startup process for pinned Prisma version.
6. Verify migration history and smoke test; document any backfill or rollback/restore plan.
7. Never edit a migration already applied to shared/prod environments; create a follow-up migration.

## 6. REST API and automatically maintained documentation

### 6.1 API contract policy

**Selected API style: REST with NestJS Swagger/OpenAPI; not GraphQL.** REST implementation and API specs are created from the backend source-of-truth, with tagged controllers, DTOs and typed success/error schemas.

- Version base: `/api/v1` as the proposed naming convention; confirm and use consistently.
- Swagger UI: proposed `/api/docs`, OpenAPI JSON: proposed `/api/docs-json` using the chosen Swagger setup; **these are configuration goals, not automatically guaranteed URL names**.
- Bearer or secure cookie/session scheme is documented in OpenAPI according to final auth design.
- Document every request body, query param, pagination filter, status and error using NestJS decorators and DTOs; avoid open generic `any` payloads.
- Publish/generate canonical `openapi.json` deterministically during CI, then run Orval to regenerate typed frontend hooks/types.
- CI should fail if contract validation or type generation fails, or if generated outputs are unexpectedly out of sync.
- Generated client files shall never be manually modified. Prefer one shared Axios transport/mutator for authentication and errors.
- Swagger is the **API contract**, not a substitute for business explanations and cross-module design in SRS/TDD.
- Do not expose unrestricted internal Swagger UI publicly in production unless access controls are approved.

NestJS Swagger can generate OpenAPI documents from controllers and DTOs, and Orval can generate TanStack Query hooks from OpenAPI. Official source references: https://docs.nestjs.com/openapi/introduction, https://orval.dev/docs/guides/react-query/.

### 6.2 Illustrative endpoint areas (not yet implemented)

The following route patterns show likely boundaries only. The precise contracts, method names and error codes are defined by implementation and maintained in Swagger when each module is delivered.

| Domain | Example pattern | Notes |
|---|---|---|
| Auth | `POST /api/v1/auth/login`, `GET /api/v1/auth/me` | Personal user account, expiry, roles. |
| Employees | `GET/POST /api/v1/employees`, `PATCH /api/v1/employees/{id}` | Central Employee Master. |
| Customers | `GET/POST /api/v1/customers` | Phone normalization and POS inline create. |
| Service catalogue | `GET /api/v1/sections`, `/services`, `/service-categories` | Section/category/service hierarchy. |
| Appointments | `/api/v1/appointments` | User-attributed state changes. |
| POS/invoices | `/api/v1/pos`, `/api/v1/invoices` | Finalization must be idempotent. |
| Payments | `/api/v1/payments`, `/api/v1/transfers/{id}/approve` | Clear pending/confirmed status; protected PIN action. |
| Cash drawers | `/api/v1/cash-drawer/sessions` | Owner-enforced open and close. |
| Accounts/terminals | `/api/v1/bank-accounts`, `/api/v1/card-terminals` | Permission-gated routing. |
| Products/stock | `/api/v1/products`, `/api/v1/stock-movements` | SKU quantity stock. |
| Purchasing | `/api/v1/purchase-orders`, `/api/v1/grns` | Partial GRN and idempotency. |
| Supplier/AP | `/api/v1/suppliers`, `/api/v1/supplier-invoices`, `/api/v1/supplier-payments` | Credit and allocations. |
| Expenses | `/api/v1/expenses` | Ledger linkage. |
| Reports | `/api/v1/reports/...` | Permission-checked aggregates. |
| Later payroll | `/api/v1/payroll/...` | Not part of foundation. |

### 6.3 Standard API conventions

- Standardize pagination (`page/limit` or cursor) and filters; enforce maximum limits.
- Consistent HTTP statuses (401 unauthenticated, 403 unauthorized, 404 missing resource, 409 conflict, 422 validation or domain policy if chosen, 500 unexpected). Exact policy should be documented in OpenAPI.
- Unified error representation with machine-readable `code`, safe `message`, details when appropriate and `requestId`; avoid leaking SQL/stack traces.
- Use stable operation IDs and domain tags for predictable Orval naming. Preserve compatibility for existing frontend generated hooks.
- Idempotency key or equivalent unique reference for finalizing payment, issuing invoices and GRN posting; define key expiry/replay semantics per route.
- Never make state-changing GET endpoints.

## 7. Frontend component, data and routing design

### 7.1 Reusable design system

- Install shadcn/ui primitives (`Button`, `Input`, `Dialog`, `Sheet`, `Select`, `Table`, `Tabs`, `Form` equivalents) and style with Tailwind design tokens.
- Shared app-level components: `AppDataTable`, `PageHeader`, `FormDialog`, `ConfirmDialog`, `SearchFilters`, `CurrencyInput`, `DateRangeFilter`, `StatusBadge`, `EmptyState`, `PermissionGate`.
- Feature-specific: `EmployeeForm`, `CustomerLookup`, `POSCart`, `DrawerCloseDialog`, `TransferApprovalDialog`, `GRNReceivingTable`. Keep these inside their feature until concrete shared reuse emerges.
- Standard accessible form patterns: keyboard navigation, barcode scanning, required/error states, loading/disabled/success and predictable dialogs.
- Desktop first for central POS with responsive adaptation for authorized admin/staff usage; no assumption that all POS hardware integrations work on mobile browsers.

### 7.2 Server state vs UI state

| Data example | Recommended owner |
|---|---|
| Employee list, customer search, stock and invoice detail | TanStack Query generated Orval hooks. |
| POS draft/cart, selected customer while editing | Local React/Zustand scoped to POS feature. |
| Current drawer expected cash | Backend immutable movement-derived state; query/refresh UI only. |
| User identity and permissions | Secure auth/session backend; frontend context for presentation. |
| Currency/locale/theme UI preferences | Shared formatter and simple UI state. |
| Cash/stock confirmed balances | PostgreSQL, not Zustand/Redis/localStorage authority. |

If a POS draft must survive reload, choose a documented, privacy-safe draft policy. Do **not** treat persisted browser cart state as finalized money/stock. Clear or reconcile draft on logout/account change according to the approved policy.

### 7.3 Routes and access

Use React Router feature routes, lazy-loaded when helpful:

```text
/login
/dashboard
/employees
/customers
/services/catalog
/services/categories
/appointments
/sales/pos
/sales/transactions
/inventory/products
/inventory/stock
/suppliers
/purchasing/purchase-orders
/purchasing/grns
/supplier-payments
/supplier-credit
/expenses
/reports/*
/payroll/*   (later)
/settings/*
```

A `ProtectedRoute` improves UX but is never an authorization barrier: all backend endpoints enforce the same or stronger restrictions. No Sales Quotations route/menu.

## 8. Security design

### 8.1 Login and sessions

- Use password hash algorithm suited to credential storage (e.g., Argon2id with reviewed parameters) and secure reset flows.
- Choose access tokens/refresh strategy or secure server-side sessions at foundation decision time, document it explicitly, and test logout, expiry, refresh/revocation and deactivation.
- If authentication uses cookies, configure `HttpOnly`, `Secure`, SameSite/CORS and CSRF protection as required by actual frontend/API domains. If tokens are used, minimize browser exposure and protect refresh credentials.
- Build account-level audit and per-action permission checks. Never store secrets in `.env.example`, source control or client bundle.

### 8.2 Manager approval PIN

- Each permitted manager independently sets their own approval PIN, distinct from login password.
- Store only hash and secure metadata; never log/transmit PIN beyond the protected approval operation.
- Rate-limit and lock/restrict repeated failures, with audit of approval attempts excluding PIN values.
- Require authenticated approved manager identity, explicit transfer approval permission, pending payment state and verification remarks.
- Manager identity is attributed to approval. Do not allow cashier-entered username to impersonate a manager or a shared office PIN.

### 8.3 Finance/hardware security

- Never store raw card PAN, CVV, cardholder PIN or bank credentials in Salon DB.
- Store provider transaction IDs, terminal identifiers and limited safe references only.
- Ensure status and permission transitions happen server-side; recognize uncertain hardware outcomes.
- Bank validation is evidence-based and audited; do not represent a cashier-entered bank transfer as confirmed.
- Sensitive reports and payroll rows require granular permission and masking as appropriate.

## 9. Finance and inventory consistency design

### 9.1 One-drawer owner invariant

A session has `openedByUserId`, manually entered `openingCash`, `openedAt`, state, and (when closed) counted/expected/variance, closed-by and override reason/reference. At most one `OPEN` is enforced by database invariant. Routine close requires `closedBy = openedBy`; manager override requires extra permission and auditable reason. Logout does not mutate session. Operator changes are not implicit.

### 9.2 Mixed-tender/mixed-section checkout

- Invoice lines retain business section (`Gents`, `Ladies`, `Weddings`, `Retail`) and net amount snapshots.
- Cash is received at one shared drawer, with line/section attribution in reporting; don't fabricate extra physical drawers.
- Bank/card destination must derive from each line's section, with Retail mapped to a parent financial section. A mixed invoice can therefore require **multiple** terminal/account-specific allocations.
- UI and algorithm for splitting tender across sections must be approved (`TBD-004`) before implementation. Suggested safe design: explicit server-calculated allocation per section/destination with cashier confirmation and exact sum checks. This is **not yet an approved business policy**.
- Never change historical allocations after routing settings change.

### 9.3 Card terminal integration boundary

Build a provider-agnostic interface only when real devices require it. Manual capture and confirmation policy can ship earlier. Proposed later adapter contract may include `initiatePayment`, `queryStatus`, `cancelWhenSupported` and `reconcile`, always with unique attempt reference and safe unknown state. Never automatically retry an uncertain charge as if failed.

### 9.4 Background work boundary

Initially do not require Redis/BullMQ. Introduce for actual non-critical tasks such as appointment reminders, exporting large reports or sending receipts. Never put core bank approval, invoice confirmation, stock deduction or cash ledger posting in an eventually-consistent job as the only source of commitment. If a notification must be guaranteed after a database transaction, consider a transactional outbox when it becomes necessary.

## 10. Test and QA strategy

### 10.1 Testing levels

| Level | Framework | Focus |
|---|---|---|
| Pure/unit logic | Vitest frontend; Jest NestJS | Calculations, Zod schemas, guards, service decisions. |
| Database integration | Jest with disposable PostgreSQL | Transactional business operations, uniqueness, migrations and concurrent writes. |
| API contract | OpenAPI validation / API integration tests | Request/response DTOs, statuses, auth and generated client parity. |
| E2E browser | Playwright | Login, POS, employee/customer workflows, approvals and receipts using realistic test fixtures. |
| Device acceptance | Manual/provider harness | Scanner, printer, terminal and network failure testing when relevant. |

### 10.2 High-risk test cases

- Concurrent `open drawer` → only one succeeds.
- Another cashier tries to close original session → rejected; permissioned manager override works with reason.
- Opening amount may differ from prior day's close; manual amount used.
- Mixed cash/card/pending transfer → only confirmed tenders count toward paid, cash-only affects drawer.
- Manager approval with invalid user/PIN/permission → rejected; duplicate approval guarded.
- Retail mapped to Ladies for card/bank but still reports as Retail; remapping doesn't change history.
- Repeated barcode scans → same SKU quantity increment; no per-unit ID.
- Concurrent checkout and GRN → stock remains nonnegative under approved stock policy; retries don't double count.
- Partial GRN and partial supplier payment → correct remaining balances.
- Refund and sale finalization retry → no duplicate cash/stock postings.
- Later commission from posted performer line; changing employee designation does not erase history.
- A client can call endpoint directly with wrong permissions → 403 or appropriate safe response.

### 10.3 Feature definition of done

A feature is complete only when: SRS requirement IDs identified; schema/migration reviewed; API+DTO validation documented in Swagger; authorization and audit covered; React page/forms implemented with shared primitives; relevant unit/integration/E2E tests run; lint/typecheck/build verified; `docs/PROGRESS.md` and module documentation updated; unresolved issues and test limits explicitly reported. An AI agent's "completed" narrative is not a substitute for test logs/inspection.

## 11. CI/CD, deployment and operations

### 11.1 Local development

Use pnpm workspace scripts for `dev:web`, `dev:api`, `lint`, `typecheck`, `test`, `test:e2e`, `build` and `db:migrate` with exact commands determined when scaffolding. Local Docker Compose should provide PostgreSQL (and optionally a mail/device simulator); frontend/backend may run natively or containers. Never use production credentials in local scripts.

### 11.2 Continuous integration

Recommended CI gate per PR:

1. Install dependencies with frozen lockfile.
2. Lint and TypeScript typecheck for web/api.
3. Run Prisma validation and migration verification against disposable PostgreSQL.
4. Run unit + database integration tests.
5. Generate OpenAPI JSON from backend and regenerate/check Orval clients.
6. Build React and NestJS artifacts.
7. Run prioritized Playwright smoke tests in a reproducible test environment.
8. Publish build artifacts/containers only after passing required gates.

### 11.3 Docker + CapRover

- Build **separate** frontend and backend images, with distinct deploy/restart lifecycles.
- Use a proper frontend build-time vs runtime configuration strategy: React Vite client variables are normally compiled at build time; never assume changing CapRover runtime env automatically rewrites an already built browser bundle. Prefer a documented runtime config endpoint/file or reverse proxy API path when the deployment needs runtime destination changes.
- Backend secrets/DB URL/allowed origins are server runtime configuration; do not commit them to GitHub.
- Database uses persistent storage and independent verified backups. Avoid relying solely on a Docker container writable filesystem.
- Apply migrations through a safe release/deploy step, not uncontrolled concurrent replicas racing to migrate.
- Restrict network exposure, enable TLS, health/readiness checks and safe rollback procedures.
- Production Swagger documentation should be protected/disabled publicly according to environment security policy.

### 11.4 Backups, security and monitoring

Define and verify backup schedule, restore procedure, key rotation, audit retention, incident handling, RPO/RTO, health endpoints, log retention, external monitoring and financial reconciliation checklist **before go-live**. Performance targets and concurrency capacity should be measured after actual POS/device scenario selection. Sentry/OpenTelemetry can be introduced incrementally; Pino logs and request IDs are core.

## 12. AI agent and documentation-driven implementation protocol

### 12.1 Document hierarchy

1. `docs/srs/HAIR_AVENUE_SRS.md` — approved business requirements and unresolved owner decisions.
2. `docs/architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md` — proposed architecture/technical patterns.
3. `docs/DECISIONS.md` — dated accepted architecture and policy decisions (ADRs as needed).
4. `AGENTS.md` — concise always-on rules, pointers to these docs.
5. `tasks/NNN-*.md` — narrowly scoped approved implementation tickets with acceptance criteria.
6. `docs/PROGRESS.md` — as-built truth: actual files, migrations, tests, features, blockers.
7. Generated OpenAPI/Swagger — authoritative REST endpoint contract for implemented APIs.

There is no permanent copy/paste technical prompt that supersedes actual repository code or the client-approved requirements. If code disagrees, surface a discrepancy and propose a safe migration/correction.

### 12.2 Agent task sequence

**Before implementation:** Read documents, inspect repo, map module dependencies and current migrations, show planned files and data impacts, identify TBD decisions and tests. Do **not** invent missing business rules.

**During implementation:** Implement only current approved feature vertically; prefer reusable components already in repository; keep domain boundaries; protect existing data/migrations; use tested transactions for money/stock; add Swagger DTOs and tests. Never introduce payroll tables while implementing Employee Master simply because payroll is future scope.

**After implementation:** Run tests/build/validation, show real command results, summarize file additions/changes and migrations, mark exact acceptance IDs, list incomplete/failed tests, update module notes and `docs/PROGRESS.md`, then wait for the next scoped feature instruction. No "all complete" claim from an untested change.

### 12.3 Suggested task file template

```markdown
# TASK-XXX — [Single Feature]

## Goal and SRS references
## In scope
## Out of scope (future dependencies recorded only)
## Existing modules/files to inspect
## Database changes and migration safety
## Backend REST APIs / DTOs / permissions / Swagger
## Frontend pages / reusable UI / Orval hooks
## Concurrency, financial integrity, audit
## Unit / integration / Playwright acceptance tests
## Documentation to update
## Definition of Done
## Required final report format
```

### 12.4 Required AI completion report

Every Antigravity report should contain: task ID; requirement IDs addressed; files created/modified; schema and migrations generated/applied and database used; important REST operations/Swagger location; UI routes; permissions/audit implementation; exact commands run and actual pass/fail output; E2E tests; risks/TBDs; known omissions; updated docs; recommended next task. ChatGPT may review the report but **cannot certify implementation solely from an agent's self-report**; for high-risk flows inspect diff/tests/schema.

## 13. Implementation roadmap and incremental integration

| Step | Suggested feature boundary | Deliverable |
|---|---|---|
| 00 | Foundation | pnpm workspace, React/NestJS bootstrap, Prisma/DB, Swagger/Orval, UI primitives, env/CI/test skeleton. |
| 01 | Auth and permissions | Login, account/session security, RBAC, audit. |
| 02 | Employee Master | Stable employee IDs, designation, cross-section eligibility, user link and history. **No payroll logic.** |
| 03 | Sections/services and customers | Catalogues and CRM with POS-ready references. |
| 04 | Bank/terminal mappings and drawer | Business routing and owner-controlled session. |
| 05 | Service POS and collections | Invoice posting, performer attribution, cash/card/manual transfer, mixed-tender design approval, manager PIN. |
| 06 | Retail quantity inventory | Product barcode, stock movements, concurrency checks. |
| 07 | Purchasing, supplier/AP | PO, partial GRN, suppliers, credit/outstanding and payments. |
| 08 | Retail POS, appointments and expenses | Complete operations and financial linkage. |
| 09 | Reports and reconciliation | Sections, stock, finance, P&L with approved cost/revenue policies. |
| 10 | Later payroll | Salary, commission, advances, loans and payslips from existing master and posted service data. |
| 11 | Conditional hardware/production completion | Terminal supported ECR/SDK, receipt printer, security/load/recovery testing and go-live. |

Delivery order may be changed based on approved dependencies, but **one feature prompt at a time** and retrospective verification must remain the rule.

## 14. Technical decisions still to finalize

| Decision | Current proposal / outstanding choice |
|---|---|
| Pinned runtime versions | Node.js LTS, React, NestJS, Prisma, PostgreSQL and Orval versions must be checked at foundation creation. |
| Auth mechanism | JWT access + refresh rotation or server-side session; choose based on browser deployment and audit/security needs. |
| Database cost valuation | Weighted-average vs FIFO and related reports; business decision required. |
| Mixed-section payment allocation | Exact UI/ledger allocation policy; business owner required. |
| Partial payment and stock release | At which payment status invoice finalizes and product stock decrements; business owner required. |
| Receipt printer/card terminals | Specific hardware/protocol before adapter implementation. |
| Provider/account storage | Data-protection, reconciliation and credential handling rules. |
| Audit retention, backup, recovery | Production SLA/RPO/RTO to be agreed. |
| Payroll statutory calculations | Country-specific compliant policies must be reviewed separately before payroll launch. |
| POS offline mode | Not approved; browser/server network availability policy required. |

## 15. Reference links for technical implementation

- NestJS OpenAPI: https://docs.nestjs.com/openapi/introduction
- Prisma schema locations and multi-file schemas: https://www.prisma.io/docs/orm/prisma-schema/overview/location
- Prisma configuration: https://docs.prisma.io/docs/orm/reference/prisma-config-reference
- Orval typed API clients: https://orval.dev/docs/
- Orval TanStack Query generation: https://orval.dev/docs/guides/react-query/

**Document change-control summary:** This technical baseline deliberately follows product-level quantity inventory, one shared cashier-owned drawer, section-specific account/terminal routing, personal Manager PIN transfer approval, REST/Swagger, future-ready payroll separation, and a module-by-module AI development process. All unapproved business details remain explicit decision items, not implemented assumptions.
