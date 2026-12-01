# TASK-002 — Authentication & Role Permissions

**Status:** DONE_VERIFIED
**Depends on:** TASK-001
**Goal:** Secure personal logins and backend-enforced RBAC for Admin, Manager, Cashier, Stock Keeper and Hairdresser.

## In scope
- User auth, hashed credentials (Argon2id), secure session/refresh handling with explicit expiry (15m access, 7d refresh).
- Employee-to-user association schema boundary preserved (`employeeId` reserved on `UserAccount`).
- Roles and permissions; activate/deactivate accounts with instant session revocation and active check on every request.
- NestJS guards (`JwtAuthGuard`, `PermissionsGuard`) and permission decorators (`@Public()`, `@RequirePermissions()`, `@CurrentUser()`); protected React routes (`AuthGuard`, `PermissionGate`).
- Login/logout/password change or admin reset with strict validation.
- Authentication and security event audit tracking (`SecurityAuditEvent`) with sensitive credential redaction.

## Out of scope
- Cashier cash sessions, manager financial approval PINs (separate security feature for future POS module).
- Payroll, salaries, reporting.

## Acceptance criteria
- [x] Invalid credentials rejected; inactive accounts blocked; expired sessions rejected.
- [x] A Cashier may not access admin/user APIs even by direct HTTP request.
- [x] Manager verification PIN is not confused with the normal password.
- [x] Tests cover auth, access boundaries and session expiry.
- [x] Self-lockout and last-admin deletion/deactivation prevention enforced.
- [x] Token replay detection revokes all sessions on attempted reuse.

## Verification & Test Results
- **Prisma Schema & Migration:** `20261105083705_auth_roles_permissions` applied to PostgreSQL database `hair_avenue_dev`.
- **Database Seeding:** 5 roles, 13 granular permissions, role-permission mappings, and initial administrator bootstrap verified.
- **Backend Unit Tests:** `pnpm --filter api test` — 4 suites, 15 tests passed.
- **Backend E2E Tests:** `pnpm --filter api test:e2e` — 2 suites, 13 integration tests passed against live PostgreSQL.
- **Frontend Unit Tests:** `pnpm --filter web test:unit` — 2 suites, 8 tests passed.
- **Frontend E2E Smoke Tests:** `pnpm --filter web test:e2e` — Playwright passed 2/2 tests.
- **Monorepo Checks:** `pnpm typecheck` (0 errors), `pnpm lint` (0 errors), `pnpm build` (0 errors).
