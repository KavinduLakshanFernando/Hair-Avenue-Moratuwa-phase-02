# Hair Avenue — Sections, Service Categories & Services Catalog Module (`services`)

## Overview

The Sections, Service Categories, and Services Catalog module provides the central business taxonomy, operational routing, and service master for the Hair Avenue Salon Management System. It structures salon capabilities across canonical business sections, allows dynamic section-scoped service categorization, enforces non-negative monetary pricing with audit tracking, and normalizes staff section assignments.

---

## Architectural Principles & Core Invariants

### 1. Canonical Business Sections (`Section`)
Hair Avenue operates across exactly four canonical business sections:
- **`GENTS`**: Men's grooming, hair, and beard treatments.
- **`LADIES`**: Women's hair care, styling, coloring, facials, and beauty treatments.
- **`WEDDINGS`**: Specialized bridal dressing, groom packages, and event appointments.
- **`RETAIL`**: Haircare and beauty retail product merchandise and physical retail sales.

**Canonical Immutability & Protection Rules:**
- The canonical section codes (`GENTS`, `LADIES`, `WEDDINGS`, `RETAIL`) are unique, stable system records (`isSystem = true`).
- Deleting canonical sections is strictly disallowed.
- Deactivating canonical sections via status toggle is prohibited by backend guard logic.
- Administrators (`sections.manage`) may update display names and descriptions, but section codes remain immutable.

### 2. Retail Section Isolation
- The `RETAIL` section is designated strictly for retail merchandise sales, barcode tracking, and retail inventory movements.
- Attempting to register a salon service category or a salon service under the `RETAIL` section is explicitly rejected by the backend with `400 Bad Request`.

### 3. Section-Scoped Service Categories (`ServiceCategory`)
- Service categories belong to a parent business section (`GENTS`, `LADIES`, `WEDDINGS`).
- **Section Independence:** Identically named categories (e.g. `Hair Cuts`, `Treatments`) can coexist across different sections (`GENTS` vs `LADIES`) with independent configurations.
- **Section-Level Uniqueness:** Within the *same* business section, category names must be unique (enforced case-insensitively).
- **Referential Integrity:** Deleting a category is only permitted when `serviceCount === 0`. Categories with existing services must be deactivated rather than deleted.

### 4. Salon Services Catalog (`Service`)
- Each service has a stable, uppercase alphanumeric `serviceCode` (e.g. `SRV-GENT-001`, `SRV-LAD-001`).
- Identically named services (e.g. `Hair Cut & Wash`) can coexist across different sections with independent service codes, pricing, and durations.
- **Monetary Pricing Invariants:**
  - Service prices are stored authoritatively using PostgreSQL `@db.Decimal(12, 2)` and processed with `Prisma.Decimal`.
  - Negative prices are strictly prohibited (`@Min(0)`).
  - Price changes are executed through a specialized endpoint (`PATCH /services/:id/price`) requiring `services.manage_prices`.
  - Every price revision logs previous price, new price, difference amount, and operational justification in the immutable security audit log (`SERVICE_PRICE_CHANGED`).
- **Duration Tracking:** Optional estimated service duration in minutes (positive integer) for future appointment scheduling and calendar capacity planning.

### 5. Normalized Employee Section Assignments (`EmployeeSectionAssignment`)
- Fully migrated from the temporary string array (`assignedSections: String[]`) to the normalized join table `EmployeeSectionAssignment`.
- Establishes referential integrity to `Section` with `onDelete: Cascade` on employee removal and `onDelete: Restrict` on section removal.
- Staff members can be assigned to multiple sections simultaneously.
- Supported in employee creation, update, and search filtering (`sectionAssignments: { some: { section: { code: query.section } } }`).

### 6. Hairdresser Eligibility Capability Flag (`canPerformServices`)
- Replaced fragile string matching (`name ILIKE '%hairdresser%'`) with a dedicated boolean capability flag: `EmployeeDesignation.canPerformServices`.
- Seeded `true` for `Hairdresser` and `Senior Hairdresser`.
- Performing stylist queries filter by `isActive = true`, `designation.isActive = true`, and `designation.canPerformServices = true`.

---

## Data Models (Prisma Schema)

```prisma
model Section {
  id          String   @id @default(uuid())
  code        String   @unique
  name        String
  description String?
  isSystem    Boolean  @default(true) @map("is_system")
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  categories          ServiceCategory[]
  services            Service[]
  employeeAssignments EmployeeSectionAssignment[]

  @@map("sections")
}

model ServiceCategory {
  id          String   @id @default(uuid())
  sectionId   String   @map("section_id")
  name        String
  description String?
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")

  section  Section   @relation(fields: [sectionId], references: [id], onDelete: Restrict)
  services Service[]

  @@unique([sectionId, name])
  @@index([sectionId])
  @@index([isActive])
  @@map("service_categories")
}

model Service {
  id              String   @id @default(uuid())
  serviceCode     String   @unique @map("service_code")
  name            String
  description     String?
  price           Decimal  @db.Decimal(12, 2)
  durationMinutes Int?     @map("duration_minutes")
  sectionId       String   @map("section_id")
  categoryId      String   @map("category_id")
  isActive        Boolean  @default(true) @map("is_active")
  createdById     String?  @map("created_by_id")
  updatedById     String?  @map("updated_by_id")
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  section  Section         @relation(fields: [sectionId], references: [id], onDelete: Restrict)
  category ServiceCategory @relation(fields: [categoryId], references: [id], onDelete: Restrict)

  @@index([sectionId])
  @@index([categoryId])
  @@index([isActive])
  @@map("services")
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
```

---

## Dynamic RBAC & Permissions Matrix

All section and service capabilities require explicit namespaced permissions seeded across standard roles:

| Permission | Module | Description | ADMIN | MANAGER | CASHIER | HAIRDRESSER |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| `sections.read` | Sections & Services | View business sections list and counts | Yes | Yes | Yes | Yes |
| `sections.manage` | Sections & Services | Configure section display names and descriptions | Yes | Yes | No | No |
| `service_categories.read` | Sections & Services | View service categories | Yes | Yes | Yes | Yes |
| `service_categories.create` | Sections & Services | Create service categories under salon sections | Yes | Yes | No | No |
| `service_categories.update` | Sections & Services | Update service category details | Yes | Yes | No | No |
| `service_categories.manage_status` | Sections & Services | Activate, deactivate, or delete categories | Yes | Yes | No | No |
| `services.read` | Sections & Services | Browse and view services catalog | Yes | Yes | Yes | Yes |
| `services.create` | Sections & Services | Register new salon services | Yes | Yes | No | No |
| `services.update` | Sections & Services | Update service details and durations | Yes | Yes | No | No |
| `services.manage_status` | Sections & Services | Activate or deactivate services | Yes | Yes | No | No |
| `services.manage_prices` | Sections & Services | Adjust service monetary prices with audit tracking | Yes | Yes | No | No |

---

## REST API Endpoints

All endpoints are prefixed with `/api/v1` and require Bearer JWT authentication.

### Sections (`/api/v1/sections`)
- `GET /api/v1/sections`: List canonical business sections with category, service, and employee counts.
- `GET /api/v1/sections/:id`: Get detailed section information.
- `PATCH /api/v1/sections/:id`: Update section display name and description (`sections.manage`).
- `PATCH /api/v1/sections/:id/status`: Toggle section active status (guarded against canonical sections).

### Service Categories (`/api/v1/service-categories`)
- `GET /api/v1/service-categories`: List categories with optional `sectionId`, `isActive`, or `search` query filters.
- `GET /api/v1/service-categories/:id`: Get category details.
- `POST /api/v1/service-categories`: Create category (`service_categories.create`). Rejects `RETAIL` section. Enforces unique name per section.
- `PATCH /api/v1/service-categories/:id`: Update category title or description (`service_categories.update`).
- `PATCH /api/v1/service-categories/:id/status`: Toggle category active status (`service_categories.manage_status`).
- `DELETE /api/v1/service-categories/:id`: Delete empty category (`service_categories.manage_status`). Rejects if referenced by services.

### Services Catalog (`/api/v1/services`)
- `GET /api/v1/services`: Paginated list with `page`, `limit`, `search`, `sectionId`, `categoryId`, `isActive`.
- `GET /api/v1/services/:id`: Get full service profile including section and category associations.
- `POST /api/v1/services`: Create service (`services.create`). Enforces unique `serviceCode`, non-negative decimal price, valid section and category.
- `PATCH /api/v1/services/:id`: Update service name, description, duration, or category within the same section (`services.update`).
- `PATCH /api/v1/services/:id/price`: Adjust base price with difference calculation and audit reason (`services.manage_prices`).
- `PATCH /api/v1/services/:id/status`: Activate or deactivate service (`services.manage_status`). Prevents activation if parent section/category is inactive.

---

## Security & Audit Events

The module integrates with `AuditService` to emit immutable `SecurityAuditEvent` records:
- `SECTION_UPDATED`: Records changed display name and description.
- `SECTION_STATUS_CHANGED`: Records status transition.
- `SERVICE_CATEGORY_CREATED`: Records name, section code, and category ID.
- `SERVICE_CATEGORY_UPDATED`: Records previous and updated details.
- `SERVICE_CATEGORY_STATUS_CHANGED`: Records status transition.
- `SERVICE_CATEGORY_DELETED`: Records category deletion.
- `SERVICE_CREATED`: Records service code, name, price, duration, and section.
- `SERVICE_UPDATED`: Records changes to name, description, category, duration.
- `SERVICE_PRICE_CHANGED`: Records previous price, new price, monetary difference, and justification reason.
- `SERVICE_STATUS_CHANGED`: Records status transition and reason.

