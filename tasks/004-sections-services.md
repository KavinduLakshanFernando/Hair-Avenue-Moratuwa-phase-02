# TASK-004 — Sections, Service Categories & Services

**Status:** DONE_VERIFIED
**Depends on:** TASK-002, TASK-003, and initial employee model
**Goal:** Maintain Section -> Category -> Service hierarchy across Gents, Ladies and Weddings; Retail remains a separate product/business section.

## In scope
- Master list of business sections: Gents, Ladies, Weddings, Retail.
- Section categories and services with unique code, name, active flag, price, optional duration/description.
- Independent prices for identically named services in different sections.
- Active-only service selection API; permissions and CRUD UI.
- Backend validation and tests.
- Normalized employee section assignment migration (`EmployeeSectionAssignment`).
- Hairdresser designation eligibility capability flag (`canPerformServices`).

## Out of scope
- Sales/checkout, stock, payroll, banking, card terminal integration.
- Introducing advanced color formulas, packages or other unapproved features.
- Creating salon services or service categories under the Retail section.

## Acceptance criteria
- Gents -> Hair -> Hair Cut and Ladies -> Hair -> Hair Cut coexist with different prices. (Verified: `SRV-TEST-GENT-01` at 1500.00 / 1800.00 vs `SRV-TEST-LAD-01` at 3500.00).
- Inactive service not available for new selection. (Verified via status toggle API and active filtering).
- Stable service record IDs available for later invoicing (historical snapshots handled by invoice module).
- Canonical business sections protected from deactivation and deletion.
- Negative prices rejected.
- Audit logging for creation, updates, and dedicated price adjustment with reason tracking.

## Verification Evidence
- Migration: `20261106032552_sections_categories_services_and_assignments` applied.
- Backend Unit Tests: 73 tests passed (12 test suites).
- Backend E2E Tests: 15/15 tests passed (`test/sections-services.e2e-spec.ts`).
- Regression E2E Tests: 15/15 tests passed (`test/employees.e2e-spec.ts`).
- Frontend Unit Tests: 24/24 tests passed (5 test suites).
- Playwright Browser Smoke Tests: 4/4 tests passed (`e2e/services.smoke.spec.ts`).
- Monorepo Typecheck: Clean (`pnpm typecheck` exit code 0).
- Monorepo Lint: Clean (`pnpm lint` 0 errors).
- Monorepo Build: Clean (`pnpm build` exit code 0).
