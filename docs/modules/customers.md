# Hair Avenue — Customer Master & CRM Module (`customers`)

## Overview

The Customer Master & CRM module provides the single, centralized source of truth for client records across the entire Hair Avenue Salon Management System. Designed for high concurrency and real-world salon operations in Sri Lanka, the module enables rapid customer lookups during walk-in appointments, POS billing, and phone inquiries, handles shared family phone numbers seamlessly, and maintains an immutable audit trail of customer profile changes.

---

## Architectural Principles & Core Invariants

### 1. Centralized Single Customer Master
- **Cross-Section Continuity:** A single customer master is shared across all four canonical salon sections: `GENTS`, `LADIES`, `WEDDINGS`, and `RETAIL`.
- **No Per-Section Silos:** Customers are never partitioned into separate section-specific tables. A client receiving a haircut in GENTS, bridal styling in WEDDINGS, and purchasing shampoo in RETAIL shares a single customer profile, code, and history.

### 2. Concurrency-Resilient Customer Code Generation
- **Atomic PostgreSQL Sequence:** Customer codes are allocated using an atomic PostgreSQL sequence:
  ```sql
  CREATE SEQUENCE IF NOT EXISTS customer_code_seq START WITH 1 INCREMENT BY 1;
  ```
- **Zero Race Conditions:** The generation uses `nextval('customer_code_seq')`, eliminating table-level locks and `MAX(customerCode) + 1` race conditions during simultaneous customer registrations.
- **Format:** Formatted as `CUST-` followed by a 5-digit zero-padded number (e.g. `CUST-00001`, `CUST-00042`).

### 3. Sri Lankan & International Phone Normalization
- **Authoritative Normalization:** Standardizes phone numbers before storage and querying:
  - Sri Lankan local mobile (`07XXXXXXXX`): Strips leading `0`, prepends `+94` -> `+947XXXXXXXX`.
  - Sri Lankan national prefix (`947XXXXXXXX`): Prepends `+` -> `+947XXXXXXXX`.
  - Already normalized (`+947XXXXXXXX`): Retained as-is.
  - Formatted / spaced numbers (`077-123 4567`): Strips spaces, dashes, parentheses -> `+94771234567`.
  - International numbers: Validated against the general E.164 standard (`^\+[1-9]\d{7,14}$`).
- **Dual Storage:**
  - `mobileNumber`: The raw string as entered by the operator (e.g., `077 123 4567`).
  - `normalizedMobileNumber`: The canonical standardized form (e.g., `+94771234567`), indexed for fast lookup.

### 4. Duplicate Prevention vs. Family Phone Sharing Policy
- **Real-World Problem:** In salon environments, family members (husband/wife, parent/child) frequently share the same mobile phone number. A hard database unique constraint on phone number rejects valid family registrations.
- **Accidental Duplicate Block:** Accidental duplicate profiles with the *same normalized phone number* and the *same case-insensitive full name* are strictly rejected (`409 Conflict`).
- **Family Phone Sharing Permitted:** Distinct individuals (e.g., "Kamal Silva" and "Nimali Silva") sharing `0771234567` are permitted.
- **Disambiguation Support:** The customer lookup API returns a `hasSharedPhone: true` flag and all matching customer profiles, allowing the receptionist/cashier to select the correct family member.

### 5. Profile Modification History & Auditability
- **Field-Level Diff History:** Every update to a customer profile automatically creates a `CustomerHistory` record containing:
  - `changeType`: `CREATED`, `UPDATED`, `STATUS_CHANGED`, or `DEACTIVATED`.
  - `diff`: JSON snapshot of changed fields showing `{ [field]: { from, to } }`.
  - `reason`: Operator-supplied explanation for status changes or sensitive updates.
  - `changedById`: Foreign key to the staff `User` who performed the modification.
- **Security Audit Logging:** All customer creations, profile updates, and activation/deactivation actions trigger immutable events in `AuditService` (`CUSTOMER_CREATED`, `CUSTOMER_UPDATED`, `CUSTOMER_STATUS_CHANGED`).

### 6. Scope Boundaries & Staff Access Control
- **Internal Staff Only:** This module is strictly for internal salon staff (Cashiers, Hairdressers, Managers, Admins).
- **No Public Customer Accounts:** Customers do not have login credentials, passwords, or public-facing web portals.
- **No Speculative Modules:** Appointments, POS billing, loyalty programs, and gift vouchers integrate with this customer master in future tasks.

---

## Data Models (Prisma Schema)

```prisma
enum Gender {
  MALE
  FEMALE
  OTHER
  UNSPECIFIED
}

enum CustomerChangeType {
  CREATED
  UPDATED
  STATUS_CHANGED
  DEACTIVATED
}

model Customer {
  id                     String    @id @default(uuid())
  customerCode           String    @unique @map("customer_code")
  fullName               String    @map("full_name")
  mobileNumber           String    @map("mobile_number")
  normalizedMobileNumber String    @map("normalized_mobile_number")
  email                  String?
  address                String?
  gender                 Gender    @default(UNSPECIFIED)
  birthDate              DateTime? @map("birth_date") @db.Date
  notes                  String?
  isActive               Boolean   @default(true) @map("is_active")

  createdById            String    @map("created_by_id")
  createdBy              User      @relation("CustomerCreatedBy", fields: [createdById], references: [id])
  updatedById            String?   @map("updated_by_id")
  updatedBy              User?     @relation("CustomerUpdatedBy", fields: [updatedById], references: [id])

  createdAt              DateTime  @default(now()) @map("created_at")
  updatedAt              DateTime  @updatedAt @map("updated_at")

  history                CustomerHistory[]

  @@index([normalizedMobileNumber])
  @@index([customerCode])
  @@index([fullName])
  @@index([isActive])
  @@map("customers")
}

model CustomerHistory {
  id          String             @id @default(uuid())
  customerId  String             @map("customer_id")
  customer    Customer           @relation(fields: [customerId], references: [id], onDelete: Cascade)
  changeType  CustomerChangeType @map("change_type")
  diff        Json
  reason      String?
  changedById String             @map("changed_by_id")
  changedBy   User               @relation("CustomerHistoryChangedBy", fields: [changedById], references: [id])
  createdAt   DateTime           @default(now()) @map("created_at")

  @@index([customerId])
  @@index([createdAt])
  @@map("customer_history")
}
```

---

## Dynamic Permissions Catalog

The following permissions are defined in `permissions.catalog.ts` under the `Customers` module:

| Permission Code | Description | Default Roles Assigned |
|---|---|---|
| `customers.read` | View customer directory, profiles, and basic statistics | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `customers.lookup` | Real-time search by phone, code, or name for billing & booking | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `customers.create` | Register new customer profiles | `ADMIN`, `MANAGER`, `CASHIER` |
| `customers.update` | Edit existing customer contact info and preferences | `ADMIN`, `MANAGER`, `CASHIER` |
| `customers.manage_status` | Activate, deactivate, or suspend customer profiles with reason | `ADMIN`, `MANAGER` |
| `customers.view_history` | Inspect full customer profile audit diffs and change log | `ADMIN`, `MANAGER` |

---

## REST API Specification

Base URL: `/api/v1/customers`

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/lookup?q=...` | `customers.lookup` | Quick search by phone/code/name. Returns `hasSharedPhone` and matching customers. Declared before `/:id` route. |
| `GET` | `/` | `customers.read` | Paginated customer list with filters (`search`, `status`, `gender`, `page`, `limit`). |
| `POST` | `/` | `customers.create` | Register new customer. Generates atomic `customerCode` and normalizes phone. |
| `GET` | `/:id` | `customers.read` | Retrieve single customer full profile by UUID. |
| `PATCH` | `/:id` | `customers.update` | Update customer details. Records field diff in `CustomerHistory`. |
| `PATCH` | `/:id/status` | `customers.manage_status` | Toggle active/inactive status with mandatory audit reason. |
| `GET` | `/:id/history` | `customers.view_history` | Fetch complete modification history log with diffs and operator metadata. |
| `POST` | `/imports/customers` | `customers.create` | Bulk Excel/CSV import (see below). |

### Bulk Excel import

- **UI:** Customers → **Import Customers (CSV/Excel)** (`ExcelImportDialog`).
- **Simple format (no header row):** column A = full name, column B = mobile. Matches legacy salon spreadsheets; Excel numeric cells that drop leading zeros (8- or 9-digit remnants) are normalized to `07XXXXXXXX`.
- **Headered format:** optional sheet with `Customer Name`, `Mobile Number`, `Gender`, `City`, `Notes`.
- **Dedup:** rows whose normalized phone already exists are skipped (no overwrite).
- **Template download:** `Hair_Avenue_Customers_Template.xlsx` includes both “Simple (no headers)” and “With column headers” sheets.

---

## Frontend Architecture

- **Path:** `apps/web/src/features/customers/`
- **Route:** `/customers` (protected by `customers.read`)
- **Key Components:**
  - `CustomersPage`: Master-detail dashboard with KPI summary cards (Total, Active, Inactive, New This Month), filter bar, search, and pagination.
  - `CustomersTable`: Displays Customer Code, Full Name, Mobile Number, Gender, Status badge, and Actions (View Details, Edit Profile, Toggle Status).
  - `CustomerFormDialog`: Add/Edit customer modal with live family phone lookup warning ("Shared phone detected with Kamal Silva"), Zod schema validation, and birth date picker.
  - `CustomerDetailsDialog`: Tabbed profile view (Profile Info, Change History log with JSON diff rendering, and placeholders for future Appointments and POS Invoices).
  - `CustomerStatusDialog`: Deactivation/activation modal requiring human justification reason.
  - `CustomerSearch`: Standalone autocomplete component for POS/appointment integration with debounce and shared-phone indicators.

