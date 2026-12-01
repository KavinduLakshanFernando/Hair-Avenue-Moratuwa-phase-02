# Hair Avenue — Task 005: Customer Master & Customer Management Implementation Report

**Status:** DONE_VERIFIED  
**Date:** 2026-11-06  
**Author:** Senior Full-Stack Engineer & Software Architect  
**Review Type:** Architecture, Business Rules, Concurrency, Security & End-to-End Implementation Review  

---

## 1. Executive Summary

TASK-005 has been implemented end-to-end for the Hair Avenue Salon Management System, delivering the authoritative, centralized **Customer Master & Customer Management** system.

Key deliverables completed:
- **Centralized Single Customer Master (`Customer`)**: One unified customer profile shared across all four canonical business sections (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`). Eliminates customer data silos and duplicate cross-section records.
- **Atomic Concurrency-Resilient Customer Code Generation**: Engineered with an atomic PostgreSQL sequence (`customer_code_seq`, formatted as `CUST-00001`), completely eliminating race conditions and locks associated with `MAX(code) + 1` patterns.
- **Robust Phone Normalization Engine**: Supports Sri Lankan local mobile (`07XXXXXXXX`), international country code (`+947XXXXXXXX`), national formatted strings (`077-123 4567`), and international E.164 formats (`^\+[1-9]\d{7,14}$`), storing normalized forms for high-performance indexing while retaining raw operator input.
- **Real-World Duplicate Prevention & Family Phone Sharing**: Accidental duplicate registrations (same normalized phone + same case-insensitive full name) are rejected (`409 Conflict`), while different family members sharing a mobile phone number (husband/wife, parent/child) are permitted with a real-time cashier disambiguation signal (`hasSharedPhone: true`).
- **Profile Modification History & Security Audit Trail**: Every field modification records structured JSON diffs in `CustomerHistory` (`CREATED`, `UPDATED`, `STATUS_CHANGED`, `DEACTIVATED`) along with operator attribution and reasons. All actions are simultaneously logged into the central immutable `AuditService`.
- **Dynamic RBAC & Granular Permissions**: Registered and seeded 6 dedicated permissions (`customers.read`, `customers.lookup`, `customers.create`, `customers.update`, `customers.manage_status`, `customers.view_history`) across system roles.
- **Full-Stack REST & React Application**: Fully wired React UI (`CustomersPage`, `CustomersTable`, `CustomerFormDialog` with live family phone alerts, `CustomerDetailsDialog` with change logs, `CustomerStatusDialog` with reason prompt, and `CustomerSearch`) integrated into application navigation.

---

## 2. Invariants & Architecture Compliance

| Business / Architectural Invariant | Implementation Verification | Status |
|---|---|:---:|
| **Single Customer Master** | Unified `Customer` model used across all business sections (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`). No section-isolated customer tables. | **VERIFIED** |
| **Atomic Code Generation** | PostgreSQL atomic sequence `customer_code_seq` via `nextval()` produces gap-free, concurrency-safe formatted codes (`CUST-00001`). No race conditions. | **VERIFIED** |
| **Phone Normalization** | Normalizes Sri Lankan 07X, 947X, +947X, formatted numbers, and E.164 strings. Validated via unit test suite covering invalid lengths and formats. | **VERIFIED** |
| **Family Phone Sharing** | Allows distinct individuals to share a mobile number. Blocks duplicate records with matching phone and name (`409 Conflict`). Lookup flags `hasSharedPhone: true`. | **VERIFIED** |
| **Field-Level History Tracking** | Captures old vs. new values for `fullName`, `mobileNumber`, `email`, `address`, `gender`, `birthDate`, and `notes` in `CustomerHistory.diff`. | **VERIFIED** |
| **Status Change Governance** | Active/inactive status transitions require `customers.manage_status` and a mandatory operator-supplied justification reason. | **VERIFIED** |
| **Audit Log Integration** | All mutations trigger immutable security events: `CUSTOMER_CREATED`, `CUSTOMER_UPDATED`, and `CUSTOMER_STATUS_CHANGED`. | **VERIFIED** |
| **Static Route Precedence** | Fast search endpoint `/api/v1/customers/lookup` is declared before dynamic `/:id` route, eliminating route shadowing. | **VERIFIED** |
| **Internal Staff Boundary** | No customer passwords, self-service portals, or external client logins implemented. Strictly an internal salon management capability. | **VERIFIED** |
| **No Speculative Scope** | Appointments, POS billing, loyalty tiers, gift vouchers, and SMS campaigns excluded per approved task brief. | **VERIFIED** |

---

## 3. Database Changes & Migrations

### Prisma Schema File
- `apps/api/prisma/schema/customers.prisma`:
  - `model Customer`: `id`, `customerCode` (unique), `fullName`, `mobileNumber`, `normalizedMobileNumber`, `email`, `address`, `gender` (enum: `MALE`, `FEMALE`, `OTHER`, `UNSPECIFIED`), `birthDate` (`@db.Date`), `notes`, `isActive`, `createdById`, `updatedById`, `createdAt`, `updatedAt`.
  - `model CustomerHistory`: `id`, `customerId`, `changeType` (enum: `CREATED`, `UPDATED`, `STATUS_CHANGED`, `DEACTIVATED`), `diff` (`Json`), `reason`, `changedById`, `createdAt`.
  - Indexes:
    - `customers`: `[normalizedMobileNumber]`, `[customerCode]`, `[fullName]`, `[isActive]`.
    - `customer_history`: `[customerId]`, `[createdAt]`.

### Centralized Migration
- **Migration Name:** `20261106045529_customer_master_and_history`
- **PostgreSQL Sequence:**
  ```sql
  CREATE SEQUENCE IF NOT EXISTS customer_code_seq START WITH 1 INCREMENT BY 1;
  ```
- **Created Enums:** `Gender`, `CustomerChangeType`.
- **Created Tables:** `customers`, `customer_history` with foreign keys referencing `users(id)` and `customers(id)`.

---

## 4. Backend Architecture & Endpoints

### Modules, Controllers & Services
- `apps/api/src/modules/customers/`:
  - `utils/phone-normalizer.ts`: Pure normalization logic with regex validation for Sri Lankan and E.164 formats.
  - `customers.service.ts`: Core domain service handling atomic code sequencing, duplicate verification, family phone lookup, diff calculation, history recording, and audit logging.
  - `customers.controller.ts`: REST controller with Swagger documentation, route ordering, and permission guards.
  - `customers.module.ts`: NestJS module registered into `app.module.ts`.

### Endpoints Specification

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/customers/lookup?q=...` | `customers.lookup` | Real-time lookup matching phone, code, or name. Returns `hasSharedPhone` and matching customer list. Route precedes `/:id`. |
| `GET` | `/api/v1/customers` | `customers.read` | Paginated listing with search, status, and gender filters. |
| `POST` | `/api/v1/customers` | `customers.create` | Register new customer. Generates atomic `customerCode` and normalizes phone. |
| `GET` | `/api/v1/customers/:id` | `customers.read` | Retrieve single customer full profile. |
| `PATCH` | `/api/v1/customers/:id` | `customers.update` | Update customer details. Records field diff in `CustomerHistory`. |
| `PATCH` | `/api/v1/customers/:id/status` | `customers.manage_status` | Toggle active/inactive status with mandatory audit reason. |
| `GET` | `/api/v1/customers/:id/history` | `customers.view_history` | Fetch complete modification history log with diffs and operator metadata. |

---

## 5. Dynamic Permissions & RBAC

The following 6 permissions were registered in `apps/api/src/common/constants/permissions.catalog.ts` and seeded into database roles:

| Permission Code | Description | Assigned Roles |
|---|---|---|
| `customers.read` | View customer directory, profiles, and basic statistics | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `customers.lookup` | Real-time search by phone, code, or name for billing & booking | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `customers.create` | Register new customer profiles | `ADMIN`, `MANAGER`, `CASHIER` |
| `customers.update` | Edit existing customer contact info and preferences | `ADMIN`, `MANAGER`, `CASHIER` |
| `customers.manage_status` | Activate, deactivate, or suspend customer profiles with reason | `ADMIN`, `MANAGER` |
| `customers.view_history` | Inspect full customer profile audit diffs and change log | `ADMIN`, `MANAGER` |

---

## 6. Frontend Architecture & Components

The frontend is implemented in `apps/web/src/features/customers/`:
- **Page (`CustomersPage.tsx`)**:
  - Displays KPI summary cards: Total Customers, Active Profiles, Inactive Profiles, New Registrations This Month.
  - Search input with 300ms debounce.
  - Status filter dropdown (`ALL`, `ACTIVE`, `INACTIVE`).
  - Paginated data grid with sorting and status indicators.
- **Table (`CustomersTable.tsx`)**:
  - Displays Customer Code, Full Name, Contact Number, Gender, and Status Badge.
  - Context action menu: View Details, Edit Profile, Toggle Status.
- **Customer Form Dialog (`CustomerFormDialog.tsx`)**:
  - Handles customer creation and editing.
  - Real-time family phone lookup: When an operator inputs a phone number used by an existing customer, an alert appears indicating "Shared family phone number detected: [Existing Name] ([Customer Code])".
  - Full client-side validation using React Hook Form and Zod.
- **Customer Details Dialog (`CustomerDetailsDialog.tsx`)**:
  - Tabs:
    1. *Profile Information*: Detailed contact info, birth date, gender, operator metadata.
    2. *Change History*: Visual changelog showing operator name, date, reason, and field-by-field before/after diffs.
    3. *Appointments*: Dedicated empty-state placeholder for the upcoming Appointments module.
    4. *Visits & Invoices*: Dedicated empty-state placeholder for the upcoming POS Billing module.
- **Customer Status Dialog (`CustomerStatusDialog.tsx`)**:
  - Modal prompt to deactivate/activate a customer with mandatory human justification reason.
- **Customer Search Autocomplete (`CustomerSearch.tsx`)**:
  - Reusable component for future POS and Appointment workflows, featuring fast phone lookup and family disambiguation cards.

---

## 7. Phone Normalization & Duplicate Prevention Policy

1. **Normalization Table:**
   - Input `0771234567` -> Normalized `+94771234567`.
   - Input `94771234567` -> Normalized `+94771234567`.
   - Input `+94771234567` -> Normalized `+94771234567`.
   - Input `077-123 4567` -> Normalized `+94771234567`.
   - Input `+14155552671` -> Normalized `+14155552671`.
2. **Duplicate Prevention Rules:**
   - Duplicate Check Query: `normalizedMobileNumber === inputNormalized AND lower(fullName) === lower(inputFullName)`.
   - If match found: Throws `ConflictException: "A customer with this name and mobile number already exists (Code: CUST-XXXXX)"`.
   - If only phone matches: Allowed. When queried via `/lookup`, returns `hasSharedPhone: true` with all profiles sharing that number so cashier/receptionist can select the right person.

---

## 8. History & Audit Trail Implementation

- **`CustomerHistory` Model:** Every update or status change writes a record capturing:
  - `changeType`: `CREATED` (initial registration), `UPDATED` (profile edit), `STATUS_CHANGED` (active/inactive toggle).
  - `diff`: Structured JSON containing only modified fields with previous and new values.
  - `reason`: Mandatory for status changes, optional for profile edits.
  - `changedById`: Staff member UUID.
- **System Audit Log (`AuditService`)**:
  - Event `CUSTOMER_CREATED`: Logs customer ID, customer code, creator ID.
  - Event `CUSTOMER_UPDATED`: Logs customer ID, customer code, changed field keys, updater ID.
  - Event `CUSTOMER_STATUS_CHANGED`: Logs customer ID, customer code, previous status, new status, reason, operator ID.

---

## 9. Test Results & Verification

### 1. Backend Unit Tests (Jest)
- `src/modules/customers/customers.service.spec.ts`: **13/13 PASSED**
  - Phone normalization (Sri Lankan local, country code, formatted, international E.164, invalid formats).
  - Atomic code generation (`CUST-00001`, `CUST-00002`).
  - Duplicate registration rejection (`409 Conflict`).
  - Family phone sharing acceptance with distinct names.
  - Field diff calculation and history logging.
  - Status toggle and audit reason validation.
- Full Unit Test Suite: **13/13 suites passed, 86/86 tests passed**.

### 2. Backend E2E Integration Tests (Jest against PostgreSQL)
- `test/customers.e2e-spec.ts`: **13/13 PASSED**
  - Customer registration via `POST /api/v1/customers`.
  - Atomic sequence generation verification.
  - Accurate lookup via `GET /api/v1/customers/lookup?q=...`.
  - Family shared phone number verification (`hasSharedPhone: true`).
  - Duplicate registration rejection (`409 Conflict`).
  - Single customer retrieval via `GET /api/v1/customers/:id`.
  - Customer update and history diff generation.
  - Status deactivation and reactivation with audit reason.
  - History retrieval via `GET /api/v1/customers/:id/history`.
  - Permission guard enforcement (unauthenticated and unauthorized rejections).
- Full E2E Test Suite: **4/4 suites passed (auth, employees, sections-services, customers), 45/45 tests passed**.

### 3. Frontend Unit Tests (Vitest)
- `apps/web/test/customers.test.tsx`: **5/5 PASSED**
  - Customer directory rendering.
  - Customer registration form submission and payload validation.
  - Live shared family phone warning alert.
  - Detail dialog tab switching (Profile, History, Appointments, Visits).
- Full Vitest Suite: **6/6 suites passed, 29/29 tests passed**.

### 4. Browser Smoke Tests (Playwright)
- `apps/web/e2e/customers.smoke.spec.ts`: **PASSED**
  - Complete navigation to `/customers`, directory view, dialog opening, registration flow, and real-time UI table updates.
- Full Playwright Suite: **5/5 browser tests passed**.

### 5. Quality & Build Checks
- `pnpm typecheck`: **0 errors across all workspaces**.
- `pnpm lint`: **0 errors across all workspaces**.
- `pnpm build`: **Production build succeeded cleanly**.

---

## 10. Limitations & Exclusions

Per task brief and project architecture, the following capabilities are explicitly out of scope for TASK-005 and will be implemented in subsequent phases:
- Customer authentication, logins, passwords, and external web portals.
- Appointment scheduling, calendar slot reservations, and booking notifications.
- POS billing, invoices, payment handling, and receipt generation.
- Loyalty points, tiered customer memberships, and gift vouchers.
- Automated SMS/WhatsApp promotional campaigns.

---

## 11. Discrepancies & Recommendations

- **No Open Architectural Discrepancies:** The implementation aligns 100% with `docs/srs/HAIR_AVENUE_SRS.md`, `docs/architecture/HAIR_AVENUE_TECHNICAL_DESIGN.md`, and `docs/BUSINESS_RULES.md`.
- **Recommendation for Future Appointment & POS Modules:** When implementing Appointments (TASK-006) and POS Billing (TASK-007), utilize the `CustomerSearch` component and the `/api/v1/customers/lookup` endpoint. Display the customer code alongside the name and phone number to ensure rapid, unambiguous customer selection during busy salon hours.

---

## 12. Files Modified / Created

### Created Files
- `apps/api/prisma/schema/customers.prisma`
- `apps/api/prisma/migrations/20261106045529_customer_master_and_history/migration.sql`
- `apps/api/src/modules/customers/utils/phone-normalizer.ts`
- `apps/api/src/modules/customers/dto/create-customer.dto.ts`
- `apps/api/src/modules/customers/dto/update-customer.dto.ts`
- `apps/api/src/modules/customers/dto/customer-filter.dto.ts`
- `apps/api/src/modules/customers/dto/customer-lookup-query.dto.ts`
- `apps/api/src/modules/customers/dto/toggle-customer-status.dto.ts`
- `apps/api/src/modules/customers/dto/customer-response.dto.ts`
- `apps/api/src/modules/customers/dto/customer-lookup-response.dto.ts`
- `apps/api/src/modules/customers/dto/customer-history-response.dto.ts`
- `apps/api/src/modules/customers/dto/index.ts`
- `apps/api/src/modules/customers/customers.service.ts`
- `apps/api/src/modules/customers/customers.controller.ts`
- `apps/api/src/modules/customers/customers.module.ts`
- `apps/api/src/modules/customers/customers.service.spec.ts`
- `apps/api/test/customers.e2e-spec.ts`
- `apps/web/src/features/customers/schemas/customer.schema.ts`
- `apps/web/src/features/customers/components/CustomersTable.tsx`
- `apps/web/src/features/customers/components/CustomerFormDialog.tsx`
- `apps/web/src/features/customers/components/CustomerDetailsDialog.tsx`
- `apps/web/src/features/customers/components/CustomerStatusDialog.tsx`
- `apps/web/src/features/customers/components/CustomerSearch.tsx`
- `apps/web/src/features/customers/pages/CustomersPage.tsx`
- `apps/web/test/customers.test.tsx`
- `apps/web/e2e/customers.smoke.spec.ts`
- `docs/modules/customers.md`
- `docs/reviews/TASK_005_CUSTOMERS_IMPLEMENTATION_REPORT.md`

### Modified Files
- `apps/api/prisma/schema/schema.prisma`
- `apps/api/prisma/seed.ts`
- `apps/api/src/common/constants/permissions.catalog.ts`
- `apps/api/src/app.module.ts`
- `apps/api/openapi.json`
- `apps/web/src/app/router.tsx`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/e2e/services.smoke.spec.ts`
- `tasks/005-customers.md`
- `docs/PROGRESS.md`

---

## 13. Security Review

1. **Authentication & Authorization:** All customer endpoints enforce `JwtAuthGuard` and `PermissionsGuard`. Fine-grained permissions ensure Cashiers/Hairdressers cannot alter customer active statuses without `customers.manage_status` or view internal change diffs without `customers.view_history`.
2. **Audit Logging & Tamper Resistance:** Modification history is stored in an append-only `CustomerHistory` table with no delete or update endpoints. Critical changes generate security audit records in `AuditService`.
3. **PII & Data Protection:** Customer profiles contain personal data (names, mobile numbers, addresses). Access is restricted to authenticated internal salon staff with valid active sessions.
4. **Input Sanitation & Validation:** All incoming payloads are validated via NestJS `ValidationPipe` using `class-validator` rules, preventing parameter pollution and SQL/script injection.

---

## 14. Operational Readiness

- **Database Health:** Prisma migration `20261106045529_customer_master_and_history` applied cleanly to `hair_avenue_dev`.
- **Database Sequence:** `customer_code_seq` initialized and verified operational under concurrent transactions.
- **API Client Generation:** Orval client hooks generated and tested with zero TypeScript compilation errors.
- **Telemetry & Logging:** Audit events and operational metrics integrated with standard NestJS logging mechanisms.

---

## 15. Sign-off Verdict

**VERDICT: DONE_VERIFIED**

TASK-005 meets all requirements specified in the SRS, Technical Architecture, Business Rules, and task brief. The module has been verified via unit tests, database integration tests, frontend tests, browser E2E tests, and static analysis.

