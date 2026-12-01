# Hair Avenue — Technical Architecture Overview

> **Authoritative Technical Specification:** This document provides a concise architectural overview. The complete, authoritative technical specification is maintained in [`docs/architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md`](./architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md). All engineering decisions, schemas, API guidelines, and deployment details must align with that baseline.

## Approach
Feature-based **modular monolith**, NOT microservices. One React frontend, one NestJS REST API, one PostgreSQL database.

```
hair-avenue/
  apps/
    web/
      src/
        app/            # bootstrapping, router, providers
        components/ui/  # shadcn code
        components/shared/ # generic reusable components
        features/       # feature-owned UI, schema and local state
        lib/            # http client, formatting, query config
        generated/api/  # Orval output; generated only
    api/
      src/
        common/         # guards, decorators, filters, generic utilities
        config/
        database/       # PrismaService/module
        modules/        # domain modules: employees, services, ...
      prisma/
  docs/
  tasks/
  .agents/
```

## Feature boundaries
- Frontend `features/employees/` owns employee page, forms, filters, feature hooks.
- Backend `modules/employees/` owns employee controller, DTOs, service, module and tests.
- Business services should be explicitly imported/exported between NestJS modules; don't make all services global.
- Read-only shared reference data and generic UI widgets can be reused; avoid a global `utils` dumping ground.
- Orval-generated API client + TanStack Query for server state. Zustand only for cross-component client-only state (e.g. POS draft cart).

## Suggested backend modules
`auth`, `users`, `employees`, `customers`, `sections`, `service-categories`, `services`, `appointments`, `pos`, `invoices`, `payments`, `cash-drawer`, `banking`, `card-terminals`, `inventory`, `suppliers`, `purchase-orders`, `grns`, `supplier-payables`, `expenses`, `payroll`, `commissions`, `reports`.

Avoid circular module dependencies. For multi-domain transactions (checkout), centralize orchestration in a Checkout application service while domain services own invariants.

## API conventions
- REST JSON under `/api/v1/`.
- Document request DTOs, response schemas, authorization and errors in Swagger/OpenAPI.
- Use appropriate HTTP status codes and consistent error contracts.
- Generate typed frontend clients with Orval after OpenAPI changes.
- Use resource/action routes for business commands, e.g. `POST /api/v1/cash-drawers/sessions` and `POST /api/v1/cash-drawers/sessions/{id}/close`; exact API shapes must be reviewed before implementation.

## Data safety
- PostgreSQL source of truth. Redis is never authoritative for payments, stock or payroll.
- Database transactions for checkout, cash movements, stock movement/GRN posting and bank approval state transitions.
- Use decimal-safe money calculations; persist audit-sensitive records; prevent double submissions.
- For product-level quantity stock, perform guarded atomic decrements so stock never becomes negative under concurrent checkout.
- Do not delete/alter existing migrations casually.

## Frontend shared patterns
- `PageHeader`, `AppDataTable`, `SearchToolbar`, `FormDialog`, `ConfirmDialog`, `CurrencyInput`, `StatusBadge`.
- Global providers: QueryClient, auth/session, theme; global exception notifications; permission-aware routes plus server guards.
- Feature-specific components and logic must remain inside the feature directory.

## Observability/testing/deployment
- Backend structured logging (without secrets) + business audit trail.
- Frontend unit (Vitest), backend unit/integration (Jest), browser E2E (Playwright).
- Docker containerize web and API separately; CapRover deployment may be configured after staging/backup strategy is agreed.
- Redis/BullMQ, SSE/WebSockets and card terminal connector only with explicit requirements.
