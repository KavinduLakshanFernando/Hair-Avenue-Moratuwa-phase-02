# Hair Avenue — Appointment Management & Scheduling Module (`appointments`)

## Overview

The Appointment Management & Scheduling module provides the internal salon staff booking engine, daily and weekly calendar views, stylist scheduling, and concurrency-resilient conflict prevention across Hair Avenue's business sections (`GENTS`, `LADIES`, `WEDDINGS`). Designed for real-world salon operations in Sri Lanka, the module enables staff to book multi-service appointments, sequence service lines with specific stylists, prevent accidental double-booking under concurrent requests using PostgreSQL transaction advisory locks, manage appointment lifecycles, and maintain immutable change and audit history.

---

## Architectural Principles & Core Invariants

### 1. Salon Section Scope & Product Isolation
- **Supported Business Sections:** Appointments can be booked exclusively under `GENTS`, `LADIES`, and `WEDDINGS`.
- **Retail Product Isolation:** Attempting to book products from the `RETAIL` merchandise section as appointment services is strictly rejected with `400 Bad Request`.
- **Section Hierarchy Validation:** All service lines must belong to the appointment's selected salon section (e.g. a Ladies hair treatment cannot be booked under a Gents appointment).

### 2. Multi-Service Sequencing & Performer Flexibility
- **Normalized Service Lines (`AppointmentService`):** An appointment can contain one or more salon treatments (e.g., Haircut + Beard Grooming, or Bridal Makeup + Hair Styling).
- **Service-Level Performer Assignment:** Each service line is independently assigned to an eligible performing employee (hairdresser), rather than forcing a single stylist across all treatments.
- **Sequential Interval Scheduling:** Service lines are scheduled chronologically within the appointment interval:
  - Line 1: `[startTime, startTime + duration_1)`
  - Line 2: `[endTime_1, endTime_1 + duration_2)`
  - Total appointment duration is the sum of service durations.
- **Price Snapshots:** Each service line captures a historical snapshot of the service price (`price: Decimal(12, 2)`), ensuring subsequent catalog price adjustments never distort past or scheduled appointment records.

### 3. Hairdresser Eligibility & Section Assignment
- **Designation Capability Flag:** Only active employees whose designation has `canPerformServices = true` (e.g. `Hairdresser`, `Senior Hairdresser`) are eligible for service performer assignment.
- **Performer eligibility:** Any active employee with `canPerformServices` may be assigned on a line; **section assignment is not required** (appointment still has a required `sectionId` for catalog/services).
- **No Login Requirement:** Performing employees do not require a login account (`UserAccount`) to be assigned to appointment service lines.

### 4. Concurrency-Safe Scheduling & Conflict Engine
- **PostgreSQL Transaction Advisory Locking:** To eliminate double-booking race conditions caused by simultaneous HTTP requests, the booking and rescheduling operations acquire exclusive transaction-scoped advisory locks on the performing employees:
  ```sql
  SELECT pg_advisory_xact_lock(hashtext('employee:' || performerId::text));
  ```
  Performer IDs are sorted alphabetically before lock acquisition to prevent database deadlocks.
- **Half-Open Interval Overlap Rule:** A conflict occurs if and only if:
  ```sql
  existing.start_time < new.end_time AND existing.end_time > new.start_time
  ```
- **Back-to-Back Bookings Permitted:** An appointment ending at 10:45 AM does not collide with a subsequent appointment starting at 10:45 AM (`10:45 > 10:45` is false).
- **Reserving Statuses:** Only active scheduling states hold time slots: `BOOKED`, `CONFIRMED`, `CHECKED_IN`, and `IN_SERVICE`. Cancelled, completed, and no-show appointments release their time slots.

### 5. Appointment Lifecycle State Machine
- **Allowed Status Transitions:**
  - `BOOKED` -> `CONFIRMED`, `CHECKED_IN`, `CANCELLED`, `NO_SHOW`
  - `CONFIRMED` -> `CHECKED_IN`, `CANCELLED`, `NO_SHOW`
  - `CHECKED_IN` -> `IN_SERVICE`, `CANCELLED`
  - `IN_SERVICE` -> `COMPLETED`, `CANCELLED`
  - `COMPLETED` -> Terminal state (immutable, ready for POS billing)
  - `CANCELLED` -> Terminal state (requires mandatory cancellation reason)
  - `NO_SHOW` -> Terminal state
- **Rescheduling Governance:** Rescheduling is permitted exclusively in pre-service states (`BOOKED`, `CONFIRMED`). Shifting dates/times recalculates service intervals, re-verifies stylist availability, updates records atomically, and writes to `AppointmentHistory`.

### 6. Integration Boundaries & Scope Restraints
- **Internal Staff Only:** No customer-facing self-booking portal or public customer logins.
- **Future POS Linkage:** Completed appointments provide the service lines and performing stylists for upcoming POS invoices, without pre-generating invoices or processing payments in this phase.
- **No Speculative Policies:** No cancellation penalties, deposits, or payroll commission calculations are introduced.

---

## Data Models (Prisma Schema)

```prisma
enum AppointmentStatus {
  BOOKED
  CONFIRMED
  CHECKED_IN
  IN_SERVICE
  COMPLETED
  CANCELLED
  NO_SHOW
}

enum AppointmentChangeType {
  CREATED
  RESCHEDULED
  STATUS_CHANGED
  DETAILS_UPDATED
  CANCELLED
}

model Appointment {
  id                   String            @id @default(uuid())
  appointmentNumber    String            @unique @map("appointment_number")
  customerId           String            @map("customer_id")
  sectionId            String            @map("section_id")
  appointmentDate      DateTime          @map("appointment_date") @db.Date
  startTime            DateTime          @map("start_time") @db.Timestamptz
  endTime              DateTime          @map("end_time") @db.Timestamptz
  totalDurationMinutes Int               @map("total_duration_minutes")
  status               AppointmentStatus @default(BOOKED)
  notes                String?
  cancellationReason   String?           @map("cancellation_reason")
  createdById          String?           @map("created_by_id")
  updatedById          String?           @map("updated_by_id")
  createdAt            DateTime          @default(now()) @map("created_at")
  updatedAt            DateTime          @updatedAt @map("updated_at")

  customer Customer             @relation(fields: [customerId], references: [id], onDelete: Restrict)
  section  Section              @relation(fields: [sectionId], references: [id], onDelete: Restrict)
  services AppointmentService[]
  history  AppointmentHistory[]

  @@index([customerId])
  @@index([sectionId])
  @@index([status])
  @@index([startTime, endTime])
  @@index([appointmentDate])
  @@map("appointments")
}

model AppointmentService {
  id              String   @id @default(uuid())
  appointmentId   String   @map("appointment_id")
  serviceId       String   @map("service_id")
  performerId     String   @map("performer_id")
  price           Decimal  @db.Decimal(12, 2)
  durationMinutes Int      @map("duration_minutes")
  startTime       DateTime @map("start_time") @db.Timestamptz
  endTime         DateTime @map("end_time") @db.Timestamptz
  sequenceOrder   Int      @default(1) @map("sequence_order")
  notes           String?
  createdAt       DateTime @default(now()) @map("created_at")
  updatedAt       DateTime @updatedAt @map("updated_at")

  appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)
  service     Service     @relation(fields: [serviceId], references: [id], onDelete: Restrict)
  performer   Employee    @relation(fields: [performerId], references: [id], onDelete: Restrict)

  @@index([appointmentId])
  @@index([serviceId])
  @@index([performerId])
  @@index([performerId, startTime, endTime])
  @@map("appointment_services")
}

model AppointmentHistory {
  id            String                @id @default(uuid())
  appointmentId String                @map("appointment_id")
  changeType    AppointmentChangeType @map("change_type")
  diff          Json?
  reason        String?
  actionSummary String                @map("action_summary")
  changedById   String?               @map("changed_by_id")
  createdAt     DateTime              @default(now()) @map("created_at")

  appointment Appointment @relation(fields: [appointmentId], references: [id], onDelete: Cascade)

  @@index([appointmentId])
  @@index([createdAt])
  @@map("appointment_history")
}
```

---

## Dynamic Permissions Catalog

| Permission Code | Description | Default Roles Assigned |
|---|---|---|
| `appointments.read` | View appointment calendar, daily/weekly schedules, and details | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `appointments.create` | Schedule new client service appointments and assign performing stylists | `ADMIN`, `MANAGER`, `CASHIER` |
| `appointments.update` | Modify appointment details, notes, and service lines | `ADMIN`, `MANAGER`, `CASHIER` |
| `appointments.reschedule` | Reschedule appointment dates, start times, and durations | `ADMIN`, `MANAGER`, `CASHIER` |
| `appointments.manage_status` | Advance appointment lifecycle (check-in, in-service, complete) | `ADMIN`, `MANAGER`, `CASHIER`, `HAIRDRESSER` |
| `appointments.cancel` | Cancel client appointments with documented justification | `ADMIN`, `MANAGER`, `CASHIER` |
| `appointments.view_history` | Inspect appointment change logs, rescheduling records, and audit events | `ADMIN`, `MANAGER`, `CASHIER` |

---

## REST API Specification

Base URL: `/api/v1/appointments`

| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/calendar?startDate=...&endDate=...` | `appointments.read` | Range-based calendar query with section and stylist filtering. Declared before `/:id`. |
| `GET` | `/` | `appointments.read` | Paginated appointments list with search, status, section, performer, and date range filters. |
| `POST` | `/` | `appointments.create` | Book appointment with multi-service sequencing, conflict prevention, and atomic sequence code generation. |
| `GET` | `/:id` | `appointments.read` | Retrieve single appointment details including customer, section, and service lines. |
| `PATCH` | `/:id` | `appointments.update` | Update appointment notes or service lines before service begins. |
| `PATCH` | `/:id/reschedule` | `appointments.reschedule` | Shift appointment date and start time with real-time conflict checking. |
| `PATCH` | `/:id/status` | `appointments.manage_status` | Transition lifecycle status according to the approved state transition matrix. |
| `POST` | `/:id/cancel` | `appointments.cancel` | Cancel appointment with mandatory justification reason. |
| `GET` | `/:id/history` | `appointments.view_history` | Retrieve full modification history log with diffs and operator attribution. |

---

## Frontend Architecture

- **Path:** `apps/web/src/features/appointments/`
- **Route:** `/appointments` (protected by `appointments.read`)
- **Key Components:**
  - `AppointmentsPage`: Master scheduling dashboard with KPI summary cards (Total, Booked/Confirmed, Arrived/In Service, Completed), view mode switcher ("Calendar View" and "List View"), and "Schedule Appointment" action.
  - `AppointmentCalendarView`: Interactive calendar with Day and Week view modes, date navigation (Previous, Today, Next), Section filter, Stylist filter, and appointment chips.
  - `AppointmentsTable`: Directory list view with search, section filter, status filter, sorting, pagination, and action menu (View, Reschedule, Change Status, Cancel).
  - `AppointmentFormDialog`: Multi-service booking dialog featuring:
    - Customer search with phone/name lookup and inline customer registration modal via `CustomerFormDialog`.
    - Business section selection (Gents, Ladies, Weddings).
    - Multi-service line builder with service catalog dropdown (scoped to selected section), stylist dropdown (all active performers), duration override, and price snapshot.
    - Live calculation of total appointment duration and end time preview.
    - Conflict warning banner on schedule clash.
  - `AppointmentRescheduleDialog`: Modal date and start-time adjuster with reason prompt.
  - `AppointmentStatusDialog`: Status progression dialog displaying valid transition targets.
  - `AppointmentCancelDialog`: Cancellation dialog requiring human justification reason.
  - `AppointmentDetailsDialog`: Comprehensive view with tabbed details (Profile, Schedule, Sequenced Services Breakdown) and visual Audit & Change History timeline.
  - `CustomerDetailsDialog`: Integrated "Appointments & Service History" tab rendering live appointments for the customer profile.

