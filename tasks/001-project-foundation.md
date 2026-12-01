# TASK-001 — Project Foundation

**Status:** DONE_VERIFIED
**Goal:** Establish a clean React + NestJS + PostgreSQL project foundation with working local development, documentation and verification.

## In scope
- Inspect repository first; don't overwrite existing code.
- pnpm workspace with `apps/web` (React + Vite + TS), `apps/api` (NestJS + TS), `docs`.
- Shared code style/config, lint/format/typecheck scripts.
- Tailwind + shadcn/ui setup, TanStack Query provider, routing skeleton, shared app layout.
- NestJS global config/validation, health endpoint, Swagger/OpenAPI baseline, consistent error convention.
- PostgreSQL connection and Prisma migrations/seed method (no sample financial data in production).
- Docker-based local environment (development only) if requested.
- Vitest + React Testing Library setup for frontend unit testing (`apps/web`).
- Jest setup for NestJS backend unit and integration testing (`apps/api`).
- Playwright browser E2E setup with an initial smoke test.
- Orval configuration generating typed TanStack Query client from NestJS Swagger OpenAPI specs.
- Basic frontend/backend build, typecheck, lint, and smoke tests.

## Out of scope
- User login, employees, product inventory, POS payments or real banking logic.
- GraphQL, microservices, Redis/BullMQ, card terminal SDK.

## Acceptance criteria
- Local dev web and API run with documented commands.
- Health endpoint responds and Swagger is accessible.
- DB migration commands work against a disposable development DB.
- `lint`, `typecheck`, `test` (Vitest unit tests for web, Jest unit tests for api), `test:e2e` (Playwright smoke test), and `build` pass.
- Setup in README and status in `docs/PROGRESS.md` reflect actual verification.

## Notes
Before making code edits, list repo state, proposed package choices and missing information. Approval needed for destructive operations.
