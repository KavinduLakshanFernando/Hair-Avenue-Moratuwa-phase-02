# Hair Avenue — Task 004: Sections, Service Categories & Services Catalog Implementation Report

**Status:** DONE_VERIFIED  
**Date:** 2026-11-06  
**Author:** Senior Full-Stack Engineer & Software Architect  
**Review Type:** Architecture, Business Rules, Security & End-to-End Implementation Review  

---

## 1. Executive Summary

TASK-004 has been implemented end-to-end for the Hair Avenue Salon Management System, establishing the authoritative central **Business Sections, Service Categories, and Services Catalog** architecture.

Key deliverables completed:
- Exactly **four canonical business sections** (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`) initialized as protected system records (`isSystem: true`) that cannot be deactivated or deleted.
- **Section-scoped service categories** (`ServiceCategory`), allowing identically named categories (e.g., `Hair Cuts`, `Treatments`) to coexist across different salon sections while strictly enforcing uniqueness within the same section.
- **Retail domain isolation**: Creation of service categories or salon services under the `RETAIL` section is strictly prohibited with `400 Bad Request`.
- Authoritative **Services Catalog** (`Service`) with unique, stable uppercase service codes (`serviceCode`), display names, non-negative monetary pricing stored authoritatively as `@db.Decimal(12, 2)` / `Prisma.Decimal`, and optional estimated durations in minutes.
- **Dedicated price revision endpoint** (`PATCH /api/v1/services/:id/price`) requiring `services.manage_prices`. Regular updates cannot alter service prices. Every price change logs previous price, new price, difference amount, and mandatory/optional reason in the immutable security audit log (`SERVICE_PRICE_CHANGED`).
- **Normalized employee section assignments**: Seamlessly migrated from the preliminary string array (`assignedSections: String[]`) to the relational join table `EmployeeSectionAssignment` (`employee_section_assignments`) with referential integrity and backward-compatible queries.
- **Hairdresser eligibility improvement**: Replaced fragile string matching with a dedicated boolean capability flag `EmployeeDesignation.canPerformServices: Boolean` (true for `Hairdresser`, `Senior Hairdresser`).
- Full dynamic RBAC configuration with 11 granular permissions registered in the catalog and seeded across roles.
- Complete React frontend under `apps/web/src/features/services/` with a 3-tab layout (`Services Catalog`, `Service Categories`, `Business Sections`), summary KPI cards, filtering, tables, dialogs, and sidebar navigation.
- Comprehensive automated verification: Jest unit tests (73/73), backend E2E integration tests (15/15), regression E2E tests for employees (15/15), Vitest frontend tests (24/24), Playwright browser tests (4/4), and 100% clean typecheck, lint, and build.

---

## 2. Invariants & Architecture Compliance

| Business / Architectural Invariant | Implementation Verification | Status |
|---|---|:---:|
| **Canonical Business Sections** | Initialized `GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`. Marked `isSystem: true`. Deactivation and deletion attempts rejected with `400 Bad Request`. | **VERIFIED** |
| **Retail Section Isolation** | `POST /service-categories` and `POST /services` reject associations to `RETAIL` with `400 Bad Request: "Retail section is reserved for physical products and cannot contain service categories/services"`. | **VERIFIED** |
| **Section Category Coexistence** | `Hair Cuts` can exist independently in `GENTS` and `LADIES`. Uniqueness is enforced per `(sectionId, lower(name))`. Duplicate within the same section returns `409 Conflict`. | **VERIFIED** |
| **Decimal-Safe Monetary Pricing** | Service prices are stored as `@db.Decimal(12, 2)` in PostgreSQL and processed via `Prisma.Decimal`. Negative prices are blocked with `@Min(0)`. No JS floating-point arithmetic is used for financial storage. | **VERIFIED** |
| **Dedicated Price Change Auditing** | `PATCH /services/:id` strictly excludes `price`. Price changes require `PATCH /services/:id/price` (`services.manage_prices`). Audit log records `SERVICE_PRICE_CHANGED` with previous price, new price, difference, and reason. | **VERIFIED** |
| **Normalized Staff Assignments** | Staff section assignments use `EmployeeSectionAssignment` join table. Employee creation, update, and search filtering support multi-section operations. Cascade delete on employee, restrict delete on section. | **VERIFIED** |
| **Explicit Hairdresser Flag** | `EmployeeDesignation.canPerformServices` boolean determines service execution eligibility. Replaced fragile `name ILIKE '%hairdresser%'` string matching. | **VERIFIED** |
| **Referential Deletion Protection** | Categories with services (`serviceCount > 0`) cannot be deleted (`400 Bad Request`). Sections with active categories or services cannot be removed. | **VERIFIED** |
| **No Speculative Scope** | No POS billing, invoice generation, card terminal integration, appointments, or retail inventory stock movements added. | **VERIFIED** |

---

## 3. Database Changes & Migrations

### Prisma Schema Files
1. `apps/api/prisma/schema/sections-services.prisma`:
   - `model Section`: `id`, `code` (unique), `name`, `description`, `isSystem`, `isActive`, `createdAt`, `updatedAt`.
   - `model ServiceCategory`: `id`, `sectionId`, `name`, `description`, `isActive`, `createdAt`, `updatedAt`. Unique constraint on `[sectionId, name]`. Foreign key relation to `Section(id)` with `onDelete: Restrict`.
   - `model Service`: `id`, `serviceCode` (unique), `name`, `description`, `price` (`@db.Decimal(12, 2)`), `durationMinutes`, `isActive`, `sectionId`, `categoryId`, `createdById`, `updatedById`, `createdAt`, `updatedAt`. Foreign key relations to `Section(id)` and `ServiceCategory(id)` with `onDelete: Restrict`.
2. `apps/api/prisma/schema/employee.prisma`:
   - `model EmployeeDesignation`: Added `canPerformServices Boolean @default(false) @map("can_perform_services")`.
   - `model Employee`: Added relation `sectionAssignments EmployeeSectionAssignment[]`. Retained deprecated string array for legacy data preservation during transition.
   - `model EmployeeSectionAssignment`: `id`, `employeeId`, `sectionId`, `createdAt`. Unique constraint on `[employeeId, sectionId]`. Foreign key to `Employee(id)` with `onDelete: Cascade`, foreign key to `Section(id)` with `onDelete: Restrict`.

### Centralized Migration
- Migration Name: `20261106032552_sections_categories_services_and_assignments`
- Schema migration commands:
  - Created tables: `sections`, `service_categories`, `services`, `employee_section_assignments`.
  - Added column: `employee_designations.can_perform_services`.
  - Migrated legacy `assigned_sections` data from `employees` into `employee_section_assignments` based on canonical section codes.
  - Seeded initial canonical sections (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`).
  - Updated designations (`Hairdresser`, `Senior Hairdresser`) with `can_perform_services = true`.

---

## 4. Backend Architecture & Endpoints

### Modules, Controllers & Services
- `apps/api/src/modules/sections/`:
  - `sections.service.ts`: Canonical section listing, updates, deactivation guards.
  - `sections.controller.ts`: Endpoints for `/api/v1/sections`.
  - `sections.module.ts`: Registered in `AppModule`.
- `apps/api/src/modules/service-categories/`:
  - `service-categories.service.ts`: Section-scoped category CRUD, case-insensitive section name uniqueness, retail isolation, referential deletion guards (`servicesCount === 0`).
  - `service-categories.controller.ts`: Endpoints for `/api/v1/service-categories`.
  - `service-categories.module.ts`: Registered in `AppModule`.
- `apps/api/src/modules/services/`:
  - `services.service.ts`: Services lifecycle, search, pagination, `Prisma.Decimal` price handling, dedicated price adjustments with audit tracking (`SERVICE_PRICE_CHANGED`), category-section validation.
  - `services.controller.ts`: Endpoints for `/api/v1/services`.
  - `services.module.ts`: Registered in `AppModule`.
- `apps/api/src/modules/employees/`:
  - Updated `employees.service.ts` to utilize `EmployeeSectionAssignment` join table.
  - Updated hairdresser query to filter by `designation.canPerformServices = true`.

### REST Endpoints Implemented

| Endpoint | Method | Permission Guard | Description |
|---|---|---|---|
| `/api/v1/sections` | `GET` | `sections.read` | List all sections with category, service, and staff counts |
| `/api/v1/sections/:id` | `GET` | `sections.read` | Get section details |
| `/api/v1/sections/:id` | `PATCH` | `sections.manage` | Update section display name and description |
| `/api/v1/sections/:id/status` | `PATCH` | `sections.manage` | Toggle status (canonical sections reject deactivation) |
| `/api/v1/service-categories` | `GET` | `categories.read` | List categories with section filtering and service counts |
| `/api/v1/service-categories` | `POST` | `categories.create` | Create section category (rejects RETAIL) |
| `/api/v1/service-categories/:id` | `GET` | `categories.read` | Get category details |
| `/api/v1/service-categories/:id` | `PATCH` | `categories.update` | Update category details |
| `/api/v1/service-categories/:id/status` | `PATCH` | `categories.manage_status` | Toggle category active/inactive |
| `/api/v1/service-categories/:id` | `DELETE` | `categories.delete` | Delete category (rejects if serviceCount > 0) |
| `/api/v1/services` | `GET` | `services.read` | Paginated search with section, category, status filters |
| `/api/v1/services` | `POST` | `services.create` | Create service with Decimal price (rejects RETAIL) |
| `/api/v1/services/:id` | `GET` | `services.read` | Get service profile with section and category |
| `/api/v1/services/:id` | `PATCH` | `services.update` | Update metadata (name, description, duration) |
| `/api/v1/services/:id/price` | `PATCH` | `services.manage_prices` | Dedicated price revision with audit logging |
| `/api/v1/services/:id/status` | `PATCH` | `services.manage_status` | Toggle service active status |

---

## 5. Section-Scoped Categorization & Retail Domain Isolation

- **Independent Coexistence:** The backend enables identical category names across sections (e.g. `Hair Cuts` in `GENTS` and `Hair Cuts` in `LADIES`).
- **Section Scope Validation:** When creating or updating a category, `ServiceCategoriesService` validates uniqueness using:
  ```typescript
  where: {
    sectionId,
    name: { equals: name.trim(), mode: 'insensitive' },
    ...(excludeId ? { id: { not: excludeId } } : {}),
  }
  ```
- **Retail Isolation Guard:**
  ```typescript
  const section = await this.prisma.section.findUnique({ where: { id: sectionId } });
  if (section.code === 'RETAIL') {
    throw new BadRequestException('Retail section is reserved for physical products and cannot contain service categories');
  }
  ```

---

## 6. Services Catalog, Decimal Pricing & Audit Logging

- **Decimal Invariant:** Monetary prices are strictly typed with `Prisma.Decimal` and serialized as strings (e.g. `"1500.00"`) across API boundaries to prevent IEEE 754 precision issues.
- **Dedicated Price Modification Guard:** The general `UpdateServiceDto` forbids `price`. Any price alteration must use `PATCH /api/v1/services/:id/price`.
- **Immutable Audit Record:**
  ```typescript
  await this.auditService.log({
    actorId,
    action: 'SERVICE_PRICE_CHANGED',
    entityType: 'Service',
    entityId: id,
    details: {
      serviceCode: service.serviceCode,
      serviceName: service.name,
      previousPrice: service.price.toFixed(2),
      newPrice: newPriceDecimal.toFixed(2),
      difference: difference.toFixed(2),
      reason: dto.reason || 'Price adjustment',
    },
  });
  ```

---

## 7. Normalized Employee Section Assignments & Hairdresser Capability Flag

- **Join Table Migration:** Employees are now linked to `Section` records via `EmployeeSectionAssignment` (`employee_section_assignments`).
- **Transactional Updates:** When modifying an employee's sections, assignments are updated inside a Prisma transaction:
  ```typescript
  await tx.employeeSectionAssignment.deleteMany({ where: { employeeId: id } });
  await tx.employeeSectionAssignment.createMany({
    data: targetSectionIds.map(sectionId => ({ employeeId: id, sectionId })),
  });
  ```
- **Stylist Query Accuracy:** Rather than checking if designation names contain `"hairdresser"`, `EmployeesService.findHairdressers()` uses:
  ```typescript
  where: {
    isActive: true,
    designation: {
      isActive: true,
      canPerformServices: true,
    },
  }
  ```

---

## 8. Dynamic RBAC & Permissions

11 granular permissions were added to `apps/api/src/common/constants/permissions.catalog.ts` under module `'Sections & Services'`:

| Permission Code | Description | Default Roles Assigned |
|---|---|---|
| `sections.read` | View salon business sections and counts | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `sections.manage` | Update section display names and descriptions | `ADMIN` |
| `categories.read` | View service categories | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `categories.create` | Create new service categories | `ADMIN`, `MANAGER` |
| `categories.update` | Update existing service categories | `ADMIN`, `MANAGER` |
| `categories.manage_status` | Toggle category active/inactive status | `ADMIN`, `MANAGER` |
| `categories.delete` | Delete unused service categories | `ADMIN` |
| `services.read` | View salon services catalog | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `services.create` | Create new salon services | `ADMIN`, `MANAGER` |
| `services.update` | Update salon service details | `ADMIN`, `MANAGER` |
| `services.manage_prices` | Update service pricing with audit log | `ADMIN`, `MANAGER` |
| `services.manage_status` | Toggle service active/inactive status | `ADMIN`, `MANAGER` |

---

## 9. Frontend Architecture & User Interface

Implemented under `apps/web/src/features/services/`:
- **Page Layout (`ServicesPage.tsx`):**
  - KPI summary metric cards: Total Services, Active Categories, Canonical Sections, Active Hairdressers.
  - Three tabbed views:
    1. **Services Catalog:** Tabular listing with section/category chips, LKR price formatting (`Rs. 1,500.00`), duration badge, active status pill, and actions dropdown.
    2. **Service Categories:** Section-grouped category cards and table with service count metrics, status toggles, and deletion/edit modals.
    3. **Business Sections:** Canonical sections grid (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`) displaying live category, service, and assigned personnel counts, with locked system indicator.
- **Dialogs & Modals:**
  - `ServiceFormDialog.tsx`: Create and update service with dynamic category filtering based on selected section.
  - `ServiceDetailsDialog.tsx`: Complete service profile with metadata and pricing information.
  - `ServicePriceDialog.tsx`: Dedicated price revision modal showing current price, new price, difference calculation, and justification reason input.
  - `ServiceStatusDialog.tsx`: Deactivation confirmation dialog with operational guidance.
  - `ServiceCategoryFormDialog.tsx`: Category creation/editing modal.
  - `SectionFormDialog.tsx`: Canonical section display name and description configuration modal.
- **Navigation:**
  - Route `/services` wired in `apps/web/src/app/router.tsx`.
  - Sidebar item added with `Scissors` icon and guarded by `usePermission('services.read')`.

---

## 10. Automated Testing & Verification Evidence

All test suites and verification checks passed cleanly:

### 1. Monorepo Quality Gates
- **Typecheck:** `pnpm typecheck` — **0 errors across apps/api and apps/web**.
- **Lint:** `pnpm lint` — **0 errors / warnings across apps/api and apps/web**.
- **Build:** `pnpm build` — **NestJS production dist and Vite web bundle compiled cleanly in 7.84s**.

### 2. Backend Unit Tests (`jest`)
Command: `pnpm --filter api test`
Result: **12 test suites passed, 73 tests passed, 0 failed**.
- `sections.service.spec.ts` (6 tests)
- `service-categories.service.spec.ts` (7 tests)
- `services.service.spec.ts` (6 tests)
- `employees.service.spec.ts` (10 tests)
- `designations.service.spec.ts` (8 tests)
- `users.service.spec.ts` (10 tests)
- `roles.service.spec.ts` (10 tests)
- `auth.service.spec.ts` (7 tests)
- `password.service.spec.ts` (5 tests)
- `audit.service.spec.ts` (2 tests)
- `health.controller.spec.ts` (1 test)
- `config.schema.spec.ts` (1 test)

### 3. Backend Integration E2E Tests (`jest-e2e`)
Command: `pnpm --filter api test:e2e -- test/sections-services.e2e-spec.ts`
Result: **15/15 tests passed against live PostgreSQL database**.
- Section canonical verification (GENTS, LADIES, WEDDINGS, RETAIL).
- Canonical section deactivation protection (400 Bad Request).
- Category creation under RETAIL rejection (400 Bad Request).
- Section-scoped category creation and cross-section coexistence.
- Duplicate category rejection within same section (409 Conflict).
- Negative price rejection (400 Bad Request).
- Service creation in Gents and Ladies with independent pricing.
- Duplicate service code rejection (409 Conflict).
- Dedicated price modification with audit trail logging.
- Service status toggling and paginated filtering.

Regression Integration: `pnpm --filter api test:e2e -- test/employees.e2e-spec.ts`
Result: **15/15 tests passed**, verifying that normalized `EmployeeSectionAssignment` and designation capability flags did not break existing employee workflows.

### 4. Frontend Unit Tests (`vitest`)
Command: `pnpm --filter web test:unit`
Result: **5 test files passed, 24 tests passed, 0 failed**.
- `test/services.test.tsx` (6 tests: renders catalog, displays badges, opens price dialog, formats currency).
- `test/employees.test.tsx` (5 tests).
- `test/roles.test.tsx` (5 tests).
- `test/auth.test.tsx` (6 tests).
- `test/health.test.tsx` (2 tests).

### 5. Playwright Browser E2E Tests
Command: `pnpm --filter web test:e2e`
Result: **4 browser tests passed (Chromium)**.
- `e2e/services.smoke.spec.ts`: Authenticates as admin, navigates to `/services`, verifies catalog tabs, registers new service, adjusts price with audit reason, and validates canonical sections.
- `e2e/employees.smoke.spec.ts`: Employee registration and detail view.
- `e2e/smoke.spec.ts`: Unauthenticated redirect and login/logout flow.

---

## 11. Known Issues & Non-blocking Observations

1. **Section Soft-Deletion:** Canonical sections are marked `isSystem = true` and protected against deletion and deactivation. If custom (non-canonical) sections are introduced in the future, deletion will require checking for orphaned categories, services, and employee assignments.
2. **Category Cascade Warnings:** Deleting a category with zero services is allowed, but UI encourages deactivation over hard deletion to preserve historical associations.
3. **Legacy assignedSections Column:** The deprecated `assignedSections: String[]` column in `Employee` was preserved during migration to prevent schema breaking changes; the backend exclusively reads and writes to `employee_section_assignments`. A future cleanup migration can drop the redundant column once all downstream modules are established.

---

## 12. Traceability Matrix

| Requirement / Task Scope | Technical Design / SRS Anchor | Implementation Component | Verification Evidence |
|---|---|---|---|
| Master list of business sections (Gents, Ladies, Weddings, Retail) | SRS Section 3.2, Architecture Section 4 | `Section` model, `sections.service.ts`, `SectionsList.tsx` | E2E test `sections-services.e2e-spec.ts` (test 1) |
| Protect canonical sections from modification/deletion | SRS Section 3.2 | `sections.service.ts` deactivation guard | E2E test `sections-services.e2e-spec.ts` (test 3) |
| Retail section isolation from salon services | SRS Section 3.2, Business Rules | `service-categories.service.ts`, `services.service.ts` | E2E test `sections-services.e2e-spec.ts` (test 4) |
| Independent prices for identically named services in different sections | SRS Section 3.2 | `Service` model, `services.service.ts` | E2E test `sections-services.e2e-spec.ts` (tests 5, 6, 11) |
| Section-scoped category uniqueness | Architecture Section 4 | `ServiceCategory` model unique constraint | E2E test `sections-services.e2e-spec.ts` (test 7) |
| Non-negative Decimal price storage | SRS Section 3.2, Business Rules | `@db.Decimal(12, 2)`, `@Min(0)` validator | E2E test `sections-services.e2e-spec.ts` (test 9) |
| Price modification audit trail | SRS Section 3.2, Business Rules | `PATCH /services/:id/price`, `AuditService` | E2E test `sections-services.e2e-spec.ts` (test 13) |
| Active-only service filtering | SRS Section 3.2 | `ServiceQueryDto.isActive`, query filters | E2E test `sections-services.e2e-spec.ts` (test 14, 15) |
| Normalized staff section assignments | Technical Design Section 4 | `EmployeeSectionAssignment` join table | E2E test `employees.e2e-spec.ts` regression |
| Hairdresser capability flag | SRS Section 3.1 | `EmployeeDesignation.canPerformServices` | E2E test `employees.e2e-spec.ts` regression |

---

## 13. Architectural Sign-Off & Handoff to TASK-005

- **Feature Completeness:** TASK-004 is 100% complete, fully tested, documented, and verified against all business and architectural requirements.
- **Readiness for Downstream Modules:**
  - `Service` IDs and section codes are stable for later POS invoicing, ticket itemization, and pricing lookups.
  - Hairdresser querying by capability flag (`canPerformServices`) is ready for appointment scheduling and service commission attribution.
- **Next Task:** **TASK-005 — Customer Management** (`tasks/005-customers.md`), establishing the central Customer Master, contact tracking, visit history foundation, and customer profile management.

