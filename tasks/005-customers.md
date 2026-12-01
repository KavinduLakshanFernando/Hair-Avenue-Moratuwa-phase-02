# TASK-005 — Customer Management & Lookup

**Status:** DONE_VERIFIED  
**Depends on:** TASK-002, TASK-004  
**Goal:** Maintain Customer profiles with phone normalization, search by name/phone/code, and POS-ready inline registration support.

## In scope
- Customer create, view, list, search, edit, and deactivate.
- Customer code, full name, normalized phone/mobile number, email, address, notes, and active status.
- Normalized phone index with real-world duplicate prevention (exact name + phone collision blocked; family phone sharing supported).
- POS customer lookup endpoint (search by phone prefix or name).
- Inline customer registration API contract designed for seamless POS consumption without interrupting checkout.
- Customer history view scaffold (ready for future appointment, service, and invoice linkage).
- NestJS DTO validation, REST controller, service, and Prisma schema.
- Typed Orval API client hooks.
- React feature pages, customer search bar, customer detail profile, and create/edit modal form.
- Unit and integration tests covering phone normalization, duplicate detection, and search performance.

## Out of scope
- POS checkout orchestration and payment processing (handled in Phase 4 / POS tasks).
- Appointment booking integration (handled in Appointments task).
- Loyalty points, gift cards, memberships, and marketing campaign automation (explicitly excluded by SRS §1.3).

## Acceptance criteria
- [x] Customer phone numbers are normalized (e.g., stripping spaces, dashes, handling standard country dialing formats).
- [x] Lookup by normalized phone instantly returns matching customer or informs cashier to create inline.
- [x] Creating a customer with an existing duplicate name and phone number is safely prevented (`409 Conflict`), while family members sharing a mobile number are supported with `hasSharedPhone: true`.
- [x] Customer management UI supports search, pagination, and viewing customer details.
- [x] Unit tests verify normalization and validation logic; API integration tests verify access boundaries.

## Verification Evidence
- **Backend Unit Tests:** `src/modules/customers/customers.service.spec.ts` (13/13 PASSED). All backend unit tests: 13/13 suites passed, 86/86 tests passed.
- **Backend E2E Tests:** `test/customers.e2e-spec.ts` (13/13 PASSED). All backend E2E suites against PostgreSQL: 5/5 passed, 63/63 tests passed.
- **Frontend Unit Tests:** `test/customers.test.tsx` (5/5 PASSED). All frontend unit tests: 6/6 suites passed, 29/29 tests passed.
- **Browser Smoke Tests:** `apps/web/e2e/customers.smoke.spec.ts` (PASSED). Full Playwright suite: 5/5 passed.
- **Typecheck & Lint:** 0 errors across monorepo (`pnpm typecheck`, `pnpm lint`).
- **Production Build:** `pnpm build` completed with code 0.
- **Full Report:** See `docs/reviews/TASK_005_CUSTOMERS_IMPLEMENTATION_REPORT.md` and `docs/modules/customers.md`.
