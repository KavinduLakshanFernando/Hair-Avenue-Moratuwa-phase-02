# Hair Avenue — Employee Master & Hairdresser Management Module (`employees`)

## Overview

The Employee Master module establishes the single authoritative source of truth for all staff members across the Hair Avenue Salon Management System. It manages personnel profiles, dynamic job designations, hairdresser designations, multi-section salon assignments, career history transitions, and an optional 1-to-1 link with operational `UserAccount` credentials.

---

## Architectural Principles & Core Invariants

1. **Exactly ONE Central Employee Master:**
   - Every staff member (Hairdressers, Senior Stylists, Cashiers, Managers, Stock Keepers, Apprentices, Cleaners, etc.) is registered exclusively in the `Employee` model.
   - Hairdresser is strictly a job designation (`EmployeeDesignation`), **not** an independent employee table, separate database schema, or parallel management system.
   - Salon operations (e.g. POS service billing, appointment scheduling, queue management) query the central Employee Master filtering by designation (`Hairdresser` / `Senior Hairdresser`).

2. **Decoupling of Employment Profile and Login Credentials:**
   - `UserAccount` and `Employee` are distinct entities.
   - Creating an employee in the central Employee Master does **not** automatically provision a login username or system credentials. Many salon employees (e.g. apprentice stylists, assistants) do not need system access.
   - When an employee requires POS or back-office access (e.g. Cashier, Manager, Stylist viewing appointments), an administrator links an existing `UserAccount` to the `Employee`.

3. **Strict 1-to-1 Mapping between Employee and UserAccount:**
   - `UserAccount.employeeId` is an optional, unique foreign key referencing `Employee.id`.
   - Each employee can be linked to at most one user account.
   - Each user account can be linked to at most one employee.
   - System user accounts without an employee link (such as the initial bootstrap `admin`) remain completely valid and operational.

4. **Dynamic, Database-Driven Designations (`EmployeeDesignation`):**
   - Job titles are database-driven rather than hardcoded enums.
   - Initial seeded designations include: `Hairdresser`, `Senior Hairdresser`, `Cashier`, `Manager`, `Stock Keeper`.
   - Administrators can create, update, or soft-deactivate designations dynamically (`employees.manage_designations`).
   - **Referential Integrity Protection:** Designations cannot be deleted if referenced by any current employee record or past career transition history.

5. **Historical Career Transition Auditing (`EmployeeDesignationHistory`):**
   - When an employee is created, an initial career history record is recorded (`previousDesignationId = null`).
   - When an employee's designation changes (e.g., promotion from *Hairdresser* to *Senior Hairdresser*), the system automatically inserts an `EmployeeDesignationHistory` record storing `previousDesignationId`, new `designationId`, `effectiveDate`, `changedById`, and operational `reason`.

6. **Relational Section Assignments (`EmployeeSectionAssignment`):**
   - Completed in TASK-004 (*Sections & Services Catalog*): Temporary `assignedSections: String[]` has been fully migrated to the relational `EmployeeSectionAssignment` join table.
   - Staff members are linked to canonical `Section` records (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`).
   - Staff members can work across multiple sections simultaneously with referential integrity and cascading deletes upon employee removal.
   - APIs return both `assignedSections: string[]` (for backward compatibility) and `assignedSectionDetails: Array<{ id, code, name }>`.

7. **Hairdresser Capability Flag (`EmployeeDesignation.canPerformServices`):**
   - Rather than relying on fragile string matching (`name ILIKE '%hairdresser%'`), designations feature an explicit boolean flag: `canPerformServices`.
   - Seeded `true` for `Hairdresser` and `Senior Hairdresser`.
   - Salon operations query service performers via `where: { isActive: true, designation: { canPerformServices: true, isActive: true } }`.

8. **Security & Audit Tracking:**
   - All employee lifecycle actions (`EMPLOYEE_CREATED`, `EMPLOYEE_UPDATED`, `EMPLOYEE_STATUS_CHANGED`, `EMPLOYEE_USER_ACCOUNT_LINKED`, `EMPLOYEE_USER_ACCOUNT_UNLINKED`, `DESIGNATION_CREATED`, `DESIGNATION_UPDATED`, `DESIGNATION_STATUS_CHANGED`, `DESIGNATION_DELETED`) are audited via `AuditService` in `SecurityAuditEvent`.
   - No passwords or sensitive tokens are stored or logged.

---

## Data Models (Prisma Schema)

```prisma
model Employee {
  id               String    @id @default(uuid())
  employeeCode     String    @unique @map("employee_code")
  memberNo         Int?      @unique @map("member_no")
  fullName         String    @map("full_name")
  nameWithInitials String?   @map("name_with_initials")
  nic              String?   @unique @map("nic")
  phone            String?
  email            String?
  address          String?
  joinDate         DateTime  @default(now()) @map("join_date")
  exitDate         DateTime? @map("exit_date")
  designationId    String?   @map("designation_id")
  isActive         Boolean   @default(true) @map("is_active")
  notes            String?
  createdById      String?   @map("created_by_id")
  updatedById      String?   @map("updated_by_id")
  createdAt        DateTime  @default(now()) @map("created_at")
  updatedAt        DateTime  @updatedAt @map("updated_at")

  designation        EmployeeDesignation?         @relation(fields: [designationId], references: [id])
  designationHistory EmployeeDesignationHistory[]
  userAccount        UserAccount?
  sectionAssignments EmployeeSectionAssignment[]

  @@index([designationId])
  @@index([isActive])
  @@map("employees")
}

model EmployeeSectionAssignment {
  id           String    @id @default(uuid())
  employeeId   String    @map("employee_id")
  sectionId    String    @map("section_id")
  assignedAt   DateTime  @default(now()) @map("assigned_at")
  assignedById String?   @map("assigned_by_id")

  employee Employee @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  section  Section  @relation(fields: [sectionId], references: [id], onDelete: Restrict)

  @@unique([employeeId, sectionId])
  @@index([employeeId])
  @@index([sectionId])
  @@map("employee_section_assignments")
}

model EmployeeDesignation {
  id                 String   @id @default(uuid())
  name               String   @unique
  description        String?
  canPerformServices Boolean  @default(false) @map("can_perform_services")
  isActive           Boolean  @default(true) @map("is_active")
  createdAt          DateTime @default(now()) @map("created_at")
  updatedAt          DateTime @updatedAt @map("updated_at")

  employees         Employee[]
  historyAsCurrent  EmployeeDesignationHistory[] @relation("CurrentDesignation")
  historyAsPrevious EmployeeDesignationHistory[] @relation("PreviousDesignation")

  @@index([isActive])
  @@map("employee_designations")
}
}

model EmployeeDesignation {
  id          String   @id @default(uuid())
  name        String   @unique
  description String?
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  employees          Employee[]
  historyAsCurrent   EmployeeDesignationHistory[] @relation("CurrentDesignation")
  historyAsPrevious  EmployeeDesignationHistory[] @relation("PreviousDesignation")

  @@map("employee_designations")
}

model EmployeeDesignationHistory {
  id                    String    @id @default(uuid())
  employeeId            String    @map("employee_id")
  designationId         String    @map("designation_id")
  previousDesignationId String?   @map("previous_designation_id")
  changedById           String?   @map("changed_by_id")
  reason                String?
  effectiveDate         DateTime  @default(now()) @map("effective_date")
  createdAt             DateTime  @default(now()) @map("created_at")

  employee            Employee             @relation(fields: [employeeId], references: [id], onDelete: Cascade)
  designation         EmployeeDesignation  @relation("CurrentDesignation", fields: [designationId], references: [id])
  previousDesignation EmployeeDesignation? @relation("PreviousDesignation", fields: [previousDesignationId], references: [id])

  @@index([employeeId])
  @@index([designationId])
  @@map("employee_designation_history")
}
```

---

## Role & Permission Catalog

The following permissions are registered in the system catalog under the `Employees` module:

| Permission Code | Name | Description |
|---|---|---|
| `employees.read` | View Employees | View central employee master, profiles, and designations |
| `employees.create` | Create Employees | Register new employee records in the central employee master |
| `employees.update` | Update Employees | Modify employee personal details, contacts, and section assignments |
| `employees.manage_status` | Manage Employee Status | Activate or deactivate employee status |
| `employees.manage_designations` | Manage Designations | Create, update, or deactivate dynamic designations |
| `employees.view_history` | View Designation History | Inspect employee career and designation transition history |

---

## REST API Endpoints

### 1. Employees (`/api/v1/employees`)

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/employees` | `employees.read` | Paginated list with search, `designationId`, `section`, `isActive`, optional `includePerformanceStats` (default true) returning `issuedSalesPerformance` from issued invoice lines |
| `GET` | `/api/v1/employees/hairdressers` | `employees.read` | List active employees designated as Hairdressers (for POS & Appointments) |
| `POST` | `/api/v1/employees` | `employees.create` | Register employee; records initial career history |
| `GET` | `/api/v1/employees/:id` | `employees.read` | Full profile with designation, userAccount, and designationHistory |
| `PATCH` | `/api/v1/employees/:id` | `employees.update` | Update details; records career history if designation changed |
| `PATCH` | `/api/v1/employees/:id/status` | `employees.manage_status` | Toggle active/suspended status with audit reason |
| `PATCH` | `/api/v1/employees/:id/link-account` | `employees.update` | Link or unlink operational `UserAccount` (1-to-1) |
| `GET` | `/api/v1/employees/:id/history` | `employees.view_history` | Chronological designation transition history timeline |

### 2. Designations (`/api/v1/designations`)

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/designations` | `employees.read` | List all designations with employee counts |
| `POST` | `/api/v1/designations` | `employees.manage_designations` | Create a new dynamic designation |
| `GET` | `/api/v1/designations/:id` | `employees.read` | Get designation details |
| `PATCH` | `/api/v1/designations/:id` | `employees.manage_designations` | Update designation name and description |
| `PATCH` | `/api/v1/designations/:id/status` | `employees.manage_designations` | Enable or disable designation |
| `DELETE` | `/api/v1/designations/:id` | `employees.manage_designations` | Delete unreferenced designation |

---

## Frontend Architecture (`apps/web/src/features/employees`)

- **Schemas (`schemas/employee.schema.ts`):** Zod schemas validating employee code format, phone numbers, email, join date, designation selection, and section checkboxes.
- **Pages (`pages/EmployeesPage.tsx`):**
  - Metric summary cards (Total Staff, Active Hairdressers, Active on Page, Designations).
  - Search input with debounce and filters for designation, section, and status.
  - Pagination controls.
- **Components:**
  - `EmployeesTable.tsx`: Full table with hairdresser scissors icon highlight, section tags, **Issued sales** (sum of line totals on `ISSUED` invoices where employee is performer), linked user indicator, and action dropdown.
  - `EmployeeFormDialog.tsx`: Create / edit modal dialog with clear distinction of non-credential creation.
  - `EmployeeDetailsDialog.tsx`: Personal details and career transition history timeline.
  - `DesignationManagementDialog.tsx`: Modal to view, add, edit, and toggle active status of dynamic designations.
  - `LinkUserAccountDialog.tsx`: Dedicated modal to link/unlink operational `UserAccount` credentials enforcing 1-to-1 mapping.
  - `EmployeeStatusDialog.tsx`: Confirmation dialog for activation and suspension with audit reasoning.
- **Navigation:**
  - Route `/employees` protected with `<AuthGuard requiredPermission="employees.read">`.
  - Sidebar navigation item enabled for staff with `employees.read` permission.

## Employee Performance reporting (`/employees/performance`)

- **API**
  - `GET /api/v1/employees/performance/daily?date=YYYY-MM-DD` — Colombo business-day rollup for active service performers: issued invoice line sales, payment-method mix (proportional to confirmed payments), appointment vs walk-in mix.
  - `GET /api/v1/employees/:id/performance?mode=DAY|MONTH&…` — per-employee daily rows inside the selected period.
- **UI** (Hair Avenue styling — light plum accents, not reference dark theme)
  - **Daily statistics** — date picker, invoice KPIs, stylist table (payment/customer mix badges).
  - **Employees** — performer card grid to open detail.
  - **Detail** — day/month filter, invoice KPI card, daily breakdown table.
- **Limitations (explicit)**
  - Payroll **advances** and **attendance** columns render placeholders until payroll/attendance modules ship (`advancesModuleAvailable: false`, `attendanceModuleAvailable: false`).

