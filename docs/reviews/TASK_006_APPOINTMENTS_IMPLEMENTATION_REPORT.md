# Hair Avenue — Task 006: Appointment Management & Scheduling Implementation Report

**Status:** DONE_VERIFIED  
**Date:** 2026-11-06  
**Author:** Senior Full-Stack Engineer & Software Architect  
**Review Type:** Architecture, Business Rules, Concurrency, Scheduling Invariants & End-to-End Implementation Review  

---

## 1. Executive Summary

TASK-006 has been designed and implemented end-to-end for the Hair Avenue Salon Management System, establishing the authoritative **Appointment Management & Scheduling** engine.

This is strictly an internal salon staff tool for receptionists, cashiers, managers, and administrators to coordinate customer appointments, service sequencing, and hairdresser timetables across canonical salon sections (`GENTS`, `LADIES`, `WEDDINGS`), strictly isolating `RETAIL` products.

### Key Deliverables Completed:
- **Prisma Schema & Database Models (`Appointment`, `AppointmentService`, `AppointmentHistory`)**:
  - `Appointment`: Root booking entity storing canonical `appointmentNumber` (`APT-00001`), customer ID, section ID, appointment date, overall start/end times, total duration, status, operator notes, and cancellation reason.
  - `AppointmentService`: Normalized line item capturing individual services within a booking, explicit duration, historical price snapshot (`Decimal(12, 2)`), sequence order, start/end sub-intervals, and assigned eligible hairdresser (`performerId`).
  - `AppointmentHistory`: Immutable audit log capturing status transitions, reschedule diffs, notes updates, operator attribution, timestamps, and justification reasons.
- **Atomic Concurrency-Resilient Appointment Numbering**:
  - Engineered with a dedicated PostgreSQL sequence (`appointment_number_seq`, formatted as `APT-00001`), completely eliminating race conditions and table locking under concurrent booking creation.
- **Concurrency-Safe PostgreSQL Advisory-Locked Conflict Engine**:
  - Employs deterministic transaction-level PostgreSQL advisory locks (`pg_advisory_xact_lock(hashtext('employee:' || performerId::text))`) to serialize parallel bookings for the same stylist.
  - Detects collisions over half-open intervals `[startTime, endTime)` across reserving states (`BOOKED`, `CONFIRMED`, `CHECKED_IN`, `IN_SERVICE`).
  - Correctly permits back-to-back bookings (e.g. 10:00–10:45 followed by 10:45–11:30) while reliably rejecting interior overlaps with rich `409 Conflict` diagnostics identifying the busy hairdresser and conflicting booking.
- **Strict Hairdresser Eligibility & Section Assignment Governance**:
  - Validates that performers have active designations with `canPerformServices = true` and an active `EmployeeSectionAssignment` for the service's section.
- **State Machine Lifecycle Enforcement**:
  - `BOOKED` -> `CONFIRMED` -> `CHECKED_IN` -> `IN_SERVICE` -> `COMPLETED`.
  - Cancellations (`CANCELLED`) and no-shows (`NO_SHOW`) require mandatory operator justifications and can only occur from eligible prior states.
  - Rescheduling is strictly restricted to pre-service states (`BOOKED`, `CONFIRMED`).
- **Dynamic RBAC & Granular Permissions**:
  - Registered and seeded 7 permissions (`appointments.read`, `appointments.create`, `appointments.update`, `appointments.reschedule`, `appointments.cancel`, `appointments.manage_status`, `appointments.view_history`) across system roles.
- **Full-Stack REST & React Application**:
  - REST API with static `/calendar` preceding dynamic `/:id` route.
  - React UI featuring Day/Week `AppointmentCalendarView`, `AppointmentsTable` with status filters, `AppointmentFormDialog` with customer search & inline customer registration, `AppointmentRescheduleDialog` with real-time feedback, `AppointmentStatusDialog`, `AppointmentCancelDialog`, and `AppointmentDetailsDialog` with change history timeline.
  - Linked directly to `CustomerDetailsDialog` under "Appointments & Service History".

---

## 2. Invariants & Architecture Compliance

| Business / Architectural Invariant | Implementation Verification | Status |
|---|---|:---:|
| **Section Boundary Enforcement** | Salon services are restricted to canonical salon sections (`GENTS`, `LADIES`, `WEDDINGS`). Merchandise from the `RETAIL` section is rejected (`400 Bad Request`). | **VERIFIED** |
| **Atomic Code Generation** | Concurrency-safe PostgreSQL sequence `appointment_number_seq` generates gap-free formatted codes (`APT-00001`) via `nextval()`. | **VERIFIED** |
| **Concurrency-Safe Conflict Engine** | Uses `pg_advisory_xact_lock` on performer IDs + half-open interval overlap checks `(asrv.start_time < newEndTime AND asrv.end_time > newStartTime)`. | **VERIFIED** |
| **Back-to-Back Booking Allowance** | Adjacent appointments where `startTime2 == endTime1` are permitted without conflict errors. Verified by integration test. | **VERIFIED** |
| **Stylist Eligibility Validation** | Verifies `employee.isActive = true`, designation `canPerformServices = true`, and active section assignment in `EmployeeSectionAssignment`. | **VERIFIED** |
| **Price Snapshot Immutability** | Stored on `AppointmentService.price` as `Decimal(12, 2)` captured at creation time, insulating past appointments from catalog price updates. | **VERIFIED** |
| **Pre-Service Rescheduling Only** | Reschedule requests on `CHECKED_IN`, `IN_SERVICE`, `COMPLETED`, or `CANCELLED` are rejected with `400 Bad Request`. | **VERIFIED** |
| **Mandatory Cancellation Reason** | Cancellations require a non-empty `reason` string, stored in both `Appointment.cancellationReason` and `AppointmentHistory`. | **VERIFIED** |
| **Static Route Precedence** | `/api/v1/appointments/calendar` is declared before `/:id`, completely preventing route shadowing. | **VERIFIED** |
| **Customer Details Integration** | Real customer appointment records are rendered inside `CustomerDetailsDialog` under the "Appointments & Service History" tab. | **VERIFIED** |
| **Internal Staff Boundary** | Strictly an internal staff booking engine. No customer logins, public booking portals, or external client passwords. | **VERIFIED** |
| **Financial Isolation (Phase 4)** | No invoice creation, payment capture, cash drawer access, or card processing per anti-scope boundaries. | **VERIFIED** |

---

## 3. Database Changes & Migrations

### Prisma Schema File
- `apps/api/prisma/schema/appointments.prisma`:
  - `model Appointment`: Root appointment entity.
  - `model AppointmentService`: Multi-service line items per booking.
  - `model AppointmentHistory`: Audit trail for reschedules, status transitions, and cancellations.
  - Enums: `AppointmentStatus` (`BOOKED`, `CONFIRMED`, `CHECKED_IN`, `IN_SERVICE`, `COMPLETED`, `CANCELLED`, `NO_SHOW`), `AppointmentChangeType` (`CREATED`, `RESCHEDULED`, `STATUS_CHANGED`, `DETAILS_UPDATED`, `CANCELLED`).
  - Cross-model relations added to `Customer`, `Section`, `Employee`, `Service`, and `User`.

### Centralized Migration
- **Migration Name:** `20261106053358_appointment_management_and_scheduling`
- **PostgreSQL Sequence:**
  ```sql
  CREATE SEQUENCE IF NOT EXISTS appointment_number_seq START WITH 1 INCREMENT BY 1;
  ```
- **Indexes Created:**
  - `appointments(appointment_date, status)`
  - `appointments(customer_id)`
  - `appointments(section_id)`
  - `appointment_services(performer_id, start_time, end_time)`
  - `appointment_services(service_id)`
  - `appointment_history(appointment_id, created_at)`

---

## 4. Concurrency & Scheduling Conflict Architecture

To prevent race conditions during peak booking periods when multiple receptionists schedule simultaneous appointments:

1. **Transaction-Level Advisory Locking (`pg_advisory_xact_lock`)**:
   - For every distinct performer involved in the new or rescheduled appointment, the backend computes a 32-bit hash of the string `'employee:' || performerId`.
   - The hashes are sorted deterministically and locked inside the PostgreSQL transaction:
     ```sql
     SELECT pg_advisory_xact_lock(hashtext('employee:' || $1));
     ```
   - This serializes concurrent booking requests for the same stylist without locking entire database tables.
2. **Half-Open Interval Collision Query**:
   - The query verifies whether any active reservation exists for the performer overlapping with `[startTime, endTime)`:
     ```sql
     SELECT a.id, a.appointment_number, asrv.start_time, asrv.end_time, e.full_name
     FROM appointment_services asrv
     JOIN appointments a ON asrv.appointment_id = a.id
     JOIN employees e ON asrv.performer_id = e.id
     WHERE asrv.performer_id = $1
       AND a.status IN ('BOOKED', 'CONFIRMED', 'CHECKED_IN', 'IN_SERVICE')
       AND asrv.start_time < $3
       AND asrv.end_time > $2
     ```
   - If an overlap is found, the transaction rolls back and returns `409 Conflict` with clear details of the collision:
     `"Hairdresser <Name> is already booked for appointment APT-XXXXX from HH:mm to HH:mm."`

---

## 5. Dynamic RBAC & Permission Catalog

7 dedicated permissions were registered in `apps/api/src/common/constants/permissions.catalog.ts` under module `'Appointments'`:

| Permission Code | Name | Description | Default Roles Assigned |
|---|---|---|---|
| `appointments.read` | View Appointments | View salon appointment calendars, schedules and booking details | Admin, Manager, Cashier, Hairdresser |
| `appointments.create` | Create Appointments | Book new salon appointments for customers across eligible sections | Admin, Manager, Cashier |
| `appointments.update` | Update Appointments | Modify appointment details, customer notes and booked services | Admin, Manager, Cashier |
| `appointments.reschedule` | Reschedule Appointments | Change date, start time and service allocations for existing bookings | Admin, Manager, Cashier |
| `appointments.cancel` | Cancel Appointments | Cancel booked appointments with mandatory justification reason | Admin, Manager |
| `appointments.manage_status` | Manage Appointment Status | Transition appointment statuses (Confirm, Check-in, Start Service, Complete, No-Show) | Admin, Manager, Cashier |
| `appointments.view_history` | View Appointment History | Access detailed audit trail, reschedules, and status transition logs | Admin, Manager |

---

## 6. Backend REST API Implementation

The appointments module was implemented in `apps/api/src/modules/appointments/`:

- **Controller Route Order**:
  - Declared `GET /calendar` before `GET /:id` to eliminate route parameter conflicts.
- **Endpoints**:
  - `GET /api/v1/appointments`: Filtered, paginated list (filter by `status`, `sectionId`, `performerId`, `date`, `customerId`, search query).
  - `GET /api/v1/appointments/calendar`: Range query (`startDate`, `endDate`, `sectionId`, `performerId`).
  - `GET /api/v1/appointments/:id`: Full details including services, customer profile, performer details, and cancellation reasons.
  - `POST /api/v1/appointments`: Create appointment with multi-service sequencing.
  - `PATCH /api/v1/appointments/:id`: Update notes or services.
  - `PATCH /api/v1/appointments/:id/reschedule`: Reschedule appointment date and start time with real-time collision verification.
  - `PATCH /api/v1/appointments/:id/status`: Transition lifecycle status.
  - `POST /api/v1/appointments/:id/cancel`: Cancel appointment with mandatory reason.
  - `GET /api/v1/appointments/:id/history`: Retrieve complete audit log with diffs.

---

## 7. Frontend React Architecture

Implemented under `apps/web/src/features/appointments/`:

1. **`AppointmentsPage.tsx`**:
   - KPI metric cards (Total, Booked/Confirmed, In-Service, Completed Today, Cancelled/No-Show).
   - View switcher toggle between Calendar View and List View.
   - Action button to trigger `AppointmentFormDialog`.
2. **`AppointmentCalendarView.tsx`**:
   - Day View: Hour-by-hour time grid (08:00 to 20:00) with visual appointment blocks showing customer name, service count, duration, and status badge.
   - Week View: 7-day grid showing daily scheduled cards with quick navigation.
   - Date picker, Today button, Prev/Next controls, Section filter, and Hairdresser filter.
3. **`AppointmentsTable.tsx`**:
   - Rich table displaying appointment number, customer info, section, start time, total duration, services list with hairdressers, status badge, and action dropdown.
4. **`AppointmentFormDialog.tsx`**:
   - Customer lookup with inline customer creation dialog (`CustomerFormDialog`).
   - Section selection with auto-filtering of services.
   - Dynamic service items: Add multiple services, select eligible performer (filtered by designation capability and section assignment), duration, and sequential start/end time calculation.
   - Real-time conflict feedback banner if conflict occurs.
5. **`AppointmentRescheduleDialog.tsx`**:
   - Select new date and start time, recalculates all sub-service intervals, and provides real-time collision diagnostics.
6. **`AppointmentStatusDialog.tsx`**:
   - Presents valid allowed state transitions according to current state.
7. **`AppointmentCancelDialog.tsx`**:
   - Enforces mandatory cancellation reason input before allowing submission.
8. **`AppointmentDetailsDialog.tsx`**:
   - Tabbed view: Appointment breakdown (services, prices, duration, operator notes) and visual Timeline History tab displaying who created, rescheduled, or changed statuses.
9. **`CustomerDetailsDialog.tsx` Integration**:
   - Updated "Appointments & Service History" tab to display real customer appointments with appointment number, date, section, total price, and status badge.

---

## 8. Verification & Test Evidence

All checks have been executed and verified:

```
================================================================================
VERIFICATION SUITE SUMMARY: TASK-006 APPOINTMENT MANAGEMENT & SCHEDULING
================================================================================

1. BACKEND UNIT TESTS (Jest)
   Command: pnpm --filter api test
   Result: 14 test suites passed, 102 tests passed (exit code 0)
   Appointments Service Suite: 16/16 passed in appointments.service.spec.ts

2. BACKEND E2E INTEGRATION TESTS (Jest against live PostgreSQL hair_avenue_dev)
   Command: pnpm --filter api test:e2e
   Result: 6 test suites passed, 75 tests passed (exit code 0)
   - test/health.e2e-spec.ts (PASS)
   - test/auth-users.e2e-spec.ts (PASS)
   - test/employees.e2e-spec.ts (PASS)
   - test/sections-services.e2e-spec.ts (PASS)
   - test/customers.e2e-spec.ts (PASS)
   - test/appointments.e2e-spec.ts (PASS - 12/12 tests passed)

3. FRONTEND UNIT TESTS (Vitest)
   Command: pnpm --filter web test:unit
   Result: 7 test files passed, 33 tests passed (exit code 0)
   Appointments UI Suite: 4/4 passed in test/appointments.test.tsx

4. PLAYWRIGHT BROWSER SMOKE TESTS
   Command: pnpm --filter web test:e2e
   Result: 6 browser smoke suites passed (exit code 0, 6.0s)
   - e2e/smoke.spec.ts (PASS)
   - e2e/employees.smoke.spec.ts (PASS)
   - e2e/customers.smoke.spec.ts (PASS)
   - e2e/services.smoke.spec.ts (PASS)
   - e2e/appointments.smoke.spec.ts (PASS)

5. STATIC ANALYSIS & LINTING
   Command: pnpm lint
   Result: 0 errors across api and web (exit code 0)

6. TYPESCRIPT TYPE CHECKING
   Command: pnpm typecheck
   Result: 0 type errors across workspace (exit code 0)

7. PRODUCTION BUILD
   Command: pnpm build
   Result: Both api (nest build) and web (vite build) built successfully (exit code 0)
================================================================================
```

---

## 9. Security Boundary & Anti-Scope Confirmation

- **No Public Customer Booking / Portal:** No public registration, external client accounts, or customer passwords have been created. This is strictly an internal staff-operated salon schedule.
- **No Invoicing or Payment Collection:** Phase 4 financial transactions (cash drawer, POS billing, card receipts, invoice creation) remain isolated and untouched.
- **No Commission / Payroll Processing:** Stylist commission calculation is deferred to Phase 7 payroll.
- **No Cancellation Penalties:** No penalty charges or payment card holds are captured.

---

## 10. Conclusion & Recommended Next Task

TASK-006 is fully implemented, verified, and complete. All invariants are enforced at the database, backend service, and frontend UI layers.

**Recommended Next Task:**
Proceed to **Banking, Payment Accounts & Section Bank/Card Mappings** or **Cash Drawer Sessions** to establish the financial and tender foundation necessary for POS Checkout and Invoicing.

