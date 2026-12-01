---
trigger: model_decision
description: "Use whenever writing or reviewing NestJS REST APIs, controllers, DTOs, services, Prisma code, permissions or PostgreSQL migrations."
---
# Backend Rules

- Organize features as NestJS modules with explicit `imports` and `exports`; avoid making domain services global.
- Controllers: transport and DTOs. Services: business invariants. Prisma: persistence access.
- Require server-side authorization and input validation for every sensitive endpoint.
- Publish clear OpenAPI/Swagger request and response contracts; regenerate Orval clients when changed.
- Use PostgreSQL transactions and idempotency safeguards for monetary and stock operations.
- Respect existing migrations; never auto-reset a non-disposable database.
- Keep sensitive data out of logs and test fixtures.
